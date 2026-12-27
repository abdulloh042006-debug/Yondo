"""Participant-facing fields. Internal models and authorized moderation keep real IDs."""

from typing import Annotated
from uuid import UUID

from pydantic import AfterValidator, Field, ValidationInfo


def _own_account(value: UUID | None, info: ValidationInfo) -> UUID | None:
    # Only a trusted request principal passed via model_validate(context=...) can
    # opt into seeing their own account ID. Missing context fails closed.
    return value if value == info.context else None


OwnAccountId = Annotated[
    UUID | None,
    AfterValidator(_own_account),
    Field(description="The caller's own account ID when applicable, otherwise null."),
]
