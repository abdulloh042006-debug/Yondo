"""Isolated real FastAPI backend, SQLite and DEMO seed with local OTP, storage and identity.

Usage: python server.py <port> <sqlite-file|--temporary> [--simulator] [--push-relay]
YONDO_WEB_DIST may point at a built web/mobile client. No persistent DB, credentials,
external integrations, public bind address or .env settings are inherited by browser tests.
"""

import os
import signal
import sys
import tempfile
from pathlib import Path


def stop_server(_signum, _frame):
    # Uvicorn replays SIGTERM after graceful shutdown. Its default action
    # would skip the TemporaryDirectory cleanup and leave the DEMO database.
    raise SystemExit(0)


if __name__ == '__main__':
    signal.signal(signal.SIGTERM, stop_server)
    sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'infra' / 'deploy' / 'demo'))
    for key in list(os.environ):
        if key.startswith('YONDO_') and key not in {
            'YONDO_AUTH_OTP_IP_RATE_LIMIT_PER_MINUTE', 'YONDO_AUTH_OTP_MAX_PER_HOUR',
            'YONDO_AUTH_OTP_MAX_PER_DAY', 'YONDO_AUTH_REQUIRE_PASSWORD_SETUP', 'YONDO_WEB_DIST',
        }:
            del os.environ[key]
    os.environ.pop('RENDER_EXTERNAL_URL', None)
    if '--simulator' in sys.argv:
        os.environ['YONDO_DEMO_PUBLIC_URL'] = 'https://127.0.0.1'
    if 'YONDO_WEB_DIST' in os.environ:
        os.environ['YONDO_WEB_DIST'] = str(Path(os.environ['YONDO_WEB_DIST']).resolve())
    if len(sys.argv) > 2 and sys.argv[2] != '--temporary':
        sys.argv[2] = str(Path(sys.argv[2]).resolve())
    # Pydantic Settings reads .env in the cwd, even if shell variables were cleared.
    with tempfile.TemporaryDirectory(prefix='yondo-e2e-') as work:
        if len(sys.argv) > 2 and sys.argv[2] == '--temporary':
            sys.argv[2] = str(Path(work) / 'demo.db')
        original = Path.cwd()
        os.chdir(work)
        try:
            import demo_app

            if '--push-relay' in sys.argv:
                import push_relay

                push_relay.install(demo_app)
            demo_app.run()
        finally:
            os.chdir(original)
