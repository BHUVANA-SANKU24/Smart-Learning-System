"""
Module 3 (part A): Content loading + paragraph extraction.

Renders PDF pages to images for display, and extracts paragraph-level text
blocks with pixel bounding boxes (in the *same* coordinate space as the
rendered image) so that later a gaze point on screen can be mapped straight
to "the reader is looking at paragraph #N".
"""

from dataclasses import dataclass
from typing import List

import numpy as np
import pymupdf as fitz
from PIL import Image


@dataclass
class Paragraph:
    index: int
    page_number: int
    text: str
    bbox: tuple  # (x0, y0, x1, y1) in rendered-image pixel coordinates

    def contains(self, x: float, y: float) -> bool:
        x0, y0, x1, y1 = self.bbox
        return x0 <= x <= x1 and y0 <= y <= y1

    def distance_to(self, x: float, y: float) -> float:
        """0 if point is inside the box, else distance to nearest edge."""
        x0, y0, x1, y1 = self.bbox
        dx = max(x0 - x, 0, x - x1)
        dy = max(y0 - y, 0, y - y1)
        return (dx**2 + dy**2) ** 0.5


class PDFDocument:
    """Loads a PDF and exposes rendered pages + paragraph bounding boxes."""

    MIN_BLOCK_CHARS = 15  # ignore tiny fragments (page numbers, headers)

    def __init__(self, path: str, zoom: float = 2.0):
        self.path = path
        self.zoom = zoom
        self._doc = fitz.open(path)
        self.page_count = self._doc.page_count
        self._paragraph_cache = {}

    def close(self):
        self._doc.close()

    def page_size_pts(self, page_number: int) -> tuple:
        """Unscaled (width, height) of a page in PDF points."""
        rect = self._doc[page_number].rect
        return rect.width, rect.height

    def set_zoom(self, zoom: float):
        self.zoom = zoom
        self._paragraph_cache.clear()

    def render_page(self, page_number: int) -> np.ndarray:
        """Returns an RGB numpy array of the rendered page at self.zoom."""
        page = self._doc[page_number]
        mat = fitz.Matrix(self.zoom, self.zoom)
        pix = page.get_pixmap(matrix=mat, alpha=False)
        img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        return np.array(img)

    def get_paragraphs(self, page_number: int) -> List[Paragraph]:
        if page_number in self._paragraph_cache:
            return self._paragraph_cache[page_number]
        page = self._doc[page_number]
        blocks = page.get_text("blocks")  # (x0,y0,x1,y1,text,block_no,block_type)
        paragraphs = []
        idx = 0
        for b in blocks:
            x0, y0, x1, y1, text, *_ = b
            text = text.strip()
            if len(text) < self.MIN_BLOCK_CHARS:
                continue
            scaled_bbox = (x0 * self.zoom, y0 * self.zoom, x1 * self.zoom, y1 * self.zoom)
            paragraphs.append(
                Paragraph(index=idx, page_number=page_number, text=text, bbox=scaled_bbox)
            )
            idx += 1
        self._paragraph_cache[page_number] = paragraphs
        return paragraphs

    def paragraph_at(self, page_number: int, x: float, y: float, tolerance: float = 25.0):
        """Find the paragraph under (x, y), or the nearest one within
        `tolerance` pixels if the gaze lands in the gap between blocks."""
        best, best_dist = None, float("inf")
        for para in self.get_paragraphs(page_number):
            if para.contains(x, y):
                return para
            d = para.distance_to(x, y)
            if d < best_dist:
                best, best_dist = para, d
        if best_dist <= tolerance:
            return best
        return None
