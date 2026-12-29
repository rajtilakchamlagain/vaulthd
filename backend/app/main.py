from __future__ import annotations

import asyncio
import json
import mimetypes
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncGenerator

from fastapi import BackgroundTasks, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

from .config import ALLOWED_ORIGINS, DOWNLOADS_DIR, FRONTEND_DIST, get_ffmpeg_location
from .database import (
    delete_gallery_item,
    get_gallery_item,
    get_gallery_stats,
    init_db,
    list_gallery_items,
    update_gallery_item,
)
from .downloader import _friendly_yt_error, build_zip_archive, download_manager, inspect_url
from .models import (
    BatchDownloadRequest,
    DownloadItemRequest,
    GalleryUpdateRequest,
    InspectRequest,
    ZipExportRequest,
)
from .utils import is_safe_child_path, is_valid_youtube_url


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    download_manager.bind_loop(asyncio.get_running_loop())
    yield


app = FastAPI(
    title="VaultHD API",
    description="High-definition YouTube video & playlist downloader with built-in media gallery.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    ffmpeg_path = get_ffmpeg_location()
    return {
        "status": "ok",
        "service": "VaultHD",
        "ffmpeg_available": bool(ffmpeg_path),
        "yt_dlp_ready": True,
    }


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


@app.post("/api/downloads")
def create_download(req: DownloadItemRequest):
    if not is_valid_youtube_url(req.url):
        raise HTTPException(status_code=400, detail="Invalid YouTube URL.")
    task = download_manager.enqueue(req)
    return task


@app.post("/api/downloads/batch")
def create_batch_download(req: BatchDownloadRequest):
    invalid = [i.url for i in req.items if not is_valid_youtube_url(i.url)]
    if invalid:
        raise HTTPException(status_code=400, detail="One or more URLs in the batch are invalid.")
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
            # Initial snapshot so newly connected clients immediately sync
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
