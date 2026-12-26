#!/usr/bin/env python3
"""Serve the website and refresh connected preview browsers when files change."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
import argparse
import json
import os


ROOT = Path(__file__).resolve().parent
IMAGE_DIR = ROOT / "images"
IMAGE_EXTENSIONS = {".avif", ".gif", ".jpeg", ".jpg", ".png", ".svg", ".webp"}
VERSION_PATH = "/__local_preview_version__"


def preview_version():
    paths = [ROOT / "index.html", ROOT / "content.json"]
    if IMAGE_DIR.is_dir():
        paths += sorted(p for p in IMAGE_DIR.iterdir() if p.is_file() and p.suffix.lower() in IMAGE_EXTENSIONS)
    return [(p.name, p.stat().st_mtime_ns, p.stat().st_size) for p in paths if p.exists()]


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def serve_request(self, head_only=False):
        path = unquote(urlsplit(self.path).path)
        if path == VERSION_PATH:
            content = json.dumps(preview_version()).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            if not head_only:
                self.wfile.write(content)
            return

        if path in {"/", "/index.html", "/content.json"}:
            return super().do_HEAD() if head_only else super().do_GET()

        # Serve only individual image files, never directory listings or symlinks outside images/.
        prefix = "/images/"
        name = path[len(prefix):] if path.startswith(prefix) else ""
        image = IMAGE_DIR / name
        if (name and name not in {".", ".."} and "/" not in name and "\\" not in name
                and image.suffix.lower() in IMAGE_EXTENSIONS and image.is_file()
                and image.resolve().parent == IMAGE_DIR.resolve()):
            return super().do_HEAD() if head_only else super().do_GET()
        self.send_error(404, "File not found")

    def do_GET(self):
        self.serve_request()

    def do_HEAD(self):
        self.serve_request(head_only=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Preview the artist website on the local network")
    parser.add_argument("--port", type=int, default=4173, help="port to listen on (default: 4173)")
    args = parser.parse_args()
    os.chdir(ROOT)
    server = ThreadingHTTPServer(("0.0.0.0", args.port), PreviewHandler)
    print(f"Preview listening on port {args.port}. Open http://<this-computer-wifi-ip>:{args.port}/", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
