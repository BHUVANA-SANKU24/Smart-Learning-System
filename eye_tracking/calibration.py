"""
Screen calibration: learns a mapping from raw gaze feature vectors
(see gaze_estimator.py) to actual screen pixel coordinates.

Consumer webcams have no depth/geometry information, so we can't compute
gaze-to-screen analytically. Instead we do what every practical webcam eye
tracker does (WebGazer, GazeRecorder, etc.): show the user a grid of known
points, record the feature vector while they look at each one, and fit a
regression from features -> screen (x, y). A 2nd-degree polynomial least
squares fit is enough to absorb the mild non-linearity of iris-ratio vs.
screen position.
"""

import json
import pickle
from dataclasses import dataclass, field
from typing import List, Tuple

import numpy as np

from eye_tracking.gaze_estimator import FEATURE_DIM


def _poly_features(vec: np.ndarray) -> np.ndarray:
    """Expand a raw feature vector with squared + pairwise terms so the
    regression can fit mild non-linearities. Returns a 1D array."""
    squares = vec**2
    # cross terms between the 4 eye-ratio components only (keep it small)
    cross = np.array(
        [vec[0] * vec[1], vec[2] * vec[3], vec[0] * vec[2], vec[1] * vec[3]]
    )
    return np.concatenate([[1.0], vec, squares, cross])


@dataclass
class CalibrationSample:
    features: np.ndarray
    screen_x: float
    screen_y: float


@dataclass
class GazeMapper:
    """Fitted regression mapping gaze features -> screen pixel coords."""

    weights_x: np.ndarray = field(default_factory=lambda: np.zeros(1))
    weights_y: np.ndarray = field(default_factory=lambda: np.zeros(1))
    screen_w: int = 1920
    screen_h: int = 1080
    fitted: bool = False

    def fit(self, samples: List[CalibrationSample]):
        if len(samples) < 6:
            raise ValueError("Need at least 6 calibration samples to fit a mapper")
        X = np.stack([_poly_features(s.features) for s in samples])
        ys_x = np.array([s.screen_x for s in samples])
        ys_y = np.array([s.screen_y for s in samples])
        self.weights_x, *_ = np.linalg.lstsq(X, ys_x, rcond=None)
        self.weights_y, *_ = np.linalg.lstsq(X, ys_y, rcond=None)
        self.fitted = True

    def predict(self, features: np.ndarray) -> Tuple[float, float]:
        if not self.fitted:
            raise RuntimeError("GazeMapper has not been calibrated yet")
        f = _poly_features(features)
        x = float(np.dot(f, self.weights_x))
        y = float(np.dot(f, self.weights_y))
        x = min(max(x, 0), self.screen_w)
        y = min(max(y, 0), self.screen_h)
        return x, y

    def save(self, path: str):
        with open(path, "wb") as fh:
            pickle.dump(self, fh)

    @staticmethod
    def load(path: str) -> "GazeMapper":
        with open(path, "rb") as fh:
            return pickle.load(fh)


def calibration_grid_points(screen_w: int, screen_h: int, grid=(3, 3)) -> List[Tuple[int, int]]:
    """9-point (or NxM) grid of screen coordinates, inset from the edges
    so points aren't literally at the screen border (hard to fixate on)."""
    cols, rows = grid
    margin_x, margin_y = screen_w * 0.08, screen_h * 0.08
    xs = np.linspace(margin_x, screen_w - margin_x, cols)
    ys = np.linspace(margin_y, screen_h - margin_y, rows)
    points = [(int(x), int(y)) for y in ys for x in xs]
    return points
