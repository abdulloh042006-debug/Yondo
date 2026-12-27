from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import event

from yondo_api.companions.models import (
    ApplicationStatus,
    CompanionApplication,
    CompanionPhoto,
    CompanionProfile,
    CompanionService,
    ContentStatus,
)
from yondo_api.models.user import AccountStatus, User, UserRole, UserRoleType
from yondo_api.verification.models import IdentityVerification, VerificationStatus
from yondo_api.verification.service import DatabaseIdentityEligibility


async def add_candidate(session, number, last_status):
    user = User(phone_number=f'demo-person-{number}', account_status=AccountStatus.ACTIVE)
    session.add(user)
    await session.flush()
    session.add(UserRole(user_id=user.id, role=UserRoleType.COMPANION))
    application = CompanionApplication(user_id=user.id, status=ApplicationStatus.APPROVED)
    session.add(application)
    await session.flush()
    profile = CompanionProfile(
        application_id=application.id, display_name=f'DEMO {number}',
        content_status=ContentStatus.APPROVED, activation_requested=True,
    )
    session.add(profile)
    await session.flush()
    current = datetime.now(UTC)
    if last_status is not None:
        for minutes, state in enumerate((VerificationStatus.VERIFIED, last_status,
                                         VerificationStatus.DRAFT)):
            session.add(IdentityVerification(
                user_id=user.id, document_type='id_card', status=state,
                created_at=current + timedelta(minutes=minutes),
            ))
    for code in ('walking', 'coffee'):
        session.add(CompanionService(
            profile_id=profile.id, service_code=code, price_minor=10000 + number,
            unit_minutes=60, currency='UZS',
        ))
    for position in (1, 0):
        session.add(CompanionPhoto(
            profile_id=profile.id, storage_key=f'demo/{number}/{position}',
            content_type='image/png', size_bytes=500, width=32, height=32,
            caption=f'Print {number}-{position}', position=position,
        ))


@pytest.mark.asyncio
async def test_discovery_batches_database_eligibility_and_public_media(env):
    app, client = env['app'], env['client']
    app.state.identity_eligibility = DatabaseIdentityEligibility()
    async with app.state.db_session_factory() as session:
        states = [VerificationStatus.VERIFIED] * 6
        states.extend([VerificationStatus.REJECTED, VerificationStatus.PENDING, None])
        for index, state in enumerate(states):
            await add_candidate(session, index, state)
        await session.commit()

    queries = []

    def count(_conn, _cursor, statement, *_args):
        if statement.lstrip().upper().startswith('SELECT'):
            queries.append(statement.split('FROM', 1)[0][:40])

    engine = app.state.db_engine.sync_engine
    event.listen(engine, 'before_cursor_execute', count)
    try:
        response = await client.get('/api/v1/discovery/companions')
    finally:
        event.remove(engine, 'before_cursor_execute', count)
    assert response.status_code == 200, response.text
    cards = response.json()['items']
    assert {card['display_name'] for card in cards} == {f'DEMO {i}' for i in range(6)}
    for card in cards:
        i = int(card['display_name'].split()[-1])
        assert card['verified'] is True
        assert [s['service_code'] for s in card['services']] == ['coffee', 'walking']
        assert all(s['price_minor'] == 10000 + i for s in card['services'])
        assert [p['caption'] for p in card['photos']] == [f'Print {i}-0', f'Print {i}-1']
        assert 'storage_key' not in card['photos'][0]
    # Candidates + identity + aggregate stats + services and photos. No per-card reads.
    assert len(queries) <= 8, f'{len(queries)} SELECT statements for six public cards'


@pytest.mark.asyncio
async def test_batch_verification_never_assumes_a_missing_decision_is_public(env):
    app, client = env['app'], env['client']
    async with app.state.db_session_factory() as session:
        await add_candidate(session, 42, VerificationStatus.VERIFIED)
        await session.commit()

    class MissingDecision(DatabaseIdentityEligibility):
        async def get_statuses(self, session, user_ids):
            return {}

    class ServiceDown(DatabaseIdentityEligibility):
        async def get_statuses(self, session, user_ids):
            raise TimeoutError('internal service detail')

    app.state.identity_eligibility = MissingDecision()
    missing = await client.get('/api/v1/discovery/companions')
    assert missing.status_code == 200 and missing.json()['items'] == []
    app.state.identity_eligibility = ServiceDown()
    unavailable = await client.get('/api/v1/discovery/companions')
    assert unavailable.status_code == 503
    assert unavailable.json()['code'] == 'identity_status_unavailable'
    assert 'internal service detail' not in unavailable.text
