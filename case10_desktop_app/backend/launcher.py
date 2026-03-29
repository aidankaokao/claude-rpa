"""
RPA Studio — Desktop launcher
Starts the FastAPI backend in a background thread, then opens a native
desktop window (pywebview) pointing at http://127.0.0.1:8010.

Usage
-----
  Development : python launcher.py
  Packaged    : built via build.sh (macOS/Linux) or build.bat (Windows)
"""

from __future__ import annotations
import asyncio
import os
import sys
import threading
import time
from pathlib import Path


# ── Path resolution (handles both dev and PyInstaller frozen bundle) ──────────

if getattr(sys, 'frozen', False):
    # Read-only bundle content (sys._MEIPASS for --onedir is the _internal dir)
    _BUNDLE_DIR = Path(sys._MEIPASS)
    # Writable location — next to the .exe / .app
    _EXE_DIR = Path(sys.executable).parent
    # On macOS the executable lives inside RPA_Studio.app/Contents/MacOS/
    # Go up to the folder that *contains* the .app so the DB is accessible
    if sys.platform == 'darwin':
        _p = _EXE_DIR
        while _p != _p.parent:
            if _p.suffix == '.app':
                _EXE_DIR = _p.parent
                break
            _p = _p.parent
else:
    _BUNDLE_DIR = Path(__file__).parent
    _EXE_DIR = Path(__file__).parent

# Expose paths to other modules via env vars (read before they import)
os.environ['STATIC_DIR'] = str(_BUNDLE_DIR / 'static')
os.environ['DATA_DIR'] = str(_EXE_DIR)
os.chdir(str(_EXE_DIR))


# ── Import the FastAPI app (must come after env vars are set) ─────────────────

from main import app  # noqa: E402


# ── Server ────────────────────────────────────────────────────────────────────

_HOST = '127.0.0.1'
_PORT = 8010


def _run_server() -> None:
    import uvicorn
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    config = uvicorn.Config(
        app,
        host=_HOST,
        port=_PORT,
        log_level='error',
        loop='asyncio',
    )
    server = uvicorn.Server(config)
    loop.run_until_complete(server.serve())


def _wait_for_server(timeout: float = 15.0) -> bool:
    """Poll /health until the server responds or timeout is reached."""
    import urllib.request
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            urllib.request.urlopen(f'http://{_HOST}:{_PORT}/health', timeout=1)
            return True
        except Exception:
            time.sleep(0.25)
    return False


# ── Main ──────────────────────────────────────────────────────────────────────

def main() -> None:
    # Start backend in a daemon thread
    server_thread = threading.Thread(target=_run_server, daemon=True)
    server_thread.start()

    if not _wait_for_server():
        print('ERROR: Backend server did not start within 15 seconds.', file=sys.stderr)
        sys.exit(1)

    url = f'http://{_HOST}:{_PORT}'

    try:
        import webview
        webview.create_window(
            'RPA Studio',
            url,
            width=1280,
            height=820,
            min_size=(800, 600),
            resizable=True,
        )
        webview.start()
    except ImportError:
        # pywebview not installed — fall back to system browser
        import webbrowser
        webbrowser.open(url)
        print(f'RPA Studio is running at {url}')
        print('Close this window (Ctrl+C) to stop the server.')
        try:
            while server_thread.is_alive():
                time.sleep(1)
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
