"""Copy legacy rows once, retaining the source tables for recovery."""

from alembic import op

from backend.scripts.legacy import convert

revision = "0002"
down_revision = "0001"


def upgrade():
    convert(op.get_bind())


def downgrade():
    raise RuntimeError("Restore the pre-migration backup to roll back safely.")
