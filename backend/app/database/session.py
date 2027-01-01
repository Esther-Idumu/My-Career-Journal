from functools import lru_cache

from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool

from ..core.config import database_url


def make_engine(url):
    if url.drivername != "postgresql+psycopg":
        raise ValueError("A PostgreSQL connection using psycopg is required")
    return create_engine(
        url,
        hide_parameters=True,
        poolclass=NullPool,
        connect_args={"prepare_threshold": None, "connect_timeout": 10},
    )


@lru_cache
def engine():
    return make_engine(database_url())
