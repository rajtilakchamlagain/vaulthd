from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field


QualityPreset = Literal[
    "max",
    "2160",
    "1440",
    "1080p60",
    "1080",
    "720",
    "480",
    "360",
    "144",
    "audio_mp3",
    "audio_m4a",
]


class InspectRequest(BaseModel):
    url: str = Field(..., min_length=5, max_length=2048)


class FormatOption(BaseModel):
    id: str
    preset: QualityPreset | None = None
    label: str
    sublabel: str
    kind: Literal["video", "audio"]
    ext: str
    height: Optional[int] = None
    width: Optional[int] = None
    fps: Optional[int] = None
    vcodec: Optional[str] = None
    acodec: Optional[str] = None
    hdr: bool = False
    filesize_bytes: Optional[int] = None
    is_best: bool = False
    badge: Optional[str] = None
    price_paise: int = 0
    price_label: str = "FREE"
    is_free: bool = True
    exceeds_source: bool = False


class VideoMetadata(BaseModel):
    type: Literal["video"] = "video"
    id: str
    url: str
    title: str
    channel: str
    channel_url: Optional[str] = None
    duration: Optional[int] = None
    view_count: Optional[int] = None
    upload_date: Optional[str] = None
    description: Optional[str] = None
    thumbnail: str
    max_height: Optional[int] = None
    max_fps: Optional[int] = None
    has_hdr: bool = False
    formats: list[FormatOption] = Field(default_factory=list)


class PlaylistItem(BaseModel):
    index: int
    id: str
    url: str
    title: str
    channel: Optional[str] = None
    duration: Optional[int] = None
    thumbnail: str
    is_focused: bool = False


class PlaylistMetadata(BaseModel):
    type: Literal["playlist"] = "playlist"
    id: str
    url: str
    title: str
    channel: str
    description: Optional[str] = None
    thumbnail: str
    item_count: int
    total_duration: int
    items: list[PlaylistItem]
    focused_video_id: Optional[str] = None


class DownloadItemRequest(BaseModel):
    url: str = Field(..., min_length=5, max_length=2048)
    title: Optional[str] = None
    channel: Optional[str] = None
    thumbnail: Optional[str] = None
    duration: Optional[int] = None
    video_id: Optional[str] = None
    quality: QualityPreset = "max"
    format_id: Optional[str] = None
    playlist_id: Optional[str] = None
    playlist_title: Optional[str] = None


class BatchDownloadRequest(BaseModel):
    items: list[DownloadItemRequest] = Field(..., min_length=1, max_length=200)
    auto_zip: bool = False
    batch_name: Optional[str] = None


class PaymentOrderRequest(BaseModel):
    items: list[DownloadItemRequest] = Field(..., min_length=1, max_length=200)
    batch_name: Optional[str] = None


class PaymentVerifyRequest(BaseModel):
    razorpay_order_id: str = Field(..., min_length=5, max_length=120)
    razorpay_payment_id: str = Field(..., min_length=5, max_length=120)
    razorpay_signature: str = Field(..., min_length=10, max_length=256)


class AdminVerifyRequest(BaseModel):
    key: str = Field(..., min_length=1, max_length=256)


class DownloadTask(BaseModel):
    task_id: str
    video_id: Optional[str] = None
    url: str
    title: str
    channel: str
    thumbnail: str
    quality: QualityPreset
    quality_label: str
    playlist_id: Optional[str] = None
    playlist_title: Optional[str] = None
    batch_id: Optional[str] = None
    status: Literal[
        "queued",
        "fetching",
        "downloading",
        "merging",
        "completed",
        "error",
        "cancelled",
    ]
    progress: float = 0.0
    speed_bps: Optional[float] = None
    eta_seconds: Optional[int] = None
    downloaded_bytes: Optional[int] = None
    total_bytes: Optional[int] = None
    stage_label: str = "Queued"
    error_message: Optional[str] = None
    gallery_item_id: Optional[str] = None
    created_at: str
    updated_at: str


class GalleryItem(BaseModel):
    id: str
    video_id: Optional[str] = None
    source_url: str
    title: str
    channel: str
    thumbnail: str
    media_type: Literal["video", "audio"]
    ext: str
    filename: str
    filesize_bytes: int
    duration: Optional[int] = None
    width: Optional[int] = None
    height: Optional[int] = None
    fps: Optional[int] = None
    vcodec: Optional[str] = None
    acodec: Optional[str] = None
    hdr: bool = False
    quality_label: str
    playlist_id: Optional[str] = None
    playlist_title: Optional[str] = None
    is_favorite: bool = False
    created_at: str
    media_url: str
    download_url: str


class GalleryUpdateRequest(BaseModel):
    is_favorite: Optional[bool] = None
    title: Optional[str] = None


class ZipExportRequest(BaseModel):
    item_ids: list[str] = Field(..., min_length=1, max_length=200)
    archive_name: Optional[str] = None


class GalleryStats(BaseModel):
    total_items: int
    video_count: int
    audio_count: int
    uhd_count: int
    favorite_count: int
    playlist_count: int
    total_bytes: int
    total_duration_seconds: int
    resolution_breakdown: dict[str, int]
