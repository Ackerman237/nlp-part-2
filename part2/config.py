import os

THRESHOLD = 0.60
MAX_CHARS = 1000
MAX_BODY_BYTES = 8192
EXPLAIN_LIMITS = {"cepat": 20, "lengkap": 40}
CACHE_SIZE = 256

LABELS = [
    "Infrastruktur",
    "Kesehatan",
    "Pelayanan Administrasi",
    "Pendidikan",
    "Transportasi Publik",
]

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")
