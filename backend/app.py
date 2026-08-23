"""
FastAPI backend for the web version of the Smart Learning System.

Run from the project root:
    uvicorn backend.app:app --reload --port 8000

Reuses the exact same assistance/analytics modules as the desktop app -
only the gaze acquisition + content-mapping layer differs (real-time
WebGazer.js in the browser + DOM elements, instead of MediaPipe + PDF
pixel boxes).
"""

from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from starlette.middleware.base import BaseHTTPMiddleware

from analytics.session_logger import SessionHandle, SessionLogger, UserHandle
from assistance.definitions import define_terms
from assistance.quiz_generator import generate_quiz
from assistance.summarizer import generate_explanation
from assistance.video_recommender import recommend_videos
from backend.documents import DocumentStore, parse_document

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"
MEDIAPIPE_DIR = BASE_DIR / "mediapipe_assets" / "face_mesh"
MARKETING_DIST = BASE_DIR / "marketing-site" / "dist"

app = FastAPI(title="Smart Learning System - Web")


class NoCacheMiddleware(BaseHTTPMiddleware):
    """Forces the browser to revalidate our own actively-edited files (app
    HTML/CSS/JS, marketing site's index.html) on every request instead of
    silently reusing a stale cached copy - which is exactly what happened
    during development: no Cache-Control header meant browsers were free to
    skip revalidation entirely per HTTP's heuristic-caching rules, so a
    plain reload (not even a hard-refresh) could serve old code.

    Left alone on purpose: /mediapipe/face_mesh/* (large immutable model
    files) and the marketing site's /assets/* (Vite content-hashes those
    filenames, so long-lived caching there is correct and desirable).
    """

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        path = request.url.path
        if path.startswith("/mediapipe/") or path.startswith("/assets/"):
            return response
        response.headers["Cache-Control"] = "no-cache, must-revalidate"
        return response


app.add_middleware(NoCacheMiddleware)

store = DocumentStore()
logger = SessionLogger()
sessions: Dict[int, SessionHandle] = {}


# ---------------------------------------------------------------------
# schemas
# ---------------------------------------------------------------------

class UploadResponse(BaseModel):
    doc_id: str
    filename: str
    session_id: int
    page_count: int
    pages: list


class AssistRequest(BaseModel):
    session_id: int
    doc_id: str
    page: int
    paragraph_index: int
    reason: str = "manual"
    dwell_ms: float = 0
    visit_count: int = 1


class VideoOut(BaseModel):
    title: str
    url: str
    is_direct_video: bool


class QuizOut(BaseModel):
    question: str
    answer: str


class AssistResponse(BaseModel):
    original_text: str
    summary: str
    key_terms: List[str]
    definitions: Dict[str, str]
    videos: List[VideoOut]
    quiz: List[QuizOut]
    reason: str


class ReportStruggle(BaseModel):
    page: int
    paragraph: int
    reason: str
    dwell_ms: float
    visit_count: int


class ReportResponse(BaseModel):
    session_id: int
    document_path: str
    total_struggles: int
    struggles: List[ReportStruggle]
    by_reason: Dict[str, int]
    most_struggled: List[ReportStruggle]


class LoginRequest(BaseModel):
    role: str  # "student" | "teacher"
    name: str
    external_id: str


class UserOut(BaseModel):
    user_id: int
    role: str
    name: str
    external_id: str


class LoginResponse(BaseModel):
    user: UserOut
    assigned_students: List[UserOut] = []  # only populated for teachers


class RecentSessionOut(BaseModel):
    session_id: int
    document: str
    started_at: float
    duration_seconds: int


class DifficultyAreaOut(BaseModel):
    label: str
    difficulty: str
    evidence: List[str]
    total_dwell_seconds: int


class StudentOverviewOut(BaseModel):
    student_id: int
    session_count: int
    documents_completed: int
    total_reading_seconds: int
    struggle_events: int
    explanations_requested: int
    videos_opened: int
    quiz_answered: int
    quiz_correct: int
    performance_pct: int
    top_struggle_terms: List[str]
    recent_sessions: List[RecentSessionOut]


class StudentReportOut(StudentOverviewOut):
    areas_of_difficulty: List[DifficultyAreaOut]


class LearningEventRequest(BaseModel):
    session_id: int
    event_type: str  # "video_opened" | "quiz_answered"
    payload: Dict[str, Any] = {}


# ---------------------------------------------------------------------
# auth (name + ID, no password - see project brief; a real deployment
# would add real authentication before this identity model is trustworthy)
# ---------------------------------------------------------------------

@app.post("/api/auth/login", response_model=LoginResponse)
def login(req: LoginRequest):
    role = req.role.strip().lower()
    if role not in ("student", "teacher"):
        raise HTTPException(400, "role must be 'student' or 'teacher'")
    name = req.name.strip()
    external_id = req.external_id.strip()
    if not name or not external_id:
        raise HTTPException(400, "name and ID are required")

    user = logger.find_or_create_user(role, name, external_id)
    assigned: List[UserHandle] = []
    if role == "teacher":
        logger.bootstrap_teacher_if_unassigned(user.user_id)
        assigned = logger.get_assigned_students(user.user_id)

    return LoginResponse(
        user=UserOut(user_id=user.user_id, role=user.role, name=user.name, external_id=user.external_id),
        assigned_students=[
            UserOut(user_id=u.user_id, role=u.role, name=u.name, external_id=u.external_id) for u in assigned
        ],
    )


# ---------------------------------------------------------------------
# document upload
# ---------------------------------------------------------------------

def _register_document(doc, student_id: Optional[int] = None) -> UploadResponse:
    store.add(doc)
    session = logger.start_session(doc.filename, student_id=student_id)
    sessions[session.session_id] = session
    payload = doc.to_json()
    return UploadResponse(session_id=session.session_id, **payload)


@app.post("/api/upload", response_model=UploadResponse)
async def upload_document(file: UploadFile = File(...), student_id: Optional[int] = Form(None)):
    content = await file.read()
    if not content:
        raise HTTPException(400, "Empty file")
    try:
        doc = parse_document(file.filename, content)
    except ValueError as exc:
        raise HTTPException(400, str(exc))
    return _register_document(doc, student_id=student_id)


@app.post("/api/sample", response_model=UploadResponse)
def load_sample_document(student_id: Optional[int] = None):
    """Lets the "Try a sample" empty-state action skip the file picker
    entirely by parsing the bundled sample.pdf server-side."""
    sample_path = BASE_DIR / "data" / "sample.pdf"
    if not sample_path.exists():
        raise HTTPException(404, "No sample document bundled with this server")
    doc = parse_document("sample.pdf", sample_path.read_bytes())
    return _register_document(doc, student_id=student_id)


# ---------------------------------------------------------------------
# assistance (struggle detection -> explanation, definitions, videos, quiz)
# ---------------------------------------------------------------------

@app.post("/api/assist", response_model=AssistResponse)
def assist(req: AssistRequest):
    doc = store.get(req.doc_id)
    if doc is None:
        raise HTTPException(404, "Unknown document")
    text = doc.paragraph_text(req.page, req.paragraph_index)
    if text is None:
        raise HTTPException(404, "Unknown paragraph")

    session = sessions.get(req.session_id)
    if session is None:
        raise HTTPException(404, "Unknown session")

    explanation = generate_explanation(text)
    definitions = define_terms(explanation.key_terms)
    videos = recommend_videos(" ".join(explanation.key_terms[:3]) or text[:40])
    quiz = generate_quiz(text)

    logger.log_struggle(
        session,
        page_number=req.page,
        paragraph_index=req.paragraph_index,
        paragraph_text=text,
        reason=req.reason,
        dwell_ms=req.dwell_ms,
        visit_count=req.visit_count,
        keywords=explanation.key_terms,
    )

    return AssistResponse(
        original_text=text,
        summary=explanation.summary,
        key_terms=explanation.key_terms,
        definitions=definitions,
        videos=[VideoOut(**v.__dict__) for v in videos],
        quiz=[QuizOut(question=q.question, answer=q.answer) for q in quiz],
        reason=req.reason,
    )


# ---------------------------------------------------------------------
# session lifecycle + analytics report
# ---------------------------------------------------------------------

@app.post("/api/sessions/{session_id}/end")
def end_session(session_id: int):
    session = sessions.get(session_id)
    if session is None:
        raise HTTPException(404, "Unknown session")
    logger.end_session(session)
    return {"ok": True}


@app.get("/api/sessions/{session_id}/report", response_model=ReportResponse)
def session_report(session_id: int):
    session = sessions.get(session_id)
    if session is None:
        raise HTTPException(404, "Unknown session")
    summary = logger.session_summary(session)

    by_reason: Dict[str, int] = {}
    for s in summary["struggles"]:
        by_reason[s["reason"]] = by_reason.get(s["reason"], 0) + 1

    most_struggled = sorted(summary["struggles"], key=lambda s: s["dwell_ms"], reverse=True)[:5]

    return ReportResponse(
        session_id=summary["session_id"],
        document_path=summary["document_path"],
        total_struggles=summary["total_struggles"],
        struggles=[ReportStruggle(**s) for s in summary["struggles"]],
        by_reason=by_reason,
        most_struggled=[ReportStruggle(**s) for s in most_struggled],
    )


@app.post("/api/learning-events")
def log_learning_event(req: LearningEventRequest):
    if req.session_id not in sessions:
        raise HTTPException(404, "Unknown session")
    if req.event_type not in ("video_opened", "quiz_answered"):
        raise HTTPException(400, "Unknown event_type")
    logger.log_learning_event(req.session_id, req.event_type, req.payload)
    return {"ok": True}


# ---------------------------------------------------------------------
# student progress ("My Progress") + teacher dashboard
#
# Both read from the exact same struggle_events/learning_events tables the
# reading workspace already writes to - there is no separate "teacher
# analytics" pipeline and nothing here ever touches a webcam frame or raw
# gaze coordinate. See analytics/session_logger.py for how paragraph-level
# struggle signals get turned into the evidence shown below.
# ---------------------------------------------------------------------

@app.get("/api/students/{student_id}/overview", response_model=StudentOverviewOut)
def student_overview(student_id: int):
    return StudentOverviewOut(**logger.student_overview(student_id))


@app.get("/api/teacher/{teacher_id}/students", response_model=List[UserOut])
def teacher_students(teacher_id: int):
    teacher = logger.get_user(teacher_id)
    if teacher is None or teacher.role != "teacher":
        raise HTTPException(404, "Unknown teacher")
    students = logger.get_assigned_students(teacher_id)
    return [UserOut(user_id=u.user_id, role=u.role, name=u.name, external_id=u.external_id) for u in students]


@app.delete("/api/teacher/{teacher_id}/students/{student_id}")
def remove_student(teacher_id: int, student_id: int):
    """Unassigns a student from this teacher's list. The student's account
    and reading history are untouched - safe to re-add later, and other
    teachers who also have this student keep seeing them."""
    teacher = logger.get_user(teacher_id)
    if teacher is None or teacher.role != "teacher":
        raise HTTPException(404, "Unknown teacher")
    logger.unassign_student(teacher_id, student_id)
    return {"ok": True}


@app.get("/api/teacher/students/{student_id}/report", response_model=StudentReportOut)
def teacher_student_report(student_id: int):
    student = logger.get_user(student_id)
    if student is None or student.role != "student":
        raise HTTPException(404, "Unknown student")
    return StudentReportOut(**logger.student_report(student_id))


# ---------------------------------------------------------------------
# static frontend
#
# One origin, two front ends:
#   /            -> the Focal marketing site (React SPA build)
#   /app         -> the actual reading workspace (login, dashboards, eye
#                   tracking - everything above in this file)
#   /api/...     -> both front ends talk to the same backend
#
# They used to run as two separate dev servers on two ports; now the
# marketing site's production build is served straight from FastAPI, so
# the whole thing is one deployable app instead of two things pretending
# to be one. See marketing-site/README (if present) for the `npm run
# build` step needed after editing the marketing site's source - this
# route serves the *built* files in dist/, not the Vite dev server.
# ---------------------------------------------------------------------

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

# WebGazer's bundled face tracker (TFFacemesh) hardcodes fetching Google's
# MediaPipe FaceMesh model/WASM files from "./mediapipe/face_mesh" relative
# to the page - i.e. from *our* origin, not a CDN. See mediapipe_assets/README.md
# for how to populate this directory; until then these requests 404 and
# WebGazer's frontend falls back to mouse-as-gaze.
MEDIAPIPE_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/mediapipe/face_mesh", StaticFiles(directory=str(MEDIAPIPE_DIR)), name="mediapipe")


@app.get("/app")
def reading_app():
    return FileResponse(str(STATIC_DIR / "index.html"))


@app.get("/{full_path:path}")
def marketing_site(full_path: str):
    """Serves the marketing site's production build, with SPA fallback for
    its client-side routes (/, /login, /signup): if the requested path
    matches a real built file (index-xxx.js, favicon.svg, ...) serve that
    file directly; otherwise hand back index.html and let React Router
    take over client-side. Registered last so it never shadows /api,
    /app, /static, or /mediapipe above."""
    if not MARKETING_DIST.exists():
        raise HTTPException(
            404,
            "Marketing site isn't built yet. Run: cd marketing-site && npm run build",
        )
    candidate = MARKETING_DIST / full_path
    if full_path and candidate.is_file():
        return FileResponse(str(candidate))
    return FileResponse(str(MARKETING_DIST / "index.html"))
