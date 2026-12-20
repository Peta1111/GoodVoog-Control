from apps.api.app.main import build_low_stock_notifications
from apps.api.app.models import Product


def product(product_id: int, title: str, stock: int, threshold: int, status: str = "active"):
    return Product(
        id=product_id,
        seller_id=10,
        title=title,
        price="99.00",
        stock=stock,
        low_stock_threshold=threshold,
        status=status,
    )


def test_low_stock_notification_is_created_at_threshold():
    alerts = build_low_stock_notifications([product(1, "Game key", 2, 2)])
    assert len(alerts) == 1
    assert alerts[0]["type"] == "low_stock"
    assert alerts[0]["severity"] == "warning"
    assert alerts[0]["product_id"] == 1


def test_out_of_stock_is_critical():
    alerts = build_low_stock_notifications([product(2, "Gift card", 0, 3)])
    assert alerts[0]["severity"] == "critical"
    assert alerts[0]["title"] == "Товар закончился"


def test_products_above_threshold_or_drafts_are_ignored():
    alerts = build_low_stock_notifications([
        product(3, "Enough stock", 5, 2),
        product(4, "Draft", 0, 2, "draft"),
    ])
    assert alerts == []


def test_multiple_alerts_are_returned_without_changing_products():
    rows = [product(5, "A", 1, 2), product(6, "B", 0, 0)]
    alerts = build_low_stock_notifications(rows)
    assert [item["product_id"] for item in alerts] == [5, 6]
    assert [row.stock for row in rows] == [1, 0]


import pytest
from pydantic import ValidationError

from apps.api.app.main import ProductCreate, ProductUpdate


def test_product_title_is_trimmed():
    payload = ProductCreate(title="  Game key  ", price="10.00", stock=2)
    assert payload.title == "Game key"


def test_product_title_cannot_be_only_spaces():
    with pytest.raises(ValidationError):
        ProductCreate(title="   ", price="10.00", stock=2)


def test_product_update_rejects_explicit_null_values():
    with pytest.raises(ValidationError):
        ProductUpdate(stock=None)


def test_product_update_accepts_partial_payload():
    payload = ProductUpdate(stock=4)
    assert payload.model_dump(exclude_unset=True) == {"stock": 4}


def test_product_update_rejects_empty_payload():
    with pytest.raises(ValidationError):
        ProductUpdate()
