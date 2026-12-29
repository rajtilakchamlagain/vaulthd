from __future__ import annotations

import re
from pathlib import Path
from urllib.parse import parse_qs, urlparse

YOUTUBE_HOSTS = {
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "youtu.be",
    "www.youtu.be",
    "youtube-nocookie.com",
    "www.youtube-nocookie.com",
}

INVALID_FILENAME_CHARS = re.compile(r'[<>:"/\\|?*\x00-\x1f]')


def is_valid_youtube_url(url: str) -> bool:
    if not url or not isinstance(url, str):
        return False
    url = url.strip()
    if len(url) > 2048:
        return False
    try:
        parsed = urlparse(url)
    except ValueError:
        return False
    if parsed.scheme not in ("http", "https"):
        return False
    host = (parsed.hostname or "").lower()
    return host in YOUTUBE_HOSTS


def classify_youtube_url(url: str) -> str:
    """Returns 'playlist', 'video', or 'invalid'."""
    if not is_valid_youtube_url(url):
        return "invalid"
    parsed = urlparse(url.strip())
    host = (parsed.hostname or "").lower()
    qs = parse_qs(parsed.query)
    path = parsed.path or ""

    has_list = bool(qs.get("list"))
    is_playlist_path = path.startswith("/playlist")

    if is_playlist_path and has_list:
        return "playlist"
    if host in ("youtu.be", "www.youtu.be"):
        return "video" if len(path.strip("/")) > 0 else "invalid"
    if has_list and qs.get("v"):
        # User pasted a watch?v=...&list=... URL: treat as playlist inspector
        # while exposing the focused video ID in the frontend.
        return "playlist"
    if has_list:
        return "playlist"
    if qs.get("v") or "/shorts/" in path or "/live/" in path or "/embed/" in path:
        return "video"
    return "video"


def extract_video_id_hint(url: str) -> str | None:
    try:
        parsed = urlparse(url.strip())
        qs = parse_qs(parsed.query)
        if qs.get("v"):
            return qs["v"][0]
        parts = [p for p in parsed.path.split("/") if p]
        if parsed.hostname and "youtu.be" in parsed.hostname and parts:
            return parts[0]
        if len(parts) >= 2 and parts[0] in ("shorts", "live", "embed"):
            return parts[1]
    except Exception:
        pass
    return None


def sanitize_filename(name: str, max_length: int = 120) -> str:
    cleaned = INVALID_FILENAME_CHARS.sub("_", name or "video").strip(" .")
    cleaned = re.sub(r"\s+", " ", cleaned)
    if not cleaned:
        cleaned = "video"
    return cleaned[:max_length].rstrip(" .")


def is_safe_child_path(base_dir: Path, target_path: Path) -> bool:
    try:
        target_resolved = target_path.resolve()
        base_resolved = base_dir.resolve()
        return base_resolved in target_resolved.parents
    except Exception:
        return False


def pick_best_thumbnail(info: dict) -> str:
    thumbs = info.get("thumbnails") or []
    best_url = info.get("thumbnail") or ""
    best_score = -1
    for thumb in thumbs:
        url = thumb.get("url") or ""
        if not url:
            continue
        width = int(thumb.get("width") or 0)
        height = int(thumb.get("height") or 0)
        score = width * height
        if "maxresdefault" in url:
            score += 10_000_000
        elif "sddefault" in url:
            score += 1_000_000
        if score > best_score:
            best_score = score
            best_url = url
    if not best_url and info.get("id"):
        vid = info["id"]
        best_url = f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"
    return best_url


def format_resolution_label(height: int | None, fps: float | int | None = None) -> str:
    if not height:
        return "Audio"
    fps_val = int(round(fps or 0))
    fps_suffix = f"{fps_val}" if fps_val >= 48 else ""
    if height >= 4320:
        return f"8K{(' ' + fps_suffix + 'fps') if fps_suffix else ''}"
    if height >= 2160:
        return f"4K{(' ' + fps_suffix + 'fps') if fps_suffix else ''}"
    if height >= 1440:
        return f"2K{(' ' + fps_suffix + 'fps') if fps_suffix else ''}"
    if height >= 1080:
        return f"1080p{fps_suffix}"
    if height >= 720:
        return f"720p{fps_suffix}"
    return f"{height}p"


def normalize_codec(codec: str | None) -> str:
    if not codec or codec == "none":
        return "unknown"
    c = codec.lower()
    if c.startswith("av01"):
        return "AV1"
    if c.startswith("vp9") or c.startswith("vp09"):
        return "VP9"
    if c.startswith("avc1") or c.startswith("h264"):
        return "H.264"
    if c.startswith("hev1") or c.startswith("hvc1") or c.startswith("hevc"):
        return "HEVC"
    if c.startswith("mp4a"):
        return "AAC"
    if c.startswith("opus"):
        return "Opus"
    return codec.upper()
