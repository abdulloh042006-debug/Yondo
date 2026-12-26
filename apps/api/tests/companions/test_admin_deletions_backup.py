from datetime import UTC, datetime, timedelta
from uuid import UUID

import pytest

from yondo_api.account.models import AccountDeletionRequest

DELETION = "/api/v1/account/deletion"


@pytest.mark.asyncio
async def test_admin_deletions_lists_old_pending_separately_from_history(prepared):
    e, client = prepared, prepared['client']
    owner = UUID(e['owner_id'])
    customer = UUID((await client.get('/api/v1/auth/me', headers=e['customer'])).json()['id'])
    now = datetime.now(UTC)
    older = AccountDeletionRequest(
        user_id=owner, status='pending', requested_at=now - timedelta(days=30), due_at=now,
    )
    later = AccountDeletionRequest(
        user_id=customer, status='pending', requested_at=now - timedelta(days=5),
        due_at=now + timedelta(days=24),
    )
    history = [
        AccountDeletionRequest(
            user_id=owner, status='cancelled', requested_at=now - timedelta(minutes=300 - i),
            due_at=now + timedelta(days=28), cancelled_at=now,
        )
        for i in range(200)
    ]
    async with e['app'].state.db_session_factory() as session:
        session.add_all([older, later, *history])
        await session.flush()
        older_id, later_id = str(older.id), str(later.id)
        await session.commit()
    queue = '/api/v1/admin/account-deletions'
    forbidden = await client.get(queue, headers=e['customer'], params={'view': 'pending'})
    assert forbidden.status_code == 403
    legacy = await client.get(queue, headers=e['admin'])
    assert len(legacy.json()) == 200
    assert all(row['status'] == 'cancelled' for row in legacy.json())
    first = await client.get(queue, headers=e['admin'], params={'view': 'pending', 'limit': 1})
    assert [row['id'] for row in first.json()] == [older_id]
    next_page = await client.get(
        queue, headers=e['admin'], params={'view': 'pending', 'limit': 1, 'offset': 1}
    )
    assert [row['id'] for row in next_page.json()] == [later_id]
    assert (await client.delete(DELETION, headers=e['owner'])).status_code == 204
    pending = await client.get(queue, headers=e['admin'], params={'view': 'pending'})
    assert [row['id'] for row in pending.json()] == [later_id]
    past = await client.get(queue, headers=e['admin'], params={'view': 'history', 'offset': 200})
    assert [row['id'] for row in past.json()] == [older_id]
    row = past.json()[0]
    assert row['status'] == 'cancelled'
    assert row['cancelled_at'] and row['completed_at'] is None
    assert row['due_at'] != row['cancelled_at']
