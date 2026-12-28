from functools import lru_cache

from sqlalchemy import create_engine, event
from sqlalchemy.pool import NullPool

from ..core.config import database_url


def make_engine(url):
    if url.get_backend_name() == "sqlite":
        engine = create_engine(
            url,
            hide_parameters=True,
            connect_args={"check_same_thread": False, "timeout": 15},
        )

        @event.listens_for(engine, "connect")
        def pragma(conn, _):
            conn.isolation_level = None
            conn.execute("PRAGMA foreign_keys=ON")

        @event.listens_for(engine, "begin")
        def begin(conn):
            conn.exec_driver_sql(
                "BEGIN IMMEDIATE"
                if conn.get_execution_options().get("write")
                else "BEGIN"
            )

        return engine
    return create_engine(
        url,
        hide_parameters=True,
        poolclass=NullPool,
        connect_args={"prepare_threshold": None, "connect_timeout": 10},
    )


@lru_cache
def engine():
    return make_engine(database_url())
