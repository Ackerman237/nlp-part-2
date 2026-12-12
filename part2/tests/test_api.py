import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import create_app


@pytest.fixture
def client():
    app = create_app(fake_mode=True)
    app.config["TESTING"] = True
    return app.test_client()


def test_health(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.get_json() == {"status": "ok"}


def test_index_serves_html(client):
    res = client.get("/")
    assert res.status_code == 200
    assert b"Proses / Prediksi" in res.data


def test_models(client):
    res = client.get("/api/models")
    assert res.status_code == 200
    data = res.get_json()
    assert data["threshold"] == 0.60
    assert data["max_chars"] == 1000
    assert len(data["labels"]) == 5
    assert [m["id"] for m in data["models"]] == ["indobert", "bilstm"]


def test_predict_ok(client):
    res = client.post(
        "/api/predict",
        json={"text": "Daftar online puskesmas selalu gagal, aplikasinya error", "model": "indobert"},
    )
    assert res.status_code == 200
    data = res.get_json()
    assert data["model"] == "indobert"
    assert data["label"] == "Kesehatan"
    assert len(data["probs"]) == 5
    assert abs(sum(p["prob"] for p in data["probs"]) - 1.0) <= 0.002
    assert data["low_confidence"] is (data["prob"] < 0.60)


def test_explain_ok(client):
    res = client.post(
        "/api/explain",
        json={"text": "Jalan berlubang di depan pasar rusak parah", "model": "bilstm", "max_words": 20},
    )
    assert res.status_code == 200
    data = res.get_json()
    assert data["method"] == "occlusion"
    assert data["analyzed"] == 7
    assert data["truncated"] is False
    assert len(data["words"]) == 7


def test_predict_errors(client):
    assert client.post("/api/predict", json={}).status_code == 400
    r_empty = client.post("/api/predict", json={"text": "   ", "model": "indobert"})
    assert r_empty.status_code == 400
    assert r_empty.get_json()["error"]["code"] == "EMPTY_TEXT"

    r_long = client.post("/api/predict", json={"text": "a" * 1001, "model": "indobert"})
    assert r_long.status_code == 400
    assert r_long.get_json()["error"]["code"] == "TEXT_TOO_LONG"

    r_bad_model = client.post("/api/predict", json={"text": "Jalan rusak", "model": "gpt"})
    assert r_bad_model.status_code == 400
    assert r_bad_model.get_json()["error"]["code"] == "BAD_MODEL"


def test_predict_out_of_domain_returns_422(client):
    res = client.post("/api/predict", json={"text": "siapa juara ucl 2029", "model": "indobert"})
    assert res.status_code == 422
    data = res.get_json()
    assert data["error"]["code"] == "OUT_OF_DOMAIN"
    assert "5 bidang" in data["error"]["message"]


def test_model_loading_returns_503(monkeypatch):
    monkeypatch.setenv("LAZY_INDOBERT", "1")
    app = create_app(fake_mode=False)
    app.config["TESTING"] = True
    res = app.test_client().post("/api/predict", json={"text": "Jalan rusak", "model": "indobert"})
    assert res.status_code == 503
    data = res.get_json()
    assert data["error"]["code"] == "MODEL_LOADING"
    assert "retry_after_ms" in data["error"]


def test_static_assets_served(client):
    assets = [
        "/static/fonts/BricolageGrotesque-Variable.woff2",
        "/static/fonts/Inter-Variable.woff2",
        "/static/css/tokens.css",
        "/static/css/base.css",
        "/static/css/console.css",
        "/static/css/sections.css",
        "/static/css/motion.css",
        "/static/css/intro.css",
        "/static/js/main.js",
        "/static/js/team.js",
        "/static/js/api.js",
        "/static/js/state.js",
        "/static/js/format.js",
        "/static/js/strings.js",
        "/static/js/components/prompt-input.js",
        "/static/js/components/intro.js",
        "/static/js/components/model-chip.js",
        "/static/js/components/sliding-number.js",
        "/static/js/components/loading.js",
        "/static/js/components/turn.js",
        "/static/js/components/confidence-bars.js",
        "/static/js/components/wordcloud.js",
        "/static/js/components/performance.js",
        "/static/js/components/reveal.js",
        "/static/data/metrics.json",
        "/static/data/examples.json",
        "/static/data/label_map.json",
    ]
    for path in assets:
        res = client.get(path)
        assert res.status_code == 200, f"Missing static asset: {path}"
