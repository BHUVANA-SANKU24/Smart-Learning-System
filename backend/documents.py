"""
Document ingestion for the web frontend.

Unlike the desktop app (which renders PDF pages to images and computes
pixel bounding boxes), the web app extracts *plain paragraph text* per
page and lets the browser lay it out as normal DOM elements. Gaze-to-
paragraph mapping then becomes a trivial `document.elementFromPoint()`
call in the browser instead of pixel-box math - simpler and naturally
responsive to window resizing.

Supports PDF, TXT, and DOCX ("a document ... or a file", per the brief).
"""

import io
import re
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional

import pymupdf as fitz
from docx import Document as DocxDocument

import config

UPLOAD_DIR = Path(config.DATA_DIR) / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MIN_PARAGRAPH_CHARS = 15
SUPPORTED_EXTENSIONS = {".pdf", ".txt", ".docx"}


@dataclass
class ParsedDocument:
    doc_id: str
    filename: str
    stored_path: Path
    pages: List[List[str]] = field(default_factory=list)  # pages[page_number] = [paragraph_text, ...]

    def to_json(self) -> dict:
        return {
            "doc_id": self.doc_id,
            "filename": self.filename,
            "page_count": len(self.pages),
            "pages": [
                {
                    "page_number": i,
                    "paragraphs": [
                        {"index": j, "text": text} for j, text in enumerate(page)
                    ],
                }
                for i, page in enumerate(self.pages)
            ],
        }

    def paragraph_text(self, page_number: int, paragraph_index: int) -> Optional[str]:
        if 0 <= page_number < len(self.pages):
            page = self.pages[page_number]
            if 0 <= paragraph_index < len(page):
                return page[paragraph_index]
        return None


class DocumentStore:
    """In-memory registry of parsed documents for this server process.

    Fine for a Phase-1 single-user demo; swap for a real DB-backed store
    if this needs to survive server restarts or serve multiple workers.
    """

    def __init__(self):
        self._docs: Dict[str, ParsedDocument] = {}

    def add(self, doc: ParsedDocument):
        self._docs[doc.doc_id] = doc

    def get(self, doc_id: str) -> Optional[ParsedDocument]:
        return self._docs.get(doc_id)

    def list_all(self) -> List[ParsedDocument]:
        return list(self._docs.values())


def _split_plain_text(text: str) -> List[str]:
    blocks = re.split(r"\n\s*\n", text)
    return [b.strip().replace("\n", " ") for b in blocks if len(b.strip()) >= MIN_PARAGRAPH_CHARS]


def _parse_pdf(path: Path) -> List[List[str]]:
    pages = []
    with fitz.open(path) as doc:
        for page in doc:
            blocks = page.get_text("blocks")
            texts = []
            for b in blocks:
                text = b[4].strip()
                if len(text) >= MIN_PARAGRAPH_CHARS:
                    texts.append(" ".join(text.split()))
            pages.append(texts)
    return pages


def _parse_docx(path: Path) -> List[List[str]]:
    doc = DocxDocument(str(path))
    paragraphs = [p.text.strip() for p in doc.paragraphs if len(p.text.strip()) >= MIN_PARAGRAPH_CHARS]
    return [paragraphs] if paragraphs else [[]]


def _parse_txt(path: Path) -> List[List[str]]:
    text = path.read_text(errors="ignore")
    paragraphs = _split_plain_text(text)
    return [paragraphs] if paragraphs else [[]]


def parse_document(filename: str, content: bytes) -> ParsedDocument:
    ext = Path(filename).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(f"Unsupported file type '{ext}'. Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}")

    doc_id = uuid.uuid4().hex[:12]
    stored_path = UPLOAD_DIR / f"{doc_id}{ext}"
    stored_path.write_bytes(content)

    if ext == ".pdf":
        pages = _parse_pdf(stored_path)
    elif ext == ".docx":
        pages = _parse_docx(stored_path)
    else:
        pages = _parse_txt(stored_path)

    pages = [p for p in pages if p] or [[]]
    return ParsedDocument(doc_id=doc_id, filename=filename, stored_path=stored_path, pages=pages)
