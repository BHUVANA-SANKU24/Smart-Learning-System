"""
Module 2: Pause / Fixation Detection.

Consumes a live stream of (timestamp, screen_x, screen_y, paragraph_key)
samples and turns raw, jittery gaze points into:

  1. Fixations   - short bursts where gaze stayed roughly still
  2. Dwell time   - accumulated fixation time spent on each paragraph
  3. Revisits     - how many separate times the reader has come back to a
                    paragraph after looking elsewhere
  4. Regressions  - fixations that jump backward to an earlier paragraph
                    than the furthest one reached (a classic re-reading /
                    confusion signal in reading-comprehension research)

When a paragraph's dwell time, revisit count, or regression ratio crosses
the configured threshold, a `StruggleEvent` is emitted (once, then subject
to a cooldown) so the assistance layer can react.
"""

import time
from dataclasses import dataclass, field
from typing import Dict, Optional, Tuple

import config

ParagraphKey = Tuple[int, int]  # (page_number, paragraph_index)


@dataclass
class ParagraphStats:
    dwell_ms: float = 0.0
    fixation_count: int = 0
    visit_count: int = 0  # number of distinct times the reader entered this paragraph
    regression_hits: int = 0
    first_seen_ts: Optional[float] = None
    last_seen_ts: Optional[float] = None
    last_assisted_ts: Optional[float] = None


@dataclass
class StruggleEvent:
    key: ParagraphKey
    reason: str  # "dwell" | "revisit" | "regression"
    dwell_ms: float
    visit_count: int


class FixationTracker:
    def __init__(self):
        self._stats: Dict[ParagraphKey, ParagraphStats] = {}
        self._max_index_reached: Dict[int, int] = {}  # page_number -> furthest paragraph index

        # current in-progress fixation candidate
        self._fix_anchor: Optional[Tuple[float, float]] = None
        self._fix_start_ts: Optional[float] = None
        self._fix_last_ts: Optional[float] = None

        self._current_key: Optional[ParagraphKey] = None

    def reset(self):
        self.__init__()

    def feed(self, timestamp_ms: float, x: float, y: float, key: Optional[ParagraphKey]) -> Optional[StruggleEvent]:
        """Call once per processed gaze sample. Returns a StruggleEvent if
        a threshold was just crossed, else None."""
        self._update_fixation_buffer(timestamp_ms, x, y, key)

        if key is None:
            self._current_key = None
            return None

        if key != self._current_key:
            self._on_paragraph_enter(key, timestamp_ms)
            self._current_key = key

        return self._maybe_emit_struggle(key, timestamp_ms)

    # -- internals -----------------------------------------------------

    def _update_fixation_buffer(self, ts, x, y, key):
        """Accumulate dwell time only while the gaze is *fixating*
        (stationary within FIXATION_RADIUS_PX), not while it's saccading
        between words - this filters out fast scanning motion."""
        if self._fix_anchor is None:
            self._fix_anchor = (x, y)
            self._fix_start_ts = ts
            self._fix_last_ts = ts
            return

        ax, ay = self._fix_anchor
        dist = ((x - ax) ** 2 + (y - ay) ** 2) ** 0.5

        if dist <= config.FIXATION_RADIUS_PX:
            duration = ts - self._fix_start_ts
            gap = ts - self._fix_last_ts
            self._fix_last_ts = ts
            if duration >= config.FIXATION_MIN_MS and key is not None and gap < 500:
                stats = self._stats.setdefault(key, ParagraphStats())
                stats.dwell_ms += max(gap, 0)
                stats.last_seen_ts = ts
                if stats.first_seen_ts is None:
                    stats.first_seen_ts = ts
        else:
            # saccade: gaze moved far enough to start a new fixation candidate
            self._fix_anchor = (x, y)
            self._fix_start_ts = ts
            self._fix_last_ts = ts

    def _on_paragraph_enter(self, key: ParagraphKey, ts: float):
        page, para_idx = key
        stats = self._stats.setdefault(key, ParagraphStats())
        stats.visit_count += 1
        stats.fixation_count += 1

        max_idx = self._max_index_reached.get(page, -1)
        if para_idx < max_idx:
            stats.regression_hits += 1
        else:
            self._max_index_reached[page] = para_idx

    def _maybe_emit_struggle(self, key: ParagraphKey, ts: float) -> Optional[StruggleEvent]:
        stats = self._stats[key]

        if stats.last_assisted_ts is not None:
            if (ts - stats.last_assisted_ts) < config.ASSISTANCE_COOLDOWN_MS:
                return None

        reason = None
        if stats.dwell_ms >= config.STRUGGLE_DWELL_MS:
            reason = "dwell"
        elif stats.visit_count >= config.STRUGGLE_REVISIT_COUNT:
            reason = "revisit"
        elif stats.fixation_count >= 4 and (
            stats.regression_hits / max(stats.fixation_count, 1)
        ) >= config.STRUGGLE_REGRESSION_RATIO:
            reason = "regression"

        if reason is None:
            return None

        stats.last_assisted_ts = ts
        return StruggleEvent(
            key=key, reason=reason, dwell_ms=stats.dwell_ms, visit_count=stats.visit_count
        )

    def get_stats(self, key: ParagraphKey) -> Optional[ParagraphStats]:
        return self._stats.get(key)

    def all_stats(self) -> Dict[ParagraphKey, ParagraphStats]:
        return dict(self._stats)


def now_ms() -> float:
    return time.time() * 1000.0
