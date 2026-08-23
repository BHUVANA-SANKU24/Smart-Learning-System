# Smart Learning System Using Eye Tracking

Implementation of the project described in `MAJOR PROJECT_A2.pdf` /
`Review_A2.pdf`: a reading assistant that watches your eyes while you read,
detects when you're stuck on a paragraph, and instantly surfaces a
simplified summary, key-term definitions, related YouTube videos, and a
quick practice quiz.

```
Read -> Struggle (long dwell / re-reading) -> Detect -> Assist -> Learn
```

There are **two front ends** sharing the same Python core
(`assistance/`, `analytics/`, `config.py`):

- **Desktop app** (`ui/`, `main.py`) - Tkinter + MediaPipe webcam tracking, reads a local PDF.
- **Web app** (`backend/`, `static/`) - FastAPI backend + browser frontend using
  [WebGazer.js](https://webgazer.cs.brown.edu/) for in-browser webcam gaze tracking.
  Upload a PDF/DOCX/TXT from the browser instead of a fixed local file, and get
  a proper analytics dashboard, a manual "I'm stuck" button, text-to-speech, and
  auto-generated practice questions. **This is the recommended way to run the
  project** - see "Web app" below.

## What's implemented (maps to the Phase 1 + video-recommendation scope)

| Module | File | What it does |
|---|---|---|
| 1. Eye Tracking | `eye_tracking/gaze_estimator.py`, `gaze_source.py` | MediaPipe FaceMesh iris tracking over the webcam feed |
| Calibration | `eye_tracking/calibration.py`, `ui/calibration_ui.py` | 9-point calibration, regresses iris position -> screen pixels |
| 2. Pause Detection | `analysis/fixation_tracker.py` | Fixation detection, per-paragraph dwell time, revisit & regression (re-reading) counts |
| 3. Content Mapping | `reading/pdf_document.py` | Renders PDF pages, extracts paragraph bounding boxes, maps gaze point -> paragraph |
| 4. Smart Assistance | `assistance/summarizer.py`, `definitions.py` | Extractive summary, key terms, WordNet definitions |
| Video Recommendations | `assistance/video_recommender.py` | YouTube Data API (if key set) or a ready-to-click search link |
| Learning Analytics | `analytics/session_logger.py` | SQLite log of every struggle event, queryable session report |
| UI | `ui/reader_app.py` | Tkinter app: PDF viewer + live gaze cursor + assistance sidebar |

A **mouse-as-gaze fallback mode** (`--mouse`) is included so the whole
pipeline (paragraph mapping, pause detection, assistance) can be
demoed/tested on a machine without a webcam, or when calibration isn't
convenient (e.g. a grader watching a demo).

## Setup

Requires Python 3.10+ and a webcam (optional if using `--mouse`).

```bash
cd smart-learning-eye-tracker
python3 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

**macOS + Homebrew Python only:** Tkinter isn't bundled by default. If you
see `ModuleNotFoundError: No module named '_tkinter'`, run:
```bash
brew install python-tk@3.13   # match your Python's minor version
```

First run downloads a few small NLTK data packages (punkt, stopwords,
wordnet) automatically — needs internet once.

## Usage

```bash
# With a real webcam (will run a 9-point calibration screen on launch):
python main.py --pdf data/sample.pdf

# No webcam / quick demo - mouse cursor stands in for gaze:
python main.py --pdf data/sample.pdf --mouse
```

A sample multi-paragraph PDF is included at `data/sample.pdf`.

While reading:
- A red circle follows your gaze; a blue box outlines the paragraph you're
  currently on.
- If you dwell on a paragraph too long, revisit it repeatedly, or your gaze
  keeps jumping back to earlier text, it gets outlined in **orange** and the
  right-hand sidebar fills in with a summary, key terms + definitions, and
  clickable YouTube links.
- "Session Report" (top-right) lists every struggle event logged for this
  reading session.
- "Recalibrate" re-runs the calibration wizard if tracking feels off (e.g.
  after moving your head/webcam).

### Optional: real YouTube search results instead of a search link

Without an API key, "Related videos" gives you a working YouTube *search*
link for the concept. To get actual pre-fetched video titles + direct
watch links, set a [YouTube Data API v3](https://console.cloud.google.com/)
key:

```bash
export YOUTUBE_API_KEY="your-key-here"
```

## Architecture notes

- **Gaze -> screen mapping** is a calibrated 2nd-degree polynomial
  regression (`eye_tracking/calibration.py`) fit on 9 known points, per
  the same approach used by webcam eye trackers in the literature survey
  (Kuric et al. 2025). No dedicated eye-tracking hardware needed.
- **Struggle detection** (`analysis/fixation_tracker.py`) fires on any of:
  accumulated dwell time over a paragraph, repeated visits to the same
  paragraph, or a high ratio of backward ("regression") fixations —
  three independent, well-documented signals of reading difficulty.
- **Summarization** is extractive (word-frequency / Luhn-style scoring),
  chosen deliberately so Phase 1 runs instantly with no model download.
  `assistance/summarizer.generate_explanation()` is a single seam that can
  later be swapped for an LLM-based explainer (see Future Scope: "Real-time
  AI tutor") without touching any other module.

## Web app

```bash
source venv/bin/activate
uvicorn backend.app:app --reload --port 8000
```

Then open **http://127.0.0.1:8000** in your browser.

| Feature | File | Notes |
|---|---|---|
| Upload PDF / DOCX / TXT | `backend/documents.py` | Paragraphs extracted server-side, sent to the browser as JSON (no image rendering needed) |
| In-browser gaze tracking | `static/js/app.js` (loads WebGazer.js from its official host) | Click-based online calibration; falls back to mouse-as-gaze automatically if the camera/library is unavailable |
| Pause detection | `static/js/app.js` `FixationTracker` | Direct JS port of `analysis/fixation_tracker.py` - same dwell/revisit/regression logic |
| Assistance | `POST /api/assist` | Reuses `assistance/summarizer.py`, `definitions.py`, `video_recommender.py` unchanged |
| Practice quiz | `assistance/quiz_generator.py` | Auto-generated fill-in-the-blank questions from the struggled paragraph |
| Manual help | "I'm stuck" button per paragraph | Bypasses gaze detection entirely - a safety net if tracking is imprecise |
| Text-to-speech | Browser `SpeechSynthesis` API | Reads the summary (or any paragraph) aloud; toggle in Settings |
| Analytics dashboard | `GET /api/sessions/{id}/report`, dashboard screen | Struggle counts, dwell-time bar chart, full event log |
| Theme + sensitivity | Settings drawer (gear icon) | Light/dark toggle, adjustable dwell-time threshold |

Because gaze is a browser-side webcam feed, no server-side camera access is
needed - this also means it works the same whether you run the server
locally or deploy it, as long as each reader uses their own webcam.

## Testing without a webcam

Every module has been smoke-tested with synthetic input (fixed/simulated
gaze coordinates driving `FixationTracker`, direct calls into the
summarizer/definitions/video pipeline, and a full `ReaderApp` construction
in `--mouse` mode). Actually calibrating and tracking a *real* face requires
a physical webcam and a display, so please run `python main.py --pdf ... `
locally to validate that part end-to-end.

## Not yet built (Phase 2 scope, per the project plan)

The teacher/parent monitoring (non-interactive) mode, multi-user accounts,
and a mobile app are still Phase-2 items and aren't implemented yet.
