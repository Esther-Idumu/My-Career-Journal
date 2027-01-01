"""Disposable local PostgreSQL cluster for tests. Never reads app connection strings."""

import atexit
import os
import secrets
import shutil
import socket
import subprocess
import tempfile
from contextlib import contextmanager
from functools import lru_cache
from pathlib import Path
from uuid import uuid4

from sqlalchemy import URL

from backend.app.database.session import make_engine


@contextmanager
def cluster():
    binary = shutil.which("initdb")
    folder = Path(
        os.environ.get("PG_BIN")
        or (Path(binary).parent if binary else "C:/Program Files/PostgreSQL/17/bin")
    )

    def run(tool, *args):
        subprocess.run(
            [str(folder / tool), *args], check=True, stdout=subprocess.DEVNULL
        )

    with tempfile.TemporaryDirectory(prefix="career-tests-") as temp:
        data = Path(temp) / "data"
        password = secrets.token_hex(24)
        pw = Path(temp) / "password"
        pw.write_text(password, encoding="ascii")
        run(
            "initdb",
            "-D",
            data,
            "-U",
            "journal_test",
            "--pwfile",
            pw,
            "-A",
            "scram-sha-256",
            "-E",
            "UTF8",
            "--locale=C",
            "--no-sync",
        )
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        run(
            "pg_ctl",
            "-D",
            data,
            "-l",
            Path(temp) / "postgres.log",
            "-o",
            f"-p {port} -h 127.0.0.1",
            "-w",
            "start",
        )
        try:
            yield URL.create(
                "postgresql+psycopg",
                username="journal_test",
                password=password,
                host="127.0.0.1",
                port=port,
                database="postgres",
            )
        finally:
            run("pg_ctl", "-D", data, "-m", "fast", "-w", "stop")


@lru_cache
def local_cluster():
    manager = cluster()
    url = manager.__enter__()
    atexit.register(manager.__exit__, None, None, None)
    return url


def temporary_engine():
    url = local_cluster()
    name = "journal_" + uuid4().hex
    admin = make_engine(url)
    with admin.connect().execution_options(isolation_level="AUTOCOMMIT") as connection:
        connection.exec_driver_sql("CREATE DATABASE " + name)
    return make_engine(url.set(database=name))
