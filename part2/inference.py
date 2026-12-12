import json
import math
import os
import re
import threading
import time
from collections import OrderedDict

from config import CACHE_SIZE, EXPLAIN_LIMITS, LABELS, MODELS_DIR, THRESHOLD
from preprocess import for_bilstm, for_indobert

# Simple keyword hints so FAKE_MODELS=1 produces realistic test outputs per category.
_KEYWORDS = {
    "Infrastruktur": {"jalan", "rusak", "berlubang", "jembatan", "lampu", "drainase", "banjir", "aspal", "trotoar"},
    "Kesehatan": {"puskesmas", "dokter", "obat", "rumah", "sakit", "bpjs", "antre", "pasien", "kesehatan", "klinik"},
    "Pelayanan Administrasi": {"ktp", "kk", "loket", "surat", "izin", "disdukcapil", "berkas", "antrean", "admin", "pelayanan"},
    "Pendidikan": {"sekolah", "guru", "kuliah", "beasiswa", "siswa", "kurikulum", "kelas", "buku", "ujian", "pendidikan"},
    "Transportasi Publik": {"bus", "halte", "kereta", "angkot", "transjakarta", "macet", "rute", "stasiun", "jadwal", "transportasi"},
}

_DOMAIN_TERMS = {
    # Umum layanan publik & keluhan aplikasi pemerintah
    "layanan", "layan", "pelayanan", "pemerintah", "negara", "publik", "dinas", "kantor",
    "petugas", "staf", "aplikasi", "apk", "app", "apps", "appssnya", "sistem", "server",
    "login", "log", "akun", "daftar", "otp", "qr", "kode", "billing", "error", "eror",
    "bug", "ngebug", "macet", "gagal", "lapor", "laporan", "absen", "foto", "unggah",
    "upload", "update", "perbaiki", "baik", "bantu", "pajak", "bayar", "qris", "saldo",
    "antre", "antrean", "antri", "antrian", "validasi", "verifikasi", "pengguna", "warga",
    # Infrastruktur
    "jalan", "jln", "rusak", "lubang", "berlubang", "jembatan", "lampu", "pju", "drainase",
    "banjir", "aspal", "trotoar", "jalankita", "infrastruktur", "bangun", "pembangunan",
    "kordinat", "lokasi", "mudik",
    # Kesehatan
    "puskesmas", "dokter", "obat", "rumah", "sakit", "rs", "bpjs", "pasien", "sehat",
    "kesehatan", "klinik", "reimbursement", "rujukan", "gigi", "medis", "ckg", "mensos",
    # Pelayanan Administrasi
    "ktp", "ikd", "kk", "sim", "paspor", "pasport", "loket", "surat", "izin", "dukcapil",
    "disdukcapil", "kecamatan", "camat", "kelurahan", "lurah", "desa", "domisili",
    "berkas", "dokumen", "samsat", "administrasi", "pungli", "rekening",
    # Pendidikan
    "sekolah", "guru", "kuliah", "kampus", "kmpus", "beasiswa", "siswa", "murid",
    "kurikulum", "kelas", "buku", "ujian", "pendidikan", "didik", "ppdb", "kip",
    "dabos", "sma", "sd", "smp", "negeri", "swasta", "ajar", "modul", "gtk", "serdik",
    # Transportasi Publik
    "bus", "busway", "buswayy", "halte", "kereta", "kai", "angkot", "transjakarta", "tj",
    "jaklingko", "supir", "sopir", "rute", "stasiun", "jadwal", "tiket", "transportasi",
    "armada", "pemberhentian", "perjalanan", "penumpang", "tap", "track",
}


class OutOfDomainError(Exception):
    def __init__(self):
        super().__init__(
            "Teks ini berada di luar 5 bidang layanan pemerintah yang dikenali model "
            "(Infrastruktur, Kesehatan, Pelayanan Administrasi, Pendidikan, dan Transportasi Publik). "
            "Coba masukkan komentar terkait fasilitas jalan, puskesmas/BPJS, pengurusan KTP/dokumen, "
            "sekolah/pendidikan, atau transportasi umum."
        )


class ModelNotReadyError(Exception):
    def __init__(self, retry_after_ms=1000):
        super().__init__("Model is still loading")
        self.retry_after_ms = retry_after_ms


def _build_bilstm_class(nn, torch):
    class BiLSTMClassifier(nn.Module):
        def __init__(self, vocab_size, embed_dim, hidden_dim, num_classes, dropout_emb=0.2, dropout_fc=0.4, pad_idx=0):
            super().__init__()
            self.pad_idx = pad_idx
            self.embedding = nn.Embedding(vocab_size, embed_dim, padding_idx=pad_idx)
            self.emb_drop = nn.Dropout(dropout_emb)
            self.lstm = nn.LSTM(embed_dim, hidden_dim, batch_first=True, bidirectional=True)
            self.fc_drop = nn.Dropout(dropout_fc)
            self.fc = nn.Linear(hidden_dim * 2, num_classes)

        def forward(self, x):
            emb = self.emb_drop(self.embedding(x))
            lstm_out, _ = self.lstm(emb)
            mask = (x != self.pad_idx).unsqueeze(-1)
            if mask.any():
                masked = lstm_out.masked_fill(~mask, float("-inf"))
                pooled = masked.max(dim=1).values
                # Replace -inf rows (empty inputs) with zeros
                empty_rows = ~mask.squeeze(-1).any(dim=1)
                if empty_rows.any():
                    pooled = pooled.clone()
                    pooled[empty_rows] = 0.0
            else:
                pooled = torch.zeros(x.size(0), lstm_out.size(-1), device=x.device, dtype=lstm_out.dtype)
            return self.fc(self.fc_drop(pooled))

    return BiLSTMClassifier


class ModelRegistry:
    def __init__(self, fake_mode=None):
        if fake_mode is None:
            fake_mode = os.environ.get("FAKE_MODELS", "0") == "1"
        self.fake_mode = fake_mode
        self.lazy_indobert = os.environ.get("LAZY_INDOBERT", "0") == "1"
        self.device = "cpu"
        self.locks = {
            "indobert": threading.Lock(),
            "bilstm": threading.Lock(),
        }
        self._cache = OrderedDict()
        self._cache_lock = threading.Lock()
        self.ready = {"indobert": self.fake_mode, "bilstm": self.fake_mode}
        self.sizes_mb = {"indobert": 0.0, "bilstm": 0.0}

        self._torch = None
        self._bilstm = None
        self._bilstm_vocab = None
        self._bilstm_cfg = None
        self._indobert = None
        self._indobert_tok = None
        self._indobert_loading = False

        if not self.fake_mode:
            self._init_real_models()

    def _init_real_models(self):
        try:
            import torch
        except ImportError:
            return
        self._torch = torch
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self._load_bilstm()
        if not self.lazy_indobert:
            self._load_indobert()

    def _dir_size_mb(self, path):
        total = 0
        for root, _, files in os.walk(path):
            for f in files:
                total += os.path.getsize(os.path.join(root, f))
        return round(total / (1024 * 1024), 2)

    def _load_bilstm(self):
        model_dir = os.path.join(MODELS_DIR, "bilstm")
        cfg_path = os.path.join(model_dir, "config.json")
        vocab_path = os.path.join(model_dir, "vocab.json")
        weights_path = os.path.join(model_dir, "model.pt")
        if not (os.path.exists(cfg_path) and os.path.exists(vocab_path) and os.path.exists(weights_path)):
            return

        torch = self._torch
        with open(cfg_path, encoding="utf-8") as f:
            cfg = json.load(f)
        with open(vocab_path, encoding="utf-8") as f:
            vocab = json.load(f)

        hyper = cfg.get("hyper", {})
        dropout = hyper.get("dropout", [0.2, 0.4])
        cls = _build_bilstm_class(torch.nn, torch)
        model = cls(
            vocab_size=len(vocab),
            embed_dim=hyper.get("embedding_dim", 100),
            hidden_dim=hyper.get("hidden", 128),
            num_classes=len(cfg.get("labels", LABELS)),
            dropout_emb=dropout[0],
            dropout_fc=dropout[1],
            pad_idx=vocab.get("<PAD>", 0),
        )
        state = torch.load(weights_path, map_location=self.device, weights_only=True)
        model.load_state_dict(state)
        model.to(self.device)
        model.eval()

        self._bilstm = model
        self._bilstm_vocab = vocab
        self._bilstm_cfg = cfg
        self.sizes_mb["bilstm"] = cfg.get("size_mb") or self._dir_size_mb(model_dir)
        self.ready["bilstm"] = True
        self._warmup("bilstm")

    def _load_indobert(self):
        model_dir = os.path.join(MODELS_DIR, "indobert")
        if not os.path.isdir(model_dir) or not os.path.exists(os.path.join(model_dir, "config.json")):
            return
        try:
            from transformers import AutoModelForSequenceClassification, AutoTokenizer
        except ImportError:
            return

        torch = self._torch
        tok = AutoTokenizer.from_pretrained(model_dir, local_files_only=True)
        model = AutoModelForSequenceClassification.from_pretrained(model_dir, local_files_only=True, use_kernels=False)
        model.to(self.device)
        if self.device == "cuda":
            model.half()
        model.eval()

        self._indobert_tok = tok
        self._indobert = model
        self.sizes_mb["indobert"] = self._dir_size_mb(model_dir)
        self.ready["indobert"] = True
        self._warmup("indobert")

    def _warmup(self, model_id):
        try:
            self._predict_batch(["Contoh komentar layanan pemerintah"], model_id)
        except Exception:
            pass

    def list_models(self):
        return [
            {
                "id": "indobert",
                "name": "IndoBERT",
                "ready": self.ready["indobert"],
                "kind": "Transformer",
                "size_mb": self.sizes_mb["indobert"],
            },
            {
                "id": "bilstm",
                "name": "Bi-LSTM",
                "ready": self.ready["bilstm"],
                "kind": "LSTM dua arah",
                "size_mb": self.sizes_mb["bilstm"],
            },
        ]

    def _norm_text(self, text):
        return re.sub(r"\s+", " ", text.strip())

    def _cache_get(self, key):
        with self._cache_lock:
            val = self._cache.get(key)
            if val is not None:
                self._cache.move_to_end(key)
            return val

    def _cache_set(self, key, val):
        with self._cache_lock:
            self._cache[key] = val
            self._cache.move_to_end(key)
            if len(self._cache) > CACHE_SIZE:
                self._cache.popitem(last=False)

    def _fake_probs(self, text, model_id):
        tokens = re.findall(r"[a-zA-Z]+", text.lower())
        scores = []
        for idx, label in enumerate(LABELS):
            kws = _KEYWORDS[label]
            hits = sum(1 for t in tokens if t in kws)
            bias = 0.25 if (model_id == "indobert" and idx == 1) else 0.0
            scores.append(1.0 + hits * 2.5 + bias)

        if max(scores) <= 1.3:
            scores = [1.35, 1.25, 1.15, 1.0, 0.95]

        max_s = max(scores)
        exps = [math.exp(s - max_s) for s in scores]
        total = sum(exps)
        probs = [round(e / total, 4) for e in exps]
        diff = round(1.0 - sum(probs), 4)
        max_i = probs.index(max(probs))
        probs[max_i] = round(probs[max_i] + diff, 4)
        return probs

    def _ensure_ready(self, model_id):
        if self.ready.get(model_id, False):
            return
        if model_id == "indobert" and not self.fake_mode and self.lazy_indobert and self._torch is not None:
            if not self._indobert_loading:
                self._indobert_loading = True
                threading.Thread(target=self._bg_load_indobert, daemon=True).start()
        raise ModelNotReadyError(retry_after_ms=1000)

    def _bg_load_indobert(self):
        try:
            self._load_indobert()
        finally:
            self._indobert_loading = False

    def _predict_batch(self, texts, model_id):
        if self.fake_mode:
            return [self._fake_probs(t, model_id) for t in texts]

        torch = self._torch
        if model_id == "bilstm":
            vocab = self._bilstm_vocab
            pad_idx = vocab.get("<PAD>", 0)
            unk_idx = vocab.get("<UNK>", 1)
            max_len = self._bilstm_cfg.get("max_len", 100)

            encoded = []
            for t in texts:
                toks = for_bilstm(t)["tokens"][:max_len]
                ids = [vocab.get(tok, unk_idx) for tok in toks] or [pad_idx]
                encoded.append(ids)

            batch_max = max(len(seq) for seq in encoded)
            padded = [seq + [pad_idx] * (batch_max - len(seq)) for seq in encoded]
            x = torch.tensor(padded, dtype=torch.long, device=self.device)
            with torch.inference_mode():
                logits = self._bilstm(x)
                probs = torch.softmax(logits, dim=-1).cpu().tolist()
            return probs

        # IndoBERT
        cleaned = [for_indobert(t) for t in texts]
        enc = self._indobert_tok(
            cleaned,
            padding=True,
            truncation=True,
            max_length=128,
            return_tensors="pt",
        )
        enc = {k: v.to(self.device) for k, v in enc.items()}
        with torch.inference_mode():
            logits = self._indobert(**enc).logits.float()
            probs = torch.softmax(logits, dim=-1).cpu().tolist()
        return probs

    def _is_in_domain(self, text):
        raw_tokens = set(re.findall(r"[a-z]+", text.lower()))
        if raw_tokens & _DOMAIN_TERMS:
            return True
        if not self.fake_mode:
            try:
                stemmed = set(for_bilstm(text)["tokens"])
                if stemmed & _DOMAIN_TERMS:
                    return True
            except Exception:
                pass
        return False

    def predict(self, text, model_id):
        self._ensure_ready(model_id)

        norm = self._norm_text(text)
        if not self._is_in_domain(norm):
            raise OutOfDomainError()
        cache_key = (model_id, norm, "predict", 0)
        cached = self._cache_get(cache_key)
        if cached is not None:
            return {**cached, "cached": True}

        with self.locks[model_id]:
            t0 = time.perf_counter()
            if self.fake_mode:
                delay_ms = int(os.environ.get("FAKE_DELAY_MS", "0"))
                if delay_ms > 0:
                    time.sleep(delay_ms / 1000.0)
            raw_probs = [round(float(p), 4) for p in self._predict_batch([norm], model_id)[0]]
            elapsed_ms = max(1, int((time.perf_counter() - t0) * 1000))

        paired = sorted(
            [{"label": LABELS[i], "prob": raw_probs[i], "label_id": i} for i in range(len(LABELS))],
            key=lambda x: x["prob"],
            reverse=True,
        )
        top = paired[0]
        result = {
            "model": model_id,
            "label": top["label"],
            "label_id": top["label_id"],
            "prob": top["prob"],
            "probs": [{"label": p["label"], "prob": p["prob"]} for p in paired],
            "low_confidence": top["prob"] < THRESHOLD,
            "ms": elapsed_ms,
            "cached": False,
        }
        self._cache_set(cache_key, result)
        return result

    def explain(self, text, model_id, max_words=EXPLAIN_LIMITS["lengkap"]):
        self._ensure_ready(model_id)

        norm = self._norm_text(text)
        cache_key = (model_id, norm, "explain", max_words)
        cached = self._cache_get(cache_key)
        if cached is not None:
            return {**cached, "cached": True}

        pred = self.predict(norm, model_id)
        target_label = pred["label"]
        target_idx = pred["label_id"]
        base_prob = pred["prob"]

        all_words = re.findall(r"\S+", norm)
        truncated = len(all_words) > max_words
        words_slice = all_words[:max_words]

        variants = [" ".join(words_slice[:i] + words_slice[i + 1 :]) for i in range(len(words_slice))]

        with self.locks[model_id]:
            t0 = time.perf_counter()
            if self.fake_mode:
                delay_ms = int(os.environ.get("FAKE_DELAY_MS", "0"))
                if delay_ms > 0:
                    time.sleep(delay_ms / 1000.0)

            try:
                batch_probs = self._predict_batch(variants, model_id)
            except RuntimeError:
                # Fallback to chunked batch of 16 on OOM
                batch_probs = []
                for start in range(0, len(variants), 16):
                    batch_probs.extend(self._predict_batch(variants[start : start + 16], model_id))

            raw_weights = [round(base_prob - float(p[target_idx]), 4) for p in batch_probs]
            elapsed_ms = max(1, int((time.perf_counter() - t0) * 1000))

        max_pos = max([w for w in raw_weights if w > 0], default=0.0)
        word_items = []
        for i, (word, w) in enumerate(zip(words_slice, raw_weights)):
            norm_w = round(w / max_pos, 4) if (w > 0 and max_pos > 0) else 0.0
            word_items.append({"i": i, "word": word, "weight": w, "norm": norm_w})

        result = {
            "model": model_id,
            "target_label": target_label,
            "base_prob": base_prob,
            "words": word_items,
            "analyzed": len(words_slice),
            "truncated": truncated,
            "ms": elapsed_ms,
            "method": "occlusion",
            "cached": False,
        }
        self._cache_set(cache_key, result)
        return result
