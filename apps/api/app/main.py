import hashlib
import hmac
import json
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qsl

import jwt
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import desc, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.app.db import get_db
from apps.api.app.main_config import settings
from apps.api.app.models import ActivityEvent, AutomationSetting, Seller

app = FastAPI(title="GoodVoog Control API", version="0.3.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[x.strip() for x in settings.cors_origins.split(",") if x.strip()],
    allow_methods=["GET", "POST", "PUT", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

AUTOMATIONS = {
    "low_stock": {
        "title": "Контроль остатков",
        "description": "Сохраняет порог уведомления. Проверка остатков заработает после подключения магазина.",
        "requires_confirmation": False,
        "execution_available": False,
    },
    "chat_assistant": {
        "title": "Помощник чата",
        "description": "Подготовка черновиков ответов. Автоматическая отправка отключена.",
        "requires_confirmation": True,
        "execution_available": False,
    },
    "price_guard": {
        "title": "Контроль цены",
        "description": "Настройка правила минимальной цены. Мониторинг пока не подключён.",
        "requires_confirmation": True,
        "execution_available": False,
    },
    "lot_schedule": {
        "title": "Расписание лотов",
        "description": "Настройка расписания будет доступна после проверки интеграции Playerok.",
        "requires_confirmation": True,
        "execution_available": False,
    },
}


class AuthBody(BaseModel):
    init_data: str = Field(min_length=10, max_length=8192)


class ToggleBody(BaseModel):
    enabled: bool


async def write_activity(
    db: AsyncSession, seller_id: int, event_type: str, title: str, detail: str = ""
) -> None:
    db.add(
        ActivityEvent(
            seller_id=seller_id,
            event_type=event_type,
            title=title,
            detail=detail,
        )
    )


def verify_telegram_init_data(init_data: str) -> dict:
    if not settings.telegram_bot_token:
        raise HTTPException(503, "Telegram authentication is not configured")

    pairs = parse_qsl(init_data, keep_blank_values=True)
    values = dict(pairs)
    if len(values) != len(pairs):
        raise HTTPException(401, "Duplicate Telegram fields are not allowed")

    received_hash = values.pop("hash", None)
    if not received_hash:
        raise HTTPException(401, "Missing Telegram signature")

    try:
        auth_date = int(values.get("auth_date", "0"))
    except ValueError:
        raise HTTPException(401, "Invalid Telegram auth date")

    now = int(time.time())
    if not auth_date or now - auth_date > 86400 or auth_date - now > 30:
        raise HTTPException(401, "Telegram session expired")

    data_check_string = "\n".join(
        f"{key}={value}" for key, value in sorted(values.items())
    )
    secret_key = hmac.new(
        b"WebAppData", settings.telegram_bot_token.encode(), hashlib.sha256
    ).digest()
    expected_hash = hmac.new(
        secret_key, data_check_string.encode(), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(expected_hash, received_hash):
        raise HTTPException(401, "Invalid Telegram signature")

    try:
        user = json.loads(values["user"])
    except (KeyError, json.JSONDecodeError):
        raise HTTPException(401, "Telegram user data is missing")

    if not isinstance(user, dict) or type(user.get("id")) is not int:
        raise HTTPException(401, "Invalid Telegram user")
    return user


async def current_seller(
    authorization: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
) -> Seller:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Authentication required")
    token = authorization.removeprefix("Bearer ").strip()
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
        seller_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, TypeError, ValueError):
        raise HTTPException(401, "Invalid or expired session")

    seller = await db.get(Seller, seller_id)
    if seller is None:
        raise HTTPException(401, "Seller account not found")
    return seller


@app.get("/health")
async def health():
    return {"status": "ok", "service": "api"}


@app.get("/ready")
async def readiness(db: AsyncSession = Depends(get_db)):
    try:
        await db.execute(text("SELECT 1"))
    except Exception:
        raise HTTPException(503, "Database is not ready")
    return {"status": "ready", "database": "connected"}


@app.post("/api/auth/telegram")
async def telegram_auth(body: AuthBody, db: AsyncSession = Depends(get_db)):
    user = verify_telegram_init_data(body.init_data)
    result = await db.execute(
        select(Seller).where(Seller.telegram_id == user["id"])
    )
    seller = result.scalar_one_or_none()
    if seller is None:
        seller = Seller(
            telegram_id=user["id"],
            first_name=user.get("first_name", ""),
            username=user.get("username"),
        )
        db.add(seller)
        await db.flush()
        await write_activity(db, seller.id, "account", "Аккаунт создан", "Вход через Telegram.")
    else:
        seller.first_name = user.get("first_name", seller.first_name)
        seller.username = user.get("username")

    await db.commit()
    await db.refresh(seller)
    token = jwt.encode(
        {
            "sub": str(seller.id),
            "iat": datetime.now(timezone.utc),
            "exp": datetime.now(timezone.utc) + timedelta(days=7),
        },
        settings.secret_key,
        algorithm="HS256",
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "seller": {
            "id": seller.id,
            "first_name": seller.first_name,
            "username": seller.username,
        },
    }


@app.get("/api/me")
async def me(seller: Seller = Depends(current_seller)):
    return {
        "id": seller.id,
        "first_name": seller.first_name,
        "username": seller.username,
        "platform_status": "not_connected",
    }


@app.get("/api/dashboard")
async def dashboard(seller: Seller = Depends(current_seller)):
    return {
        "mode": "live",
        "platform_status": "not_connected",
        "seller": {"id": seller.id, "name": seller.first_name},
        "stats": {
            "accounts": 0,
            "active_lots": None,
            "orders_today": None,
            "revenue_today": None,
        },
        "data_source": "Playerok is not connected",
    }


@app.get("/api/automations")
async def automations(
    db: AsyncSession = Depends(get_db),
    seller: Seller = Depends(current_seller),
):
    result = await db.execute(
        select(AutomationSetting).where(AutomationSetting.seller_id == seller.id)
    )
    stored = {item.key: item.enabled for item in result.scalars().all()}
    return [
        {
            "key": key,
            **config,
            "enabled": stored.get(key, False),
            "status": "settings_only",
        }
        for key, config in AUTOMATIONS.items()
    ]


@app.put("/api/automations/{key}")
async def update_automation(
    key: str,
    payload: ToggleBody,
    db: AsyncSession = Depends(get_db),
    seller: Seller = Depends(current_seller),
):
    if key not in AUTOMATIONS:
        raise HTTPException(404, "Unknown automation")

    result = await db.execute(
        select(AutomationSetting).where(
            AutomationSetting.seller_id == seller.id,
            AutomationSetting.key == key,
        )
    )
    setting = result.scalar_one_or_none()
    if setting is None:
        setting = AutomationSetting(
            seller_id=seller.id, key=key, enabled=payload.enabled
        )
        db.add(setting)
    else:
        setting.enabled = payload.enabled

    config = AUTOMATIONS[key]
    await write_activity(
        db,
        seller.id,
        "automation",
        f"Настройка: {config['title']}",
        "Параметр включён." if payload.enabled else "Параметр выключен.",
    )
    await db.commit()
    return {
        "key": key,
        "enabled": payload.enabled,
        "persisted": True,
        "execution": "not_started",
        "status": "settings_only",
        "note": "Сохранён только параметр. Автоматические действия пока не выполняются.",
    }


@app.get("/api/activity")
async def activity(
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
    seller: Seller = Depends(current_seller),
):
    safe_limit = max(1, min(limit, 100))
    result = await db.execute(
        select(ActivityEvent)
        .where(ActivityEvent.seller_id == seller.id)
        .order_by(desc(ActivityEvent.created_at), desc(ActivityEvent.id))
        .limit(safe_limit)
    )
    return [
        {
            "id": event.id,
            "type": event.event_type,
            "title": event.title,
            "detail": event.detail,
            "created_at": event.created_at.isoformat() if event.created_at else None,
        }
        for event in result.scalars().all()
    ]
