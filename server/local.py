"""Loopback-only PostgreSQL launcher for the local demo."""

from pathlib import Path
import secrets
import subprocess
import sys
import pgserver
from waitress import serve
from app import app, initialize

base = Path(__file__).resolve().parents[2] / "supplydesk-data"
base.mkdir(mode=0o700, exist_ok=True)
data = base / "pgdata"
secret = base / "password"
bin_dir = Path(pgserver.__file__).parent / "pginstall" / "bin"


def run(tool, *args, check=True):
    return subprocess.run(
        [str(bin_dir / (tool + ".exe")), "-D", str(data), *args], check=check
    )


if not (data / "PG_VERSION").exists():
    if not secret.exists():
        secret.write_text(secrets.token_urlsafe(32))
    run(
        "initdb",
        "-U",
        "desk",
        "-A",
        "scram-sha-256",
        "--pwfile",
        str(secret),
        "--locale=C",
        "-E",
        "UTF8",
    )

if "--stop-db" in sys.argv:
    run("pg_ctl", "stop")
    sys.exit()

if run("pg_ctl", "status", check=False).returncode:
    run(
        "pg_ctl",
        "-l",
        str(base / "postgres.log"),
        "-o",
        "-h 127.0.0.1 -p 55432",
        "-w",
        "start",
    )
app.config["DB"] = dict(
    host="127.0.0.1",
    port=55432,
    dbname="postgres",
    user="desk",
    password=secret.read_text(),
    connect_timeout=5,
)
initialize()
if "--accounts" in sys.argv:
    from accounts import manage

    manage(app.config["DB"])
    sys.exit()
print("SupplyDesk at http://127.0.0.1:8080", flush=True)
serve(app, host="127.0.0.1", port=8080)
