"""One bidirectional block rule for discovery, bookings, private photos and chat."""

from uuid import UUID

from sqlalchemy import exists, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import InstrumentedAttribute

from yondo_api.safety.models import UserBlock


def block_exists(user_a: UUID, user_b: UUID | InstrumentedAttribute[UUID]):
    """Also works as a correlated SQL condition, before paginating a list of candidates."""
    return exists().where(
        or_(
            (UserBlock.blocker_id == user_a) & (UserBlock.blocked_id == user_b),
            (UserBlock.blocker_id == user_b) & (UserBlock.blocked_id == user_a),
        )
    )


async def blocked_between(session: AsyncSession, user_a: UUID, user_b: UUID | None) -> bool:
    if user_b is None:
        return True
    return bool(await session.scalar(select(block_exists(user_a, user_b))))
