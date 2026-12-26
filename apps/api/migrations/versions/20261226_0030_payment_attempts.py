"""Keep failed attempts and enforce one open or paid attempt per booking.

Revision ID: 20261226_0030
Revises: 20261216_0029
"""

import sqlalchemy as sa
from alembic import op

revision = '20261226_0030'
down_revision = '20261216_0029'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index(
        'uq_payment_open_or_paid_booking',
        'payments',
        ['booking_id'],
        unique=True,
        postgresql_where=sa.text("status <> 'failed'"),
        sqlite_where=sa.text("status <> 'failed'"),
    )
    op.drop_index('uq_payment_single_booking', table_name='payments')


def downgrade() -> None:
    # Fail before dropping any guard if retry history makes the old model impossible.
    # A downgrade must never erase financial records to make the index fit.
    op.create_index('uq_payment_single_booking', 'payments', ['booking_id'], unique=True)
    op.drop_index('uq_payment_open_or_paid_booking', table_name='payments')
