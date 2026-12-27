"""Bind short-lived booking chat tickets to their issuing session.

Revision ID: 20261227_0031
Revises: 20261226_0030
"""

import sqlalchemy as sa
from alembic import op

revision = '20261227_0031'
down_revision = '20261226_0030'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # There is no trustworthy way to backfill the session of a legacy ticket.
    # Keep the row, but clients must request a new ticket to reconnect.
    with op.batch_alter_table('chat_access_tickets') as batch:
        batch.add_column(sa.Column('auth_session_id', sa.Uuid(), nullable=True))
        batch.create_foreign_key(
            'fk_chat_ticket_session',
            'auth_sessions',
            ['auth_session_id'],
            ['id'],
            ondelete='CASCADE',
        )
        batch.create_index('ix_chat_access_tickets_auth_session_id', ['auth_session_id'])


def downgrade() -> None:
    with op.batch_alter_table('chat_access_tickets') as batch:
        batch.drop_index('ix_chat_access_tickets_auth_session_id')
        batch.drop_constraint('fk_chat_ticket_session', type_='foreignkey')
        batch.drop_column('auth_session_id')
