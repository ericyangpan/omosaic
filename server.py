"""Loopback-only server for OMosaic and short-lived, anonymous PNGs."""
from collections import OrderedDict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import gzip
import hashlib
import re
import secrets
import sys
from threading import Lock, Thread
import time

ROOT = Path(__file__).resolve().parent
ASSETS = {"/": "index.html", "/index.html": "index.html", "/style.css": "style.css",
          "/app.js": "app.js", "/samples.js": "samples.js", "/logo.svg": "logo.svg"}
for name in ("packages/javascript/omosaic.js", "packages/javascript/omosaic.d.ts",
             "packages/python/dist/omosaic-0.1.0-py3-none-any.whl",
             "packages/python/dist/omosaic-0.2.0-py3-none-any.whl",
             "packages/python/dist/omosaic-0.3.0-py3-none-any.whl",
             "packages/python/dist/omosaic-0.4.0-py3-none-any.whl",
             "research/classic-04/scores.json",
             "tests/v5-vectors.json", "landscape.js", "i18n.js", "llms.txt", "llms.zh-hans.txt"):
    ASSETS["/" + name] = name
for report in ("classic-04", "v5"):
    for suffix in (".md", ".zh-hans.md"):
        path = f"research/{report}{suffix}"
        ASSETS["/" + path] = path
    ASSETS[f"/research/{report}.zh-CN.md"] = f"research/{report}.zh-hans.md"
comparison = ROOT / "compare/web"
for name in ("app.js", "style.css", "chevron.svg", "summary.js", "results.json", "demos/crops.json"):
    ASSETS["/compare/web/" + name] = "compare/web/" + name
for folder in ("proof", "cases", "demos"):
    for image in (comparison / folder).glob("*.png"):
        name = image.relative_to(ROOT).as_posix()
        ASSETS["/" + name] = name
TYPES = {".md": "text/plain; charset=utf-8", ".ts": "text/plain; charset=utf-8",
         ".png": "image/png",
         ".txt": "text/plain; charset=utf-8", ".json": "application/json", ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
         ".css": "text/css", ".svg": "image/svg+xml", ".whl": "application/octet-stream"}
TTL = 1800
LIMIT = 32 * 1024 * 1024
images = OrderedDict()
lock = Lock()


def expire():
    while images and next(iter(images.values()))[0] <= time.monotonic():
        images.popitem(last=False)


def cleanup():
    while True:
        time.sleep(5)
        with lock:
            expire()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Keep capability URLs out of logs.

    def reply(self, status, body=b'', kind="text/plain; charset=utf-8"):
        static = status == 200 and self.path in ASSETS
        tag = 'W/"' + hashlib.sha256(body).hexdigest() + '"' if static else None
        if tag and tag == self.headers.get("If-None-Match"):
            status, body = 304, b""
        self.send_response(status)
        if static:
            self.send_header("ETag", tag)
            cache = "public, max-age=86400" if kind == "image/png" else "no-cache"
            self.send_header("Cache-Control", cache)
            self.send_header("Vary", "Accept-Encoding")
        else:
            self.send_header("Cache-Control", "no-store")
        if status == 304:
            self.end_headers()
            return
        self.send_header("Content-Type", kind)
        if static and len(body) >= 1024 and (
                kind.startswith("text/") or kind.startswith("application/json")):
            for item in self.headers.get("Accept-Encoding", "").lower().split(","):
                encoding, _, quality = item.strip().partition(";")
                if encoding.strip() == "gzip" and not re.fullmatch(r"\s*q=0(?:\.0*)?\s*", quality):
                    body = gzip.compress(body, compresslevel=6, mtime=0)
                    self.send_header("Content-Encoding", "gzip")
                    break
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Security-Policy", "default-src 'self'; img-src 'self' blob:; "
                         "style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def allowed(self, write=False):
        host = self.headers.get("Host")
        port = self.server.server_port
        if host not in (f"127.0.0.1:{port}", f"localhost:{port}"):
            return False
        return not write or self.headers.get("Origin") == f"http://{host}"

    def do_GET(self):
        if not self.allowed():
            return self.reply(403)
        if self.path in ASSETS:
            asset = ROOT / ASSETS[self.path]
            if not asset.is_file():
                return self.reply(404, b"Not found")
            return self.reply(200, asset.read_bytes(), TYPES[asset.suffix])
        with lock:
            expire()
            entry = images.get(self.path)
        if entry:
            return self.reply(200, entry[1], "image/png")
        self.reply(404, b"Not found or expired")

    do_HEAD = do_GET

    def do_POST(self):
        if self.path != "/blind" or not self.allowed(write=True):
            return self.reply(403)
        length = self.headers.get("Content-Length", "")
        if not re.fullmatch("[0-9]{1,9}", length) or not 32 < int(length) <= LIMIT:
            return self.reply(413)
        if self.headers.get("Content-Type") != "image/png":
            return self.reply(415)
        self.connection.settimeout(15)
        png = self.rfile.read(int(length))
        if len(png) != int(length) or not png.startswith(b'\x89PNG\r\n\x1a\n') or not png.endswith(b'IEND\xaeB`\x82'):
            return self.reply(400)
        path = "/blind/" + secrets.token_urlsafe(24) + ".png"
        with lock:
            expire()
            if len(images) >= 64 or sum(len(v[1]) for v in images.values()) + len(png) > LIMIT * 4:
                return self.reply(507)
            images[path] = (time.monotonic() + TTL, png)
        self.reply(201, path.encode())

    def do_DELETE(self):
        if not self.allowed(write=True):
            return self.reply(403)
        with lock:
            images.pop(self.path, None)
        self.reply(204)


class LocalServer(ThreadingHTTPServer):
    # Multiple tabs can request the editor and comparison assets at the same time.
    request_queue_size = 64


if __name__ == "__main__":
    httpd = LocalServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv)>1 else 8731), Handler)
    Thread(target=cleanup, daemon=True).start()
    print(f"OMosaic  http://127.0.0.1:{httpd.server_port}/", flush=True)
    httpd.serve_forever()
