"""Central configuration and tunable thresholds for the Smart Learning System."""

import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
DB_PATH = os.path.join(DATA_DIR, "sessions.db")

os.makedirs(DATA_DIR, exist_ok=True)

# --- Camera ---
CAMERA_INDEX = 0
FRAME_WIDTH = 640
FRAME_HEIGHT = 480

# --- Calibration ---
CALIBRATION_POINTS_GRID = (3, 3)  # 3x3 = 9-point calibration
CALIBRATION_SAMPLES_PER_POINT = 25
CALIBRATION_DISCARD_FIRST_N = 8  # let gaze settle before sampling

# --- Fixation / struggle detection ---
# A "fixation" = gaze stays within FIXATION_RADIUS_PX for FIXATION_MIN_MS
FIXATION_RADIUS_PX = 45
FIXATION_MIN_MS = 150

# A paragraph is "struggled on" if total dwell time exceeds this,
# or it is revisited (re-fixated after leaving) at least this many times.
STRUGGLE_DWELL_MS = 6000
STRUGGLE_REVISIT_COUNT = 3
STRUGGLE_REGRESSION_RATIO = 0.35  # fraction of fixations that jump backward (re-reading)

# Cooldown before the same paragraph can trigger assistance again
ASSISTANCE_COOLDOWN_MS = 20000

# --- Gaze smoothing ---
GAZE_SMOOTHING_WINDOW = 5  # moving-average window over raw gaze samples

# --- NLP assistance ---
SUMMARY_SENTENCE_COUNT = 3
KEYWORD_COUNT = 5

# --- YouTube ---
YOUTUBE_API_KEY = os.environ.get("YOUTUBE_API_KEY", "")  # optional; falls back to search links
YOUTUBE_RESULTS_PER_QUERY = 3
