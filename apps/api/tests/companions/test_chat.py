from uuid import UUID

import pytest
from sqlalchemy import select

from yondo_api.chat.models import ChatAccessTicket, ChatMessage
from yondo_api.chat.service import ticket_digest

from .test_bookings import booking_payload, setup_bookable_companion


@pytest.mark.asyncio
async def test_booking_chat_private_messages_read_cursors_and_one_time_ticket(prepared):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    booking = await client.post(
        '/api/v1/bookings', headers=e['customer'], json=booking_payload(service['id'])
    )
    assert booking.status_code == 201
    booking_id = booking.json()['id']

    posted = await client.post(
        f'/api/v1/chat/bookings/{booking_id}/messages',
        headers=e['customer'],
        json={'kind': 'meeting_point', 'body': 'Main entrance'},
    )
    assert posted.status_code == 201, posted.text
    assert posted.json()['kind'] == 'meeting_point'
    history = await client.get(f'/api/v1/chat/bookings/{booking_id}/messages', headers=e['owner'])
    assert history.status_code == 200
    assert [message['kind'] for message in history.json()] == ['system', 'meeting_point']
    assert history.json()[0]['system_code'] == 'booking_requested'
    assert posted.json()['sender_id'] == booking.json()['customer_id']
    assert history.json()[1]['sender_id'] is None
    assert history.json()[1]['body'] == 'Main entrance'
    assert booking.json()['customer_id'] not in history.text

    unread = await client.get('/api/v1/chat/unread', headers=e['owner'])
    assert unread.status_code == 200
    assert unread.json() == [{'booking_id': booking_id, 'unread_count': 1}]
    read = await client.post(f'/api/v1/chat/bookings/{booking_id}/read', headers=e['owner'])
    assert read.json()['unread_count'] == 0
    assert (await client.get('/api/v1/chat/unread', headers=e['owner'])).json() == []

    ticket_response = await client.post(
        f'/api/v1/chat/bookings/{booking_id}/socket-ticket', headers=e['customer']
    )
    assert ticket_response.status_code == 200
    digest = ticket_digest(ticket_response.json()['ticket'])
    async with e['app'].state.db_session_factory() as session:
        ticket = await session.scalar(
            select(ChatAccessTicket).where(ChatAccessTicket.token_hash == digest)
        )
        assert ticket is not None
        ticket.consumed_at = ticket.expires_at
        await session.commit()
    outsider = await client.get(f'/api/v1/chat/bookings/{booking_id}/messages', headers=e['other'])
    assert outsider.status_code == 404
    async with e['app'].state.db_session_factory() as session:
        messages = list(
            await session.scalars(
                select(ChatMessage).where(ChatMessage.booking_id == UUID(booking_id))
            )
        )
        assert len(messages) == 2


@pytest.mark.asyncio
async def test_chat_rejects_closed_booking_and_invalid_messages(prepared):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    booking = await client.post(
        '/api/v1/bookings', headers=e['customer'], json=booking_payload(service['id'])
    )
    booking_id = booking.json()['id']
    cancelled = await client.post(
        f'/api/v1/bookings/{booking_id}/cancel', headers=e['customer'], json={}
    )
    assert cancelled.status_code == 200
    closed = await client.post(
        f'/api/v1/chat/bookings/{booking_id}/messages',
        headers=e['customer'],
        json={'body': 'hello'},
    )
    assert closed.status_code == 409


async def test_companion_messages_and_booking_detail_do_not_expose_account_ids(prepared):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    created = await client.post(
        '/api/v1/bookings', headers=e['customer'], json=booking_payload(service['id'])
    )
    bid = created.json()['id']
    customer_id = created.json()['customer_id']
    assert customer_id and e['owner_id'] not in created.text
    for route in ['/api/v1/bookings', f'/api/v1/bookings/{bid}']:
        mine = await client.get(route, headers=e['customer'])
        theirs = await client.get(route, headers=e['owner'])
        assert customer_id in mine.text and e['owner_id'] not in mine.text
        assert theirs.status_code == 200 and customer_id not in theirs.text
    accepted = await client.post(f'/api/v1/bookings/{bid}/accept', headers=e['owner'])
    assert accepted.status_code == 200 and accepted.json()['customer_id'] is None
    url = f'/api/v1/chat/bookings/{bid}/messages'
    text = 'DEMO meeting place'
    message = await client.post(url, headers=e['owner'], json={'body': text})
    assert message.json()['sender_id'] == e['owner_id']
    incoming = await client.get(url, headers=e['customer'])
    assert e['owner_id'] not in incoming.text
    received = incoming.json()[-1]
    assert received['sender_id'] is None and received['kind'] == 'text'
    assert received['body'] == text


async def test_chat_pages_include_messages_created_at_the_same_instant(prepared):
    from datetime import UTC, datetime

    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    booking = await client.post(
        '/api/v1/bookings', headers=e['customer'], json=booking_payload(service['id'])
    )
    bid = booking.json()['id']
    url = f'/api/v1/chat/bookings/{bid}/messages'
    async with e['app'].state.db_session_factory() as session:
        dt = datetime(2099, 1, 1, tzinfo=UTC)
        for n in range(1, 6):
            session.add(ChatMessage(
                booking_id=UUID(bid), sender_id=UUID(e['owner_id']), id=UUID(int=n),
                kind='text', body=f'DEMO {n}', created_at=dt,
            ))
        await session.commit()
    page = (await client.get(url, params={'limit': 2}, headers=e['customer'])).json()
    assert [m['body'] for m in page] == ['DEMO 4', 'DEMO 5']
    params = {'before': page[0]['created_at'], 'before_id': page[0]['id'], 'limit': 2}
    previous = (await client.get(url, params=params, headers=e['customer'])).json()
    assert [m['body'] for m in previous] == ['DEMO 2', 'DEMO 3']
    assert all(m['sender_id'] is None for m in page + previous)
    del params['before']
    invalid = await client.get(url, params=params, headers=e['customer'])
    assert invalid.status_code == 422 and invalid.json()['code'] == 'invalid_chat_cursor'
