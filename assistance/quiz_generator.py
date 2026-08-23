"""
Module 6 (Phase 2, brought forward): Self-Paced Learning Questions.

Generates 1-3 quick fill-in-the-blank questions from a struggled-on
paragraph by blanking out its own key terms inside representative
sentences - a lightweight, deterministic alternative to an LLM-based quiz
generator, consistent with the rest of Phase 1's no-model-download
approach (see summarizer.py's module docstring for the same rationale).
"""

import re
from dataclasses import dataclass
from typing import List

from assistance.nlp_utils import split_sentences, tokenize_words
from assistance.summarizer import extract_keywords


@dataclass
class QuizQuestion:
    question: str
    answer: str


def _blank_out(sentence: str, term: str) -> str:
    pattern = re.compile(rf"\b{re.escape(term)}\b", re.IGNORECASE)
    return pattern.sub("_____", sentence, count=1)


def generate_quiz(text: str, n_questions: int = 2) -> List[QuizQuestion]:
    sentences = split_sentences(text)
    keywords = extract_keywords(text, n=8)

    questions: List[QuizQuestion] = []
    used_sentences = set()

    for term in keywords:
        if len(questions) >= n_questions:
            break
        for i, sentence in enumerate(sentences):
            if i in used_sentences:
                continue
            words = set(tokenize_words(sentence))
            if term in words and len(sentence) > len(term) + 10:
                questions.append(QuizQuestion(question=_blank_out(sentence, term), answer=term))
                used_sentences.add(i)
                break

    return questions
