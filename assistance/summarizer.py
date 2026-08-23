"""
Module 4: Smart Assistance - text understanding.

Produces, for a struggled-on paragraph:
  - an extractive summary (the most information-dense sentences)
  - a ranked list of key terms
  - a short "study note" combining both into a compact explanation

This uses a classic word-frequency scoring approach (Luhn's method), which
needs no model download and runs instantly on-device. It's a deliberate
choice for Phase 1: `generate_explanation()` is written as a single seam so
it can be swapped later for a transformer-based summarizer / LLM call
(see the project's Future Scope: "Real-time AI tutor") without touching
any other module.
"""

from collections import Counter
from dataclasses import dataclass
from typing import List

import config
from assistance.nlp_utils import is_stopword, split_sentences, tokenize_words


@dataclass
class Explanation:
    original_text: str
    summary: str
    key_terms: List[str]
    note: str


def _word_frequencies(text: str) -> Counter:
    words = [w for w in tokenize_words(text) if not is_stopword(w) and len(w) > 2]
    return Counter(words)


def extract_keywords(text: str, n: int = config.KEYWORD_COUNT) -> List[str]:
    freqs = _word_frequencies(text)
    return [w for w, _ in freqs.most_common(n)]


def summarize(text: str, n_sentences: int = config.SUMMARY_SENTENCE_COUNT) -> str:
    sentences = split_sentences(text)
    if len(sentences) <= n_sentences:
        return text.strip()

    freqs = _word_frequencies(text)
    if not freqs:
        return " ".join(sentences[:n_sentences])
    max_freq = max(freqs.values())
    norm_freqs = {w: f / max_freq for w, f in freqs.items()}

    scored = []
    for i, sent in enumerate(sentences):
        words = tokenize_words(sent)
        if not words:
            continue
        score = sum(norm_freqs.get(w, 0) for w in words) / len(words)
        # small bonus for earlier sentences (topic sentences carry more weight)
        score += 0.05 * (1.0 - i / max(len(sentences) - 1, 1))
        scored.append((score, i, sent))

    top = sorted(scored, key=lambda t: t[0], reverse=True)[:n_sentences]
    top_in_order = [s for _, _, s in sorted(top, key=lambda t: t[1])]
    return " ".join(top_in_order)


def generate_explanation(paragraph_text: str) -> Explanation:
    summary = summarize(paragraph_text)
    keywords = extract_keywords(paragraph_text)
    note = (
        f"In short: {summary}\n\n"
        f"Key terms to focus on: {', '.join(keywords) if keywords else 'n/a'}."
    )
    return Explanation(
        original_text=paragraph_text, summary=summary, key_terms=keywords, note=note
    )
