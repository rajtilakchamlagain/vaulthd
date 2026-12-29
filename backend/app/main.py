from __future__ import annotations

import asyncio
import json
import mimetypes
import shutil
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncGenerator

from fastapi import BackgroundTasks, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

from .config import (
    ADMIN_BYPASS_KEY,
    ALLOWED_ORIGINS,
    DOWNLOADS_DIR,
    FRONTEND_DIST,
    PAYMENTS_ENABLED,
    RAZORPAY_KEY_ID,
    YTDLP_COOKIES_FILE,
    get_ffmpeg_location,
)
from .database import (
    create_payment_order_record,
    delete_gallery_item,
    get_gallery_item,
    get_gallery_stats,
    get_payment_order_record,
    init_db,
    list_gallery_items,
    mark_payment_order_paid,
    update_gallery_item,
)
from .downloader import _friendly_yt_error, build_zip_archive, download_manager, inspect_url
from .models import (
    AdminVerifyRequest,
    BatchDownloadRequest,
    DownloadItemRequest,
    GalleryUpdateRequest,
    InspectRequest,
    PaymentOrderRequest,
    PaymentVerifyRequest,
    ZipExportRequest,
)
from .payments import (
    create_razorpay_order,
    is_razorpay_configured,
    verify_admin_key,
    verify_razorpay_signature,
)
from .pricing import PRICING_TIERS, QUALITY_DISCLAIMER, calculate_order_pricing, format_inr
from .utils import is_safe_child_path, is_valid_youtube_url


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    download_manager.bind_loop(asyncio.get_running_loop())
    yield


app = FastAPI(
    title="VaultHD API",
    description="High-definition YouTube video & playlist downloader with built-in media gallery and Razorpay checkout.",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.api_route("/api/health", methods=["GET", "HEAD"])
def health_check():
    ffmpeg_path = get_ffmpeg_location()
    cookies_loaded = bool(YTDLP_COOKIES_FILE and Path(YTDLP_COOKIES_FILE).exists())
    js_runtime = bool(shutil.which("node") or shutil.which("deno"))
    return {
        "status": "ok",
        "service": "VaultHD",
        "ffmpeg_available": bool(ffmpeg_path),
        "yt_dlp_ready": True,
        "cookies_env_set": bool(YTDLP_COOKIES_FILE),
        "cookies_file_found": cookies_loaded,
        "js_runtime_available": js_runtime,
        "payments_enabled": PAYMENTS_ENABLED,
        "razorpay_configured": is_razorpay_configured(),
        "admin_bypass_configured": bool(ADMIN_BYPASS_KEY),
    }


@app.get("/api/pricing")
def get_pricing():
    return {
        "currency": "INR",
        "payments_enabled": PAYMENTS_ENABLED,
        "razorpay_configured": is_razorpay_configured(),
        "disclaimer": QUALITY_DISCLAIMER,
        "tiers": list(PRICING_TIERS.values()),
    }


@app.post("/api/admin/verify")
def verify_admin(req: AdminVerifyRequest):
    if not ADMIN_BYPASS_KEY:
        raise HTTPException(
            status_code=400,
            detail="ADMIN_BYPASS_KEY is not configured in backend/.env yet.",
        )
    if not verify_admin_key(req.key):
        raise HTTPException(status_code=403, detail="Invalid owner access key.")
    return {"verified": True, "message": "Owner free access unlocked for all HD tiers."}


@app.post("/api/inspect")
async def inspect_endpoint(req: InspectRequest):
    if not is_valid_youtube_url(req.url):
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid YouTube video or playlist URL (youtube.com or youtu.be).",
        )
    try:
        result = await asyncio.to_thread(inspect_url, req.url)
        return result
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=_friendly_yt_error(exc),
        ) from exc


def _check_payment_required(
    items: list[DownloadItemRequest],
    admin_key: str | None,
) -> tuple[bool, int, list[dict], str | None]:
    total_paise, breakdown = calculate_order_pricing(items)
    if total_paise <= 0:
        return False, 0, breakdown, "free_tier"
    if not PAYMENTS_ENABLED:
        return False, 0, breakdown, "payments_disabled"
    if verify_admin_key(admin_key):
        return False, 0, breakdown, "owner_bypass"
    return True, total_paise, breakdown, None


@app.post("/api/payments/create-order")
async def create_payment_order_endpoint(
    req: PaymentOrderRequest,
    x_admin_key: str | None = Header(default=None, alias="X-Admin-Key"),
):
    invalid = [i.url for i in req.items if not is_valid_youtube_url(i.url)]
    if invalid:
        raise HTTPException(status_code=400, detail="One or more URLs are invalid.")

    needs_payment, total_paise, breakdown, reason = _check_payment_required(req.items, x_admin_key)

    if not needs_payment:
        return {
            "payment_required": False,
            "reason": reason,
            "amount_paise": 0,
            "amount_label": "FREE",
            "currency": "INR",
            "breakdown": breakdown,
            "disclaimer": QUALITY_DISCLAIMER,
        }

    if not is_razorpay_configured():
        raise HTTPException(
            status_code=503,
            detail=(
                "Razorpay keys are not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET "
                "in backend/.env (or unlock Owner Free Access with your ADMIN_BYPASS_KEY)."
            ),
        )

    receipt = f"vhd_{uuid.uuid4().hex[:14]}"
    try:
        order = await asyncio.to_thread(
            create_razorpay_order,
            amount_paise=total_paise,
            receipt=receipt,
            notes={
                "items_count": str(len(req.items)),
                "batch_name": (req.batch_name or "Single Download")[:120],
            },
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    order_id = order["id"]
    create_payment_order_record(
        order_id=order_id,
        amount_paise=total_paise,
        items=[item.model_dump() for item in req.items],
        batch_name=req.batch_name,
    )

    return {
        "payment_required": True,
        "order_id": order_id,
        "key_id": RAZORPAY_KEY_ID,
        "amount_paise": total_paise,
        "amount_label": format_inr(total_paise),
        "currency": "INR",
        "breakdown": breakdown,
        "disclaimer": QUALITY_DISCLAIMER,
    }


@app.post("/api/payments/verify")
def verify_payment_endpoint(req: PaymentVerifyRequest):
    order_record = get_payment_order_record(req.razorpay_order_id)
    if not order_record:
        raise HTTPException(status_code=404, detail="Order not found.")

    if not verify_razorpay_signature(
        razorpay_order_id=req.razorpay_order_id,
        razorpay_payment_id=req.razorpay_payment_id,
        razorpay_signature=req.razorpay_signature,
    ):
        raise HTTPException(status_code=400, detail="Payment signature verification failed.")

    transitioned = mark_payment_order_paid(req.razorpay_order_id, req.razorpay_payment_id)
    if not transitioned:
        raise HTTPException(status_code=409, detail="This payment order has already been fulfilled.")

    items = [DownloadItemRequest(**raw) for raw in order_record["items"]]
    batch_id = uuid.uuid4().hex[:10] if len(items) > 1 else None
    tasks = [download_manager.enqueue(item, batch_id=batch_id) for item in items]

    return {
        "verified": True,
        "order_id": req.razorpay_order_id,
        "payment_id": req.razorpay_payment_id,
        "batch_id": batch_id,
        "count": len(tasks),
        "tasks": tasks,
    }


@app.post("/api/downloads")
def create_download(
    req: DownloadItemRequest,
    x_admin_key: str | None = Header(default=None, alias="X-Admin-Key"),
):
    if not is_valid_youtube_url(req.url):
        raise HTTPException(status_code=400, detail="Invalid YouTube URL.")
    needs_payment, total_paise, _, _ = _check_payment_required([req], x_admin_key)
    if needs_payment:
        raise HTTPException(
            status_code=402,
            detail=f"Payment of {format_inr(total_paise)} required for this quality preset. Complete Razorpay checkout first.",
        )
    task = download_manager.enqueue(req)
    return task


@app.post("/api/downloads/batch")
def create_batch_download(
    req: BatchDownloadRequest,
    x_admin_key: str | None = Header(default=None, alias="X-Admin-Key"),
):
    invalid = [i.url for i in req.items if not is_valid_youtube_url(i.url)]
    if invalid:
        raise HTTPException(status_code=400, detail="One or more URLs in the batch are invalid.")
    needs_payment, total_paise, _, _ = _check_payment_required(req.items, x_admin_key)
    if needs_payment:
        raise HTTPException(
            status_code=402,
            detail=f"Payment of {format_inr(total_paise)} required for this selection. Complete Razorpay checkout first.",
        )
    batch_id = uuid.uuid4().hex[:10]
    tasks = [download_manager.enqueue(item, batch_id=batch_id) for item in req.items]
    return {
        "batch_id": batch_id,
        "count": len(tasks),
        "tasks": tasks,
    }


@app.get("/api/downloads")
def get_downloads():
    return {"tasks": download_manager.list_tasks()}


@app.post("/api/downloads/{task_id}/cancel")
def cancel_download(task_id: str):
    task = download_manager.cancel_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Download task not found.")
    return task


@app.delete("/api/downloads/finished")
def clear_finished_downloads():
    removed = download_manager.clear_finished()
    return {"removed": removed}


@app.get("/api/downloads/events")
async def download_events() -> StreamingResponse:
    queue = download_manager.subscribe()

    async def event_stream() -> AsyncGenerator[str, None]:
        try:
            snapshot = json.dumps({"tasks": download_manager.list_tasks()})
            yield f"event: snapshot\ndata: {snapshot}\n\n"
            while True:
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=15.0)
                    payload = json.dumps(msg["data"])
                    yield f"event: {msg['event']}\ndata: {payload}\n\n"
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            download_manager.unsubscribe(queue)

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/gallery")
def get_gallery(
    media_type: str | None = Query(default=None),
    playlist_id: str | None = Query(default=None),
    favorite_only: bool = Query(default=False),
    min_height: int | None = Query(default=None),
    search: str | None = Query(default=None),
    sort_by: str = Query(default="newest"),
):
    items = list_gallery_items(
        media_type=media_type,
        playlist_id=playlist_id,
        favorite_only=favorite_only,
        min_height=min_height,
        search=search,
        sort_by=sort_by,
    )
    return {"items": items, "stats": get_gallery_stats()}


@app.get("/api/gallery/stats")
def gallery_stats():
    return get_gallery_stats()


@app.get("/api/gallery/{item_id}")
def get_single_gallery_item(item_id: str):
    item = get_gallery_item(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Gallery item not found.")
    return item


@app.patch("/api/gallery/{item_id}")
def patch_gallery_item(item_id: str, req: GalleryUpdateRequest):
    item = update_gallery_item(item_id, req.model_dump(exclude_none=True))
    if not item:
        raise HTTPException(status_code=404, detail="Gallery item not found.")
    return item


@app.delete("/api/gallery/{item_id}")
def remove_gallery_item(item_id: str):
    item = delete_gallery_item(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Gallery item not found.")
    file_path = DOWNLOADS_DIR / item["filename"]
    if file_path.exists() and is_safe_child_path(DOWNLOADS_DIR, file_path):
        try:
            file_path.unlink(missing_ok=True)
        except Exception:
            pass
    return {"deleted": True, "id": item_id}


def _resolve_media_path(item_id: str) -> tuple[dict, Path]:
    item = get_gallery_item(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Gallery item not found.")
    file_path = DOWNLOADS_DIR / item["filename"]
    if not file_path.exists() or not is_safe_child_path(DOWNLOADS_DIR, file_path):
        raise HTTPException(status_code=404, detail="Media file not found on disk.")
    return item, file_path


@app.get("/api/gallery/{item_id}/stream")
def stream_gallery_item(item_id: str):
    item, file_path = _resolve_media_path(item_id)
    mime, _ = mimetypes.guess_type(str(file_path))
    return FileResponse(
        path=str(file_path),
        media_type=mime or ("audio/mpeg" if item["media_type"] == "audio" else "video/mp4"),
        filename=item["filename"],
    )


@app.get("/api/gallery/{item_id}/download")
def download_gallery_item(item_id: str):
    item, file_path = _resolve_media_path(item_id)
    mime, _ = mimetypes.guess_type(str(file_path))
    return FileResponse(
        path=str(file_path),
        media_type=mime or "application/octet-stream",
        filename=item["filename"],
        content_disposition_type="attachment",
    )


@app.post("/api/gallery/export-zip")
def export_gallery_zip(req: ZipExportRequest, background_tasks: BackgroundTasks):
    items = []
    for iid in req.item_ids:
        item = get_gallery_item(iid)
        if item:
            items.append(item)
    if not items:
        raise HTTPException(status_code=404, detail="No valid gallery items selected.")
    zip_path = build_zip_archive(items, req.archive_name or "vaulthd-playlist")

    def _cleanup() -> None:
        try:
            zip_path.unlink(missing_ok=True)
        except Exception:
            pass

    background_tasks.add_task(_cleanup)
    return FileResponse(
        path=str(zip_path),
        media_type="application/zip",
        filename=zip_path.name,
    )


# Serve built React frontend if available
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found.")
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.exists() and candidate.is_file() and is_safe_child_path(FRONTEND_DIST, candidate):
            return FileResponse(str(candidate))
        return FileResponse(str(FRONTEND_DIST / "index.html"))
