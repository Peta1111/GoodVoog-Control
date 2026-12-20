import hashlib
import hmac
import json
import time
from urllib.parse import urlencode

import pytest
from fastapi import HTTPException

from apps.api.app.main import settings, verify_telegram_init_data

def signed_init_data(token: str, user_id: int = 123456) -> str:
    values = {
        "auth_date": str(int(time.time())),
        "user": json.dumps({"id": user_id, "first_name": "Test"}, separators=(",", ":")),
    }
    check = "\\n".join(f"{key}={value}" for key, value in sorted(values.items()))
    secret = hmac.new(b"WebAppData", token.encode(), hashlib.sha256).digest()
    values["hash"] = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    return urlencode(values)

def test_telegram_signature_is_verified(monkeypatch):
    monkeypatch.setattr(settings, "telegram_bot_token", "unit-test-token")
    result = verify_telegram_init_data(signed_init_data("unit-test-token"))
    assert result["id"] == 123456

def test_invalid_telegram_signature_is_rejected(monkeypatch):
    monkeypatch.setattr(settings, "telegram_bot_token", "unit-test-token")
    with pytest.raises(HTTPException) as error:
        verify_telegram_init_data(signed_init_data("wrong-token"))
    assert error.value.status_code == 401
