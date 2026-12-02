"""Real TLS endpoint with a local, ephemeral exercise certificate."""
import ssl
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        body=b"NEXUS secure delivery\n"
        self.send_response(200 if self.path=="/health" else 404)
        self.end_headers()
        self.wfile.write(body)
    def log_message(self,*args): pass
server=HTTPServer(("127.0.0.1",8443),Handler)
context=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
context.load_cert_chain("/workspace/trust.pem","/workspace/tls.key")
server.socket=context.wrap_socket(server.socket,server_side=True)
Path("/workspace/.academy-ready").touch()
server.serve_forever()
