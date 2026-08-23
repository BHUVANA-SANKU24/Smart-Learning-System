"""Key-term definitions via WordNet (offline dictionary bundled with NLTK).

Falls back to a "no definition available" placeholder if the WordNet
corpus isn't downloaded (e.g. first run without internet access) - the
rest of the assistance panel still works without this.
"""

from typing import Dict, List

try:
    from nltk.corpus import wordnet as _wordnet

    _wordnet.synsets("test")  # forces a load; raises if corpus missing
    _WORDNET_READY = True
except Exception:
    _WORDNET_READY = False


def define(term: str) -> str:
    if not _WORDNET_READY:
        return "Definition unavailable offline."
    synsets = _wordnet.synsets(term)
    if not synsets:
        return "No dictionary definition found."
    return synsets[0].definition()


def define_terms(terms: List[str]) -> Dict[str, str]:
    return {term: define(term) for term in terms}
