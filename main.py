"""
Smart Learning System Using Eye Tracking - entry point.

    python main.py --pdf path/to/document.pdf
    python main.py --pdf path/to/document.pdf --mouse   # no webcam needed
"""

import argparse
import sys

from ui.reader_app import ReaderApp


def parse_args():
    parser = argparse.ArgumentParser(description="Eye-tracking-based reading assistant")
    parser.add_argument("--pdf", required=True, help="Path to the PDF to read")
    parser.add_argument(
        "--mouse", action="store_true",
        help="Use the mouse cursor as a stand-in for gaze (no webcam / no calibration needed)",
    )
    parser.add_argument("--camera", type=int, default=0, help="Webcam device index (default 0)")
    return parser.parse_args()


def main():
    args = parse_args()
    try:
        app = ReaderApp(args.pdf, use_mouse=args.mouse, camera_index=args.camera)
    except Exception as exc:
        print(f"Failed to start: {exc}", file=sys.stderr)
        sys.exit(1)
    app.run()


if __name__ == "__main__":
    main()
