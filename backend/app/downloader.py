from __future__ import annotations

import asyncio
import logging
import os
import shutil
import threading
import time
import uuid
import zipfile

logger = logging.getLogger("vaulthd")
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

import yt_dlp

from .config import (
    DATA_DIR,
    DOWNLOADS_DIR,
    MAX_CONCURRENT_DOWNLOADS,
    YTDLP_COOKIES_FILE,
    YTDLP_COOKIES_FROM_BROWSER,
    get_ffmpeg_location,
)
from .database import insert_gallery_item, utc_now_iso
from .models import (
    DownloadItemRequest,
    FormatOption,
    PlaylistItem,
    PlaylistMetadata,
    QualityPreset,
    VideoMetadata,
)
from .pricing import get_tier
from .utils import (
    classify_youtube_url,
    extract_video_id_hint,
    format_resolution_label,
    is_safe_child_path,
    normalize_codec,
    pick_best_thumbnail,
    sanitize_filename,
)

QUALITY_LABELS: dict[QualityPreset, str] = {
    "max": "MAX Best Available",
    "2160": "4K Ultra HD (2160p)",
    "1440": "2K Quad HD (1440p)",
    "1080p60": "UHD / Full HD 1080p60",
    "1080": "UHD / Full HD (1080p)",
    "720": "HD (720p)",
    "480": "SD (480p)",
    "360": "360p (Free)",
    "144": "144p (Free)",
    "audio_mp3": "MAX Audio MP3 (320kbps)",
    "audio_m4a": "Audio M4A (Free)",
}


_RUNTIME_COOKIES_LOCK = threading.Lock()
_LAST_YT_ERROR: dict[str, str | None] = {"message": None}


def get_ytdlp_diagnostics() -> dict[str, Any]:
    """Return non-secret cookie format & runtime diagnostics for /api/health."""
    info: dict[str, Any] = {
        "yt_dlp_version": getattr(yt_dlp.version, "__version__", "unknown"),
        "cookies_env_set": bool(YTDLP_COOKIES_FILE),
        "cookies_file_found": False,
        "cookies_is_netscape": False,
        "cookies_youtube_lines": 0,
        "cookies_bytes": 0,
        "js_runtime_available": bool(shutil.which("node") or shutil.which("deno")),
        "last_error": _LAST_YT_ERROR["message"],
    }
    if not YTDLP_COOKIES_FILE:
        return info
    src = Path(YTDLP_COOKIES_FILE)
    if not src.exists():
        return info
    info["cookies_file_found"] = True
    try:
        raw = src.read_text(encoding="utf-8", errors="ignore")
        info["cookies_bytes"] = len(raw.encode("utf-8", errors="ignore"))
        lines = [ln.strip() for ln in raw.splitlines() if ln.strip()]
        has_header = any("netscape http cookie file" in ln.lower() for ln in lines[:5])
        tab_lines = [ln for ln in lines if not ln.startswith("#") and ln.count("\t") >= 6]
        yt_lines = [ln for ln in tab_lines if "youtube.com" in ln.lower()]
        info["cookies_is_netscape"] = bool(has_header or len(tab_lines) > 0)
        info["cookies_youtube_lines"] = len(yt_lines)
    except Exception:
        pass
    return info


def _get_writable_cookies_path() -> str | None:
    """Copy read-only secret cookies.txt (e.g. Render /etc/secrets) to a writable path for yt-dlp."""
    if not YTDLP_COOKIES_FILE:
        return None
    src = Path(YTDLP_COOKIES_FILE)
    if not src.exists():
        logger.warning("YTDLP_COOKIES_FILE set to %s but file does not exist.", src)
        return None
    try:
        raw = src.read_text(encoding="utf-8", errors="ignore")
        tab_lines = [ln for ln in raw.splitlines() if ln.strip() and not ln.lstrip().startswith("#") and ln.count("\t") >= 6]
        if not tab_lines:
            logger.warning("YTDLP_COOKIES_FILE has no valid Netscape tab-delimited cookie lines.")
            return None
    except Exception as exc:
        logger.warning("Could not validate cookies file: %s", exc)
        return None
    dst = DATA_DIR / "_runtime_cookies.txt"
    with _RUNTIME_COOKIES_LOCK:
        try:
            shutil.copyfile(src, dst)
            return str(dst)
        except Exception as exc:
            logger.warning("Could not copy cookies file to writable path: %s", exc)
            return str(src)


def _base_ydl_opts(*, include_cookies: bool = True, player_clients: list[str] | None = None) -> dict[str, Any]:
    opts: dict[str, Any] = {
        "quiet": True,
        "no_warnings": True,
        "nocheckcertificate": False,
        "geo_bypass": True,
        "retries": 4,
        "fragment_retries": 6,
        "socket_timeout": 20,
        "concurrent_fragment_downloads": 8,
        "http_chunk_size": 10 * 1024 * 1024,
    }
    node_path = shutil.which("node")
    if node_path:
        opts["js_runtimes"] = {"node": {"path": node_path}}
    ffmpeg_loc = get_ffmpeg_location()
    if ffmpeg_loc:
        opts["ffmpeg_location"] = ffmpeg_loc
    if include_cookies:
        writable_cookies = _get_writable_cookies_path()
        if writable_cookies:
            opts["cookiefile"] = writable_cookies
        elif YTDLP_COOKIES_FROM_BROWSER:
            opts["cookiesfrombrowser"] = (YTDLP_COOKIES_FROM_BROWSER,)
    if player_clients:
        opts["extractor_args"] = {"youtube": {"player_client": player_clients}}
    return opts


def _extract_info_resilient(
    url: str,
    extra_opts: dict[str, Any],
    *,
    download: bool = False,
) -> dict[str, Any]:
    """Try configured yt-dlp extraction first, then clean documented fallbacks if player extraction fails."""
    has_cookies = bool(_get_writable_cookies_path() or YTDLP_COOKIES_FROM_BROWSER)
    attempts: list[tuple[str, bool, list[str] | None]] = [
        ("default+cookies" if has_cookies else "default", has_cookies, None),
    ]
    if has_cookies:
        # Stale/malformed cookies disable visionos/android clients; retry cleanly without cookies if needed
        attempts.append(("no_cookies_default", False, None))
    attempts.append(("visionos_client", False, ["visionos"]))
    attempts.append(("ios_android_client", False, ["ios", "android"]))
    if has_cookies:
        attempts.append(("tv_with_cookies", True, ["tv", "web"]))

    last_exc: Exception | None = None
    for label, use_cookies, clients in attempts:
        opts = _base_ydl_opts(include_cookies=use_cookies, player_clients=clients)
        opts.update(extra_opts)
        try:
            with yt_dlp.YoutubeDL(opts) as ydl:
                info = ydl.extract_info(url, download=download)
            if info:
                _LAST_YT_ERROR["message"] = None
                if label != attempts[0][0]:
                    logger.info("yt-dlp succeeded on fallback strategy: %s", label)
                return info
        except _CancelledError:
            raise
        except Exception as exc:
            last_exc = exc
            short = str(exc).replace("ERROR: ", "").strip().splitlines()[0][:180]
            logger.warning("yt-dlp attempt [%s] failed: %s", label, short)
            _LAST_YT_ERROR["message"] = f"[{label}] {short}"
            lower = short.lower()
            if "private video" in lower or "has been removed" in lower:
                raise
            # Continue to next documented fallback on player/cookie errors
            continue

    if last_exc:
        raise last_exc
    raise RuntimeError("No media metadata returned by YouTube.")


def _friendly_yt_error(exc: Exception) -> str:
    msg = str(exc).replace("ERROR: ", "").strip()
    logger.warning("yt-dlp error: %s", msg)
    lower = msg.lower()
    if "sign in to confirm" in lower or "not a bot" in lower:
        if not (YTDLP_COOKIES_FILE and Path(YTDLP_COOKIES_FILE).exists()):
            return (
                "YouTube requires cookies on this cloud server IP. "
                "Upload Netscape cookies.txt under Render Secret Files and set "
                "YTDLP_COOKIES_FILE=/etc/secrets/cookies.txt, then redeploy."
            )
        return (
            "YouTube rejected the configured cookies.txt (it may be expired or from a different format). "
            "Export fresh Netscape cookies from YouTube and replace cookies.txt in Render Secret Files."
        )
    if "failed to extract any player response" in lower:
        return (
            "YouTube did not return a playable response for this server IP. "
            "Verify your Netscape cookies.txt is loaded in Render Secret Files and up to date, "
            "or test with a different public video URL."
        )
    if "private video" in lower:
        return "This video is private and cannot be accessed."
    if "video unavailable" in lower or "has been removed" in lower:
        return "This video is unavailable or has been removed from YouTube."
    if len(msg) > 220:
        msg = msg[:220] + "…"
    return msg or "Unable to fetch YouTube data."


def _estimate_audio_bytes(info: dict[str, Any], duration: int | None) -> int | None:
    formats = info.get("formats") or []
    best_audio = None
    best_abr = -1.0
    for f in formats:
        if f.get("vcodec") == "none" and f.get("acodec") not in (None, "none"):
            abr = float(f.get("abr") or f.get("tbr") or 0)
            if abr > best_abr:
                best_abr = abr
                best_audio = f
    if not best_audio:
        return None
    size = best_audio.get("filesize") or best_audio.get("filesize_approx")
    if size:
        return int(size)
    if duration and best_abr > 0:
        return int((best_abr * 1000 / 8) * duration)
    return None


def _build_format_options(info: dict[str, Any]) -> tuple[list[FormatOption], int | None, int | None, bool]:
    formats = info.get("formats") or []
    duration = int(info["duration"]) if info.get("duration") else None
    audio_size = _estimate_audio_bytes(info, duration)

    video_formats = [
        f
        for f in formats
        if f.get("vcodec") not in (None, "none") and f.get("height")
    ]

    # Pick the best candidate for each height bucket (prefer highest fps, then highest tbr, then mp4-friendly codec)
    def score_format(f: dict[str, Any]) -> tuple[int, float, float, int]:
        dynamic_range = (f.get("dynamic_range") or "").upper()
        is_hdr = 1 if ("HDR" in dynamic_range or "HLG" in dynamic_range or "DV" in dynamic_range) else 0
        fps = float(f.get("fps") or 0)
        tbr = float(f.get("tbr") or f.get("vbr") or 0)
        vcodec = (f.get("vcodec") or "").lower()
        # Slightly prefer H.264/VP9 at equal bitrate for smooth browser playback
        codec_score = 2 if vcodec.startswith("avc1") else (1 if vcodec.startswith("vp") else 0)
        return (is_hdr, fps, tbr, codec_score)

    best_overall = max(
        video_formats,
        key=lambda f: (int(f.get("height") or 0), *score_format(f)),
        default=None,
    )

    max_height = int(best_overall["height"]) if best_overall and best_overall.get("height") else None
    max_fps = int(round(best_overall["fps"])) if best_overall and best_overall.get("fps") else None
    has_hdr = any(
        "HDR" in (f.get("dynamic_range") or "").upper()
        or "HLG" in (f.get("dynamic_range") or "").upper()
        for f in video_formats
    )

    def estimate_total_size(f: dict[str, Any]) -> int | None:
        vsize = f.get("filesize") or f.get("filesize_approx")
        if not vsize and duration and (f.get("vbr") or f.get("tbr")):
            vbr = float(f.get("vbr") or f.get("tbr") or 0)
            vsize = int((vbr * 1000 / 8) * duration)
        if not vsize:
            return None
        if f.get("acodec") not in (None, "none"):
            return int(vsize)
        return int(vsize) + int(audio_size or 0)

    options: list[FormatOption] = []

    if best_overall:
        h = int(best_overall.get("height") or 0)
        w = int(best_overall.get("width") or 0)
        fps = int(round(best_overall.get("fps") or 0))
        hdr_flag = "HDR" in (best_overall.get("dynamic_range") or "").upper()
        vcodec_name = normalize_codec(best_overall.get("vcodec"))
        max_tier = get_tier("max")
        options.append(
            FormatOption(
                id="preset_max",
                preset="max",
                label=f"MAX Quality · {format_resolution_label(h, fps)}",
                sublabel=f"{w}×{h} · {vcodec_name} + Best Audio · MP4",
                kind="video",
                ext="mp4",
                height=h,
                width=w,
                fps=fps or None,
                vcodec=vcodec_name,
                acodec="AAC/Opus",
                hdr=hdr_flag,
                filesize_bytes=estimate_total_size(best_overall),
                is_best=True,
                badge="BEST AVAILABLE",
                price_paise=max_tier["price_paise"],
                price_label=max_tier["price_label"],
                is_free=max_tier["is_free"],
                exceeds_source=False,
            )
        )

    preset_targets: list[tuple[QualityPreset, int, int | None, str | None]] = [
        ("2160", 2160, None, "4K ULTRA HD"),
        ("1440", 1440, None, "2K QUAD HD"),
        ("1080p60", 1080, 48, "UHD 60FPS"),
        ("1080", 1080, None, "UHD / 1080P"),
        ("720", 720, None, "HD"),
        ("480", 480, None, "SD"),
        ("360", 360, None, "FREE"),
        ("144", 144, None, "FREE"),
    ]

    seen_sig: set[tuple[int, int]] = set()
    for preset_name, target_h, min_fps, badge in preset_targets:
        candidates = [
            f
            for f in video_formats
            if int(f.get("height") or 0) == target_h
            and (min_fps is None or float(f.get("fps") or 0) >= min_fps)
        ]
        if not candidates and target_h == 1080 and min_fps is None:
            candidates = [f for f in video_formats if 900 <= int(f.get("height") or 0) <= 1080]
        if not candidates:
            continue

        chosen = max(candidates, key=score_format)
        ch = int(chosen.get("height") or 0)
        cfps = int(round(chosen.get("fps") or 0))
        sig = (ch, 60 if cfps >= 48 else 30)
        if preset_name == "1080" and sig in seen_sig:
            continue
        seen_sig.add(sig)

        cw = int(chosen.get("width") or 0)
        hdr_flag = "HDR" in (chosen.get("dynamic_range") or "").upper()
        vcodec_name = normalize_codec(chosen.get("vcodec"))
        tier = get_tier(preset_name)

        options.append(
            FormatOption(
                id=f"preset_{preset_name}",
                preset=preset_name,
                label=format_resolution_label(ch, cfps),
                sublabel=f"{cw}×{ch} · {vcodec_name} · MP4",
                kind="video",
                ext="mp4",
                height=ch,
                width=cw,
                fps=cfps or None,
                vcodec=vcodec_name,
                acodec="AAC",
                hdr=hdr_flag,
                filesize_bytes=estimate_total_size(chosen),
                is_best=False,
                badge=badge,
                price_paise=tier["price_paise"],
                price_label=tier["price_label"],
                is_free=tier["is_free"],
                exceeds_source=bool(max_height and target_h > max_height),
            )
        )

    # Audio-only options: M4A standard = FREE, MP3 320kbps MAX quality = ₹2.90
    mp3_size = int((320 * 1000 / 8) * duration) if duration else audio_size
    mp3_tier = get_tier("audio_mp3")
    m4a_tier = get_tier("audio_m4a")
    options.append(
        FormatOption(
            id="preset_audio_mp3",
            preset="audio_mp3",
            label="MAX Audio · MP3 320kbps",
            sublabel="Studio bitrate · Universal playback · MP3",
            kind="audio",
            ext="mp3",
            acodec="MP3",
            filesize_bytes=mp3_size,
            badge="MAX AUDIO",
            price_paise=mp3_tier["price_paise"],
            price_label=mp3_tier["price_label"],
            is_free=mp3_tier["is_free"],
        )
    )
    options.append(
        FormatOption(
            id="preset_audio_m4a",
            preset="audio_m4a",
            label="Audio Only · M4A Standard",
            sublabel="AAC stream copy · Lightweight audio · M4A",
            kind="audio",
            ext="m4a",
            acodec="AAC",
            filesize_bytes=audio_size,
            badge="FREE AUDIO",
            price_paise=m4a_tier["price_paise"],
            price_label=m4a_tier["price_label"],
            is_free=m4a_tier["is_free"],
        )
    )

    return options, max_height, max_fps, has_hdr


_INSPECT_CACHE: dict[str, tuple[float, VideoMetadata | PlaylistMetadata]] = {}
_INSPECT_CACHE_LOCK = threading.Lock()
_INSPECT_CACHE_TTL_SEC = 300.0
_INSPECT_CACHE_MAX = 80


def inspect_url(url: str) -> VideoMetadata | PlaylistMetadata:
    clean_url = url.strip()
    kind = classify_youtube_url(clean_url)
    if kind == "invalid":
        raise ValueError("Please enter a valid YouTube video or playlist URL.")

    now = time.monotonic()
    with _INSPECT_CACHE_LOCK:
        cached = _INSPECT_CACHE.get(clean_url)
        if cached and (now - cached[0]) < _INSPECT_CACHE_TTL_SEC:
            return cached[1]

    result = _inspect_url_uncached(clean_url, kind)
    with _INSPECT_CACHE_LOCK:
        if len(_INSPECT_CACHE) >= _INSPECT_CACHE_MAX:
            oldest_key = min(_INSPECT_CACHE, key=lambda k: _INSPECT_CACHE[k][0])
            _INSPECT_CACHE.pop(oldest_key, None)
        _INSPECT_CACHE[clean_url] = (now, result)
    return result


def _inspect_url_uncached(clean_url: str, kind: str) -> VideoMetadata | PlaylistMetadata:

    if kind == "playlist":
        info = _extract_info_resilient(
            clean_url,
            {
                "extract_flat": "in_playlist",
                "skip_download": True,
                "playlistend": 250,
            },
            download=False,
        )

        if not info:
            raise ValueError("Could not retrieve playlist metadata.")

        # If yt-dlp returned a single video instead of a playlist (e.g., radio mix fallback)
        if info.get("_type") != "playlist" and "entries" not in info:
            return _info_to_video_metadata(info, clean_url)

        entries = [e for e in (info.get("entries") or []) if e]
        focused_id = extract_video_id_hint(clean_url)
        items: list[PlaylistItem] = []
        total_duration = 0

        for idx, entry in enumerate(entries, start=1):
            vid = entry.get("id") or ""
            title = entry.get("title") or ""
            if title in ("[Deleted video]", "[Private video]"):
                continue
            entry_url = entry.get("url") or (f"https://www.youtube.com/watch?v={vid}" if vid else "")
            if entry_url and not entry_url.startswith("http"):
                entry_url = f"https://www.youtube.com/watch?v={entry_url}"
            if not entry_url:
                continue
            dur = int(entry["duration"]) if entry.get("duration") else None
            if dur:
                total_duration += dur
            thumb = pick_best_thumbnail(entry)
            if not thumb and vid:
                thumb = f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg"
            items.append(
                PlaylistItem(
                    index=idx,
                    id=vid or f"item-{idx}",
                    url=entry_url,
                    title=title or f"Video {idx}",
                    channel=entry.get("uploader") or entry.get("channel") or info.get("uploader") or "YouTube",
                    duration=dur,
                    thumbnail=thumb,
                    is_focused=(bool(focused_id) and vid == focused_id),
                )
            )

        if not items:
            raise ValueError("This playlist appears to be empty or private.")

        playlist_thumb = pick_best_thumbnail(info) or items[0].thumbnail
        return PlaylistMetadata(
            id=info.get("id") or uuid.uuid4().hex[:10],
            url=info.get("webpage_url") or clean_url,
            title=info.get("title") or "YouTube Playlist",
            channel=info.get("uploader") or info.get("channel") or "YouTube Creator",
            description=(info.get("description") or "")[:400] or None,
            thumbnail=playlist_thumb,
            item_count=len(items),
            total_duration=total_duration,
            items=items,
            focused_video_id=focused_id,
        )

    info = _extract_info_resilient(
        clean_url,
        {"skip_download": True, "noplaylist": True},
        download=False,
    )
    if not info:
        raise ValueError("Could not retrieve video metadata.")
    return _info_to_video_metadata(info, clean_url)


def _info_to_video_metadata(info: dict[str, Any], fallback_url: str) -> VideoMetadata:
    options, max_height, max_fps, has_hdr = _build_format_options(info)
    desc = (info.get("description") or "").strip()
    if len(desc) > 480:
        desc = desc[:480].rstrip() + "…"
    return VideoMetadata(
        id=info.get("id") or uuid.uuid4().hex[:11],
        url=info.get("webpage_url") or fallback_url,
        title=info.get("title") or "Untitled Video",
        channel=info.get("uploader") or info.get("channel") or "YouTube Creator",
        channel_url=info.get("uploader_url") or info.get("channel_url"),
        duration=int(info["duration"]) if info.get("duration") else None,
        view_count=int(info["view_count"]) if info.get("view_count") is not None else None,
        upload_date=info.get("upload_date"),
        description=desc or None,
        thumbnail=pick_best_thumbnail(info),
        max_height=max_height,
        max_fps=max_fps,
        has_hdr=has_hdr,
        formats=options,
    )


def _build_ydl_format_selector(quality: QualityPreset, has_ffmpeg: bool) -> dict[str, Any]:
    if quality == "audio_mp3":
        if has_ffmpeg:
            return {
                "format": "bestaudio/best",
                "postprocessors": [
                    {
                        "key": "FFmpegExtractAudio",
                        "preferredcodec": "mp3",
                        "preferredquality": "320",
                    }
                ],
            }
        return {"format": "bestaudio/best"}

    if quality == "audio_m4a":
        if has_ffmpeg:
            return {
                "format": "bestaudio[ext=m4a]/bestaudio/best",
                "postprocessors": [
                    {
                        "key": "FFmpegExtractAudio",
                        "preferredcodec": "m4a",
                        "preferredquality": "0",
                    }
                ],
            }
        return {"format": "bestaudio[ext=m4a]/bestaudio/best"}

    if not has_ffmpeg:
        if quality == "max":
            return {"format": "best[ext=mp4]/best"}
        height_num = int(quality.replace("p60", ""))
        return {"format": f"best[height<={height_num}][ext=mp4]/best[height<={height_num}]/best"}

    if quality == "max":
        return {
            "format": "bestvideo+bestaudio/best",
            "merge_output_format": "mp4",
            # Prefer highest resolution first, then fps, then codec quality
            "format_sort": ["res", "fps", "hdr:12", "vcodec:h264", "acodec:aac"],
        }

    if quality == "1080p60":
        return {
            "format": "bestvideo[height<=1080][fps>=48]+bestaudio/bestvideo[height<=1080]+bestaudio/best[height<=1080]/best",
            "merge_output_format": "mp4",
            "format_sort": ["res:1080", "fps:60", "acodec:aac"],
        }

    height_num = int(quality)
    return {
        "format": f"bestvideo[height<={height_num}]+bestaudio/best[height<={height_num}]/best",
        "merge_output_format": "mp4",
        "format_sort": [f"res:{height_num}", "fps", "acodec:aac"],
    }


class _CancelledError(Exception):
    pass


class DownloadManager:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._tasks: dict[str, dict[str, Any]] = {}
        self._cancel_flags: set[str] = set()
        self._subscribers: set[asyncio.Queue] = set()
        self._loop: asyncio.AbstractEventLoop | None = None
        self._executor = ThreadPoolExecutor(
            max_workers=MAX_CONCURRENT_DOWNLOADS,
            thread_name_prefix="vaulthd-dl",
        )

    def bind_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    def subscribe(self) -> asyncio.Queue:
        queue: asyncio.Queue = asyncio.Queue(maxsize=250)
        self._subscribers.add(queue)
        return queue

    def unsubscribe(self, queue: asyncio.Queue) -> None:
        self._subscribers.discard(queue)

    def _emit(self, event_type: str, payload: dict[str, Any]) -> None:
        loop = self._loop
        if not loop or not self._subscribers:
            return
        message = {"event": event_type, "data": payload}

        def _push() -> None:
            dead: list[asyncio.Queue] = []
            for q in list(self._subscribers):
                try:
                    q.put_nowait(message)
                except asyncio.QueueFull:
                    dead.append(q)
            for q in dead:
                self._subscribers.discard(q)

        loop.call_soon_threadsafe(_push)

    def list_tasks(self) -> list[dict[str, Any]]:
        with self._lock:
            tasks = list(self._tasks.values())
        tasks.sort(key=lambda t: t["created_at"], reverse=True)
        return tasks

    def get_task(self, task_id: str) -> dict[str, Any] | None:
        with self._lock:
            task = self._tasks.get(task_id)
            return dict(task) if task else None

    def enqueue(self, req: DownloadItemRequest, batch_id: str | None = None) -> dict[str, Any]:
        task_id = uuid.uuid4().hex[:12]
        now = utc_now_iso()
        task = {
            "task_id": task_id,
            "video_id": req.video_id or extract_video_id_hint(req.url),
            "url": req.url.strip(),
            "title": req.title or "Preparing video…",
            "channel": req.channel or "YouTube",
            "thumbnail": req.thumbnail or "",
            "quality": req.quality,
            "quality_label": QUALITY_LABELS.get(req.quality, "MAX Best Available"),
            "playlist_id": req.playlist_id,
            "playlist_title": req.playlist_title,
            "batch_id": batch_id,
            "status": "queued",
            "progress": 0.0,
            "speed_bps": None,
            "eta_seconds": None,
            "downloaded_bytes": None,
            "total_bytes": None,
            "stage_label": "Queued",
            "error_message": None,
            "gallery_item_id": None,
            "created_at": now,
            "updated_at": now,
        }
        with self._lock:
            self._tasks[task_id] = task
        self._emit("task_update", dict(task))
        self._executor.submit(self._run_download, task_id, req)
        return dict(task)

    def cancel_task(self, task_id: str) -> dict[str, Any] | None:
        with self._lock:
            task = self._tasks.get(task_id)
            if not task:
                return None
            if task["status"] in ("completed", "error", "cancelled"):
                return dict(task)
            self._cancel_flags.add(task_id)
            task["status"] = "cancelled"
            task["stage_label"] = "Cancelled"
            task["updated_at"] = utc_now_iso()
            snapshot = dict(task)
        self._emit("task_update", snapshot)
        return snapshot

    def clear_finished(self) -> int:
        with self._lock:
            to_remove = [
                tid
                for tid, t in self._tasks.items()
                if t["status"] in ("completed", "error", "cancelled")
            ]
            for tid in to_remove:
                self._tasks.pop(tid, None)
                self._cancel_flags.discard(tid)
        self._emit("tasks_cleared", {"removed": len(to_remove)})
        return len(to_remove)

    def _update(self, task_id: str, **changes: Any) -> dict[str, Any] | None:
        with self._lock:
            task = self._tasks.get(task_id)
            if not task:
                return None
            task.update(changes)
            task["updated_at"] = utc_now_iso()
            snapshot = dict(task)
        self._emit("task_update", snapshot)
        return snapshot

    def _is_cancelled(self, task_id: str) -> bool:
        with self._lock:
            return task_id in self._cancel_flags

    def _run_download(self, task_id: str, req: DownloadItemRequest) -> None:
        if self._is_cancelled(task_id):
            return

        has_ffmpeg = bool(get_ffmpeg_location())
        item_id = uuid.uuid4().hex[:12]
        temp_prefix = f"{item_id}"
        is_audio = req.quality in ("audio_mp3", "audio_m4a")
        stream_phase = {"index": 0}

        def progress_hook(d: dict[str, Any]) -> None:
            if self._is_cancelled(task_id):
                raise _CancelledError("Download cancelled by user.")

            status = d.get("status")
            if status == "downloading":
                downloaded = d.get("downloaded_bytes") or 0
                total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
                raw_pct = (downloaded / total * 100.0) if total > 0 else 0.0
                # Map video/audio phases smoothly to 5%..92%
                if is_audio:
                    overall_pct = 5.0 + raw_pct * 0.85
                    stage = "Downloading audio"
                elif stream_phase["index"] == 0:
                    overall_pct = 5.0 + raw_pct * 0.68
                    stage = "Downloading HD video"
                else:
                    overall_pct = 73.0 + raw_pct * 0.19
                    stage = "Downloading audio track"

                self._update(
                    task_id,
                    status="downloading",
                    progress=round(min(92.0, max(1.0, overall_pct)), 1),
                    speed_bps=float(d.get("speed") or 0) or None,
                    eta_seconds=int(d.get("eta") or 0) or None,
                    downloaded_bytes=int(downloaded) if downloaded else None,
                    total_bytes=int(total) if total else None,
                    stage_label=stage,
                )
            elif status == "finished":
                stream_phase["index"] += 1
                self._update(
                    task_id,
                    status="merging",
                    progress=94.0,
                    speed_bps=None,
                    eta_seconds=None,
                    stage_label="Converting audio" if is_audio else "Merging video & audio in FFmpeg",
                )

        try:
            self._update(task_id, status="fetching", progress=2.0, stage_label="Fetching stream info")

            dl_extra = _build_ydl_format_selector(req.quality, has_ffmpeg)
            dl_extra.update(
                {
                    "outtmpl": str(DOWNLOADS_DIR / f"{temp_prefix}.%(ext)s"),
                    "noplaylist": True,
                    "progress_hooks": [progress_hook],
                    "writeinfojson": False,
                }
            )
            info = _extract_info_resilient(req.url.strip(), dl_extra, download=True)

            if self._is_cancelled(task_id):
                self._cleanup_prefix(temp_prefix)
                return

            if not info:
                raise RuntimeError("No media data was returned by YouTube.")

            # Find resulting downloaded file
            downloaded_file = self._find_downloaded_file(temp_prefix, info, is_audio)
            if not downloaded_file or not downloaded_file.exists():
                raise RuntimeError("Download finished but output file could not be located.")

            # Rename cleanly with sanitized title + short ID for uniqueness
            ext = downloaded_file.suffix.lstrip(".").lower() or ("mp3" if is_audio else "mp4")
            title = info.get("title") or req.title or "YouTube Video"
            safe_title = sanitize_filename(title, max_length=95)
            final_filename = f"{safe_title} [{item_id[:6]}].{ext}"
            final_path = DOWNLOADS_DIR / final_filename
            if final_path != downloaded_file:
                downloaded_file.replace(final_path)

            filesize = final_path.stat().st_size
            height = int(info.get("height") or 0) or None
            width = int(info.get("width") or 0) or None
            fps = int(round(info.get("fps") or 0)) or None
            vcodec = None if is_audio else normalize_codec(info.get("vcodec"))
            acodec = "MP3" if req.quality == "audio_mp3" else normalize_codec(info.get("acodec"))
            hdr = "HDR" in (info.get("dynamic_range") or "").upper()

            if is_audio:
                quality_label = "MP3 320k" if ext == "mp3" else "M4A Audio"
            else:
                quality_label = format_resolution_label(height, fps)
                if hdr:
                    quality_label = f"{quality_label} HDR"

            record = {
                "id": item_id,
                "video_id": info.get("id") or req.video_id,
                "source_url": info.get("webpage_url") or req.url.strip(),
                "title": title,
                "channel": info.get("uploader") or info.get("channel") or req.channel or "YouTube",
                "thumbnail": pick_best_thumbnail(info) or req.thumbnail or "",
                "media_type": "audio" if is_audio else "video",
                "ext": ext,
                "filename": final_filename,
                "filesize_bytes": filesize,
                "duration": int(info["duration"]) if info.get("duration") else req.duration,
                "width": None if is_audio else width,
                "height": None if is_audio else height,
                "fps": None if is_audio else fps,
                "vcodec": vcodec,
                "acodec": acodec,
                "hdr": False if is_audio else hdr,
                "quality_label": quality_label,
                "playlist_id": req.playlist_id,
                "playlist_title": req.playlist_title,
                "is_favorite": False,
                "created_at": utc_now_iso(),
            }
            gallery_item = insert_gallery_item(record)

            self._update(
                task_id,
                title=title,
                channel=record["channel"],
                thumbnail=record["thumbnail"],
                quality_label=quality_label,
                status="completed",
                progress=100.0,
                speed_bps=None,
                eta_seconds=0,
                downloaded_bytes=filesize,
                total_bytes=filesize,
                stage_label="Saved to Gallery",
                gallery_item_id=gallery_item["id"],
            )
            self._emit("gallery_updated", gallery_item)

        except _CancelledError:
            self._cleanup_prefix(temp_prefix)
            self._update(task_id, status="cancelled", stage_label="Cancelled", speed_bps=None, eta_seconds=None)
        except Exception as exc:
            self._cleanup_prefix(temp_prefix)
            self._update(
                task_id,
                status="error",
                stage_label="Failed",
                error_message=_friendly_yt_error(exc),
                speed_bps=None,
                eta_seconds=None,
            )
        finally:
            with self._lock:
                self._cancel_flags.discard(task_id)

    def _find_downloaded_file(self, prefix: str, info: dict[str, Any], is_audio: bool) -> Path | None:
        # Check requested_downloads filepath first
        req_downloads = info.get("requested_downloads") or []
        for entry in req_downloads:
            fp = entry.get("filepath")
            if fp and Path(fp).exists():
                return Path(fp)

        # Fallback: scan DOWNLOADS_DIR for matching prefix, preferring final media extensions
        matches = [
            p
            for p in DOWNLOADS_DIR.glob(f"{prefix}.*")
            if p.is_file() and not p.name.endswith((".part", ".ytdl", ".temp"))
        ]
        if not matches:
            return None
        preferred_exts = (".mp3", ".m4a", ".opus", ".webm") if is_audio else (".mp4", ".mkv", ".webm", ".mov")
        matches.sort(
            key=lambda p: (
                0 if p.suffix.lower() in preferred_exts else 1,
                -p.stat().st_size,
            )
        )
        return matches[0]

    def _cleanup_prefix(self, prefix: str) -> None:
        for p in DOWNLOADS_DIR.glob(f"{prefix}.*"):
            try:
                if p.is_file() and is_safe_child_path(DOWNLOADS_DIR, p):
                    p.unlink(missing_ok=True)
            except Exception:
                pass


def build_zip_archive(items: list[dict[str, Any]], archive_name: str = "vaulthd-gallery") -> Path:
    safe_name = sanitize_filename(archive_name, max_length=60)
    zip_dir = DOWNLOADS_DIR / "_exports"
    zip_dir.mkdir(parents=True, exist_ok=True)
    zip_path = zip_dir / f"{safe_name}-{uuid.uuid4().hex[:6]}.zip"

    used_names: set[str] = set()
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_STORED) as zf:
        for item in items:
            file_path = DOWNLOADS_DIR / item["filename"]
            if not file_path.exists() or not is_safe_child_path(DOWNLOADS_DIR, file_path):
                continue
            arc_name = item["filename"]
            if arc_name in used_names:
                arc_name = f"{item['id'][:6]}_{arc_name}"
            used_names.add(arc_name)
            zf.write(file_path, arcname=arc_name)

    return zip_path


download_manager = DownloadManager()
