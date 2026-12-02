"""One real, isolated HTTP service. Only loopback is bound, no host port."""
import os
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path("/workspace")
class Desk(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path in ["/api/nodes", "/api/empty"]:
            data=[] if self.path=="/api/empty" else [{"name":variant,"status":"ok"},{"name":"night shift","status":"failed"},{"name":"backup","status":"failed"}]
            body=json.dumps(data).encode()
            self.send_response(200)
            self.send_header("Content-Type","application/json")
            self.send_header("Content-Length",str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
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
    (ROOT / "api.url").write_text("http://127.0.0.1:"+str(server.server_port)+"\n")
    (ROOT / ".academy-ready").touch()
    server.serve_forever()
