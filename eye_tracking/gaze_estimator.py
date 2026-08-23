"""
Module 1: Eye Tracking System.

Uses MediaPipe FaceMesh (with iris refinement) to detect the eyes in each
webcam frame and turn the raw landmarks into a compact feature vector that
describes *where within the eye socket the iris is pointing*. This feature
vector is what gets fed into the screen-space calibration model in
`calibration.py` to ultimately answer "where on screen is the user looking?".

We deliberately do NOT try to solve full 3D gaze estimation. A calibrated
2D regression on iris-position ratios is the standard, well-documented
approach for consumer-webcam eye tracking (see Kuric et al. 2025 in the
project's literature survey) and is accurate enough to tell which paragraph
a reader is looking at, which is all this system needs.
"""

from dataclasses import dataclass
from typing import Optional

import numpy as np
import mediapipe as mp

# --- MediaPipe FaceMesh landmark indices we care about ---
LEFT_EYE_OUTER, LEFT_EYE_INNER = 33, 133
LEFT_EYE_TOP, LEFT_EYE_BOTTOM = 159, 145
LEFT_IRIS_CENTER = 468

RIGHT_EYE_INNER, RIGHT_EYE_OUTER = 362, 263
RIGHT_EYE_TOP, RIGHT_EYE_BOTTOM = 386, 374
RIGHT_IRIS_CENTER = 473

# A couple of stable landmarks used to normalize for head movement/distance.
LEFT_FACE_EDGE = 234
RIGHT_FACE_EDGE = 454
NOSE_TIP = 1

FEATURE_DIM = 6


@dataclass
class GazeFeatures:
    """Normalized per-frame gaze feature vector plus raw eye landmarks
    (useful for drawing debug overlays)."""

    vector: np.ndarray  # shape (FEATURE_DIM,)
    left_iris_px: tuple
    right_iris_px: tuple
    face_box_px: tuple  # (x_min, y_min, x_max, y_max) for debug drawing


class GazeEstimator:
    """Wraps MediaPipe FaceMesh and converts frames into gaze feature vectors."""

    def __init__(self, max_num_faces: int = 1, min_detection_confidence: float = 0.5):
        self._mesh = mp.solutions.face_mesh.FaceMesh(
            static_image_mode=False,
            max_num_faces=max_num_faces,
            refine_landmarks=True,  # required to get iris landmarks (468-477)
            min_detection_confidence=min_detection_confidence,
            min_tracking_confidence=min_detection_confidence,
        )

    def close(self):
        self._mesh.close()

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.close()

    def extract(self, frame_bgr: np.ndarray) -> Optional[GazeFeatures]:
        """Run face-mesh on a BGR frame and return gaze features, or None
        if no face/eyes were confidently detected."""
        h, w = frame_bgr.shape[:2]
        rgb = frame_bgr[:, :, ::-1]
        results = self._mesh.process(rgb)
        if not results.multi_face_landmarks:
            return None

        lm = results.multi_face_landmarks[0].landmark

        def pt(idx):
            return np.array([lm[idx].x * w, lm[idx].y * h])

        left_outer, left_inner = pt(LEFT_EYE_OUTER), pt(LEFT_EYE_INNER)
        left_top, left_bottom = pt(LEFT_EYE_TOP), pt(LEFT_EYE_BOTTOM)
        left_iris = pt(LEFT_IRIS_CENTER)

        right_inner, right_outer = pt(RIGHT_EYE_INNER), pt(RIGHT_EYE_OUTER)
        right_top, right_bottom = pt(RIGHT_EYE_TOP), pt(RIGHT_EYE_BOTTOM)
        right_iris = pt(RIGHT_IRIS_CENTER)

        face_left, face_right = pt(LEFT_FACE_EDGE), pt(RIGHT_FACE_EDGE)
        nose = pt(NOSE_TIP)

        def ratio(iris, corner_a, corner_b, top, bottom):
            width = np.linalg.norm(corner_b - corner_a) or 1e-6
            height = np.linalg.norm(bottom - top) or 1e-6
            h_ratio = np.dot(iris - corner_a, (corner_b - corner_a) / width) / width
            v_ratio = np.dot(iris - top, (bottom - top) / height) / height
            return h_ratio, v_ratio

        lh, lv = ratio(left_iris, left_outer, left_inner, left_top, left_bottom)
        rh, rv = ratio(right_iris, right_inner, right_outer, right_top, right_bottom)

        # Head-pose proxy: where the nose sits between the two face edges,
        # and interocular distance (normalizes for how close the face is).
        face_width = np.linalg.norm(face_right - face_left) or 1e-6
        head_yaw_proxy = (nose[0] - face_left[0]) / face_width
        interocular = np.linalg.norm(right_iris - left_iris) / face_width

        vector = np.array([lh, lv, rh, rv, head_yaw_proxy, interocular], dtype=np.float64)

        x_min = int(min(face_left[0], face_right[0], left_outer[0], right_outer[0]))
        x_max = int(max(face_left[0], face_right[0], left_outer[0], right_outer[0]))
        y_min = int(min(left_top[1], right_top[1]) - 40)
        y_max = int(max(left_bottom[1], right_bottom[1]) + 60)

        return GazeFeatures(
            vector=vector,
            left_iris_px=(int(left_iris[0]), int(left_iris[1])),
            right_iris_px=(int(right_iris[0]), int(right_iris[1])),
            face_box_px=(x_min, y_min, x_max, y_max),
        )
