"""Full-screen 9-point calibration wizard.

Shows a dot at each grid point, waits briefly for the reader to fixate on
it, records webcam gaze-feature samples paired with that dot's known
screen coordinates, and fits a GazeMapper once all points are done.
"""

import tkinter as tk
from typing import Optional

import config
from eye_tracking.calibration import CalibrationSample, GazeMapper, calibration_grid_points
from eye_tracking.gaze_source import WebcamGazeSource


def run_calibration(root: tk.Tk, gaze_source: WebcamGazeSource) -> Optional[GazeMapper]:
    screen_w = root.winfo_screenwidth()
    screen_h = root.winfo_screenheight()
    points = calibration_grid_points(screen_w, screen_h, config.CALIBRATION_POINTS_GRID)

    top = tk.Toplevel(root)
    top.attributes("-fullscreen", True)
    top.configure(bg="black")
    top.focus_force()

    canvas = tk.Canvas(top, bg="black", highlightthickness=0)
    canvas.pack(fill="both", expand=True)
    canvas.create_text(
        screen_w // 2, 40,
        text="Calibration: follow the dot with your eyes (keep your head still). Esc to cancel.",
        fill="white", font=("Helvetica", 16),
    )
    progress_text = canvas.create_text(screen_w // 2, 70, text="", fill="#8fd", font=("Helvetica", 12))

    dot_radius = 14
    dot = canvas.create_oval(0, 0, 0, 0, fill="red", outline="")

    state = {
        "index": 0,
        "ticks": 0,
        "point_samples": [],
        "collected": [],
        "mapper": None,
        "cancelled": False,
    }

    def draw_point(idx):
        x, y = points[idx]
        canvas.coords(dot, x - dot_radius, y - dot_radius, x + dot_radius, y + dot_radius)
        canvas.itemconfig(dot, fill="red")
        canvas.itemconfig(progress_text, text=f"Point {idx + 1} of {len(points)}")
        state["ticks"] = 0
        state["point_samples"] = []

    def on_escape(_event=None):
        state["cancelled"] = True
        top.destroy()

    top.bind("<Escape>", on_escape)

    def tick():
        if state["cancelled"] or not top.winfo_exists():
            return

        idx = state["index"]
        if idx >= len(points):
            _finish()
            return

        state["ticks"] += 1
        if state["ticks"] > config.CALIBRATION_DISCARD_FIRST_N:
            features = gaze_source.get_latest_features()
            if features is not None:
                x, y = points[idx]
                state["point_samples"].append(
                    CalibrationSample(features=features.vector, screen_x=x, screen_y=y)
                )
                canvas.itemconfig(dot, fill="lime")

        if len(state["point_samples"]) >= config.CALIBRATION_SAMPLES_PER_POINT:
            state["collected"].extend(state["point_samples"])
            state["index"] += 1
            if state["index"] < len(points):
                draw_point(state["index"])

        top.after(33, tick)

    def _finish():
        try:
            mapper = GazeMapper(screen_w=screen_w, screen_h=screen_h)
            mapper.fit(state["collected"])
            state["mapper"] = mapper
        except Exception:
            state["mapper"] = None
        top.destroy()

    draw_point(0)
    top.after(33, tick)
    top.wait_window()

    if state["cancelled"] or state["mapper"] is None:
        return None
    return state["mapper"]
