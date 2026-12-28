from datetime import UTC, datetime
from urllib.parse import urlsplit
from uuid import UUID

from fastapi import APIRouter, Header, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from yondo_api.api.errors import ApplicationError
from yondo_api.bookings.expiry import is_stale, refuse_if_expired
from yondo_api.bookings.models import Booking, BookingStatus
from yondo_api.bookings.router import _participant
from yondo_api.chat.service import append_system_message, publish
from yondo_api.companions.dependencies import Principal, Session
from yondo_api.models.auth import AuthSession
from yondo_api.notifications.service import enqueue_booking_notice
from yondo_api.payments.models import Payment, PaymentEventReceipt, PaymentStatus
from yondo_api.payments.provider import PaymentEvent, demo_reference
from yondo_api.payments.schemas import PaymentResponse
from yondo_api.payments.service import apply_payment_event, platform_fee

router = APIRouter(prefix='/payments', tags=['payments'])
# Manual card-transfer payments (payments/manual.py); only an admin confirms them, never a webhook.
MANUAL_REFERENCE_PREFIX = 'YND-'


def _read_payment(payment: Payment, can_pay: bool) -> PaymentResponse:
    result = PaymentResponse.model_validate(payment)
    # The checkout URL is cleared on settlement. Match the entire reserved
    # reference to this attempt without exposing it to either participant.
    result.is_demo = payment.provider_reference == demo_reference(payment.id)
    if not can_pay or result.status != PaymentStatus.PENDING:
        result.checkout_url = None
    return result


async def _locked_booking(session: Session, booking_id: UUID) -> Booking:
    booking = await session.scalar(
        select(Booking)
        .where(Booking.id == booking_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if booking is None:
        raise ApplicationError('booking_not_found', 'Booking not found', 404)
    return booking


async def _check_payable(session: Session, booking: Booking) -> None:
    if booking.status != BookingStatus.ACCEPTED:
        raise ApplicationError('booking_not_payable', 'Only an accepted booking can be paid', 409)
    await refuse_if_expired(session, booking)


def _key_conflict() -> ApplicationError:
    return ApplicationError('idempotency_key_conflict', 'Payment attempt already exists', 409)


@router.post('/bookings/{booking_id}', response_model=PaymentResponse, status_code=201)
async def create_checkout(
    booking_id: UUID,
    request: Request,
    principal: Principal,
    session: Session,
    idempotency_key: str = Header(alias='Idempotency-Key', min_length=8, max_length=128),
):
    booking = await _locked_booking(session, booking_id)
    customer_id = principal.user.id
    is_customer, _ = await _participant(session, booking, customer_id)
    if not is_customer:
        raise ApplicationError('customer_role_required', 'Only the customer can pay', 403)
    await _check_payable(session, booking)
    by_key = select(Payment).where(
        Payment.customer_id == customer_id, Payment.idempotency_key == idempotency_key
    )
    payment = await session.scalar(by_key)
    if payment is not None:
        if payment.booking_id != booking_id:
            raise _key_conflict()
    else:
        # Never create another provider bill while the original outcome is unknown.
        # A phone or browser that lost its local key can resume the same creating row.
        payment = await session.scalar(
            select(Payment).where(
                Payment.booking_id == booking_id, Payment.status != PaymentStatus.FAILED
            )
        )
        if payment is not None and payment.status != PaymentStatus.CREATING:
            raise _key_conflict()
    if payment is None:
        fee_bps = request.app.state.settings.platform_fee_bps
        if fee_bps is None:
            raise ApplicationError(
                'payment_configuration_unavailable', 'Platform fee is not configured', 503
            )
        payment = Payment(
            booking_id=booking_id,
            customer_id=customer_id,
            idempotency_key=idempotency_key,
            status=PaymentStatus.CREATING,
            subtotal_minor=booking.price_minor,
            platform_fee_minor=platform_fee(booking.price_minor, fee_bps),
            amount_minor=booking.price_minor,
            currency=booking.currency,
            created_at=datetime.now(UTC),  # SQLite server timestamps have one-second precision.
        )
        session.add(payment)
        try:
            await session.flush()
        except IntegrityError:
            await session.rollback()
            booking = await _locked_booking(session, booking_id)
            await _check_payable(session, booking)
            payment = await session.scalar(by_key)
            if payment is None or payment.booking_id != booking_id:
                raise _key_conflict() from None

    if payment.status != PaymentStatus.CREATING:
        return _read_payment(payment, can_pay=True)
    payment_id, amount, currency = payment.id, payment.amount_minor, payment.currency
    # Persist the attempt and release *all* locks across provider I/O, including on retries.
    await session.commit()
    try:
        checkout = await request.app.state.payment_provider.create_checkout(
            idempotency_key=str(payment_id),
            amount_minor=amount,
            currency=currency,
            description=f'Yondo booking {booking_id}',
        )
        parsed = urlsplit(checkout.checkout_url)
        if (
            parsed.scheme != 'https' or not parsed.hostname or parsed.username is not None
            or len(checkout.checkout_url) > 2048 or not 0 < len(checkout.provider_reference) <= 256
        ):
            raise ValueError('Invalid checkout response')
    except Exception as exc:
        raise ApplicationError(
            'payment_provider_unavailable', 'Checkout could not be created', 503
        ) from exc
    booking = await _locked_booking(session, booking_id)
    payment = await session.scalar(
        select(Payment).where(Payment.id == payment_id).with_for_update()
        .execution_options(populate_existing=True)
    )
    if payment is None:
        raise ApplicationError('payment_not_found', 'Payment not found', 404)
    # A faster provider response or a webhook may already have settled this exact attempt.
    if payment.status == PaymentStatus.CREATING:
        payment.provider_reference = checkout.provider_reference
        payment.status = PaymentStatus.PENDING
        if booking.status == BookingStatus.ACCEPTED and not is_stale(booking):
            payment.checkout_url = checkout.checkout_url
        try:
            await session.flush()
        except IntegrityError as exc:
            await session.rollback()
            raise ApplicationError(
                'payment_provider_unavailable', 'Checkout could not be created', 503
            ) from exc
    if booking.status != BookingStatus.ACCEPTED:
        # Keep the reference for late events even if the booking was cancelled during I/O.
        await session.commit()
        raise ApplicationError('booking_not_payable', 'Booking is not payable', 409)
    await refuse_if_expired(session, booking)
    try:
        active = await session.scalar(
            select(AuthSession.id).where(
                AuthSession.id == principal.session.id,
                AuthSession.user_id == customer_id,
                AuthSession.access_token_hash == principal.session.access_token_hash,
                AuthSession.revoked_at.is_(None),
                AuthSession.access_expires_at > datetime.now(UTC),
            )
        )
        if active is None:
            raise ApplicationError('invalid_access_token', 'The session has expired', 401)
        await _participant(session, booking, customer_id)
    except ApplicationError:
        # Keep the bill identity for reconciliation. Never release the link to a revoked user.
        await session.commit()
        raise
    result = _read_payment(payment, can_pay=True)
    await session.commit()
    return result


@router.get('/bookings/{booking_id}', response_model=list[PaymentResponse])
async def list_booking_payments(booking_id: UUID, principal: Principal, session: Session):
    booking = await session.get(Booking, booking_id)
    if booking is None:
        raise ApplicationError('booking_not_found', 'Booking not found', 404)
    customer, _ = await _participant(session, booking, principal.user.id)
    can_pay = customer and booking.status == BookingStatus.ACCEPTED and not is_stale(booking)
    rows = await session.scalars(
        select(Payment)
        .where(Payment.booking_id == booking_id)
        .order_by(Payment.created_at.desc(), Payment.id.desc())
    )
    return [_read_payment(row, can_pay) for row in rows]


@router.post('/webhook', status_code=204)
async def payment_webhook(request: Request, session: Session):
    provider = request.app.state.payment_provider
    body = await request.body()
    try:
        event: PaymentEvent = await provider.verify_event(body, dict(request.headers))
    except Exception as exc:
        raise ApplicationError(
            'invalid_payment_event', 'Payment event could not be verified', 401
        ) from exc
    if event.status not in {'succeeded', 'failed'}:
        raise ApplicationError('invalid_payment_event', 'Payment event status is invalid', 422)
    if event.provider_reference.startswith(MANUAL_REFERENCE_PREFIX):
        raise ApplicationError('invalid_payment_event', 'Payment event could not be verified', 401)
    await apply_verified_event(request, session, event)


async def apply_verified_event(request: Request, session: Session, event: PaymentEvent) -> None:
    """Apply a verified provider event (webhook) or an admin's manual confirmation, idempotently."""
    booking_id = await session.scalar(
        select(Payment.booking_id).where(Payment.provider_reference == event.provider_reference)
    )
    if booking_id is None:
        raise ApplicationError('payment_not_found', 'Payment not found', 404)
    booking = await _locked_booking(session, booking_id)
    payment = await session.scalar(
        select(Payment).where(Payment.provider_reference == event.provider_reference)
        .with_for_update().execution_options(populate_existing=True)
    )
    if payment is None or payment.booking_id != booking.id:
        raise ApplicationError('payment_not_found', 'Payment not found', 404)
    payment_id = payment.id
    system_message = None
    try:
        was_confirmed = booking.status == BookingStatus.CONFIRMED
        already_paid = payment.status == PaymentStatus.SUCCEEDED
        applied = await apply_payment_event(session, payment, booking, event.event_id, event.status)
        if (
            applied
            and not already_paid
            and not was_confirmed
            and event.status == 'succeeded'
            and booking.status == BookingStatus.CONFIRMED
        ):
            system_message = append_system_message(
                session, booking.id, 'payment_confirmed', {'status': booking.status}
            )
            await session.flush()
            await enqueue_booking_notice(session, booking, 'payment_confirmed',
                                         system_message.id, recipients='both')
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        # Duplicate webhook delivery or a concurrent success event is safe to retry.
        receipt = await session.scalar(
            select(PaymentEventReceipt.id).where(
                PaymentEventReceipt.provider_event_id == event.event_id,
                PaymentEventReceipt.payment_id == payment_id,
                PaymentEventReceipt.status == event.status,
            )
        )
        if receipt is None:
            raise ApplicationError(
                'payment_event_conflict', 'Payment event was not applied', 409
            ) from exc
        return
    if system_message is not None:
        await session.refresh(system_message)
        await publish(request, system_message)
