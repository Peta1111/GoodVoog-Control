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
