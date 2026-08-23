"""Shared NLP setup: tokenization with a graceful fallback if NLTK's data
files aren't downloaded yet (first run needs internet once to fetch them)."""

import re
import string

_NLTK_READY = False
_STOPWORDS = set()

_FALLBACK_STOPWORDS = {
    "the", "a", "an", "and", "or", "but", "if", "of", "to", "in", "on", "for",
    "with", "as", "is", "are", "was", "were", "be", "been", "being", "it",
    "this", "that", "these", "those", "at", "by", "from", "so", "such",
    "into", "than", "then", "there", "their", "its", "his", "her", "they",
    "we", "you", "he", "she", "i", "not", "no", "do", "does", "did", "can",
    "could", "should", "would", "will", "shall", "may", "might", "must",
    "about", "also", "which", "who", "whom", "when", "where", "why", "how",
    "all", "each", "more", "most", "other", "some", "any", "own", "same",
    "s", "t", "just", "over", "under", "again", "further", "once",
}


def _try_setup_nltk():
    global _NLTK_READY, _STOPWORDS
    try:
        import nltk
        from nltk.corpus import stopwords

        for pkg in ("punkt", "punkt_tab", "stopwords", "wordnet", "omw-1.4"):
            try:
                nltk.data.find(
                    f"tokenizers/{pkg}" if "punkt" in pkg else f"corpora/{pkg}"
                )
            except LookupError:
                nltk.download(pkg, quiet=True)

        _STOPWORDS = set(stopwords.words("english"))
        _NLTK_READY = True
    except Exception:
        _STOPWORDS = _FALLBACK_STOPWORDS
        _NLTK_READY = False


_try_setup_nltk()

_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9])")
_WORD_RE = re.compile(r"[A-Za-z']+")


def split_sentences(text: str):
    text = " ".join(text.split())
    if _NLTK_READY:
        try:
            from nltk.tokenize import sent_tokenize

            return [s.strip() for s in sent_tokenize(text) if s.strip()]
        except Exception:
            pass
    parts = _SENTENCE_SPLIT_RE.split(text)
    return [p.strip() for p in parts if p.strip()]


def tokenize_words(text: str):
    return [w.lower() for w in _WORD_RE.findall(text)]


def is_stopword(word: str) -> bool:
    return word.lower() in _STOPWORDS or word.lower() in string.punctuation
