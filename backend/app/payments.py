from __future__ import annotations

import hashlib
import hmac
from typing import Any

import httpx

from .config import ADMIN_BYPASS_KEY, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET

RAZORPAY_ORDERS_URL = "https://api.razorpay.com/v1/orders"


def is_razorpay_configured() -> bool:
    return bool(RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET)


def verify_admin_key(provided_key: str | None) -> bool:
    if not ADMIN_BYPASS_KEY or not provided_key:
        return False
    return hmac.compare_digest(provided_key.strip(), ADMIN_BYPASS_KEY)


def create_razorpay_order(
    *,
    amount_paise: int,
    receipt: str,
    notes: dict[str, str] | None = None,
) -> dict[str, Any]:
    if not is_razorpay_configured():
        raise RuntimeError(
            "Razorpay is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env."
        )
    payload: dict[str, Any] = {
        "amount": int(amount_paise),
        "currency": "INR",
        "receipt": receipt[:40],
        "payment_capture": 1,
    }
    if notes:
        payload["notes"] = {k: str(v)[:250] for k, v in list(notes.items())[:10]}

    with httpx.Client(timeout=20.0) as client:
        resp = client.post(
            RAZORPAY_ORDERS_URL,
            auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET),
            json=payload,
        )
    if resp.status_code >= 400:
        detail = resp.text[:240]
        raise RuntimeError(f"Razorpay order creation failed ({resp.status_code}): {detail}")
    return resp.json()


def verify_razorpay_signature(
    *,
    razorpay_order_id: str,
    razorpay_payment_id: str,
    razorpay_signature: str,
) -> bool:
    if not is_razorpay_configured():
        return False
    message = f"{razorpay_order_id}|{razorpay_payment_id}".encode("utf-8")
    expected = hmac.new(
        RAZORPAY_KEY_SECRET.encode("utf-8"),
        message,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, razorpay_signature.strip())
