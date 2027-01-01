"""Shared, expiring request counters. Safe to install before the API upgrade."""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"


def upgrade():
    op.create_table(
        "rate_limits",
        sa.Column("key", sa.LargeBinary(), primary_key=True),
        sa.Column("hits", sa.Integer(), nullable=False),
        sa.Column("expires", sa.BigInteger(), nullable=False),
    )
    op.create_index("ix_rate_limits_expires", "rate_limits", ["expires"])


def downgrade():
    op.drop_table("rate_limits")
