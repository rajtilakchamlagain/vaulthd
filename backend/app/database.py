from __future__ import annotations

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
