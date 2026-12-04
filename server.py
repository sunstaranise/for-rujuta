"""
Local preview server for building the site (runs only on your laptop).

It does two things:
  1. Serves the website at http://localhost:5500 (like `python -m http.server`)
  2. In edit mode (http://localhost:5500/site.html?edit):
     - the Save button sends your notes here, and this writes them into content/notes.js
     - photos you add are saved into assets/photos/ and listed in content/photos.js

Only reachable from this computer (127.0.0.1). Not used once the site is online.
Run it with:  python server.py
"""
import json
import os
from urllib.parse import parse_qs, urlparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
NOTES_FILE = os.path.join(ROOT, "content", "notes.js")
MAX_BYTES = 200_000
PHOTOS_DIR = os.path.join(ROOT, "assets", "photos")
PHOTOS_FILE = os.path.join(ROOT, "content", "photos.js")
FRAMES = 30
MAX_PHOTO_BYTES = 15_000_000

PHOTOS_HEADER = """/*
 * DARKROOM PHOTOS
 * ---------------
 * One entry per film frame, in order (frame 1 first). 30 frames in total.
 *
 * Easiest way to add photos: open http://localhost:5500/site.html?edit and use "add photos"
 * (fills the empty frames in order), or open a frame and press "add a photo here".
 * The photos are saved in assets/photos/ and this list updates itself.
 *
 * By hand: put a picture in assets/photos/ and write its path between the quotes.
 * Frames left empty ("") show a stand-in picture until you add the real one.
 */
"""


def write_photos_list():
    """Rebuild content/photos.js from the photos saved in assets/photos/."""
    lines = []
    for start in range(1, FRAMES + 1, 6):
        row = []
        for n in range(start, start + 6):
            name = f"{n:02d}.jpg"
            row.append(f'"assets/photos/{name}"' if os.path.exists(os.path.join(PHOTOS_DIR, name)) else '""')
        lines.append("  " + ", ".join(row) + f",   // frames {start}-{start + 5}")
    with open(PHOTOS_FILE, "w", encoding="utf-8", newline="\n") as f:
        f.write(PHOTOS_HEADER + "window.PHOTOS = [\n" + "\n".join(lines) + "\n];\n")

HEADER = """/*
 * YOUR PERSONAL NOTES
 * Every bit of personal writing on the site lives here.
 * Easiest way to write them: open the site with ?edit at the end of the address
 * (http://localhost:5500/site.html?edit), click any dashed box, type, and press Save.
 * Saving rewrites this file for you. You can also edit it here by hand.
 */
"""


def clean(data):
    """Keep only the expected shape: nested objects whose leaves are strings."""
    if isinstance(data, str):
        return data[:5000]
    if isinstance(data, dict):
        return {str(k)[:50]: clean(v) for k, v in data.items() if isinstance(v, (str, dict))}
    raise ValueError("unexpected value")


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        # always serve the newest files, so saved notes show up on refresh
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        url = urlparse(self.path)
        if url.path == "/save-photo":
            self.save_photo(parse_qs(url.query))
            return
        if url.path != "/save-notes":
            self.send_error(404)
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
            if length > MAX_BYTES:
                raise ValueError("too large")
            notes = clean(json.loads(self.rfile.read(length).decode("utf-8")))
            if not isinstance(notes, dict):
                raise ValueError("expected an object")
            body = HEADER + "window.NOTES = " + json.dumps(notes, ensure_ascii=False, indent=2) + ";\n"
            with open(NOTES_FILE, "w", encoding="utf-8", newline="\n") as f:
                f.write(body)
        except Exception as e:
            self.send_error(400, str(e))
            return
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"saved")


    def save_photo(self, query):
        try:
            frame = int(query.get("frame", ["0"])[0])
            if not 1 <= frame <= FRAMES:
                raise ValueError("frame must be 1-30")
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= MAX_PHOTO_BYTES:
                raise ValueError("photo too large")
            data = self.rfile.read(length)
            if not data.startswith(b"\xff\xd8"):
                raise ValueError("expected a JPEG")
            os.makedirs(PHOTOS_DIR, exist_ok=True)
            name = f"{frame:02d}.jpg"
            with open(os.path.join(PHOTOS_DIR, name), "wb") as f:
                f.write(data)
            write_photos_list()
        except Exception as e:
            self.send_error(400, str(e))
            return
        body = json.dumps({"src": f"assets/photos/{name}"}).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    print("Site running at http://localhost:5500  (edit mode: http://localhost:5500/site.html?edit)")
    ThreadingHTTPServer(("127.0.0.1", 5500), Handler).serve_forever()
