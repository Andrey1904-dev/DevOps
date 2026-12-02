import os
from http.server import BaseHTTPRequestHandler,HTTPServer
class App(BaseHTTPRequestHandler):
 def do_GET(self):
  body=(os.environ.get('RELEASE','v1')+'\n').encode()
  self.send_response(200)
  self.end_headers()
  self.wfile.write(body)
 def log_message(self,*args):pass
HTTPServer(('0.0.0.0',8080),App).serve_forever()
