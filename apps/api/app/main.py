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
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.app.db import get_db
from apps.api.app.main_config import settings
from apps.api.app.models import AutomationSetting, Seller

app = FastAPI(title="GoodVoog Control API", version="0.2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[x.strip() for x in settings.cors_origins.split(",")],
    allow_methods=["GET", "POST", "PUT", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

AUTOMATIONS = {
    "low_stock": ("Контроль остатков", "Уведомления о низком запасе.", False),
    "chat_assistant": ("Помощник чата", "Черновики ответов. Отправка только после подтверждения.", True),
    "price_guard": ("Контроль цены", "Предупреждения о нарушении минимальной цены.", True),
    "lot_schedule": ("Расписание лотов", "Ожидает подключения разрешённого интерфейса.", True),
}

class AuthBody(BaseModel):
    init_data: str = Field(min_length=10, max_length=8192)

class ToggleBody(BaseModel):
    enabled: bool

def verify_telegram_init_data(init_data: str) -> dict:
    if not settings.telegram_bot_token:
        raise HTTPException(503, "Telegram authentication is not configured")
    values = dict(parse_qsl(init_data, keep_blank_values=True))
    received_hash = values.pop("hash", None)
    if not received_hash:
        raise HTTPException(401, "Missing Telegram signature")
    try:
        auth_date = int(values.get("auth_date", "0"))
    except ValueError:
        raise HTTPException(401, "Invalid Telegram auth date")
    if not auth_date or abs(time.time() - auth_date) > 86400:
        raise HTTPException(401, "Telegram session expired")
    data_check_string = "\\n".join(f"{key}={value}" for key, value in sorted(values.items()))
    secret_key = hmac.new(b"WebAppData", settings.telegram_bot_token.encode(), hashlib.sha256).digest()
    expected_hash = hmac.new(secret_key, data_check_string.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected_hash, received_hash):
        raise HTTPException(401, "Invalid Telegram signature")
    try:
        user = json.loads(values["user"])
    except (KeyError, json.JSONDecodeError):
        raise HTTPException(401, "Telegram user data is missing")
    if not isinstance(user.get("id"), int):
        raise HTTPException(401, "Invalid Telegram user")
    return user

async def current_seller(authorization: str | None = Header(default=None), db: AsyncSession = Depends(get_db)) -> Seller:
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

@app.post("/api/auth/telegram")
async def telegram_auth(body: AuthBody, db: AsyncSession = Depends(get_db)):
    user = verify_telegram_init_data(body.init_data)
    result = await db.execute(select(Seller).where(Seller.telegram_id == user["id"]))
    seller = result.scalar_one_or_none()
    if seller is None:
        seller = Seller(telegram_id=user["id"], first_name=user.get("first_name", ""), username=user.get("username"))
        db.add(seller)
    else:
        seller.first_name = user.get("first_name", seller.first_name)
        seller.username = user.get("username")
    await db.commit()
    await db.refresh(seller)
    token = jwt.encode(
        {"sub": str(seller.id), "exp": datetime.now(timezone.utc) + timedelta(days=7)},
        settings.secret_key,
        algorithm="HS256",
    )
    return {"access_token": token, "token_type": "bearer", "seller": {"id": seller.id, "first_name": seller.first_name, "username": seller.username}}

@app.get("/api/dashboard")
async def dashboard(seller: Seller = Depends(current_seller)):
    return {"mode": "live", "platform_status": "not_connected", "seller": {"id": seller.id, "name": seller.first_name}, "stats": {"accounts": 0, "active_lots": 0, "orders_today": 0, "revenue_today": 0}}

@app.get("/api/automations")
async def automations(db: AsyncSession = Depends(get_db), seller: Seller = Depends(current_seller)):
    result = await db.execute(select(AutomationSetting).where(AutomationSetting.seller_id == seller.id))
    stored = {item.key: item.enabled for item in result.scalars().all()}
    return [
        {"key": key, "title": value[0], "description": value[1], "requires_confirmation": value[2], "enabled": stored.get(key, False)}
        for key, value in AUTOMATIONS.items()
    ]

@app.put("/api/automations/{key}")
async def update_automation(key: str, payload: ToggleBody, db: AsyncSession = Depends(get_db), seller: Seller = Depends(current_seller)):
    if key not in AUTOMATIONS:
        raise HTTPException(404, "Unknown automation")
    result = await db.execute(select(AutomationSetting).where(AutomationSetting.seller_id == seller.id, AutomationSetting.key == key))
    setting = result.scalar_one_or_none()
    if setting is None:
        setting = AutomationSetting(seller_id=seller.id, key=key, enabled=payload.enabled)
        db.add(setting)
    else:
        setting.enabled = payload.enabled
    await db.commit()
    return {"key": key, "enabled": payload.enabled, "persisted": True, "execution": "not_started", "note": "The preference is saved. Playerok actions remain disabled until a supported integration is verified."}
