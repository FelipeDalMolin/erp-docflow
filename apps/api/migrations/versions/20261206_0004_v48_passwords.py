"""Persistent private login credentials and shared attempt limits."""

from alembic import op

revision = "20261206_0004"
down_revision = "20261205_0003"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
CREATE TABLE v48_password_credentials (
 user_id uuid PRIMARY KEY REFERENCES v48_users(id),
 password_hash text NOT NULL,
 reset_required boolean NOT NULL DEFAULT false,
 changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE v48_auth_attempts (
 bucket text PRIMARY KEY,
 window_started_at timestamptz NOT NULL DEFAULT now(),
 attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0)
);
""")


def downgrade():
    op.execute("DROP TABLE v48_auth_attempts; DROP TABLE v48_password_credentials;")
