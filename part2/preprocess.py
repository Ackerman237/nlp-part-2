from functools import lru_cache
import html
import os
import re

NEGASI_PENTING = {"tidak", "bukan", "belum", "jangan", "kurang", "tanpa"}

_LOCAL_NLTK_DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache", "nltk_data")


def _ensure_nltk_path(nltk_mod):
    if os.path.isdir(_LOCAL_NLTK_DATA) and _LOCAL_NLTK_DATA not in nltk_mod.data.path:
        nltk_mod.data.path.insert(0, _LOCAL_NLTK_DATA)

_URL_RE = re.compile(r"https?://\S+|www\.\S+")
_EMAIL_RE = re.compile(r"\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b")
_MENTION_AT_RE = re.compile(r"@\w+")
_HASHTAG_RE = re.compile(r"#(\w+)")
_DIGIT_RE = re.compile(r"\d+")
_NON_ALPHA_RE = re.compile(r"[^a-z\s]")
_SPACE_RE = re.compile(r"\s+")
_BRACKET_MENTION_RE = re.compile(r"\[mention\]", re.IGNORECASE)

_STOPWORDS_ID = None
_STEMMER = None


def _get_stopwords():
    global _STOPWORDS_ID
    if _STOPWORDS_ID is None:
        import nltk
        from nltk.corpus import stopwords

        _ensure_nltk_path(nltk)
        try:
            words = stopwords.words("indonesian")
        except LookupError:
            nltk.download("stopwords", quiet=True)
            words = stopwords.words("indonesian")
        _STOPWORDS_ID = set(words) - NEGASI_PENTING
    return _STOPWORDS_ID


def _get_stemmer():
    global _STEMMER
    if _STEMMER is None:
        from Sastrawi.Stemmer.StemmerFactory import StemmerFactory

        _STEMMER = StemmerFactory().create_stemmer()
    return _STEMMER


@lru_cache(maxsize=20000)
def _stem_word(token):
    return _get_stemmer().stem(token)


def _tokenize_alpha(text):
    try:
        import nltk
        from nltk.tokenize import word_tokenize

        _ensure_nltk_path(nltk)
        try:
            return word_tokenize(text, preserve_line=True)
        except LookupError:
            nltk.download("punkt", quiet=True)
            nltk.download("punkt_tab", quiet=True)
            return word_tokenize(text, preserve_line=True)
    except ImportError:
        return text.split()


def for_bilstm(text):
    """Exact Part 1 preprocessing pipeline for Bi-LSTM and SVM baseline."""
    if text is None:
        return {"tokens": [], "clean_text": ""}

    teks_clean = html.unescape(str(text)).lower()
    teks_clean = _URL_RE.sub(" ", teks_clean)
    teks_clean = _EMAIL_RE.sub(" ", teks_clean)
    teks_clean = _MENTION_AT_RE.sub(" ", teks_clean)
    teks_clean = _HASHTAG_RE.sub(r"\1", teks_clean)
    teks_clean = _DIGIT_RE.sub(" ", teks_clean)
    teks_clean = _NON_ALPHA_RE.sub(" ", teks_clean)
    teks_clean = _SPACE_RE.sub(" ", teks_clean).strip()

    if not teks_clean:
        return {"tokens": [], "clean_text": ""}

    stopwords_id = _get_stopwords()
    tokens_raw = _tokenize_alpha(teks_clean)
    tokens_filtered = [tok for tok in tokens_raw if tok.isalpha() and tok not in stopwords_id]
    tokens_stemmed = [_stem_word(tok) for tok in tokens_filtered]
    return {
        "tokens": tokens_stemmed,
        "clean_text": " ".join(tokens_stemmed),
    }


def for_indobert(text):
    """Minimal preprocessing for IndoBERT: normalize spaces and [MENTION] -> pengguna."""
    if text is None:
        return ""
    cleaned = _BRACKET_MENTION_RE.sub("pengguna", str(text))
    return _SPACE_RE.sub(" ", cleaned).strip()
