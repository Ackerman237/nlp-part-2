import json
import os
import random
import re
import time
from collections import Counter
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
CACHE_DIR = BASE_DIR / ".cache"
os.environ.setdefault("HF_HOME", str(CACHE_DIR / "huggingface"))
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
os.environ.setdefault("NLTK_DATA", str(CACHE_DIR / "nltk_data"))
os.environ.setdefault("TORCH_HOME", str(CACHE_DIR / "torch"))

import nltk
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from gensim.models import Word2Vec
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.svm import LinearSVC
from torch.utils.data import DataLoader, Dataset
from transformers import (
    AutoModelForSequenceClassification,
    AutoTokenizer,
    DataCollatorWithPadding,
    get_linear_schedule_with_warmup,
)

from inference import _build_bilstm_class
from preprocess import for_bilstm, for_indobert

SEED = 42
random.seed(SEED)
np.random.seed(SEED)
torch.manual_seed(SEED)
if torch.cuda.is_available():
    torch.cuda.manual_seed_all(SEED)

LABELS = [
    "Infrastruktur",
    "Kesehatan",
    "Pelayanan Administrasi",
    "Pendidikan",
    "Transportasi Publik",
]
LABEL2ID = {lbl: idx for idx, lbl in enumerate(LABELS)}

DATASET_PATH = BASE_DIR.parent / "dataset_final.csv"
MODELS_DIR = BASE_DIR / "models"
DATA_DIR = BASE_DIR / "static" / "data"
TESTS_DIR = BASE_DIR / "tests"

(MODELS_DIR / "bilstm").mkdir(parents=True, exist_ok=True)
(MODELS_DIR / "indobert").mkdir(parents=True, exist_ok=True)
DATA_DIR.mkdir(parents=True, exist_ok=True)
TESTS_DIR.mkdir(parents=True, exist_ok=True)
CACHE_DIR.mkdir(parents=True, exist_ok=True)

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
GPU_NAME = torch.cuda.get_device_name(0) if torch.cuda.is_available() else "cpu"


def build_eval_dict(name, y_true, y_pred, history, train_sec, params, size_mb):
    rep = classification_report(y_true, y_pred, target_names=LABELS, output_dict=True, zero_division=0)
    per_class = [
        {
            "label": lbl,
            "precision": round(float(rep[lbl]["precision"]), 4),
            "recall": round(float(rep[lbl]["recall"]), 4),
            "f1": round(float(rep[lbl]["f1-score"]), 4),
            "support": int(rep[lbl]["support"]),
        }
        for lbl in LABELS
    ]
    return {
        "name": name,
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision_macro": round(float(precision_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "recall_macro": round(float(recall_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "f1_macro": round(float(f1_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "per_class": per_class,
        "confusion": confusion_matrix(y_true, y_pred, labels=list(range(len(LABELS)))).tolist(),
        "history": history,
        "train_seconds": train_sec,
        "params": int(params),
        "size_mb": float(size_mb),
        "latency_ms_cpu": None,
    }


def main():
    print(f"Dataset: {DATASET_PATH} | Device: {DEVICE} ({GPU_NAME})")

    df = pd.read_csv(DATASET_PATH, encoding="utf-8-sig")
    df.columns = df.columns.str.strip()
    df = df[["text", "kategori"]].dropna().copy()
    df["text"] = df["text"].astype(str).str.strip()
    df["kategori"] = df["kategori"].astype(str).str.strip()

    kategori_map = {k.casefold(): k for k in LABELS}
    df["kategori"] = df["kategori"].map(lambda x: kategori_map.get(x.casefold(), x))
    df["norm_text"] = df["text"].str.lower().apply(lambda s: re.sub(r"\s+", " ", s).strip())
    before_dedup = len(df)
    df = df.drop_duplicates(subset=["norm_text"], keep="first").reset_index(drop=True)
    duplicates_removed = before_dedup - len(df)
    df["label_id"] = df["kategori"].map(LABEL2ID)

    idx_all = np.arange(len(df))
    idx_train_val, idx_test = train_test_split(
        idx_all, test_size=0.15, random_state=SEED, stratify=df["label_id"]
    )
    idx_train, idx_val = train_test_split(
        idx_train_val, test_size=0.15 / 0.85, random_state=SEED, stratify=df.loc[idx_train_val, "label_id"]
    )

    train_df = df.loc[idx_train].reset_index(drop=True)
    val_df = df.loc[idx_val].reset_index(drop=True)
    test_df = df.loc[idx_test].reset_index(drop=True)

    with open(BASE_DIR / "split_indices.json", "w", encoding="utf-8") as f:
        json.dump({"train": idx_train.tolist(), "val": idx_val.tolist(), "test": idx_test.tolist(), "seed": SEED}, f)
    with open(DATA_DIR / "label_map.json", "w", encoding="utf-8") as f:
        json.dump({"labels": LABELS}, f, indent=2, ensure_ascii=False)

    counts = train_df["label_id"].value_counts().sort_index()
    ratio = counts.max() / counts.min()
    class_weights = None
    if ratio > 2.0:
        weights = len(train_df) / (len(LABELS) * counts.values)
        class_weights = torch.tensor(weights, dtype=torch.float32, device=DEVICE)

    print(f"Split -> Train: {len(train_df)}, Val: {len(val_df)}, Test: {len(test_df)} | Dedup: {duplicates_removed}")

    # 1. Part 1 Baseline (TF-IDF + LinearSVC)
    print("\n[1/3] Preprocessing & Part 1 SVM baseline...")
    prep_cache = CACHE_DIR / "preprocessed_split.pkl"
    if prep_cache.exists():
        import pickle
        with open(prep_cache, "rb") as f:
            cached = pickle.load(f)
        train_df, val_df, test_df = cached["train"], cached["val"], cached["test"]
        print("Loaded preprocessed tokens from cache.")
    else:
        for part_df in (train_df, val_df, test_df):
            prep = part_df["text"].apply(for_bilstm)
            part_df["tokens_bilstm"] = prep.apply(lambda x: x["tokens"])
            part_df["clean_bilstm"] = prep.apply(lambda x: x["clean_text"])
        import pickle
        with open(prep_cache, "wb") as f:
            pickle.dump({"train": train_df, "val": val_df, "test": test_df}, f)

    tfidf = TfidfVectorizer()
    X_tr_svm = tfidf.fit_transform(train_df["clean_bilstm"])
    X_te_svm = tfidf.transform(test_df["clean_bilstm"])
    svm = LinearSVC(random_state=SEED)
    t0 = time.perf_counter()
    svm.fit(X_tr_svm, train_df["label_id"])
    svm_sec = round(time.perf_counter() - t0, 2)
    y_pred_svm = svm.predict(X_te_svm)

    svm_metrics = {
        "name": "Part 1 SVM (split baru)",
        "accuracy": round(float(accuracy_score(test_df["label_id"], y_pred_svm)), 4),
        "precision_macro": round(float(precision_score(test_df["label_id"], y_pred_svm, average="macro", zero_division=0)), 4),
        "recall_macro": round(float(recall_score(test_df["label_id"], y_pred_svm, average="macro", zero_division=0)), 4),
        "f1_macro": round(float(f1_score(test_df["label_id"], y_pred_svm, average="macro", zero_division=0)), 4),
        "confusion": confusion_matrix(test_df["label_id"], y_pred_svm, labels=list(range(len(LABELS)))).tolist(),
        "train_seconds": svm_sec,
    }
    print(f"Part 1 SVM -> acc={svm_metrics['accuracy']:.4f} f1={svm_metrics['f1_macro']:.4f}")

    # 2. Bi-LSTM + Word2Vec
    print("\n[2/3] Training Bi-LSTM + Word2Vec...")
    min_freq, embed_dim, hidden_dim, batch_size, max_epochs, patience = 2, 100, 128, 64, 30, 4
    counter = Counter(tok for toks in train_df["tokens_bilstm"] for tok in toks)
    vocab = {"<PAD>": 0, "<UNK>": 1}
    for tok, freq in sorted(counter.items()):
        if freq >= min_freq:
            vocab[tok] = len(vocab)

    train_lens = train_df["tokens_bilstm"].apply(len).values
    max_len = min(100, int(np.ceil(np.percentile(train_lens, 95))))

    w2v = Word2Vec(
        sentences=train_df["tokens_bilstm"].tolist(),
        vector_size=embed_dim,
        window=5,
        min_count=min_freq,
        workers=4,
        seed=SEED,
    )
    rng = np.random.default_rng(SEED)
    emb_matrix = rng.normal(0.0, 0.1, size=(len(vocab), embed_dim)).astype(np.float32)
    emb_matrix[0] = 0.0
    for tok, idx in vocab.items():
        if tok in w2v.wv:
            emb_matrix[idx] = w2v.wv[tok]

    class BiLSTMDataset(Dataset):
        def __init__(self, tokens_list, labels):
            self.samples = [
                ([vocab.get(t, 1) for t in toks[:max_len]] or [0], int(lbl))
                for toks, lbl in zip(tokens_list, labels)
            ]

        def __len__(self):
            return len(self.samples)

        def __getitem__(self, idx):
            return self.samples[idx]

    def collate_bilstm(batch):
        max_t = max(len(x) for x, _ in batch)
        xs = [x + [0] * (max_t - len(x)) for x, _ in batch]
        ys = [y for _, y in batch]
        return torch.tensor(xs, dtype=torch.long), torch.tensor(ys, dtype=torch.long)

    BiLSTMClassifier = _build_bilstm_class(nn, torch)
    bilstm = BiLSTMClassifier(len(vocab), embed_dim, hidden_dim, len(LABELS)).to(DEVICE)
    with torch.no_grad():
        bilstm.embedding.weight.copy_(torch.tensor(emb_matrix))

    tr_loader = DataLoader(BiLSTMDataset(train_df["tokens_bilstm"], train_df["label_id"]), batch_size=batch_size, shuffle=True, collate_fn=collate_bilstm)
    va_loader = DataLoader(BiLSTMDataset(val_df["tokens_bilstm"], val_df["label_id"]), batch_size=batch_size, shuffle=False, collate_fn=collate_bilstm)
    te_loader = DataLoader(BiLSTMDataset(test_df["tokens_bilstm"], test_df["label_id"]), batch_size=batch_size, shuffle=False, collate_fn=collate_bilstm)

    criterion = nn.CrossEntropyLoss(weight=class_weights)
    optimizer = torch.optim.Adam(bilstm.parameters(), lr=1e-3, weight_decay=1e-5)
    scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(optimizer, mode="min", factor=0.5, patience=2)

    history_bilstm = {"train_loss": [], "val_loss": [], "train_acc": [], "val_acc": []}
    best_val_loss = float("inf")
    wait = 0
    best_path = MODELS_DIR / "bilstm" / "model.pt"

    t0 = time.perf_counter()
    for epoch in range(1, max_epochs + 1):
        bilstm.train()
        tr_loss, tr_correct, tr_total = 0.0, 0, 0
        for xb, yb in tr_loader:
            xb, yb = xb.to(DEVICE), yb.to(DEVICE)
            optimizer.zero_grad()
            logits = bilstm(xb)
            loss = criterion(logits, yb)
            loss.backward()
            nn.utils.clip_grad_norm_(bilstm.parameters(), 1.0)
            optimizer.step()
            tr_loss += loss.item() * xb.size(0)
            tr_correct += (logits.argmax(dim=-1) == yb).sum().item()
            tr_total += xb.size(0)

        bilstm.eval()
        va_loss, va_correct, va_total = 0.0, 0, 0
        with torch.inference_mode():
            for xb, yb in va_loader:
                xb, yb = xb.to(DEVICE), yb.to(DEVICE)
                logits = bilstm(xb)
                loss = criterion(logits, yb)
                va_loss += loss.item() * xb.size(0)
                va_correct += (logits.argmax(dim=-1) == yb).sum().item()
                va_total += xb.size(0)

        tr_loss /= tr_total
        va_loss /= va_total
        tr_acc = tr_correct / tr_total
        va_acc = va_correct / va_total
        scheduler.step(va_loss)

        history_bilstm["train_loss"].append(round(tr_loss, 4))
        history_bilstm["val_loss"].append(round(va_loss, 4))
        history_bilstm["train_acc"].append(round(tr_acc, 4))
        history_bilstm["val_acc"].append(round(va_acc, 4))
        print(f"Bi-LSTM Ep {epoch:02d} | tr_loss={tr_loss:.4f} acc={tr_acc:.4f} | val_loss={va_loss:.4f} acc={va_acc:.4f}")

        if va_loss < best_val_loss:
            best_val_loss = va_loss
            wait = 0
            torch.save(bilstm.state_dict(), best_path)
        else:
            wait += 1
            if wait >= patience:
                print("Early stopping Bi-LSTM.")
                break

    bilstm_sec = round(time.perf_counter() - t0, 2)
    bilstm.load_state_dict(torch.load(best_path, map_location=DEVICE, weights_only=True))
    bilstm.eval()
    bilstm_probs_test = []
    with torch.inference_mode():
        for xb, _ in te_loader:
            bilstm_probs_test.append(torch.softmax(bilstm(xb.to(DEVICE)), dim=-1).cpu().numpy())
    bilstm_probs_test = np.vstack(bilstm_probs_test)
    y_pred_bilstm = bilstm_probs_test.argmax(axis=1)

    with open(MODELS_DIR / "bilstm" / "vocab.json", "w", encoding="utf-8") as f:
        json.dump(vocab, f, ensure_ascii=False)

    bilstm_params = sum(p.numel() for p in bilstm.parameters())
    bilstm_size_mb = round(sum(p.stat().st_size for p in (MODELS_DIR / "bilstm").rglob("*") if p.is_file()) / (1024 * 1024), 2)
    with open(MODELS_DIR / "bilstm" / "config.json", "w", encoding="utf-8") as f:
        json.dump(
            {
                "id": "bilstm",
                "preprocess": "for_bilstm",
                "max_len": max_len,
                "labels": LABELS,
                "hyper": {"embedding_dim": embed_dim, "hidden": hidden_dim, "dropout": [0.2, 0.4], "optimizer": "adam", "lr": 1e-3, "batch_size": batch_size, "max_epochs": max_epochs, "patience": patience, "seed": SEED},
                "train_seconds": bilstm_sec,
                "gpu": GPU_NAME,
                "params": bilstm_params,
                "size_mb": bilstm_size_mb,
            },
            f,
            indent=2,
            ensure_ascii=False,
        )

    # 3. IndoBERT Fine-Tuning (batch 8, grad_accum 4 for 4GB VRAM)
    print("\n[3/3] Training IndoBERT (indobenchmark/indobert-base-p1)...")
    model_name = "indobenchmark/indobert-base-p1"
    bert_tok = AutoTokenizer.from_pretrained(model_name)
    for part_df in (train_df, val_df, test_df):
        part_df["text_bert"] = part_df["text"].apply(for_indobert)

    tok_lens = [len(bert_tok.encode(t, truncation=False)) for t in train_df["text_bert"]]
    bert_max_len = min(128, int(np.ceil(np.percentile(tok_lens, 95))))

    class BertDataset(Dataset):
        def __init__(self, texts, labels):
            self.enc = bert_tok(list(texts), truncation=True, max_length=bert_max_len)
            self.labels = list(labels)

        def __len__(self):
            return len(self.labels)

        def __getitem__(self, idx):
            item = {k: self.enc[k][idx] for k in self.enc}
            item["labels"] = int(self.labels[idx])
            return item

    collator = DataCollatorWithPadding(tokenizer=bert_tok)
    tr_bert_loader = DataLoader(BertDataset(train_df["text_bert"], train_df["label_id"]), batch_size=8, shuffle=True, collate_fn=collator)
    va_bert_loader = DataLoader(BertDataset(val_df["text_bert"], val_df["label_id"]), batch_size=16, shuffle=False, collate_fn=collator)
    te_bert_loader = DataLoader(BertDataset(test_df["text_bert"], test_df["label_id"]), batch_size=16, shuffle=False, collate_fn=collator)

    bert_model = AutoModelForSequenceClassification.from_pretrained(model_name, num_labels=len(LABELS), use_kernels=False).to(DEVICE)
    epochs_bert, grad_accum = 4, 4
    total_steps = (len(tr_bert_loader) // grad_accum) * epochs_bert
    optimizer_bert = torch.optim.AdamW(bert_model.parameters(), lr=2e-5, weight_decay=0.01)
    scheduler_bert = get_linear_schedule_with_warmup(optimizer_bert, num_warmup_steps=int(0.1 * total_steps), num_training_steps=total_steps)
    scaler = torch.amp.GradScaler("cuda", enabled=torch.cuda.is_available())
    criterion_bert = nn.CrossEntropyLoss(weight=class_weights)

    best_val_f1 = -1.0
    history_bert = {"train_loss": [], "val_loss": [], "val_f1": [], "val_acc": []}
    bert_out = MODELS_DIR / "indobert"

    t0 = time.perf_counter()
    for epoch in range(1, epochs_bert + 1):
        bert_model.train()
        tr_loss = 0.0
        optimizer_bert.zero_grad()
        for step, batch in enumerate(tr_bert_loader, 1):
            labels_b = batch.pop("labels").to(DEVICE)
            inputs_b = {k: v.to(DEVICE) for k, v in batch.items()}
            with torch.amp.autocast("cuda", enabled=torch.cuda.is_available()):
                logits = bert_model(**inputs_b).logits
                loss = criterion_bert(logits, labels_b) / grad_accum
            scaler.scale(loss).backward()
            tr_loss += loss.item() * grad_accum * labels_b.size(0)
            if step % grad_accum == 0 or step == len(tr_bert_loader):
                scaler.step(optimizer_bert)
                scaler.update()
                optimizer_bert.zero_grad()
                scheduler_bert.step()

        bert_model.eval()
        va_loss = 0.0
        va_preds, va_true = [], []
        with torch.inference_mode():
            for batch in va_bert_loader:
                labels_b = batch.pop("labels").to(DEVICE)
                inputs_b = {k: v.to(DEVICE) for k, v in batch.items()}
                logits = bert_model(**inputs_b).logits
                va_loss += criterion_bert(logits, labels_b).item() * labels_b.size(0)
                va_preds.extend(logits.argmax(dim=-1).cpu().tolist())
                va_true.extend(labels_b.cpu().tolist())

        tr_loss /= len(train_df)
        va_loss /= len(val_df)
        va_f1 = f1_score(va_true, va_preds, average="macro", zero_division=0)
        va_acc = accuracy_score(va_true, va_preds)
        history_bert["train_loss"].append(round(tr_loss, 4))
        history_bert["val_loss"].append(round(va_loss, 4))
        history_bert["val_f1"].append(round(float(va_f1), 4))
        history_bert["val_acc"].append(round(float(va_acc), 4))
        print(f"IndoBERT Ep {epoch}/{epochs_bert} | tr_loss={tr_loss:.4f} | val_loss={va_loss:.4f} acc={va_acc:.4f} f1={va_f1:.4f}")

        if va_f1 > best_val_f1:
            best_val_f1 = va_f1
            bert_model.save_pretrained(bert_out)
            bert_tok.save_pretrained(bert_out)

    bert_sec = round(time.perf_counter() - t0, 2)
    best_bert = AutoModelForSequenceClassification.from_pretrained(bert_out, use_kernels=False).to(DEVICE)
    best_bert.eval()
    bert_probs_test = []
    with torch.inference_mode():
        for batch in te_bert_loader:
            batch.pop("labels")
            inputs_b = {k: v.to(DEVICE) for k, v in batch.items()}
            logits = best_bert(**inputs_b).logits
            bert_probs_test.append(torch.softmax(logits, dim=-1).cpu().numpy())
    bert_probs_test = np.vstack(bert_probs_test)
    y_pred_bert = bert_probs_test.argmax(axis=1)

    bert_params = sum(p.numel() for p in best_bert.parameters())
    bert_size_mb = round(sum(p.stat().st_size for p in bert_out.rglob("*") if p.is_file()) / (1024 * 1024), 2)

    metrics_payload = {
        "split": {"train": len(train_df), "val": len(val_df), "test": len(test_df), "seed": SEED, "duplicates_removed": int(duplicates_removed)},
        "labels": LABELS,
        "models": {
            "part1_reported": {"name": "Part 1 (80:20, dilaporkan)", "accuracy": 0.8831},
            "part1_retrained": svm_metrics,
            "bilstm": build_eval_dict("Bi-LSTM", test_df["label_id"], y_pred_bilstm, history_bilstm, bilstm_sec, bilstm_params, bilstm_size_mb),
            "indobert": build_eval_dict("IndoBERT", test_df["label_id"], y_pred_bert, history_bert, bert_sec, bert_params, bert_size_mb),
        },
    }
    with open(DATA_DIR / "metrics.json", "w", encoding="utf-8") as f:
        json.dump(metrics_payload, f, indent=2, ensure_ascii=False)

    per_label = {}
    for lbl in LABELS:
        sub = test_df[(test_df["kategori"] == lbl) & (test_df["text"].str.split().str.len().between(8, 40))]
        if len(sub) < 3:
            sub = test_df[test_df["kategori"] == lbl]
        per_label[lbl] = sub.sample(n=min(3, len(sub)), random_state=SEED)["text"].tolist()

    max_bert_probs = bert_probs_test.max(axis=1)
    low_idx = int(np.argmin(max_bert_probs))
    hw_idx = int(np.argmax(max_bert_probs))
    hw_probs = sorted(
        [{"label": LABELS[i], "prob": round(float(bert_probs_test[hw_idx, i]), 4)} for i in range(len(LABELS))],
        key=lambda x: x["prob"],
        reverse=True,
    )
    with open(DATA_DIR / "examples.json", "w", encoding="utf-8") as f:
        json.dump(
            {
                "per_label": per_label,
                "low_confidence_example": test_df.loc[low_idx, "text"],
                "how_it_works": {
                    "text": test_df.loc[hw_idx, "text"],
                    "tokens": test_df.loc[hw_idx, "tokens_bilstm"][:10],
                    "probs": hw_probs,
                    "label": hw_probs[0]["label"],
                },
            },
            f,
            indent=2,
            ensure_ascii=False,
        )

    golden = []
    for lbl_id, lbl in enumerate(LABELS):
        sub = test_df[test_df["label_id"] == lbl_id].sample(n=4, random_state=SEED)
        for row_idx, row in sub.iterrows():
            golden.append(
                {
                    "text": row["text"],
                    "label": lbl,
                    "for_bilstm": row["tokens_bilstm"],
                    "for_indobert": row["text_bert"],
                    "bilstm_probs": [round(float(p), 6) for p in bilstm_probs_test[row_idx]],
                    "indobert_probs": [round(float(p), 6) for p in bert_probs_test[row_idx]],
                }
            )
    with open(TESTS_DIR / "golden.json", "w", encoding="utf-8") as f:
        json.dump(golden, f, indent=2, ensure_ascii=False)

    print("\nTraining & ekspor selesai!")
    print("Bi-LSTM :", metrics_payload["models"]["bilstm"]["accuracy"], "F1:", metrics_payload["models"]["bilstm"]["f1_macro"])
    print("IndoBERT:", metrics_payload["models"]["indobert"]["accuracy"], "F1:", metrics_payload["models"]["indobert"]["f1_macro"])


if __name__ == "__main__":
    main()
