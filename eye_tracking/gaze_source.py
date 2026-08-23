"""
Ties the webcam + MediaPipe (gaze_estimator.py) + calibration regression
(calibration.py) together into one continuously-running background thread
that always exposes "where is the user looking right now, in screen
pixels" via `get_point()`.

Also provides `MouseGazeSource`, a drop-in replacement that reports the
mouse cursor position instead of real gaze. This exists so every other
module (content mapping, pause detection, assistance) can be developed,
demoed, and unit-tested on a machine without a webcam, or when a grader
wants a deterministic way to "look at" a paragraph on demand.
"""

import threading
import time
from abc import ABC, abstractmethod
from collections import deque
from typing import Optional, Tuple

import cv2

import config
from eye_tracking.calibration import GazeMapper
from eye_tracking.gaze_estimator import GazeEstimator


class GazeSource(ABC):
    @abstractmethod
    def start(self):
        ...

    @abstractmethod
    def stop(self):
        ...

    @abstractmethod
    def get_point(self) -> Optional[Tuple[float, float]]:
        """Latest gaze point in screen pixel coordinates, or None."""


class MouseGazeSource(GazeSource):
    """Uses the OS mouse cursor as a stand-in for gaze. No calibration,
    no webcam - useful for development, demos, and testing."""

    def __init__(self, tk_root):
        self._root = tk_root

    def start(self):
        pass

    def stop(self):
        pass

    def get_point(self) -> Optional[Tuple[float, float]]:
        try:
            return float(self._root.winfo_pointerx()), float(self._root.winfo_pointery())
        except Exception:
            return None


class WebcamGazeSource(GazeSource):
    """Real webcam-based gaze tracking. Requires `calibrate()` (see
    ui/calibration_ui.py) to have produced a fitted GazeMapper before
    `get_point()` will return anything other than None.
    """

    def __init__(self, camera_index: int = config.CAMERA_INDEX):
        self.camera_index = camera_index
        self.mapper: Optional[GazeMapper] = None
        self._estimator = GazeEstimator()
        self._cap: Optional[cv2.VideoCapture] = None
        self._thread: Optional[threading.Thread] = None
        self._running = False
        self._lock = threading.Lock()
        self._latest_features = None  # GazeFeatures | None
        self._latest_frame = None  # for debug preview
        self._smoothing = deque(maxlen=config.GAZE_SMOOTHING_WINDOW)

    def start(self):
        self._cap = cv2.VideoCapture(self.camera_index)
        self._cap.set(cv2.CAP_PROP_FRAME_WIDTH, config.FRAME_WIDTH)
        self._cap.set(cv2.CAP_PROP_FRAME_HEIGHT, config.FRAME_HEIGHT)
        if not self._cap.isOpened():
            raise RuntimeError(
                f"Could not open camera index {self.camera_index}. "
                "Run with --mouse to use mouse-as-gaze fallback instead."
            )
        self._running = True
        self._thread = threading.Thread(target=self._loop, daemon=True)
        self._thread.start()

    def stop(self):
        self._running = False
        if self._thread:
            self._thread.join(timeout=1.0)
        if self._cap:
            self._cap.release()
        self._estimator.close()

    def _loop(self):
        while self._running:
            ok, frame = self._cap.read()
            if not ok:
                time.sleep(0.02)
                continue
            frame = cv2.flip(frame, 1)  # mirror, feels natural to the user
            features = self._estimator.extract(frame)
            with self._lock:
                self._latest_features = features
                self._latest_frame = frame

    def get_latest_frame(self):
        with self._lock:
            return None if self._latest_frame is None else self._latest_frame.copy()

    def get_latest_features(self):
        with self._lock:
            return self._latest_features

    def get_point(self) -> Optional[Tuple[float, float]]:
        if self.mapper is None or not self.mapper.fitted:
            return None
        features = self.get_latest_features()
        if features is None:
            return None
        x, y = self.mapper.predict(features.vector)
        self._smoothing.append((x, y))
        sx = sum(p[0] for p in self._smoothing) / len(self._smoothing)
        sy = sum(p[1] for p in self._smoothing) / len(self._smoothing)
        return sx, sy
