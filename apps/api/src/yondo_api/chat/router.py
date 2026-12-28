from __future__ import annotations

import asyncio
import secrets
from datetime import datetime, timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Request, WebSocket, WebSocketDisconnect
from sqlalchemy import func, or_, select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from yondo_api.api.errors import ApplicationError
from yondo_api.bookings.models import Booking
from yondo_api.bookings.router import _participant, visible_bookings
from yondo_api.chat.models import ChatAccessTicket, ChatMessage, ChatReadCursor
from yondo_api.chat.schemas import (
    ChatMessageResponse,
    ChatMessageWrite,
    ChatReadResult,
    ChatSocketTicket,
    ChatUnreadItem,
)
from yondo_api.chat.service import booking_chat_enabled, now_utc, publish, ticket_digest
from yondo_api.companions.dependencies import Principal, Session
from yondo_api.companions.models import CompanionApplication, CompanionProfile
from yondo_api.models.auth import AuthSession
from yondo_api.notifications.service import enqueue_booking_notice

router = APIRouter(prefix='/chat', tags=['booking chat'])


async def _booking(session: Session, booking_id: UUID, user_id: UUID) -> Booking:
    booking = await session.get(Booking, booking_id)
    if booking is None:
        raise ApplicationError('booking_not_found', 'Booking not found', 404)
    await _participant(session, booking, user_id)
    return booking


@router.get('/bookings/{booking_id}/messages', response_model=list[ChatMessageResponse])
async def list_messages(
    booking_id: UUID,
    principal: Principal,
    session: Session,
    before: str | None = Query(default=None, max_length=64),
    before_id: Annotated[
        UUID | None, Query(description="ID of the earliest displayed message at 'before'.")
    ] = None,
    limit: int = Query(default=50, ge=1, le=100),
):
    await _booking(session, booking_id, principal.user.id)
    query = select(ChatMessage).where(ChatMessage.booking_id == booking_id)
    if before_id is not None and not before:
        raise ApplicationError('invalid_chat_cursor', 'Message cursor must include time', 422)
    if before is not None:
        try:
            before_at = datetime.fromisoformat(before.replace('Z', '+00:00'))
        except ValueError as exc:
            raise ApplicationError('invalid_chat_cursor', 'Message cursor is invalid', 422) from exc
        if before_at.tzinfo is None or before_at.utcoffset() is None:
            raise ApplicationError(
                'invalid_chat_cursor', 'Message cursor must include timezone', 422
            )
        # The list is ordered by both columns. A timestamp alone loses messages
        # when the page starts halfway through a group of equal timestamps.
        earlier = ChatMessage.created_at < before_at
        if before_id is not None:
            earlier = or_(
                earlier, (ChatMessage.created_at == before_at) & (ChatMessage.id < before_id)
            )
        query = query.where(earlier)
    query = query.order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc()).limit(limit)
    messages = list(await session.scalars(query))
    return [
        ChatMessageResponse.model_validate(message, context=principal.user.id)
        for message in reversed(messages)
    ]


@router.post('/bookings/{booking_id}/messages', response_model=ChatMessageResponse, status_code=201)
async def send_message(
    booking_id: UUID,
    payload: ChatMessageWrite,
    request: Request,
    principal: Principal,
    session: Session,
):
    booking = await _booking(session, booking_id, principal.user.id)
    if not booking_chat_enabled(booking):
        raise ApplicationError('chat_closed', 'This booking chat is read-only', 409)
    from yondo_api.safety.service import blocked_between

    companion_id = await session.scalar(
        select(CompanionApplication.user_id)
        .join(CompanionProfile, CompanionProfile.application_id == CompanionApplication.id)
        .where(CompanionProfile.id == booking.profile_id)
    )
    if await blocked_between(session, booking.customer_id, companion_id):
        raise ApplicationError('chat_blocked', 'Chat is unavailable', 403)
    message = ChatMessage(
        booking_id=booking.id,
        sender_id=principal.user.id,
        kind=payload.kind,
        body=payload.body,
        created_at=now_utc(),
    )
    session.add(message)
    await session.flush()
    await enqueue_booking_notice(session, booking, 'chat_message', message.id,
                                 actor_id=principal.user.id)
    await session.commit()
    await session.refresh(message)
    await publish(request, message)
    return ChatMessageResponse.model_validate(message, context=principal.user.id)


@router.get('/bookings/{booking_id}/unread', response_model=ChatReadResult)
async def unread_count(booking_id: UUID, principal: Principal, session: Session):
    await _booking(session, booking_id, principal.user.id)
    cursor = await session.scalar(
        select(ChatReadCursor).where(
            ChatReadCursor.booking_id == booking_id,
            ChatReadCursor.user_id == principal.user.id,
        )
    )
    query = (
        select(func.count())
        .select_from(ChatMessage)
        .where(
            ChatMessage.booking_id == booking_id,
            ChatMessage.sender_id != principal.user.id,
        )
    )
    if cursor is not None:
        query = query.where(ChatMessage.created_at > cursor.last_read_at)
    count = await session.scalar(query)
    return ChatReadResult(booking_id=booking_id, unread_count=count or 0)


@router.get('/unread', response_model=list[ChatUnreadItem])
async def all_unread(principal: Principal, session: Session):
    user_id = principal.user.id
    query = (
        select(Booking.id, func.count(ChatMessage.id))
        .join(ChatMessage, ChatMessage.booking_id == Booking.id)
        .outerjoin(
            ChatReadCursor,
            (ChatReadCursor.booking_id == Booking.id) & (ChatReadCursor.user_id == user_id),
        )
        .where(
            await visible_bookings(session, principal.user),
            ChatMessage.sender_id != user_id,
            or_(
                ChatReadCursor.id.is_(None),
                ChatMessage.created_at > ChatReadCursor.last_read_at,
            ),
        )
        .group_by(Booking.id)
        .order_by(Booking.id)
    )
    return [
        ChatUnreadItem(booking_id=bid, unread_count=count)
        for bid, count in await session.execute(query)
    ]


@router.post('/bookings/{booking_id}/read', response_model=ChatReadResult)
async def mark_read(booking_id: UUID, principal: Principal, session: Session):
    await _booking(session, booking_id, principal.user.id)
    now = now_utc()
    # Concurrent tabs can both observe an empty cursor, or commit in reverse order.
    insert = pg_insert if session.get_bind().dialect.name == 'postgresql' else sqlite_insert
    statement = insert(ChatReadCursor).values(
        booking_id=booking_id, user_id=principal.user.id, last_read_at=now
    )
    await session.execute(
        statement.on_conflict_do_update(
            index_elements=[ChatReadCursor.booking_id, ChatReadCursor.user_id],
            set_={'last_read_at': now, 'updated_at': now},
            where=ChatReadCursor.last_read_at < now,
        )
    )
    await session.commit()
    return ChatReadResult(booking_id=booking_id, unread_count=0)


@router.post('/bookings/{booking_id}/socket-ticket', response_model=ChatSocketTicket)
async def create_socket_ticket(booking_id: UUID, principal: Principal, session: Session):
    await _booking(session, booking_id, principal.user.id)
    token = secrets.token_urlsafe(32)
    ticket = ChatAccessTicket(
        booking_id=booking_id,
        user_id=principal.user.id,
        auth_session_id=principal.session.id,
        token_hash=ticket_digest(token),
        expires_at=now_utc() + timedelta(seconds=90),
    )
    session.add(ticket)
    await session.commit()
    return ChatSocketTicket(ticket=token)


async def _socket_allowed(
    session: Session, booking_id: UUID, viewer: UUID, session_id: UUID
) -> bool:
    live = await session.scalar(
        select(AuthSession.id).where(
            AuthSession.id == session_id,
            AuthSession.user_id == viewer,
            AuthSession.revoked_at.is_(None),
            AuthSession.access_expires_at > now_utc(),
        )
    )
    if live is None:
        return False
    try:
        await _booking(session, booking_id, viewer)
    except ApplicationError:
        return False
    return True


@router.websocket('/ws/{booking_id}')
async def chat_socket(websocket: WebSocket, booking_id: UUID, ticket: str = Query(default='')):
    factory = websocket.app.state.db_session_factory
    async with factory() as session:
        now = now_utc()
        # A single conditional write prevents two sockets redeeming the same ticket,
        # including on SQLite, where SELECT FOR UPDATE would not acquire a row lock.
        result = await session.execute(
            update(ChatAccessTicket)
            .where(
                ChatAccessTicket.booking_id == booking_id,
                ChatAccessTicket.token_hash == ticket_digest(ticket),
                ChatAccessTicket.auth_session_id.is_not(None),
                ChatAccessTicket.consumed_at.is_(None),
                ChatAccessTicket.expires_at > now,
            )
            .values(consumed_at=now)
            .returning(ChatAccessTicket.user_id, ChatAccessTicket.auth_session_id)
        )
        row = result.one_or_none()
        if row is None:
            await websocket.close(code=4401)
            return
        viewer, session_id = row
        await session.commit()
        if not await _socket_allowed(session, booking_id, viewer, session_id):
            await websocket.close(code=4403)
            return
    await websocket.accept()
    channel = f'yondo:chat:{booking_id}'
    pubsub = websocket.app.state.redis.pubsub()
    socket_task = redis_task = None
    close_code = 1000
    try:
        await pubsub.subscribe(channel)
        socket_task = asyncio.create_task(websocket.receive_text())
        redis_task = asyncio.create_task(
            pubsub.get_message(ignore_subscribe_messages=True, timeout=10)
        )
        while True:
            done, _ = await asyncio.wait(
                {socket_task, redis_task}, return_when=asyncio.FIRST_COMPLETED
            )
            if socket_task in done:
                if socket_task.result() == 'ping':
                    await websocket.send_text('pong')
                socket_task = asyncio.create_task(websocket.receive_text())
            if redis_task in done:
                item = redis_task.result()
                # Check before each delivery and on idle Redis timeouts. Never hold
                # a pooled database connection while waiting for network activity.
                async with factory() as session:
                    if not await _socket_allowed(session, booking_id, viewer, session_id):
                        close_code = 4403
                        break
                if item and item.get('type') == 'message':
                    message = ChatMessageResponse.model_validate_json(item['data'], context=viewer)
                    if message.booking_id == booking_id:
                        await websocket.send_text(message.model_dump_json())
                redis_task = asyncio.create_task(
                    pubsub.get_message(ignore_subscribe_messages=True, timeout=10)
                )
    except WebSocketDisconnect:
        pass
    finally:
        tasks = [task for task in (socket_task, redis_task) if task is not None]
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        await pubsub.unsubscribe(channel)
        await pubsub.aclose()
        try:
            await websocket.close(code=close_code)
        except RuntimeError:
            pass
