"""NEXUS starter service. Implement infrastructure around this ready application."""
import os
from http.server import BaseHTTPRequestHandler, HTTPServer

def release():
    return os.environ.get('RELEASE', 'v1')

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != '/health':
            self.send_error(404)
            return
        body=(release()+'\n').encode()
        self.send_response(200)
        self.send_header('Content-Type','text/plain; charset=utf-8')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def log_message(self,*args):
        pass

if __name__ == '__main__':
    HTTPServer(('0.0.0.0',8080),Handler).serve_forever()
