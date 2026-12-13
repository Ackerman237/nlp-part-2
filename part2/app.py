import os
from flask import Flask, jsonify, render_template, request, send_from_directory

from config import EXPLAIN_LIMITS, LABELS, MAX_BODY_BYTES, MAX_CHARS, THRESHOLD
from inference import ModelNotReadyError, ModelRegistry, OutOfDomainError


def create_app(fake_mode=None):
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = MAX_BODY_BYTES
    app.config["TEMPLATES_AUTO_RELOAD"] = True
    app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0
    registry = ModelRegistry(fake_mode=fake_mode)

    @app.after_request
    def add_cors_headers(response):
        origin = os.environ.get("CORS_ORIGIN", "*")
        response.headers.setdefault("Access-Control-Allow-Origin", origin)
        response.headers.setdefault("Access-Control-Allow-Headers", "Content-Type")
        response.headers.setdefault("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        return response

    def error_response(status, code, message, extra=None):
        payload = {"error": {"code": code, "message": message}}
        if extra:
            payload["error"].update(extra)
        return jsonify(payload), status

    @app.get("/")
    def index():
        return render_template("index.html")

    def _pictures_dir():
        return os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "pictures"))

    @app.get("/api/team-photos")
    def team_photos():
        pic_dir = _pictures_dir()
        exts = (".jpg", ".jpeg", ".png", ".webp")
        if not os.path.isdir(pic_dir):
            return jsonify({"photos": []})
        files = sorted(
            f for f in os.listdir(pic_dir)
            if f.lower().endswith(exts) and os.path.isfile(os.path.join(pic_dir, f))
        )
        return jsonify({"photos": [f"/team-photo/{f}" for f in files]})

    @app.get("/team-photo/<filename>")
    def team_photo(filename):
        safe_name = os.path.basename(filename)
        if safe_name != filename or not safe_name.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
            return ("Not found", 404)
        pic_dir = _pictures_dir()
        if not os.path.isfile(os.path.join(pic_dir, safe_name)):
            return ("Not found", 404)
        return send_from_directory(pic_dir, safe_name)

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok"})

    @app.get("/api/models")
    def models():
        return jsonify(
            {
                "device": registry.device,
                "threshold": THRESHOLD,
                "max_chars": MAX_CHARS,
                "explain_limits": EXPLAIN_LIMITS,
                "labels": LABELS,
                "models": registry.list_models(),
                "fake_mode": registry.fake_mode,
            }
        )

    def _parse_text_and_model():
        data = request.get_json(silent=True)
        if not isinstance(data, dict) or "text" not in data or "model" not in data:
            return None, None, error_response(400, "BAD_REQUEST", "Gagal memproses. Coba lagi.")

        text = data["text"]
        model_id = data["model"]
        if not isinstance(text, str) or not isinstance(model_id, str):
            return None, None, error_response(400, "BAD_REQUEST", "Gagal memproses. Coba lagi.")

        text = text.strip()
        if not text:
            return None, None, error_response(400, "EMPTY_TEXT", "Teks tidak boleh kosong.")
        if len(text) > MAX_CHARS:
            return None, None, error_response(400, "TEXT_TOO_LONG", f"Teks terlalu panjang (maks {MAX_CHARS} karakter).")
        if model_id not in ("indobert", "bilstm"):
            return None, None, error_response(400, "BAD_MODEL", "Model tidak dikenal.")

        return (text, model_id, data), None, None

    @app.post("/api/predict")
    def predict():
        parsed, _, err = _parse_text_and_model()
        if err:
            return err
        text, model_id, _ = parsed
        try:
            app.logger.info("predict model=%s len=%d", model_id, len(text))
            return jsonify(registry.predict(text, model_id))
        except OutOfDomainError as exc:
            return error_response(422, "OUT_OF_DOMAIN", str(exc))
        except ModelNotReadyError as exc:
            return error_response(
                503,
                "MODEL_LOADING",
                "Memuat model...",
                {"retry_after_ms": exc.retry_after_ms},
            )
        except Exception:
            app.logger.exception("Unexpected error in /api/predict")
            return error_response(500, "INTERNAL", "Gagal memproses. Coba lagi.")

    @app.post("/api/explain")
    def explain():
        parsed, _, err = _parse_text_and_model()
        if err:
            return err
        text, model_id, data = parsed
        max_words = data.get("max_words", EXPLAIN_LIMITS["lengkap"])
        if max_words not in (EXPLAIN_LIMITS["cepat"], EXPLAIN_LIMITS["lengkap"]):
            return error_response(400, "BAD_REQUEST", "Gagal memproses. Coba lagi.")

        try:
            app.logger.info("explain model=%s len=%d max_words=%d", model_id, len(text), max_words)
            return jsonify(registry.explain(text, model_id, max_words=max_words))
        except OutOfDomainError as exc:
            return error_response(422, "OUT_OF_DOMAIN", str(exc))
        except ModelNotReadyError as exc:
            return error_response(
                503,
                "MODEL_LOADING",
                "Memuat model...",
                {"retry_after_ms": exc.retry_after_ms},
            )
        except Exception:
            app.logger.exception("Unexpected error in /api/explain")
            return error_response(500, "INTERNAL", "Gagal memproses. Coba lagi.")

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    host = os.environ.get("HOST", "127.0.0.1")
    app.run(host=host, port=port)

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="127.0.0.1", port=port, threaded=True)
