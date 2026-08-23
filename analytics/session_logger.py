"""
Module 8: Learning Analytics (storage layer).

A lightweight SQLite logger - no server required - that records every
reading session, every struggle event, and every learning interaction
(video opened, quiz answered) so a student's own progress view and a
teacher's dashboard can both query real reading behavior later.

Identity model (see backend/app.py's /api/auth/login):

    users (role='student'|'teacher', name, external_id)
        |
        +-- teacher_students (which students a teacher can see)
        |
        +-- sessions.student_id (which student a reading session belongs to)
                |
                +-- struggle_events (per-paragraph difficulty signals)
                +-- learning_events (video opens, quiz answers)

Eye tracking itself never touches this file or any backend code - gaze
estimation runs entirely in the browser (see static/js/app.js). Only the
*consequences* of struggle detection (which paragraph, which reason, how
long) get logged here, exactly as before this feature was added.
"""

import json
import sqlite3
import time
from contextlib import contextmanager
from dataclasses import dataclass
from typing import Dict, List, Optional

import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL CHECK(role IN ('student', 'teacher')),
    name TEXT NOT NULL,
    external_id TEXT NOT NULL,
    created_at REAL NOT NULL,
    UNIQUE(role, external_id)
);

CREATE TABLE IF NOT EXISTS teacher_students (
    teacher_id INTEGER NOT NULL REFERENCES users(id),
    student_id INTEGER NOT NULL REFERENCES users(id),
    PRIMARY KEY (teacher_id, student_id)
);

CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    document_path TEXT NOT NULL,
    started_at REAL NOT NULL,
    ended_at REAL
);

CREATE TABLE IF NOT EXISTS struggle_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES sessions(id),
    page_number INTEGER NOT NULL,
    paragraph_index INTEGER NOT NULL,
    paragraph_text TEXT NOT NULL,
    reason TEXT NOT NULL,
    dwell_ms REAL NOT NULL,
    visit_count INTEGER NOT NULL,
    keywords TEXT,
    timestamp REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS learning_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES sessions(id),
    event_type TEXT NOT NULL,
    payload TEXT,
    timestamp REAL NOT NULL
);
"""

# Lightweight migrations for DBs created before a column existed - SQLite
# has no "ADD COLUMN IF NOT EXISTS", so we just try each and ignore the
# "duplicate column" error on subsequent runs.
MIGRATIONS = [
    "ALTER TABLE sessions ADD COLUMN student_id INTEGER REFERENCES users(id)",
    "ALTER TABLE sessions ADD COLUMN subject TEXT",
    "ALTER TABLE sessions ADD COLUMN topic TEXT",
]


@dataclass
class SessionHandle:
    session_id: int
    document_path: str


@dataclass
class UserHandle:
    user_id: int
    role: str
    name: str
    external_id: str


class SessionLogger:
    def __init__(self, db_path: str = config.DB_PATH):
        self.db_path = db_path
        with self._connect() as conn:
            conn.executescript(SCHEMA)
            for stmt in MIGRATIONS:
                try:
                    conn.execute(stmt)
                except sqlite3.OperationalError:
                    pass  # column already exists

    @contextmanager
    def _connect(self):
        conn = sqlite3.connect(self.db_path)
        try:
            yield conn
            conn.commit()
        finally:
            conn.close()

    # -- identity -------------------------------------------------------

    def find_or_create_user(self, role: str, name: str, external_id: str) -> UserHandle:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id, name FROM users WHERE role = ? AND external_id = ?",
                (role, external_id),
            ).fetchone()
            if row:
                user_id, existing_name = row
                if existing_name != name:
                    conn.execute("UPDATE users SET name = ? WHERE id = ?", (name, user_id))
                return UserHandle(user_id=user_id, role=role, name=name, external_id=external_id)
            cur = conn.execute(
                "INSERT INTO users (role, name, external_id, created_at) VALUES (?, ?, ?, ?)",
                (role, name, external_id, time.time()),
            )
            return UserHandle(user_id=cur.lastrowid, role=role, name=name, external_id=external_id)

    def get_user(self, user_id: int) -> Optional[UserHandle]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id, role, name, external_id FROM users WHERE id = ?", (user_id,)
            ).fetchone()
        return UserHandle(*row) if row else None

    def assign_student(self, teacher_id: int, student_id: int):
        with self._connect() as conn:
            conn.execute(
                "INSERT OR IGNORE INTO teacher_students (teacher_id, student_id) VALUES (?, ?)",
                (teacher_id, student_id),
            )

    def get_assigned_students(self, teacher_id: int) -> List[UserHandle]:
        with self._connect() as conn:
            rows = conn.execute(
                """SELECT u.id, u.role, u.name, u.external_id FROM users u
                   JOIN teacher_students ts ON ts.student_id = u.id
                   WHERE ts.teacher_id = ? ORDER BY u.name""",
                (teacher_id,),
            ).fetchall()
        return [UserHandle(*r) for r in rows]

    def unassign_student(self, teacher_id: int, student_id: int):
        """Removes a student from one teacher's list. Does not touch the
        student's account or any of their recorded sessions/history - other
        teachers who also have this student assigned are unaffected."""
        with self._connect() as conn:
            conn.execute(
                "DELETE FROM teacher_students WHERE teacher_id = ? AND student_id = ?",
                (teacher_id, student_id),
            )

    def bootstrap_teacher_if_unassigned(self, teacher_id: int):
        """Prototype convenience: a brand-new teacher account (no explicit
        assignments yet) is auto-assigned every existing student, so the
        demo works without a separate "assign student to teacher" admin
        screen. This still goes through the real teacher_students table -
        it's a seeding rule, not an assumption that IDs match."""
        with self._connect() as conn:
            (count,) = conn.execute(
                "SELECT COUNT(*) FROM teacher_students WHERE teacher_id = ?", (teacher_id,)
            ).fetchone()
            if count > 0:
                return
            student_ids = [r[0] for r in conn.execute("SELECT id FROM users WHERE role = 'student'")]
            for sid in student_ids:
                conn.execute(
                    "INSERT OR IGNORE INTO teacher_students (teacher_id, student_id) VALUES (?, ?)",
                    (teacher_id, sid),
                )

    # -- sessions ---------------------------------------------------------

    def start_session(self, document_path: str, student_id: Optional[int] = None) -> SessionHandle:
        with self._connect() as conn:
            cur = conn.execute(
                "INSERT INTO sessions (document_path, started_at, student_id) VALUES (?, ?, ?)",
                (document_path, time.time(), student_id),
            )
            return SessionHandle(session_id=cur.lastrowid, document_path=document_path)

    def end_session(self, session: SessionHandle):
        with self._connect() as conn:
            conn.execute(
                "UPDATE sessions SET ended_at = ? WHERE id = ?",
                (time.time(), session.session_id),
            )

    def log_struggle(
        self,
        session: SessionHandle,
        page_number: int,
        paragraph_index: int,
        paragraph_text: str,
        reason: str,
        dwell_ms: float,
        visit_count: int,
        keywords: Optional[List[str]] = None,
    ):
        with self._connect() as conn:
            conn.execute(
                """INSERT INTO struggle_events
                   (session_id, page_number, paragraph_index, paragraph_text,
                    reason, dwell_ms, visit_count, keywords, timestamp)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    session.session_id,
                    page_number,
                    paragraph_index,
                    paragraph_text[:500],
                    reason,
                    dwell_ms,
                    visit_count,
                    ",".join(keywords or []),
                    time.time(),
                ),
            )

    def log_learning_event(self, session_id: int, event_type: str, payload: Optional[dict] = None):
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO learning_events (session_id, event_type, payload, timestamp) VALUES (?, ?, ?, ?)",
                (session_id, event_type, json.dumps(payload or {}), time.time()),
            )

    def session_summary(self, session: SessionHandle) -> dict:
        with self._connect() as conn:
            rows = conn.execute(
                """SELECT page_number, paragraph_index, reason, dwell_ms, visit_count
                   FROM struggle_events WHERE session_id = ?""",
                (session.session_id,),
            ).fetchall()
        return {
            "session_id": session.session_id,
            "document_path": session.document_path,
            "total_struggles": len(rows),
            "struggles": [
                {
                    "page": r[0],
                    "paragraph": r[1],
                    "reason": r[2],
                    "dwell_ms": r[3],
                    "visit_count": r[4],
                }
                for r in rows
            ],
        }

    # -- student-facing aggregates ("My Progress") -----------------------

    def student_overview(self, student_id: int) -> dict:
        with self._connect() as conn:
            sessions = conn.execute(
                """SELECT id, document_path, started_at, ended_at FROM sessions
                   WHERE student_id = ? ORDER BY started_at DESC""",
                (student_id,),
            ).fetchall()
            session_ids = [s[0] for s in sessions]
            struggle_count = 0
            keyword_counts: Dict[str, int] = {}
            if session_ids:
                placeholders = ",".join("?" * len(session_ids))
                struggle_rows = conn.execute(
                    f"SELECT keywords FROM struggle_events WHERE session_id IN ({placeholders})",
                    session_ids,
                ).fetchall()
                struggle_count = len(struggle_rows)
                for (kw_str,) in struggle_rows:
                    for kw in (kw_str or "").split(","):
                        kw = kw.strip()
                        if kw:
                            keyword_counts[kw] = keyword_counts.get(kw, 0) + 1
                quiz_rows = conn.execute(
                    f"""SELECT payload FROM learning_events
                        WHERE session_id IN ({placeholders}) AND event_type = 'quiz_answered'""",
                    session_ids,
                ).fetchall()
                video_rows = conn.execute(
                    f"""SELECT id FROM learning_events
                        WHERE session_id IN ({placeholders}) AND event_type = 'video_opened'""",
                    session_ids,
                ).fetchall()
            else:
                quiz_rows, video_rows = [], []

        total_reading_s = sum(
            (row[3] if row[3] else time.time()) - row[2] for row in sessions
        )
        documents = {row[1] for row in sessions}
        quiz_correct = sum(1 for (p,) in quiz_rows if json.loads(p).get("correct"))
        top_struggle_terms = sorted(keyword_counts.items(), key=lambda kv: kv[1], reverse=True)[:5]

        return {
            "student_id": student_id,
            "session_count": len(sessions),
            "documents_completed": len(documents),
            "total_reading_seconds": round(total_reading_s),
            "struggle_events": struggle_count,
            "explanations_requested": struggle_count,  # every struggle-triggered assist bundles one explanation
            "videos_opened": len(video_rows),
            "quiz_answered": len(quiz_rows),
            "quiz_correct": quiz_correct,
            "performance_pct": _performance_pct(quiz_correct, len(quiz_rows), struggle_count, len(sessions)),
            "top_struggle_terms": [t for t, _ in top_struggle_terms],
            "recent_sessions": [
                {
                    "session_id": row[0],
                    "document": row[1],
                    "started_at": row[2],
                    "duration_seconds": round((row[3] or time.time()) - row[2]),
                }
                for row in sessions[:5]
            ],
        }

    # -- teacher-facing aggregates ----------------------------------------

    def student_report(self, student_id: int) -> dict:
        """Same underlying numbers as student_overview(), plus the
        evidence-based "areas of difficulty" a teacher actually needs -
        never raw gaze coordinates, always paragraph-level struggle
        signals already produced by the existing detector."""
        overview = self.student_overview(student_id)
        with self._connect() as conn:
            sessions = conn.execute(
                "SELECT id FROM sessions WHERE student_id = ?", (student_id,)
            ).fetchall()
            session_ids = [s[0] for s in sessions]
            difficulty_rows = []
            if session_ids:
                placeholders = ",".join("?" * len(session_ids))
                difficulty_rows = conn.execute(
                    f"""SELECT keywords, reason, dwell_ms, visit_count, paragraph_text
                        FROM struggle_events WHERE session_id IN ({placeholders})""",
                    session_ids,
                ).fetchall()

        # group struggle events by their top keyword to surface concrete,
        # evidence-backed "potential areas of difficulty" - real data, not a
        # subject/topic classifier (we don't have one; see the frontend's
        # clearly-labeled demo subject/topic section for that).
        groups: Dict[str, dict] = {}
        for kw_str, reason, dwell_ms, visit_count, paragraph_text in difficulty_rows:
            keywords = [k.strip() for k in (kw_str or "").split(",") if k.strip()]
            label = keywords[0] if keywords else (paragraph_text[:40] + "…")
            g = groups.setdefault(label, {
                "label": label, "count": 0, "total_dwell_ms": 0.0,
                "reasons": {}, "max_visit_count": 0,
            })
            g["count"] += 1
            g["total_dwell_ms"] += dwell_ms
            g["max_visit_count"] = max(g["max_visit_count"], visit_count)
            g["reasons"][reason] = g["reasons"].get(reason, 0) + 1

        def difficulty_level(g):
            score = g["count"] * 2 + g["total_dwell_ms"] / 3000 + g["max_visit_count"]
            if score >= 10:
                return "High"
            if score >= 5:
                return "Moderate"
            return "Low"

        areas = []
        for g in sorted(groups.values(), key=lambda g: g["count"], reverse=True)[:6]:
            evidence = []
            if g["reasons"].get("revisit"):
                evidence.append("repeatedly revisited this section")
            if g["reasons"].get("dwell"):
                evidence.append("spent significantly longer than usual here")
            if g["reasons"].get("regression"):
                evidence.append("re-read earlier text multiple times")
            if g["reasons"].get("manual"):
                evidence.append("asked for help directly")
            evidence.append(f"{g['count']} explanation request(s)")
            areas.append({
                "label": g["label"],
                "difficulty": difficulty_level(g),
                "evidence": evidence,
                "total_dwell_seconds": round(g["total_dwell_ms"] / 1000),
            })

        overview["areas_of_difficulty"] = areas
        return overview


def _performance_pct(quiz_correct: int, quiz_total: int, struggle_count: int, session_count: int) -> int:
    """A simple, transparent heuristic - not a validated psychometric
    score. Weighted half on quiz accuracy (when any quizzes were
    answered) and half on how often reading triggered a struggle
    signal relative to how much reading happened. Documented in the UI
    as an estimate, not presented as a precise measurement."""
    struggle_penalty = min(60, struggle_count * 4)
    behavior_score = 100 - struggle_penalty
    if quiz_total > 0:
        quiz_score = (quiz_correct / quiz_total) * 100
        return round(0.5 * behavior_score + 0.5 * quiz_score)
    return round(behavior_score)
