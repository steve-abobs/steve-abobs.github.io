"""Собрать сайт и раздавать только публичные файлы на localhost."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory

from build_contacts import build_contacts
from build_site import build_site


def main():
    build_contacts()
    with TemporaryDirectory() as tmp:
        site = Path(tmp) / "site"
        build_site(site)
        handler = partial(SimpleHTTPRequestHandler, directory=str(site))
        with ThreadingHTTPServer(("127.0.0.1", 8000), handler) as server:
            print("http://127.0.0.1:8000/  (Ctrl+C для остановки)", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__ == "__main__":
    main()
