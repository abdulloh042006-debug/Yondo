"""Exercise test orders through ASGI without real payment or push services."""

from uuid import UUID

import pytest
from sqlalchemy import func, select

from yondo_api.gifts.orders_models import GiftTestOrder
from yondo_api.models.user import UserRole, UserRoleType

from .test_manual_gifts_click_test import enable_demo, new_test_order, product_and_cart
from .test_notification_integration import notices


@pytest.mark.asyncio
async def test_disabled_demo_does_not_create_order(prepared):
    e = prepared
    await product_and_cart(e)
    response = await e['client'].post(
        '/api/v1/gifts/test-orders', headers=e['customer'], json={'delivery_method': 'pickup'}
    )
    assert response.status_code == 404
    async with e['app'].state.db_session_factory() as session:
        assert await session.scalar(select(func.count()).select_from(GiftTestOrder)) == 0


@pytest.mark.asyncio
async def test_private_history_and_one_customer_notice_for_same_order(prepared):
    e, client = prepared, prepared['client']
    enable_demo(e)
    await product_and_cart(e)
    async with e['app'].state.db_session_factory() as session:
        session.add(UserRole(user_id=UUID(e['owner_id']), role=UserRoleType.CUSTOMER))
        await session.commit()

    order_id = (await new_test_order(e))['id']
    history = '/api/v1/gifts/test-orders'
    detail = f'{history}/{order_id}'
    for role, ids in [('customer', [order_id]), ('owner', [])]:
        response = await client.get(history, headers=e[role])
        assert response.status_code == 200
        assert [item['id'] for item in response.json()] == ids
    assert (await client.get(detail, headers=e['owner'])).status_code == 404
    assert (await client.get(detail, headers=e['customer'])).json()['id'] == order_id

    simulate = f'/api/v1/gifts/click-test/admin/orders/{order_id}/simulate'
    for expected in (200, 409):
        result = await client.post(simulate, headers=e['admin'], json={'result': 'success'})
        assert result.status_code == expected
        if expected == 200:
            assert result.json()['real_money_moved'] is False
    assert [(n['kind'], n['gift_order_id']) for n in await notices(e)] == [
        ('gift_test_paid', order_id)
    ]
    assert await notices(e, 'owner') == []
