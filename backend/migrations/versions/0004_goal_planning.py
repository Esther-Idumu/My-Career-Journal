"""Give existing goals a custom period and no parent."""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"


def upgrade():
    op.add_column(
        "goals",
        sa.Column(
            "period_type", sa.String(12), nullable=False, server_default="custom"
        ),
    )
    op.add_column(
        "goals",
        sa.Column("priority", sa.String(8), nullable=False, server_default="medium"),
    )
    if op.get_bind().dialect.name == "sqlite":
        op.execute(
            "ALTER TABLE goals ADD COLUMN parent_goal_id CHAR(32) REFERENCES goals(id)"
        )
    else:
        op.add_column(
            "goals",
            sa.Column(
                "parent_goal_id",
                sa.Uuid(),
                sa.ForeignKey("goals.id", name="goal_parent_fk"),
            ),
        )
    op.create_index("goal_parent", "goals", ["user_id", "parent_goal_id"])


def downgrade():
    op.drop_index("goal_parent", table_name="goals")
    for column in ("parent_goal_id", "priority", "period_type"):
        op.drop_column("goals", column)
