"""The trial page's server: serves the built page and takes reports (POST /report, at most 64 KiB) into a folder.
   python3 -I report-server.py <built page folder> <reports folder> [port]
Made-up test output only; run it only while the phone trials run."""
import http.server, pathlib, sys, time

PAGE, REPORTS = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]).resolve()
PORT = int(sys.argv[3]) if len(sys.argv) > 3 else 8765
REPORTS.mkdir(parents=True, exist_ok=True)

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PAGE), **kwargs)

    def do_POST(self):
        length = int(self.headers.get('content-length') or 0)
        if self.path != '/report' or not 0 < length <= 64 * 1024:
            self.send_error(400)
            return
        text = self.rfile.read(length).decode('utf-8', 'replace')
        (REPORTS / f'{time.strftime("%H%M%S")}-{time.time_ns() % 10**6}.txt').write_text(text)
        self.send_response(204)
        self.end_headers()

http.server.ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
