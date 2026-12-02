"""One real, isolated HTTP service. Only loopback is bound, no host port."""
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path("/workspace")
class Desk(BaseHTTPRequestHandler):
    def do_GET(self):
        responses = {"/health": f"NEXUS ready {variant}\n", "/dispatch": f"receipt:{variant}:accepted\n"}
        value = responses.get(self.path)
        if value is None:
            self.send_error(404)
            return
        body = value.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        return

if __name__ == "__main__":
    variant = os.environ.get("NETWORK_VARIANT", "coast")
    server = HTTPServer(("127.0.0.1", 0), Desk)
    (ROOT / ".academy-ready").touch()
    server.serve_forever()
