import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from preprocess import for_bilstm, for_indobert


def test_for_indobert_mention_and_spaces():
    assert for_indobert("Halo   [MENTION]  tolong cek   puskesmas!") == "Halo pengguna tolong cek puskesmas!"
    assert for_indobert("  [mention]  jalan rusak  ") == "pengguna jalan rusak"
    assert for_indobert(None) == ""


def test_for_bilstm_pipeline():
    pytest.importorskip("nltk")
    pytest.importorskip("Sastrawi")
    out = for_bilstm("Daftar online @user123 https://t.co/abc #JalanRusak 2026 tidak bisa!")
    assert "tidak" in out["tokens"]
    assert "jalanrusak" in out["tokens"]
    assert "user123" not in out["tokens"]
    assert out["clean_text"] == " ".join(out["tokens"])


def test_golden_preprocess_if_present():
    golden_path = Path(__file__).resolve().parent / "golden.json"
    if not golden_path.exists():
        pytest.skip("golden.json belum diekspor dari notebook Kaggle")
    pytest.importorskip("nltk")
    pytest.importorskip("Sastrawi")
    golden = json.loads(golden_path.read_text(encoding="utf-8"))
    for item in golden:
        assert for_indobert(item["text"]) == item["for_indobert"]
        assert for_bilstm(item["text"])["tokens"] == item["for_bilstm"]
