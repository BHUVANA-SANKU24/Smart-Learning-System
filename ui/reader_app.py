"""
Main application: ties together every module into the reading experience
described in the project brief.

    Read -> Struggle (long dwell / repeated re-reading) -> Detect
    -> Assist (summary + key terms + definitions + YouTube videos) -> Learn

Run via `python main.py --pdf path/to/file.pdf`.
"""

import time
import tkinter as tk
import webbrowser
from tkinter import font as tkfont
from tkinter import messagebox, scrolledtext

import cv2
from PIL import Image, ImageTk

import config
from analysis.fixation_tracker import FixationTracker, now_ms
from analytics.session_logger import SessionLogger
from assistance.definitions import define_terms
from assistance.summarizer import generate_explanation
from assistance.video_recommender import recommend_videos
from eye_tracking.gaze_source import MouseGazeSource, WebcamGazeSource
from reading.pdf_document import PDFDocument
from ui.calibration_ui import run_calibration

DISPLAY_WIDTH = 820
SIDEBAR_WIDTH = 420
TICK_MS = 40  # ~25 Hz gaze polling, plenty for dwell-time purposes
PREVIEW_SIZE = (160, 120)

FOCUS_OUTLINE = "#3b82f6"   # blue: "you're currently reading this"
STRUGGLE_OUTLINE = "#f97316"  # orange: "you struggled here"


class ReaderApp:
    def __init__(self, pdf_path: str, use_mouse: bool = False, camera_index: int = config.CAMERA_INDEX):
        self.pdf_path = pdf_path
        self.doc = PDFDocument(pdf_path, zoom=1.0)  # zoom fixed up right below
        self._fit_zoom_to_display_width()

        self.page_number = 0
        self.tracker = FixationTracker()
        self.logger = SessionLogger()
        self.session = self.logger.start_session(pdf_path)

        self._focus_rect_id = None
        self._struggle_rects = {}  # key -> canvas rect id (persists per paragraph)
        self._gaze_dot_id = None
        self._current_key = None
        self._page_photo = None  # keep a ref so Tk doesn't GC it
        self._preview_imgtk = None

        self.root = tk.Tk()
        self.root.title("Smart Learning System - Eye-Guided Reading Assistant")
        self.root.resizable(False, False)
        self.root.protocol("WM_DELETE_WINDOW", self._on_close)

        self.webcam_source = None
        if use_mouse:
            self.gaze_source = MouseGazeSource(self.root)
            self._mode_label = "MOUSE (simulated gaze)"
        else:
            try:
                self.webcam_source = WebcamGazeSource(camera_index)
                self.webcam_source.start()
                self.gaze_source = self.webcam_source
                self._mode_label = "WEBCAM (uncalibrated)"
            except Exception as exc:
                messagebox.showwarning(
                    "Webcam unavailable",
                    f"{exc}\n\nFalling back to mouse-as-gaze mode.",
                )
                self.gaze_source = MouseGazeSource(self.root)
                self._mode_label = "MOUSE (simulated gaze)"

        self._build_ui()
        self._render_page()

        if self.webcam_source is not None:
            self.root.after(300, self._calibrate)

        self.root.after(TICK_MS, self._on_tick)

    # ------------------------------------------------------------------
    # setup helpers
    # ------------------------------------------------------------------

    def _fit_zoom_to_display_width(self):
        width_pts, _ = self.doc.page_size_pts(0)
        self.doc.set_zoom(DISPLAY_WIDTH / width_pts)

    def _build_ui(self):
        toolbar = tk.Frame(self.root, bg="#111827")
        toolbar.pack(side="top", fill="x")

        tk.Button(toolbar, text="< Prev", command=self._prev_page).pack(side="left", padx=4, pady=4)
        tk.Button(toolbar, text="Next >", command=self._next_page).pack(side="left", padx=4, pady=4)
        self.page_label = tk.Label(toolbar, text="", bg="#111827", fg="white")
        self.page_label.pack(side="left", padx=10)

        if self.webcam_source is not None:
            tk.Button(toolbar, text="Recalibrate", command=self._calibrate).pack(side="left", padx=4)

        self.status_label = tk.Label(toolbar, text="", bg="#111827", fg="#9ca3af")
        self.status_label.pack(side="left", padx=10)

        tk.Button(toolbar, text="Session Report", command=self._show_report).pack(side="right", padx=6)
        self.mode_label = tk.Label(toolbar, text=self._mode_label, bg="#111827", fg="#34d399")
        self.mode_label.pack(side="right", padx=10)

        body = tk.Frame(self.root)
        body.pack(side="top", fill="both", expand=True)

        page_h = int(self.doc.render_page(0).shape[0])
        self.canvas = tk.Canvas(body, width=DISPLAY_WIDTH, height=page_h, bg="white", cursor="none")
        self.canvas.pack(side="left")

        sidebar = tk.Frame(body, width=SIDEBAR_WIDTH, bg="#f9fafb")
        sidebar.pack(side="left", fill="both", expand=True)
        sidebar.pack_propagate(False)

        tk.Label(sidebar, text="Reading Assistance", bg="#f9fafb", font=("Helvetica", 14, "bold")).pack(
            anchor="w", padx=10, pady=(10, 2)
        )
        self.assist_status = tk.Label(
            sidebar, text="Keep reading - I'll step in if you get stuck on something.",
            bg="#f9fafb", fg="#6b7280", wraplength=SIDEBAR_WIDTH - 20, justify="left",
        )
        self.assist_status.pack(anchor="w", padx=10)

        self.assist_text = scrolledtext.ScrolledText(
            sidebar, wrap="word", width=1, height=1, bg="white", relief="flat", font=("Helvetica", 11)
        )
        self.assist_text.pack(fill="both", expand=True, padx=10, pady=10)
        self.assist_text.tag_configure("heading", font=("Helvetica", 11, "bold"))
        self.assist_text.tag_configure("link", foreground="#2563eb", underline=True)
        self.assist_text.tag_bind("link", "<Enter>", lambda e: self.assist_text.config(cursor="hand2"))
        self.assist_text.tag_bind("link", "<Leave>", lambda e: self.assist_text.config(cursor=""))
        self.assist_text.config(state="disabled")

        if self.webcam_source is not None:
            preview_frame = tk.Frame(sidebar, bg="#f9fafb")
            preview_frame.pack(anchor="w", padx=10, pady=(0, 10))
            tk.Label(preview_frame, text="Eye-tracking preview", bg="#f9fafb", fg="#6b7280").pack(anchor="w")
            self.preview_label = tk.Label(preview_frame, bg="black", width=PREVIEW_SIZE[0], height=PREVIEW_SIZE[1])
            self.preview_label.pack()
        else:
            self.preview_label = None

    # ------------------------------------------------------------------
    # calibration
    # ------------------------------------------------------------------

    def _calibrate(self):
        self.mode_label.config(text="Calibrating...", fg="#fbbf24")
        self.root.update_idletasks()
        mapper = run_calibration(self.root, self.webcam_source)
        if mapper is not None:
            self.webcam_source.mapper = mapper
            self.mode_label.config(text="WEBCAM (calibrated)", fg="#34d399")
        else:
            self.mode_label.config(text="WEBCAM (not calibrated)", fg="#f87171")

    # ------------------------------------------------------------------
    # page rendering / navigation
    # ------------------------------------------------------------------

    def _render_page(self):
        img = self.doc.render_page(self.page_number)
        pil_img = Image.fromarray(img)
        self._page_photo = ImageTk.PhotoImage(pil_img)
        self.canvas.delete("page")
        self.canvas.create_image(0, 0, anchor="nw", image=self._page_photo, tags="page")
        self.canvas.config(height=pil_img.height)
        self.page_label.config(text=f"Page {self.page_number + 1} / {self.doc.page_count}")
        self._focus_rect_id = None
        self._struggle_rects = {}
        self._current_key = None

    def _prev_page(self):
        if self.page_number > 0:
            self.page_number -= 1
            self._render_page()

    def _next_page(self):
        if self.page_number < self.doc.page_count - 1:
            self.page_number += 1
            self._render_page()

    # ------------------------------------------------------------------
    # main polling loop
    # ------------------------------------------------------------------

    def _on_tick(self):
        self._update_gaze()
        if self.preview_label is not None:
            self._update_camera_preview()
        self.root.after(TICK_MS, self._on_tick)

    def _update_gaze(self):
        point = self.gaze_source.get_point()
        canvas_x = self.canvas.winfo_rootx()
        canvas_y = self.canvas.winfo_rooty()
        canvas_w = self.canvas.winfo_width()
        canvas_h = int(self.canvas.cget("height"))

        if point is None:
            self._set_gaze_cursor(None)
            self.status_label.config(text="No gaze detected")
            return

        lx, ly = point[0] - canvas_x, point[1] - canvas_y
        inside = 0 <= lx <= canvas_w and 0 <= ly <= canvas_h

        if not inside:
            self._set_gaze_cursor(None)
            self.status_label.config(text="Looking away from the page")
            self.tracker.feed(now_ms(), lx, ly, None)
            self._current_key = None
            return

        self._set_gaze_cursor((lx, ly))
        paragraph = self.doc.paragraph_at(self.page_number, lx, ly)
        key = (self.page_number, paragraph.index) if paragraph else None

        if key != self._current_key:
            self._current_key = key
            self._draw_focus_rect(paragraph)

        if key:
            stats = self.tracker.get_stats(key)
            dwell = stats.dwell_ms if stats else 0
            self.status_label.config(text=f"Reading paragraph {key[1]} - {dwell/1000:.1f}s")
        else:
            self.status_label.config(text="Between paragraphs")

        event = self.tracker.feed(now_ms(), lx, ly, key)
        if event:
            self._trigger_assistance(event, paragraph)

    def _set_gaze_cursor(self, local_point):
        if self._gaze_dot_id:
            self.canvas.delete(self._gaze_dot_id)
            self._gaze_dot_id = None
        if local_point is None:
            return
        x, y = local_point
        r = 7
        self._gaze_dot_id = self.canvas.create_oval(
            x - r, y - r, x + r, y + r, outline="#ef4444", width=2
        )

    def _draw_focus_rect(self, paragraph):
        if self._focus_rect_id:
            self.canvas.delete(self._focus_rect_id)
            self._focus_rect_id = None
        if paragraph is None:
            return
        x0, y0, x1, y1 = paragraph.bbox
        self._focus_rect_id = self.canvas.create_rectangle(
            x0, y0, x1, y1, outline=FOCUS_OUTLINE, width=2
        )

    def _update_camera_preview(self):
        frame = self.webcam_source.get_latest_frame()
        features = self.webcam_source.get_latest_features()
        if frame is None:
            return
        if features is not None:
            cv2.circle(frame, features.left_iris_px, 3, (0, 255, 0), -1)
            cv2.circle(frame, features.right_iris_px, 3, (0, 255, 0), -1)
            x0, y0, x1, y1 = features.face_box_px
            cv2.rectangle(frame, (x0, y0), (x1, y1), (255, 200, 0), 1)
        small = cv2.resize(frame, PREVIEW_SIZE)
        rgb = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)
        img = Image.fromarray(rgb)
        self._preview_imgtk = ImageTk.PhotoImage(img)
        self.preview_label.config(image=self._preview_imgtk)

    # ------------------------------------------------------------------
    # assistance panel
    # ------------------------------------------------------------------

    def _trigger_assistance(self, event, paragraph):
        if paragraph is None:
            return

        x0, y0, x1, y1 = paragraph.bbox
        if event.key not in self._struggle_rects:
            self._struggle_rects[event.key] = self.canvas.create_rectangle(
                x0, y0, x1, y1, outline=STRUGGLE_OUTLINE, width=3
            )

        explanation = generate_explanation(paragraph.text)
        definitions = define_terms(explanation.key_terms[:3])
        topic = " ".join(explanation.key_terms[:3]) or paragraph.text[:40]
        videos = recommend_videos(topic)

        self.logger.log_struggle(
            self.session,
            page_number=self.page_number,
            paragraph_index=paragraph.index,
            paragraph_text=paragraph.text,
            reason=event.reason,
            dwell_ms=event.dwell_ms,
            visit_count=event.visit_count,
            keywords=explanation.key_terms,
        )

        self._render_assistance(event, explanation, definitions, videos)

    def _render_assistance(self, event, explanation, definitions, videos):
        reason_text = {
            "dwell": "You've spent a while on this paragraph.",
            "revisit": "You've come back to this paragraph a few times.",
            "regression": "Looks like you're re-reading earlier text.",
        }.get(event.reason, "You seem to be struggling here.")

        t = self.assist_text
        t.config(state="normal")
        t.delete("1.0", "end")

        self.assist_status.config(text=reason_text)

        t.insert("end", "Simplified summary\n", "heading")
        t.insert("end", explanation.summary + "\n\n")

        t.insert("end", "Key terms\n", "heading")
        if explanation.key_terms:
            for term in explanation.key_terms:
                definition = definitions.get(term, "")
                t.insert("end", f"* {term}", "heading")
                t.insert("end", f" - {definition}\n")
        else:
            t.insert("end", "No standout key terms detected.\n")
        t.insert("end", "\n")

        t.insert("end", "Related videos\n", "heading")
        for v in videos:
            start = t.index("end")
            t.insert("end", f"> {v.title}\n")
            end = t.index("end")
            link_tag = f"link-{start}"
            t.tag_add("link", start, f"{end}-1c")
            t.tag_add(link_tag, start, f"{end}-1c")
            t.tag_bind(link_tag, "<Button-1>", lambda e, url=v.url: webbrowser.open(url))
        t.insert("end", "\n")

        t.insert("end", "Original text\n", "heading")
        t.insert("end", explanation.original_text)

        t.config(state="disabled")

    # ------------------------------------------------------------------
    # session report / shutdown
    # ------------------------------------------------------------------

    def _show_report(self):
        summary = self.logger.session_summary(self.session)
        win = tk.Toplevel(self.root)
        win.title("Session Report")
        win.geometry("500x400")
        box = scrolledtext.ScrolledText(win, wrap="word")
        box.pack(fill="both", expand=True)
        box.insert("end", f"Document: {summary['document_path']}\n")
        box.insert("end", f"Total struggle events: {summary['total_struggles']}\n\n")
        for s in summary["struggles"]:
            box.insert(
                "end",
                f"- Page {s['page']+1}, paragraph {s['paragraph']}: {s['reason']} "
                f"(dwell {s['dwell_ms']/1000:.1f}s, visits {s['visit_count']})\n",
            )
        box.config(state="disabled")

    def _on_close(self):
        try:
            self.logger.end_session(self.session)
        finally:
            if self.webcam_source is not None:
                self.webcam_source.stop()
            self.doc.close()
            self.root.destroy()

    def run(self):
        self.root.mainloop()
