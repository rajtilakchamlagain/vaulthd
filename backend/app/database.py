from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime, timezone
from typing import Any

from .config import DB_PATH

_lock = threading.Lock()


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _lock:
        conn = _connect()
        try:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS gallery_items (
                    id TEXT PRIMARY KEY,
                    video_id TEXT,
                    source_url TEXT NOT NULL,
                    title TEXT NOT NULL,
                    channel TEXT NOT NULL,
                    thumbnail TEXT NOT NULL,
                    media_type TEXT NOT NULL,
                    ext TEXT NOT NULL,
                    filename TEXT NOT NULL,
                    filesize_bytes INTEGER NOT NULL DEFAULT 0,
                    duration INTEGER,
                    width INTEGER,
                    height INTEGER,
                    fps INTEGER,
                    vcodec TEXT,
                    acodec TEXT,
                    hdr INTEGER NOT NULL DEFAULT 0,
                    quality_label TEXT NOT NULL,
                    playlist_id TEXT,
                    playlist_title TEXT,
                    is_favorite INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_gallery_created ON gallery_items(created_at DESC)"
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_gallery_playlist ON gallery_items(playlist_id)"
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS payment_orders (
                    order_id TEXT PRIMARY KEY,
                    provider TEXT NOT NULL,
                    provider_order_id TEXT,
                    amount_inr REAL NOT NULL,
                    amount_paise INTEGER NOT NULL,
                    currency TEXT NOT NULL DEFAULT 'INR',
                    item_count INTEGER NOT NULL,
                    items_fingerprint TEXT NOT NULL,
                    items_json TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'created',
                    receipt_token TEXT,
                    provider_payment_id TEXT,
                    created_at TEXT NOT NULL,
                    paid_at TEXT,
                    used_at TEXT
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS admin_sessions (
                    token TEXT PRIMARY KEY,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.commit()
        finally:
            conn.close()


def _row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    data = dict(row)
    item_id = data["id"]
    data["hdr"] = bool(data.get("hdr"))
    data["is_favorite"] = bool(data.get("is_favorite"))
    data["media_url"] = f"/api/gallery/{item_id}/stream"
    data["download_url"] = f"/api/gallery/{item_id}/download"
    return data


def insert_gallery_item(item: dict[str, Any]) -> dict[str, Any]:
    with _lock:
        conn = _connect()
        try:
            conn.execute(
                """
                INSERT INTO gallery_items (
                    id, video_id, source_url, title, channel, thumbnail,
                    media_type, ext, filename, filesize_bytes, duration,
                    width, height, fps, vcodec, acodec, hdr, quality_label,
                    playlist_id, playlist_title, is_favorite, created_at
                ) VALUES (
                    :id, :video_id, :source_url, :title, :channel, :thumbnail,
                    :media_type, :ext, :filename, :filesize_bytes, :duration,
                    :width, :height, :fps, :vcodec, :acodec, :hdr, :quality_label,
                    :playlist_id, :playlist_title, :is_favorite, :created_at
                )
                """,
                {
                    **item,
                    "hdr": 1 if item.get("hdr") else 0,
                    "is_favorite": 1 if item.get("is_favorite") else 0,
                },
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM gallery_items WHERE id = ?", (item["id"],)
            ).fetchone()
            return _row_to_dict(row)
        finally:
            conn.close()


def list_gallery_items(
    *,
    media_type: str | None = None,
    playlist_id: str | None = None,
    favorite_only: bool = False,
    min_height: int | None = None,
    search: str | None = None,
    sort_by: str = "newest",
) -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []

    if media_type in ("video", "audio"):
        clauses.append("media_type = ?")
        params.append(media_type)
    if playlist_id:
        clauses.append("playlist_id = ?")
        params.append(playlist_id)
    if favorite_only:
        clauses.append("is_favorite = 1")
    if min_height:
        clauses.append("COALESCE(height, 0) >= ?")
        params.append(min_height)
    if search:
        pattern = f"%{search.strip()}%"
        clauses.append("(title LIKE ? OR channel LIKE ? OR COALESCE(playlist_title, '') LIKE ?)")
        params.extend([pattern, pattern, pattern])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    order_map = {
        "newest": "created_at DESC",
        "oldest": "created_at ASC",
        "size": "filesize_bytes DESC",
        "quality": "COALESCE(height, 0) DESC, COALESCE(fps, 0) DESC, created_at DESC",
        "title": "LOWER(title) ASC",
        "duration": "COALESCE(duration, 0) DESC",
    }
    order_sql = order_map.get(sort_by, "created_at DESC")

    with _lock:
        conn = _connect()
        try:
            rows = conn.execute(
                f"SELECT * FROM gallery_items {where_sql} ORDER BY {order_sql}",
                params,
            ).fetchall()
            return [_row_to_dict(row) for row in rows]
        finally:
            conn.close()


def get_gallery_item(item_id: str) -> dict[str, Any] | None:
    with _lock:
        conn = _connect()
        try:
            row = conn.execute(
                "SELECT * FROM gallery_items WHERE id = ?", (item_id,)
            ).fetchone()
            return _row_to_dict(row) if row else None
        finally:
            conn.close()


def update_gallery_item(item_id: str, updates: dict[str, Any]) -> dict[str, Any] | None:
    allowed = {}
    if "is_favorite" in updates and updates["is_favorite"] is not None:
        allowed["is_favorite"] = 1 if updates["is_favorite"] else 0
    if "title" in updates and updates["title"]:
        allowed["title"] = updates["title"].strip()[:160]
    if not allowed:
        return get_gallery_item(item_id)

    set_sql = ", ".join(f"{k} = ?" for k in allowed)
    params = [*allowed.values(), item_id]
    with _lock:
        conn = _connect()
        try:
            conn.execute(
                f"UPDATE gallery_items SET {set_sql} WHERE id = ?",
                params,
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM gallery_items WHERE id = ?", (item_id,)
            ).fetchone()
            return _row_to_dict(row) if row else None
        finally:
            conn.close()


def delete_gallery_item(item_id: str) -> dict[str, Any] | None:
    with _lock:
        conn = _connect()
        try:
            row = conn.execute(
                "SELECT * FROM gallery_items WHERE id = ?", (item_id,)
            ).fetchone()
            if not row:
                return None
            data = _row_to_dict(row)
            conn.execute("DELETE FROM gallery_items WHERE id = ?", (item_id,))
            conn.commit()
            return data
        finally:
            conn.close()


def get_gallery_stats() -> dict[str, Any]:
    with _lock:
        conn = _connect()
        try:
            rows = conn.execute("SELECT * FROM gallery_items").fetchall()
            items = [_row_to_dict(r) for r in rows]
        finally:
            conn.close()

    total_items = len(items)
    video_count = sum(1 for i in items if i["media_type"] == "video")
    audio_count = sum(1 for i in items if i["media_type"] == "audio")
    uhd_count = sum(1 for i in items if (i.get("height") or 0) >= 1440)
    favorite_count = sum(1 for i in items if i.get("is_favorite"))
    playlists = {i["playlist_id"] for i in items if i.get("playlist_id")}
    total_bytes = sum(int(i.get("filesize_bytes") or 0) for i in items)
    total_duration = sum(int(i.get("duration") or 0) for i in items)

    breakdown: dict[str, int] = {}
    for item in items:
        if item["media_type"] == "audio":
            key = "Audio"
        else:
            h = item.get("height") or 0
            if h >= 4320:
                key = "8K"
            elif h >= 2160:
                key = "4K"
            elif h >= 1440:
                key = "2K"
            elif h >= 1080:
                key = "1080p"
            elif h >= 720:
                key = "720p"
            else:
                key = "SD"
        breakdown[key] = breakdown.get(key, 0) + 1

    return {
        "total_items": total_items,
        "video_count": video_count,
        "audio_count": audio_count,
        "uhd_count": uhd_count,
        "favorite_count": favorite_count,
        "playlist_count": len(playlists),
        "total_bytes": total_bytes,
        "total_duration_seconds": total_duration,
        "resolution_breakdown": breakdown,
    }


def create_payment_order_record(
    *,
    order_id: str,
    amount_paise: int,
    items: list[dict[str, Any]],
    batch_name: str | None = None,
) -> dict[str, Any]:
    now = utc_now_iso()
    record = {
        "order_id": order_id,
        "provider": "razorpay",
        "provider_order_id": order_id,
        "amount_inr": round(amount_paise / 100.0, 2),
        "amount_paise": int(amount_paise),
        "currency": "INR",
        "item_count": len(items),
        "items_fingerprint": (batch_name or "")[:120],
        "items_json": json.dumps(items),
        "status": "created",
        "created_at": now,
    }
    return create_payment_order(record)


def get_payment_order_record(order_id: str) -> dict[str, Any] | None:
    row = get_payment_order(order_id)
    if not row:
        return None
    try:
        items = json.loads(row.get("items_json") or "[]")
    except Exception:
        items = []
    return {**row, "items": items, "batch_name": row.get("items_fingerprint") or None}


def mark_payment_order_paid(order_id: str, payment_id: str) -> bool:
    """Atomically mark a created order as paid. Returns False if already fulfilled."""
    now = utc_now_iso()
    with _lock:
        conn = _connect()
        try:
            cursor = conn.execute(
                """
                UPDATE payment_orders
                SET status = 'paid', provider_payment_id = ?, paid_at = ?, used_at = ?
                WHERE order_id = ? AND status = 'created'
                """,
                (payment_id, now, now, order_id),
            )
            conn.commit()
            return cursor.rowcount == 1
        finally:
            conn.close()


def create_payment_order(order: dict[str, Any]) -> dict[str, Any]:
    with _lock:
        conn = _connect()
        try:
            conn.execute(
                """
                INSERT INTO payment_orders (
                    order_id, provider, provider_order_id, amount_inr, amount_paise,
                    currency, item_count, items_fingerprint, items_json, status, created_at
                ) VALUES (
                    :order_id, :provider, :provider_order_id, :amount_inr, :amount_paise,
                    :currency, :item_count, :items_fingerprint, :items_json, :status, :created_at
                )
                """,
                order,
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM payment_orders WHERE order_id = ?", (order["order_id"],)
            ).fetchone()
            return dict(row)
        finally:
            conn.close()


def get_payment_order(order_id: str) -> dict[str, Any] | None:
    with _lock:
        conn = _connect()
        try:
            row = conn.execute(
                "SELECT * FROM payment_orders WHERE order_id = ?", (order_id,)
            ).fetchone()
            return dict(row) if row else None
        finally:
            conn.close()


def mark_order_paid(
    order_id: str, receipt_token: str, provider_payment_id: str
) -> dict[str, Any] | None:
    now = utc_now_iso()
    with _lock:
        conn = _connect()
        try:
            conn.execute(
                """
                UPDATE payment_orders
                SET status = 'paid', receipt_token = ?, provider_payment_id = ?, paid_at = ?
                WHERE order_id = ?
                """,
                (receipt_token, provider_payment_id, now, order_id),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM payment_orders WHERE order_id = ?", (order_id,)
            ).fetchone()
            return dict(row) if row else None
        finally:
            conn.close()


def consume_receipt_token(receipt_token: str, expected_fingerprint: str) -> bool:
    """Verify receipt is paid, matches the requested items, and has not been consumed."""
    if not receipt_token:
        return False
    now = utc_now_iso()
    with _lock:
        conn = _connect()
        try:
            row = conn.execute(
                "SELECT order_id, status, used_at, items_fingerprint FROM payment_orders WHERE receipt_token = ?",
                (receipt_token,),
            ).fetchone()
            if not row:
                return False
            if row["status"] != "paid" or row["used_at"] is not None:
                return False
            if row["items_fingerprint"] != expected_fingerprint:
                return False
            conn.execute(
                "UPDATE payment_orders SET used_at = ? WHERE order_id = ?",
                (now, row["order_id"]),
            )
            conn.commit()
            return True
        finally:
            conn.close()


def get_revenue_stats() -> dict[str, Any]:
    with _lock:
        conn = _connect()
        try:
            rows = conn.execute(
                "SELECT COUNT(*) AS paid_orders, COALESCE(SUM(amount_inr), 0) AS total_revenue, COALESCE(SUM(item_count), 0) AS paid_videos FROM payment_orders WHERE status = 'paid'"
            ).fetchone()
            return {
                "paid_orders": int(rows["paid_orders"] or 0),
                "total_revenue_inr": round(float(rows["total_revenue"] or 0), 2),
                "paid_videos": int(rows["paid_videos"] or 0),
            }
        finally:
            conn.close()


def save_admin_session(token: str) -> None:
    with _lock:
        conn = _connect()
        try:
            conn.execute(
                "INSERT OR REPLACE INTO admin_sessions (token, created_at) VALUES (?, ?)",
                (token, utc_now_iso()),
            )
            conn.commit()
        finally:
            conn.close()


def has_admin_session(token: str | None) -> bool:
    if not token:
        return False
    with _lock:
        conn = _connect()
        try:
            row = conn.execute(
                "SELECT 1 FROM admin_sessions WHERE token = ?", (token,)
            ).fetchone()
            return bool(row)
        finally:
            conn.close()


def delete_admin_session(token: str | None) -> None:
    if not token:
        return
    with _lock:
        conn = _connect()
        try:
            conn.execute("DELETE FROM admin_sessions WHERE token = ?", (token,))
            conn.commit()
        finally:
            conn.close()
