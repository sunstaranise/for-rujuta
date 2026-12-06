"""
Local preview server for building the site (runs only on your laptop).

It does two things:
  1. Serves the website at http://localhost:5500 (like `python -m http.server`)
  2. In edit mode (http://localhost:5500/site.html?edit):
     - the Save button sends your notes here, and this writes them into content/notes.js
     - photos you add are saved into assets/photos/ and listed in content/photos.js
  Notes and photos arrive here already scrambled with your password (js/utils/lock.js),
  so only scrambled files are ever written, and only those go to GitHub.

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
EDITOR_KEY_FILE = os.path.join(ROOT, "content", "editor-key.js")
FRAMES = 40
MAX_PHOTO_BYTES = 15_000_000

PHOTOS_HEADER = """/*
 * DARKROOM PHOTOS
 * ---------------
 * One entry per film frame, in order (frame 1 first). Room for 40 photos.
 *
 * Easiest way to add photos: open http://localhost:5500/site.html?edit and use "add photos"
 * (fills the empty frames in order), or open a frame and press "add a photo here".
 * The photos are locked with your password and saved in assets/photos/ as .bin files
 * (unreadable without the password), and this list updates itself.
 * The film strips show one frame per photo, 5 to a strip.
 */
"""


def write_photos_list():
    """Rebuild content/photos.js from the photos saved in assets/photos/."""
    lines = []
    for start in range(1, FRAMES + 1, 5):
        row = []
        for n in range(start, start + 5):
            name = f"{n:02d}.bin"
            row.append(f'"assets/photos/{name}"' if os.path.exists(os.path.join(PHOTOS_DIR, name)) else '""')
        lines.append("  " + ", ".join(row) + f",   // frames {start}-{start + 4}")
    with open(PHOTOS_FILE, "w", encoding="utf-8", newline="\n") as f:
        f.write(PHOTOS_HEADER + "window.PHOTOS = [\n" + "\n".join(lines) + "\n];\n")

EDITOR_KEY_HEADER = """/*
 * YOUR EDITOR KEY (locked)
 * Her password's key, locked with YOUR editor password, so typing your editor
 * password in the normal password box opens the site in editing mode.
 * Unreadable without your editor password. Written by server.py; don't edit by hand.
 */
"""


def editor_key(data):
    """Her key locked with your editor password: { v, iv, data }, all base64."""
    if not isinstance(data, dict) or data.get("v") != 1 or set(data) != {"v", "iv", "data"}:
        raise ValueError("bad editor key")
    for k in ("iv", "data"):
        if not isinstance(data[k], str) or not data[k] or not set(data[k]) <= B64:
            raise ValueError("bad editor key")
    return data


LOCKED_HEADER = """/*
 * YOUR PERSONAL NOTES (locked)
 * Your notes are scrambled with your password, so this file is unreadable on purpose.
 * To change them: run the site on your laptop (python server.py), open
 * http://localhost:5500/site.html?edit (or /?edit for the cover note),
 * type the password, write, and press Save.
 */
"""

B64 = set("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=")


def locked_notes(data):
    """Notes scrambled by js/utils/lock.js: { v, salt, iv, data }, all base64."""
    if not isinstance(data, dict) or data.get("v") != 1 or set(data) != {"v", "salt", "iv", "data"}:
        return None
    for k in ("salt", "iv", "data"):
        if not isinstance(data[k], str) or not data[k] or not set(data[k]) <= B64:
            raise ValueError("bad locked notes")
    return data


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
        if url.path == "/save-editor-key":
            try:
                length = int(self.headers.get("Content-Length", 0))
                if not 0 < length <= 10_000:
                    raise ValueError("too large")
                data = editor_key(json.loads(self.rfile.read(length).decode("utf-8")))
                with open(EDITOR_KEY_FILE, "w", encoding="utf-8", newline="\n") as f:
                    f.write(EDITOR_KEY_HEADER + "window.EDITOR_KEY = " + json.dumps(data, indent=2) + ";\n")
            except Exception as e:
                self.send_error(400, str(e))
                return
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"saved")
            return
        if url.path != "/save-notes":
            self.send_error(404)
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
            if length > MAX_BYTES:
                raise ValueError("too large")
            raw = json.loads(self.rfile.read(length).decode("utf-8"))
            locked = locked_notes(raw)
            if locked:
                body = LOCKED_HEADER + "window.LOCKED_NOTES = " + json.dumps(locked, indent=2) + ";\n"
            else:
                notes = clean(raw)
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
                raise ValueError(f"frame must be 1-{FRAMES}")
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= MAX_PHOTO_BYTES:
                raise ValueError("photo too large")
            data = self.rfile.read(length)
            if data.startswith(b"\xff\xd8"):
                raise ValueError("photos must be locked with the password first")
            os.makedirs(PHOTOS_DIR, exist_ok=True)
            name = f"{frame:02d}.bin"
            with open(os.path.join(PHOTOS_DIR, name), "wb") as f:
                f.write(data)
            old = os.path.join(PHOTOS_DIR, f"{frame:02d}.jpg")  # an unlocked photo from before
            if os.path.exists(old):
                os.remove(old)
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
