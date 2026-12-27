from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import pytest

from yondo_api.bookings.expiry import expire_stale_bookings
from yondo_api.bookings.models import Booking, BookingStatus

from .test_bookings import booking_payload, setup_bookable_companion


async def _move_to_past(e, booking_id):
    async with e['app'].state.db_session_factory() as session:
        item = await session.get(Booking, UUID(booking_id))
        now = datetime.now(UTC)
        item.starts_at, item.ends_at = now - timedelta(hours=2), now - timedelta(hours=1)
        await session.commit()


async def _status(e, booking_id):
    async with e['app'].state.db_session_factory() as session:
        return (await session.get(Booking, UUID(booking_id))).status


@pytest.mark.asyncio
async def test_overdue_bookings_expire_release_the_slot_and_cannot_be_accepted_or_paid(prepared):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    first = await client.post(
        '/api/v1/bookings', headers=e['customer'], json=booking_payload(service['id'])
    )
    assert first.status_code == 201, first.text
    # Same slot is reserved while the first booking is pending.
    clash = await client.post(
        '/api/v1/bookings', headers=e['customer'], json=booking_payload(service['id'])
    )
    assert clash.json()['code'] == 'booking_time_unavailable'

    # Pending past its start: accept is refused and the booking becomes expired.
    await _move_to_past(e, first.json()['id'])
    accept_url = f'/api/v1/bookings/{first.json()["id"]}/accept'
    accept = await client.post(accept_url, headers=e['owner'])
    assert accept.status_code == 409
    assert accept.json()['code'] == 'booking_expired'
    assert await _status(e, first.json()['id']) == BookingStatus.EXPIRED

    # Accepted but unpaid past its start: payment is refused (never implies a payment).
    second = await client.post(
        '/api/v1/bookings',
        headers=e['customer'],
        json=booking_payload(service['id'], start='2027-01-10T07:00:00Z'),
    )
    assert second.status_code == 201, second.text
    accepted = await client.post(
        f'/api/v1/bookings/{second.json()["id"]}/accept', headers=e['owner']
    )
    assert accepted.status_code == 200, accepted.text
    await _move_to_past(e, second.json()['id'])
    pay = await client.post(
        f'/api/v1/payments/bookings/{second.json()["id"]}',
        headers={**e['customer'], 'Idempotency-Key': 'expired-booking-1'},
    )
    assert pay.status_code == 409, pay.text
    assert pay.json()['code'] == 'booking_expired'

    # The periodic sweep expires the rest; a future booking is untouched.
    third = await client.post(
        '/api/v1/bookings',
        headers=e['customer'],
        json=booking_payload(service['id'], start='2027-01-10T06:00:00Z'),
    )
    assert third.status_code == 201, third.text
    stale = await client.post(
        '/api/v1/bookings',
        headers=e['customer'],
        json=booking_payload(service['id'], start='2027-01-10T05:00:00Z'),
    )
    await _move_to_past(e, stale.json()['id'])
    async with e['app'].state.db_session_factory() as session:
        assert await expire_stale_bookings(session) == 1
    assert await _status(e, stale.json()['id']) == BookingStatus.EXPIRED
    assert await _status(e, third.json()['id']) == BookingStatus.PENDING

    # An expired booking no longer reserves its slot (also enforced by the PostgreSQL exclusion).
    async with e['app'].state.db_session_factory() as session:
        item = await session.get(Booking, UUID(third.json()['id']))
        item.status = BookingStatus.EXPIRED
        await session.commit()
    rebook = await client.post(
        '/api/v1/bookings',
        headers=e['customer'],
        json=booking_payload(service['id'], start='2027-01-10T06:00:00Z'),
    )
    assert rebook.status_code == 201, rebook.text


@pytest.mark.asyncio
async def test_block_the_other_participant_via_booking(prepared):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    booking = await client.post(
        '/api/v1/bookings', headers=e['customer'], json=booking_payload(service['id'])
    )
    booking_id = booking.json()['id']
    block_url = f'/api/v1/safety/bookings/{booking_id}/block'
    outsider = await client.put(block_url, headers=e['other'])
    assert outsider.status_code in {403, 404}
    blocked = await client.put(block_url, headers=e['customer'])
    assert blocked.status_code == 204, blocked.text
    mine = await client.get('/api/v1/safety/blocked-bookings', headers=e['customer'])
    assert mine.json() == [booking_id]
    for key, role, expected in (
        (booking_id, 'customer', [booking_id]), (uuid4(), 'customer', []),
        (booking_id, 'owner', []), (booking_id, 'other', []),
    ):
        single = await client.get(
            f'/api/v1/safety/blocked-bookings?booking_id={key}', headers=e[role]
        )
        assert single.json() == expected
    theirs = await client.get('/api/v1/safety/blocked-bookings', headers=e['owner'])
    assert theirs.json() == []
    blocks = await client.get('/api/v1/safety/blocks', headers=e['customer'])
    assert len(blocks.json()) == 1
    assert e['owner_id'] not in blocks.text
    # A handle is scoped to its owner, even if another participant presents it.
    handle = blocks.json()[0]
    other = await client.delete(f'/api/v1/safety/blocks/{handle}', headers=e['other'])
    assert other.status_code == 204
    again = await client.post(
        '/api/v1/bookings',
        headers=e['customer'],
        json=booking_payload(service['id'], start='2027-01-10T07:00:00Z'),
    )
    assert again.json()['code'] == 'booking_blocked'
    unblocked = await client.delete(
        f'/api/v1/safety/bookings/{booking_id}/block', headers=e['customer']
    )
    assert unblocked.status_code == 204
    await client.put(block_url, headers=e['customer'])
    handle = (await client.get('/api/v1/safety/blocks', headers=e['customer'])).json()[0]
    removed = await client.delete(f'/api/v1/safety/blocks/{handle}', headers=e['customer'])
    assert removed.status_code == 204
    assert (await client.get('/api/v1/safety/blocked-bookings', headers=e['customer'])).json() == []


@pytest.mark.parametrize('who', ['customer', 'owner'])
async def test_block_hides_suggestions_for_both_parties_only(prepared, who):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    customer = e['customer']
    booking = await client.post(
        '/api/v1/bookings', headers=customer, json=booking_payload(service['id'])
    )
    block_url = f'/api/v1/safety/bookings/{booking.json()["id"]}/block'
    listing = '/api/v1/discovery/companions'
    pid = e['profile']['id']
    favorites = '/api/v1/discovery/favorites'
    assert (await client.put(f'{favorites}/{pid}', headers=customer)).status_code == 201
    assert (await client.put(block_url, headers=e[who])).status_code == 204
    # Filter before counting/pagination. No ID or reason reveals the other user's block.
    hidden = await client.get(listing, headers=customer, params={'limit': 1})
    assert hidden.json()['items'] == []
    assert hidden.json()['has_more'] is False
    assert (await client.get(favorites, headers=customer)).json() == []
    assert (await client.get(f'{listing}/{pid}', headers=customer)).status_code == 404
    assert (await client.put(f'{favorites}/{pid}', headers=customer)).status_code == 404
    assert (await client.put(f'{listing}/{pid}/like', headers=customer)).status_code == 404
    assert (await client.get(f'{listing}/{pid}', headers=e['other'])).status_code == 200
    assert (await client.get(f'{listing}/{pid}')).status_code == 200
    # The record remains accessible, and unblocking restores the private favourite.
    assert (await client.get('/api/v1/bookings', headers=customer)).json()[0]['id'] == (
        booking.json()['id']
    )
    assert (await client.delete(block_url, headers=e[who])).status_code == 204
    assert (await client.get(favorites, headers=customer)).json()[0]['id'] == pid


async def test_hidden_companion_cannot_receive_new_booking_after_age_lock(prepared):
    from yondo_api.models.user import User

    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    async with e['app'].state.db_session_factory() as session:
        owner = await session.get(User, UUID(e['owner_id']))
        owner.age_restricted_at = datetime.now(UTC)
        await session.commit()

    # The service was on screen before the lock. The form may still hold its ID.
    url = '/api/v1/bookings'
    result = await client.post(url, headers=e['customer'], json=booking_payload(service['id']))
    assert result.status_code == 404
    assert result.json()['code'] == 'companion_not_found'
    assert (await client.get(url, headers=e['customer'])).json() == []


@pytest.mark.parametrize('who', ['customer', 'owner'])
async def test_blocked_booking_rejected_before_checking_reservations(prepared, who):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    url = '/api/v1/bookings'
    request = booking_payload(service['id'])
    created = await client.post(url, headers=e['customer'], json=request)
    assert created.status_code == 201
    block = f'/api/v1/safety/bookings/{created.json()["id"]}/block'
    assert (await client.put(block, headers=e[who])).status_code == 204

    for start in ['2027-01-10T06:00:00Z', '2027-01-10T07:00:00Z', '2027-01-10T08:00:00Z']:
        request = booking_payload(service['id'], start=start)
        result = await client.post(url, headers=e['customer'], json=request)
        assert result.status_code == 403
        assert result.json()['code'] == 'booking_blocked'
    assert len((await client.get(url, headers=e['customer'])).json()) == 1
