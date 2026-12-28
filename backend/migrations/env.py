from alembic import context

from backend.app.database.base import Base
from backend.app.database.session import engine
from backend.app.models import account, review  # noqa: F401


def run(connection):
    context.configure(
        connection=connection,
        target_metadata=Base.metadata,
        transactional_ddl=True,
        include_object=lambda obj, name, kind, reflected, other: (
            not (kind == "table" and name in {"accounts", "sessions", "journal"})
        ),
    )
    with context.begin_transaction():
        context.run_migrations()


provided = context.config.attributes.get("connection")
if provided is not None:
    run(provided)
else:
    with engine().begin() as conn:
        run(conn)
