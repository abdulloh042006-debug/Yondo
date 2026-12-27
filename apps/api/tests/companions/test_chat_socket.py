"""Exercise the real ASGI route and session store, isolating only the Redis transport."""

import asyncio
import json
from contextlib import asynccontextmanager
from urllib.parse import urlencode
from uuid import UUID

import pytest

from yondo_api.models.user import UserRole, UserRoleType

from .test_bookings import booking_payload, setup_bookable_companion


class LocalChannel:
    def __init__(self):
        self.events = asyncio.Queue()
        self.channel = None

    def pubsub(self):
        return self

    async def subscribe(self, channel):
        self.channel = channel

    async def publish(self, channel, data):
        if self.channel == channel:
            self.events.put_nowait({'type': 'message', 'data': data.encode()})

    async def get_message(self, *, ignore_subscribe_messages, timeout):
        return await self.events.get()

    async def unsubscribe(self, channel):
        self.channel = None

    async def aclose(self):
        pass


@asynccontextmanager
async def connect(app, booking_id, ticket):
    path = f'/api/v1/chat/ws/{booking_id}'
    scope = {
        'type': 'websocket',
        'asgi': {'version': '3.0'},
        'scheme': 'ws',
        'path': path,
        'query_string': urlencode({'ticket': ticket}).encode(),
        'headers': [],
        'client': ('127.0.0.1', 12345),
        'server': ('localhost', 80),
        'subprotocols': [],
    }
    incoming, outgoing = asyncio.Queue(), asyncio.Queue()
    task = asyncio.create_task(app(scope, incoming.get, outgoing.put))
    incoming.put_nowait({'type': 'websocket.connect'})

    async def receive():
        return await asyncio.wait_for(outgoing.get(), 10)

    try:
        yield receive
    finally:
        incoming.put_nowait({'type': 'websocket.disconnect', 'code': 1000})
        await asyncio.wait_for(task, 10)


async def setup_socket(e, monkeypatch):
    service = await setup_bookable_companion(e)
    result = await e['client'].post(
        '/api/v1/bookings', headers=e['customer'], json=booking_payload(service['id'])
    )
    booking = result.json()
    issued = await e['client'].post(
        f'/api/v1/chat/bookings/{booking["id"]}/socket-ticket', headers=e['customer']
    )
    assert issued.status_code == 200
    monkeypatch.setattr(e['app'].state, 'redis', LocalChannel())
    return booking, issued.json()['ticket']


async def test_unredeemed_ticket_stops_working_on_logout(prepared, monkeypatch):
    e = prepared
    booking, ticket = await setup_socket(e, monkeypatch)
    logout = await e['client'].post('/api/v1/auth/logout', headers=e['customer'])
    assert logout.status_code == 204
    async with connect(e['app'], booking['id'], ticket) as receive:
        assert (await receive())['type'] == 'websocket.close'


@pytest.mark.parametrize('revocation', ['logout', 'role'])
async def test_live_chat_rechecks_participant_and_issuing_session(
    prepared, monkeypatch, revocation
):
    e = prepared
    booking, ticket = await setup_socket(e, monkeypatch)
    bid = booking['id']
    url = f'/api/v1/chat/bookings/{bid}/messages'
    async with connect(e['app'], bid, ticket) as receive:
        assert (await receive())['type'] == 'websocket.accept'
        async with connect(e['app'], bid, ticket) as replay:
            assert (await replay())['code'] == 4401
        first = await e['client'].post(url, headers=e['owner'], json={'body': 'DEMO one'})
        assert first.status_code == 201
        delivered = await receive()
        assert delivered['type'] == 'websocket.send'
        assert e['owner_id'] not in delivered['text']
        assert json.loads(delivered['text'])['body'] == 'DEMO one'
        if revocation == 'logout':
            logout = await e['client'].post('/api/v1/auth/logout', headers=e['customer'])
            assert logout.status_code == 204
        else:
            async with e['app'].state.db_session_factory() as session:
                key = (UUID(booking['customer_id']), UserRoleType.CUSTOMER)
                await session.delete(await session.get(UserRole, key))
                await session.commit()
            assert (
                await e['client'].get('/api/v1/chat/unread', headers=e['customer'])
            ).json() == []
        second = await e['client'].post(url, headers=e['owner'], json={'body': 'DEMO two'})
        assert second.status_code == 201
        assert (await receive())['type'] == 'websocket.close'
    assert e['app'].state.redis.channel is None


async def test_legacy_ticket_without_a_session_cannot_be_redeemed(prepared, monkeypatch):
    from sqlalchemy import update

    from yondo_api.chat.models import ChatAccessTicket

    e = prepared
    booking, ticket = await setup_socket(e, monkeypatch)
    async with e['app'].state.db_session_factory() as session:
        await session.execute(update(ChatAccessTicket).values(auth_session_id=None))
        await session.commit()
    async with connect(e['app'], booking['id'], ticket) as receive:
        assert (await receive())['code'] == 4401


async def test_postgres_concurrent_ticket_redemption_and_first_read(prepared, monkeypatch):
    e = prepared
    if e['app'].state.db_engine.dialect.name != 'postgresql':
        pytest.skip('Concurrent independent transactions require PostgreSQL')
    booking, ticket = await setup_socket(e, monkeypatch)
    bid = booking['id']
    async with connect(e['app'], bid, ticket) as a, connect(e['app'], bid, ticket) as b:
        results = await asyncio.gather(a(), b())
        assert sorted(event['type'] for event in results) == ['websocket.accept', 'websocket.close']
        assert next(item for item in results if item['type'] == 'websocket.close')['code'] == 4401
    responses = await asyncio.gather(
        *(
            e['client'].post(f'/api/v1/chat/bookings/{bid}/read', headers=e['customer'])
            for _ in range(4)
        )
    )
    assert all(res.status_code == 200 and res.json()['unread_count'] == 0 for res in responses)
