"""Retain a private retry pointer for account-erased shop logos.

Revision ID: 20261216_0029
Revises: 20261119_0028
"""

import sqlalchemy as sa
from alembic import op

revision = '20261216_0029'
down_revision = '20261119_0028'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('vendor_shops', sa.Column('logo_cleanup_key', sa.String(255), nullable=True))


def downgrade() -> None:
    op.drop_column('vendor_shops', 'logo_cleanup_key')
