from typing import Literal
from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import case, or_, select
from sqlalchemy.exc import IntegrityError

from yondo_api.api.errors import ApplicationError
from yondo_api.api.privacy import OwnAccountId
from yondo_api.bookings.models import Booking, BookingStatus
from yondo_api.bookings.router import _participant, visible_bookings
from yondo_api.companions.dependencies import Principal, Session
from yondo_api.models.user import User
from yondo_api.safety.models import SafetyAlert, SafetyReport, TrustedContact, UserBlock

router = APIRouter(prefix='/safety', tags=['safety'])


class ReportWrite(BaseModel):
    model_config = ConfigDict(extra='forbid')
    reported_user_id: UUID | None = Field(
        default=None,
        description=(
            'User id (never a companion profile id) of the reported account. Optional when '
            'booking_id is given: the server then reports the other participant of that '
            'booking, so a customer can report a companion without knowing their user id. '
            'At least one of the two is required.'
        ),
    )
    booking_id: UUID | None = None
    category: Literal[
        'harassment',
        'inappropriate_request',
        'fake_profile',
        'fraud',
        'unsafe_behavior',
        'no_show',
        'payment_issue',
        'other',
    ]
    description: str = Field(min_length=1, max_length=4000)


class ReportRead(ReportWrite):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    reported_user_id: OwnAccountId = None
    status: str


class ContactWrite(BaseModel):
    model_config = ConfigDict(extra='forbid')
    name: str = Field(min_length=1, max_length=128)
    phone_number: str = Field(pattern=r'^\+?[0-9]{7,15}$')


class ContactRead(ContactWrite):
    model_config = ConfigDict(from_attributes=True)
    id: UUID


@router.post('/reports', response_model=ReportRead, status_code=201)
async def report_user(payload: ReportWrite, principal: Principal, session: Session):
    if payload.reported_user_id is None and payload.booking_id is None:
        raise ApplicationError(
            'report_target_required', 'Give reported_user_id or booking_id', 422
        )
    target = payload.reported_user_id
    if target is not None:
        if target == principal.user.id:
            raise ApplicationError('invalid_report', 'Cannot report own account', 422)
        if await session.get(User, target) is None:
            raise ApplicationError('reported_user_not_found', 'Account not found', 404)
    if payload.booking_id is not None:
        booking = await session.get(Booking, payload.booking_id)
        if booking is None:
            raise ApplicationError('booking_not_found', 'Booking not found', 404)
        await _participant(session, booking, principal.user.id)
        from yondo_api.companions.models import CompanionApplication, CompanionProfile

        companion_id = await session.scalar(
            select(CompanionApplication.user_id)
            .join(CompanionProfile, CompanionProfile.application_id == CompanionApplication.id)
            .where(CompanionProfile.id == booking.profile_id)
        )
        other_id = companion_id if principal.user.id == booking.customer_id else booking.customer_id
        if target is None:
            # Derived server-side (option C in design-prototype/docs/03-decisions-and-contract.md).
            if other_id is None:
                raise ApplicationError('reported_user_not_found', 'Account not found', 404)
            target = other_id
        elif target != other_id:
            raise ApplicationError('invalid_report_target', 'Report target is not participant', 422)
    report = SafetyReport(
        reporter_id=principal.user.id,
        reported_user_id=target,
        booking_id=payload.booking_id,
        category=payload.category,
        description=payload.description.strip(),
        status='open',
    )
    session.add(report)
    await session.commit()
    await session.refresh(report)
    return ReportRead.model_validate(report)


@router.get('/reports', response_model=list[ReportRead])
async def own_reports(principal: Principal, session: Session):
    records = await session.scalars(
        select(SafetyReport).where(SafetyReport.reporter_id == principal.user.id)
        .order_by(SafetyReport.created_at.desc(), SafetyReport.id.desc())
    )
    return [ReportRead.model_validate(record) for record in records]


@router.put('/blocks/{user_id}', status_code=204)
async def block_user(user_id: UUID, principal: Principal, session: Session):
    if user_id == principal.user.id:
        raise ApplicationError('invalid_block', 'Cannot block own account', 422)
    if await session.get(User, user_id) is None:
        raise ApplicationError('user_not_found', 'Account not found', 404)
    if not await session.scalar(
        select(UserBlock.id).where(
            UserBlock.blocker_id == principal.user.id, UserBlock.blocked_id == user_id
        )
    ):
        session.add(UserBlock(blocker_id=principal.user.id, blocked_id=user_id))
        try:
            await session.commit()
        except IntegrityError:
            await session.rollback()


@router.delete('/blocks/{user_id}', status_code=204)
async def unblock_user(user_id: UUID, principal: Principal, session: Session):
    """Accept a caller-owned block handle or a previously known account ID."""
    item = await session.scalar(
        select(UserBlock).where(
            UserBlock.blocker_id == principal.user.id,
            or_(UserBlock.id == user_id, UserBlock.blocked_id == user_id),
        )
    )
    if item is not None:
        await session.delete(item)
        await session.commit()


async def _counterparty(session: Session, booking_id: UUID, user_id: UUID) -> UUID:
    booking = await session.get(Booking, booking_id)
    if booking is None:
        raise ApplicationError('booking_not_found', 'Booking not found', 404)
    await _participant(session, booking, user_id)
    from yondo_api.companions.models import CompanionApplication, CompanionProfile

    companion_id = await session.scalar(
        select(CompanionApplication.user_id)
        .join(CompanionProfile, CompanionProfile.application_id == CompanionApplication.id)
        .where(CompanionProfile.id == booking.profile_id)
    )
    other = companion_id if user_id == booking.customer_id else booking.customer_id
    if other is None:
        raise ApplicationError('user_not_found', 'Account not found', 404)
    return other


@router.put('/bookings/{booking_id}/block', status_code=204)
async def block_booking_counterparty(booking_id: UUID, principal: Principal, session: Session):
    """Block the other participant of one of your bookings without knowing their user id.

    New bookings between the two are refused (`booking_blocked`); existing ones stay as they are.
    """
    other = await _counterparty(session, booking_id, principal.user.id)
    return await block_user(other, principal, session)


@router.delete('/bookings/{booking_id}/block', status_code=204)
async def unblock_booking_counterparty(booking_id: UUID, principal: Principal, session: Session):
    other = await _counterparty(session, booking_id, principal.user.id)
    return await unblock_user(other, principal, session)


@router.get('/blocked-bookings', response_model=list[UUID])
async def blocked_bookings(principal: Principal, session: Session, booking_id: UUID | None = None):
    """Most recent blocked bookings, or check one booking regardless of its age."""
    from yondo_api.companions.models import CompanionApplication, CompanionProfile

    me = principal.user.id
    other = case(
        (Booking.customer_id == me, CompanionApplication.user_id), else_=Booking.customer_id
    )
    query = (
        select(Booking.id)
        .join(CompanionProfile, CompanionProfile.id == Booking.profile_id)
        .join(CompanionApplication, CompanionApplication.id == CompanionProfile.application_id)
        .join(UserBlock, (UserBlock.blocker_id == me) & (UserBlock.blocked_id == other))
        .where(await visible_bookings(session, principal.user))
        .order_by(Booking.created_at.desc(), Booking.id)
        .limit(500)
    )
    if booking_id is not None:
        query = query.where(Booking.id == booking_id)
    return list(await session.scalars(query))


@router.get('/blocks', response_model=list[UUID])
async def list_blocks(principal: Principal, session: Session):
    """Opaque handles for DELETE /blocks/{user_id}. Use booking IDs in participant UIs."""
    return list(
        await session.scalars(
            select(UserBlock.id).where(UserBlock.blocker_id == principal.user.id)
            .order_by(UserBlock.created_at.desc(), UserBlock.id)
        )
    )


@router.post('/trusted-contacts', response_model=ContactRead, status_code=201)
async def add_contact(payload: ContactWrite, principal: Principal, session: Session):
    item = TrustedContact(owner_id=principal.user.id, **payload.model_dump())
    session.add(item)
    await session.commit()
    await session.refresh(item)
    return item


@router.get('/trusted-contacts', response_model=list[ContactRead])
async def list_contacts(principal: Principal, session: Session):
    return list(
        await session.scalars(
            select(TrustedContact).where(TrustedContact.owner_id == principal.user.id)
        )
    )


@router.delete('/trusted-contacts/{contact_id}', status_code=204)
async def delete_contact(contact_id: UUID, principal: Principal, session: Session):
    item = await session.scalar(
        select(TrustedContact).where(
            TrustedContact.id == contact_id, TrustedContact.owner_id == principal.user.id
        )
    )
    if item is None:
        raise ApplicationError('contact_not_found', 'Contact not found', 404)
    await session.delete(item)
    await session.commit()


@router.post('/bookings/{booking_id}/sos', status_code=201)
async def create_sos_alert(
    booking_id: UUID, principal: Principal, session: Session, confirmed: bool
):
    if not confirmed:
        raise ApplicationError('sos_confirmation_required', 'Confirm SOS before submitting', 422)
    booking = await session.get(Booking, booking_id)
    if booking is None:
        raise ApplicationError('booking_not_found', 'Booking not found', 404)
    await _participant(session, booking, principal.user.id)
    if booking.status != BookingStatus.ACTIVE:
        raise ApplicationError('sos_requires_active_booking', 'Booking is not active', 409)
    alert = SafetyAlert(booking_id=booking.id, creator_id=principal.user.id)
    session.add(alert)
    await session.commit()
    # The alert is stored for review; no emergency service has been contacted.
    return {'id': str(alert.id), 'emergency_service_contacted': False}
