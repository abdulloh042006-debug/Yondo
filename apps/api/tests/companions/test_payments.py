import asyncio
from uuid import UUID

import pytest
from sqlalchemy import func, select

from yondo_api.bookings.models import Booking, BookingStatus
from yondo_api.models.user import User
from yondo_api.payments.models import CompanionPayout, Payment, PaymentEventReceipt, PaymentStatus
from yondo_api.payments.provider import CheckoutSession, PaymentEvent
from yondo_api.payments.service import release_payout_for_completed_booking

from .test_bookings import booking_payload, setup_bookable_companion


class FakePaymentProvider:
    def __init__(self):
        self.checkouts = []
        self.event = PaymentEvent('event-1', 'provider-1', 'succeeded')

    async def create_checkout(self, **kwargs):
        self.checkouts.append(kwargs)
        return CheckoutSession('provider-1', 'https://pay.example/checkout/1')

    async def verify_event(self, body, headers):
        return self.event


async def accepted_booking(e, service):
    client = e['client']
    created = await client.post(
        '/api/v1/bookings', headers=e['customer'], json=booking_payload(service['id'])
    )
    assert created.status_code == 201, created.text
    booking_id = created.json()['id']
    accepted = await client.post(f'/api/v1/bookings/{booking_id}/accept', headers=e['owner'])
    assert accepted.status_code == 200
    return booking_id


@pytest.mark.asyncio
async def test_checkout_idempotency_verified_webhook_and_payout(prepared):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    booking_id = await accepted_booking(e, service)
    provider = FakePaymentProvider()
    e['app'].state.payment_provider = provider
    e['app'].state.settings = e['app'].state.settings.model_copy(update={'platform_fee_bps': 500})
    headers = {**e['customer'], 'Idempotency-Key': 'booking-payment-001'}
    created = await client.post(f'/api/v1/payments/bookings/{booking_id}', headers=headers)
    assert created.status_code == 201, created.text
    payment = created.json()
    assert payment['subtotal_minor'] == 50000
    assert payment['platform_fee_minor'] == 2500
    # The customer pays the service amount only; the commission comes off the companion's payout.
    assert payment['amount_minor'] == 50000
    assert payment['status'] == 'pending'
    assert payment['checkout_url'].startswith('https://')
    repeated = await client.post(f'/api/v1/payments/bookings/{booking_id}', headers=headers)
    assert repeated.status_code == 201
    assert repeated.json()['id'] == payment['id']
    assert len(provider.checkouts) == 1
    assert (
        await client.get(f'/api/v1/payments/bookings/{booking_id}', headers=e['owner'])
    ).status_code == 200
    assert (
        await client.get(f'/api/v1/payments/bookings/{booking_id}', headers=e['other'])
    ).status_code == 404

    applied = await client.post('/api/v1/payments/webhook', content=b'provider-payload')
    assert applied.status_code == 204
    duplicate = await client.post('/api/v1/payments/webhook', content=b'provider-payload')
    assert duplicate.status_code == 204
    booking = await client.get(f'/api/v1/bookings/{booking_id}', headers=e['customer'])
    assert booking.json()['status'] == 'confirmed'
    async with e['app'].state.db_session_factory() as session:
        stored_booking = await session.get(Booking, UUID(booking_id))
        stored_booking.status = BookingStatus.COMPLETED
        companion = await session.get(User, UUID(e['owner_id']))
        await session.commit()
        payout = await release_payout_for_completed_booking(session, stored_booking, companion)
        await session.commit()
        assert payout.status == 'ready'
        assert (payout.gross_minor, payout.commission_minor, payout.deductions_minor) == (
            50000,
            2500,
            0,
        )
        assert payout.amount_minor == 47500  # net = gross - commission
        assert await session.scalar(
            select(CompanionPayout.id).where(CompanionPayout.booking_id == stored_booking.id)
        )


@pytest.mark.asyncio
async def test_checkout_fails_closed_without_fee_or_provider(prepared):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    booking_id = await accepted_booking(e, service)
    response = await client.post(
        f'/api/v1/payments/bookings/{booking_id}',
        headers={**e['customer'], 'Idempotency-Key': 'booking-payment-002'},
    )
    assert response.status_code == 503
    assert response.json()['code'] == 'payment_configuration_unavailable'


@pytest.mark.asyncio
async def test_provider_failure_can_retry_with_same_idempotency_key(prepared):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    booking_id = await accepted_booking(e, service)
    e['app'].state.settings = e['app'].state.settings.model_copy(update={'platform_fee_bps': 0})

    class FlakyProvider(FakePaymentProvider):
        async def create_checkout(self, **kwargs):
            self.checkouts.append(kwargs)
            if len(self.checkouts) == 1:
                raise OSError('secret connection error')
            return CheckoutSession('provider-retry', 'https://pay.example/retry')

    provider = FlakyProvider()
    e['app'].state.payment_provider = provider
    headers = {**e['customer'], 'Idempotency-Key': 'booking-payment-003'}
    failed = await client.post(f'/api/v1/payments/bookings/{booking_id}', headers=headers)
    assert failed.status_code == 503
    assert 'secret connection error' not in failed.text
    retried = await client.post(f'/api/v1/payments/bookings/{booking_id}', headers=headers)
    assert retried.status_code == 201, retried.text
    assert retried.json()['status'] == 'pending'
    assert len(provider.checkouts) == 2


@pytest.mark.asyncio
async def test_late_success_after_cancellation_is_flagged_for_refund(prepared):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    booking_id = await accepted_booking(e, service)
    provider = FakePaymentProvider()
    e['app'].state.payment_provider = provider
    e['app'].state.settings = e['app'].state.settings.model_copy(update={'platform_fee_bps': 0})
    checkout = await client.post(
        f'/api/v1/payments/bookings/{booking_id}',
        headers={**e['customer'], 'Idempotency-Key': 'booking-payment-004'},
    )
    assert checkout.status_code == 201
    await client.post(f'/api/v1/bookings/{booking_id}/cancel', headers=e['customer'], json={})
    callback = await client.post('/api/v1/payments/webhook', content=b'provider-payload')
    assert callback.status_code == 204
    async with e['app'].state.db_session_factory() as session:
        payment = await session.get(Payment, UUID(checkout.json()['id']))
        booking = await session.get(Booking, UUID(booking_id))
        assert payment.status == PaymentStatus.SUCCEEDED
        assert payment.refund_required is True
        assert booking.status == BookingStatus.CANCELLED


@pytest.mark.asyncio
async def test_payment_requires_https_checkout_url(prepared):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    booking_id = await accepted_booking(e, service)
    e['app'].state.settings = e['app'].state.settings.model_copy(update={'platform_fee_bps': 0})

    class UnsafeProvider(FakePaymentProvider):
        async def create_checkout(self, **kwargs):
            self.checkouts.append(kwargs)
            return CheckoutSession('unsafe', 'javascript:alert(1)')

    e['app'].state.payment_provider = UnsafeProvider()
    response = await client.post(
        f'/api/v1/payments/bookings/{booking_id}',
        headers={**e['customer'], 'Idempotency-Key': 'booking-payment-005'},
    )
    assert response.status_code == 503
    async with e['app'].state.db_session_factory() as session:
        payment = await session.scalar(
            select(Payment).where(Payment.booking_id == UUID(booking_id))
        )
        assert payment.status == PaymentStatus.CREATING



@pytest.mark.asyncio
async def test_confirmed_cancellation_flags_paid_booking_for_manual_refund(prepared):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    booking_id = await accepted_booking(e, service)
    provider = FakePaymentProvider()
    e['app'].state.payment_provider = provider
    e['app'].state.settings = e['app'].state.settings.model_copy(
        update={'platform_fee_bps': 0}
    )
    checkout = await client.post(
        f'/api/v1/payments/bookings/{booking_id}',
        headers={**e['customer'], 'Idempotency-Key': 'refund-review-after-success'},
    )
    assert checkout.status_code == 201, checkout.text
    assert (await client.post('/api/v1/payments/webhook', content=b'verified')).status_code == 204
    cancelled = await client.post(
        f'/api/v1/bookings/{booking_id}/cancel', headers=e['customer'], json={}
    )
    assert cancelled.status_code == 200, cancelled.text
    assert cancelled.json()['status'] == 'cancelled'
    history = await client.get(f'/api/v1/payments/bookings/{booking_id}', headers=e['customer'])
    assert history.json()[0]['is_demo'] is False
    assert history.json()[0]['refund_required'] is True
    async with e['app'].state.db_session_factory() as session:
        payment = await session.get(Payment, UUID(checkout.json()['id']))
        assert payment.status == PaymentStatus.SUCCEEDED
        assert payment.refund_required is True
    assert (await client.post('/api/v1/payments/webhook', content=b'verified')).status_code == 204
    async with e['app'].state.db_session_factory() as session:
        payment = await session.get(Payment, UUID(checkout.json()['id']))
        assert payment.refund_required is True


@pytest.mark.asyncio
async def test_provider_response_after_cancel_never_returns_chargeable_link(prepared):
    e, client = prepared, prepared['client']
    service = await setup_bookable_companion(e)
    booking_id = await accepted_booking(e, service)

    class CancellingProvider(FakePaymentProvider):
        async def create_checkout(self, **kwargs):
            async with e['app'].state.db_session_factory() as session:
                booking = await session.get(Booking, UUID(booking_id))
                booking.status = BookingStatus.CANCELLED
                await session.commit()
            return await super().create_checkout(**kwargs)

    provider = CancellingProvider()
    e['app'].state.payment_provider = provider
    e['app'].state.settings = e['app'].state.settings.model_copy(
        update={'platform_fee_bps': 0}
    )
    checkout = await client.post(
        f'/api/v1/payments/bookings/{booking_id}',
        headers={**e['customer'], 'Idempotency-Key': 'canceled-during-provider-call'},
    )
    assert checkout.status_code == 409, checkout.text
    assert 'https://pay.example' not in checkout.text
    async with e['app'].state.db_session_factory() as session:
        payment = await session.scalar(
            select(Payment).where(Payment.booking_id == UUID(booking_id))
        )
        assert payment.provider_reference == 'provider-1'
        assert payment.status == PaymentStatus.PENDING
    assert (await client.post('/api/v1/payments/webhook', content=b'verified')).status_code == 204
    async with e['app'].state.db_session_factory() as session:
        payment = await session.scalar(
            select(Payment).where(Payment.booking_id == UUID(booking_id))
        )
        assert payment.status == PaymentStatus.SUCCEEDED
        assert payment.refund_required is True

@pytest.mark.asyncio
async def test_postgres_concurrent_duplicate_payment_webhooks_are_idempotent(prepared):
    e, client = prepared, prepared['client']
    if e['app'].state.db_engine.dialect.name != 'postgresql':
        pytest.skip('Requires native PostgreSQL row locks and transactions')

    service = await setup_bookable_companion(e)
    booking_id = await accepted_booking(e, service)
    provider = FakePaymentProvider()
    provider.event = PaymentEvent('concurrent-event-001', 'provider-1', 'succeeded')
    e['app'].state.payment_provider = provider
    e['app'].state.settings = e['app'].state.settings.model_copy(
        update={'platform_fee_bps': 0}
    )
    checkout = await client.post(
        f'/api/v1/payments/bookings/{booking_id}',
        headers={**e['customer'], 'Idempotency-Key': 'concurrent-webhook-001'},
    )
    assert checkout.status_code == 201, checkout.text

    responses = await asyncio.gather(
        client.post('/api/v1/payments/webhook', content=b'concurrent-event'),
        client.post('/api/v1/payments/webhook', content=b'concurrent-event'),
    )
    assert [response.status_code for response in responses] == [204, 204]

    async with e['app'].state.db_session_factory() as session:
        payment = await session.get(Payment, UUID(checkout.json()['id']))
        booking = await session.get(Booking, UUID(booking_id))
        receipt_count = await session.scalar(
            select(func.count(PaymentEventReceipt.id)).where(
                PaymentEventReceipt.payment_id == payment.id
            )
        )
        assert payment.status == PaymentStatus.SUCCEEDED
        assert booking.status == BookingStatus.CONFIRMED
        assert receipt_count == 1


class AttemptProvider(FakePaymentProvider):
    async def create_checkout(self, **kwargs):
        self.checkouts.append(kwargs)
        key = kwargs['idempotency_key']
        return CheckoutSession(f'provider-{key}', f'https://pay.example/checkout/{key}')


async def payable(e, provider=None):
    booking_id = await accepted_booking(e, await setup_bookable_companion(e))
    provider = provider or AttemptProvider()
    e['app'].state.payment_provider = provider
    e['app'].state.settings = e['app'].state.settings.model_copy(update={'platform_fee_bps': 500})
    return provider, f'/api/v1/payments/bookings/{booking_id}'


async def attempt(e, url, key='first-attempt'):
    return await e['client'].post(url, headers={**e['customer'], 'Idempotency-Key': key})


async def deliver(e, provider, payment_id, event_id, status):
    provider.event = PaymentEvent(event_id, f'provider-{payment_id}', status)
    return await e['client'].post('/api/v1/payments/webhook', content=b'verified')


@pytest.mark.asyncio
async def test_payment_history_retry_duplicate_receipts_and_cancel(prepared):
    e, client = prepared, prepared['client']
    provider, url = await payable(e)
    first = (await attempt(e, url)).json()
    assert (await deliver(e, provider, first['id'], 'evt-failed', 'failed')).status_code == 204
    replay = (await attempt(e, url)).json()
    assert replay['status'] == 'failed' and replay['id'] == first['id']
    assert replay['checkout_url'] is None
    retried = await attempt(e, url, 'second-attempt')
    assert retried.status_code == 201, retried.text
    second = retried.json()
    assert second['id'] != first['id']
    assert second['amount_minor'] == 50000 and second['platform_fee_minor'] == 2500
    assert (await attempt(e, url, 'second-attempt')).json() == second
    assert (await attempt(e, url, 'third-attempt')).status_code == 409
    assert len(provider.checkouts) == 2
    history = (await client.get(url, headers=e['customer'])).json()
    assert [row['id'] for row in history] == [second['id'], first['id']]
    # A receipt identifier is bound to the original payment AND outcome.
    for pid, status in [(first['id'], 'succeeded'), (second['id'], 'failed')]:
        collision = await deliver(e, provider, pid, 'evt-failed', status)
        assert collision.status_code == 409
    assert (await deliver(e, provider, second['id'], 'evt-paid', 'succeeded')).status_code == 204
    # Late success of a superseded attempt is recorded for reconciliation only.
    assert (await deliver(e, provider, first['id'], 'evt-late', 'succeeded')).status_code == 204
    history = (await client.get(url, headers=e['customer'])).json()
    assert all(row['checkout_url'] is None for row in history)
    assert [row['status'] for row in history] == ['succeeded', 'failed']
    assert [row['refund_required'] for row in history] == [False, True]
    cancelled = await client.post(
        f"/api/v1/bookings/{first['booking_id']}/cancel", headers=e['customer'], json={}
    )
    assert cancelled.status_code == 200
    assert all(row['refund_required'] for row in (await client.get(url, headers=e['owner'])).json())


@pytest.mark.asyncio
async def test_checkout_links_visible_only_while_customer_can_pay(prepared):
    e, client = prepared, prepared['client']
    _, url = await payable(e)
    first = (await attempt(e, url)).json()
    assert (await client.get(url, headers=e['customer'])).json() == [first]
    assert (await client.get(url, headers=e['owner'])).json()[0]['checkout_url'] is None
    await client.post(
        f"/api/v1/bookings/{first['booking_id']}/cancel", headers=e['customer'], json={}
    )
    assert (await client.get(url, headers=e['customer'])).json()[0]['checkout_url'] is None


@pytest.mark.asyncio
@pytest.mark.parametrize('replay', [True, False])
async def test_expired_pending_payment_cannot_be_reopened_or_confirmed(prepared, replay):
    from datetime import UTC, datetime, timedelta

    e, client = prepared, prepared['client']
    provider, url = await payable(e)
    payment = (await attempt(e, url)).json()
    async with e['app'].state.db_session_factory() as session:
        booking = await session.get(Booking, UUID(payment['booking_id']))
        booking.starts_at = datetime.now(UTC) - timedelta(seconds=1)
        await session.commit()
    if replay:
        expired = await attempt(e, url)
        assert expired.status_code == 409 and expired.json()['code'] == 'booking_expired'
    assert (await deliver(e, provider, payment['id'], 'evt-late', 'succeeded')).status_code == 204
    check = await client.get(f"/api/v1/bookings/{payment['booking_id']}", headers=e['customer'])
    assert check.json()['status'] == 'expired'
    history = (await client.get(url, headers=e['customer'])).json()
    assert history[0]['refund_required'] and history[0]['checkout_url'] is None


@pytest.mark.asyncio
async def test_postgres_overlapping_checkout_returns_cannot_reopen_a_paid_booking(prepared):
    e = prepared
    if e['app'].state.db_engine.dialect.name != 'postgresql':
        pytest.skip('Requires native PostgreSQL row locks and transactions')
    started, finish = asyncio.Event(), asyncio.Event()

    class SlowProvider(AttemptProvider):
        async def create_checkout(self, **kwargs):
            result = await super().create_checkout(**kwargs)
            if len(self.checkouts) == 1:
                started.set()
                await asyncio.wait_for(finish.wait(), timeout=10)
            return result

    provider, url = await payable(e, SlowProvider())
    slow = asyncio.create_task(attempt(e, url))
    try:
        await asyncio.wait_for(started.wait(), timeout=10)
        repeated = (await attempt(e, url)).json()
        paid = await deliver(e, provider, repeated['id'], 'evt-paid', 'succeeded')
        assert paid.status_code == 204
    finally:
        finish.set()
        late = await slow
    assert late.status_code == 409 and 'checkout_url' not in late.text
    history = (await e['client'].get(url, headers=e['customer'])).json()
    assert len(history) == 1 and history[0]['status'] == 'succeeded'
    assert len({c['idempotency_key'] for c in provider.checkouts}) == 1


@pytest.mark.asyncio
async def test_only_failed_history_is_exempt_from_the_booking_unique_index(prepared):
    from sqlalchemy.exc import IntegrityError

    e = prepared
    provider, url = await payable(e)
    payment = (await attempt(e, url)).json()
    async with e['app'].state.db_session_factory() as session:
        row = await session.get(Payment, UUID(payment['id']))

        def duplicate(status):
            return Payment(
                booking_id=row.booking_id,
                customer_id=row.customer_id,
                idempotency_key=f'test-key-{status}',
                status=status,
                subtotal_minor=50000,
                platform_fee_minor=2500,
                amount_minor=50000,
                currency='UZS',
            )

        session.add(duplicate(PaymentStatus.FAILED))
        await session.commit()
        for status in (PaymentStatus.CREATING, PaymentStatus.PENDING, PaymentStatus.SUCCEEDED):
            with pytest.raises(IntegrityError):
                async with session.begin_nested():
                    session.add(duplicate(status))
                    await session.flush()
    assert len(provider.checkouts) == 1


@pytest.mark.asyncio
async def test_another_checkout_must_not_claim_the_first_provider_reference(prepared):
    e = prepared
    provider, url = await payable(e, FakePaymentProvider())
    first = (await attempt(e, url)).json()
    provider.event = PaymentEvent('fail-1', 'provider-1', 'failed')
    assert (await e['client'].post('/api/v1/payments/webhook')).status_code == 204
    collision = await attempt(e, url, 'another-attempt')
    assert collision.status_code == 503
    assert first['checkout_url'] not in collision.text
    assert e['app'].state.payment_provider is provider


@pytest.mark.asyncio
@pytest.mark.parametrize('change', ['role', 'session', 'account'])
async def test_checkout_rechecks_customer_authority_after_provider_io(prepared, change):
    from sqlalchemy import delete, update

    from yondo_api.models.auth import AuthSession
    from yondo_api.models.user import AccountStatus, UserRole, UserRoleType

    e = prepared
    me = await e['client'].get('/api/v1/auth/me', headers=e['customer'])
    customer_id = UUID(me.json()['id'])

    class RevokingProvider(AttemptProvider):
        async def create_checkout(self, **kwargs):
            async with e['app'].state.db_session_factory() as session:
                if change == 'role':
                    await session.execute(
                        delete(UserRole).where(
                            UserRole.user_id == customer_id, UserRole.role == UserRoleType.CUSTOMER
                        )
                    )
                elif change == 'session':
                    await session.execute(
                        update(AuthSession).where(AuthSession.user_id == customer_id)
                        .values(revoked_at=func.now())
                    )
                else:
                    await session.execute(
                        update(User).where(User.id == customer_id)
                        .values(account_status=AccountStatus.SUSPENDED)
                    )
                await session.commit()
            return await super().create_checkout(**kwargs)

    _, url = await payable(e, RevokingProvider())
    denied = await attempt(e, url)
    assert denied.status_code == (401 if change == 'session' else 403)
    assert 'checkout_url' not in denied.text
    async with e['app'].state.db_session_factory() as session:
        payment = await session.scalar(select(Payment).where(Payment.customer_id == customer_id))
        assert payment.provider_reference and payment.status == PaymentStatus.PENDING
