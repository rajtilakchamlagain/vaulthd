from __future__ import annotations

from typing import TypedDict

from .models import DownloadItemRequest, QualityPreset


class PricingTier(TypedDict):
    preset: QualityPreset
    label: str
    short_label: str
    price_paise: int
    price_label: str
    is_free: bool
    note: str


QUALITY_DISCLAIMER = (
    "Quality notice: You always receive up to the maximum resolution uploaded on YouTube for that video. "
    "For example, if a video's highest available quality is 1080p and you select 4K, you will receive the "
    "1080p version only — upscaling beyond the original source is not performed."
)

# Authoritative server-side pricing table (in INR paise: 100 paise = ₹1.00)
PRICING_TIERS: dict[QualityPreset, PricingTier] = {
    "audio_mp3": {
        "preset": "audio_mp3",
        "label": "MAX Quality Audio · MP3 (320kbps)",
        "short_label": "MAX Audio",
        "price_paise": 290,
        "price_label": "₹2.90",
        "is_free": False,
        "note": "Studio 320kbps MP3 audio conversion",
    },
    "audio_m4a": {
        "preset": "audio_m4a",
        "label": "Audio Only · M4A (Standard)",
        "short_label": "Audio (Free)",
        "price_paise": 0,
        "price_label": "FREE",
        "is_free": True,
        "note": "Direct AAC audio stream copy",
    },
    "144": {
        "preset": "144",
        "label": "144p Data Saver",
        "short_label": "144p",
        "price_paise": 0,
        "price_label": "FREE",
        "is_free": True,
        "note": "Ultra-lightweight preview quality",
    },
    "360": {
        "preset": "360",
        "label": "360p Standard",
        "short_label": "360p",
        "price_paise": 0,
        "price_label": "FREE",
        "is_free": True,
        "note": "Standard mobile quality (closest YouTube tier to 340p)",
    },
    "480": {
        "preset": "480",
        "label": "480p SD",
        "short_label": "480p",
        "price_paise": 100,
        "price_label": "₹1",
        "is_free": False,
        "note": "Crisp standard definition",
    },
    "720": {
        "preset": "720",
        "label": "720p HD",
        "short_label": "HD 720p",
        "price_paise": 190,
        "price_label": "₹1.90",
        "is_free": False,
        "note": "High Definition MP4",
    },
    "1080": {
        "preset": "1080",
        "label": "1080p Full HD / UHD",
        "short_label": "1080p",
        "price_paise": 290,
        "price_label": "₹2.90",
        "is_free": False,
        "note": "Full HD merged with best audio",
    },
    "1080p60": {
        "preset": "1080p60",
        "label": "1080p60 Full HD / UHD",
        "short_label": "1080p60",
        "price_paise": 290,
        "price_label": "₹2.90",
        "is_free": False,
        "note": "Silky smooth 60fps Full HD",
    },
    "1440": {
        "preset": "1440",
        "label": "2K Quad HD (1440p)",
        "short_label": "2K 1440p",
        "price_paise": 390,
        "price_label": "₹3.90",
        "is_free": False,
        "note": "Sharp desktop & tablet cinema resolution",
    },
    "2160": {
        "preset": "2160",
        "label": "4K Ultra HD (2160p)",
        "short_label": "4K 2160p",
        "price_paise": 490,
        "price_label": "₹4.90",
        "is_free": False,
        "note": "Maximum 4K cinema quality (up to source max)",
    },
    "max": {
        "preset": "max",
        "label": "MAX / 4K+ Best Available",
        "short_label": "MAX 4K",
        "price_paise": 490,
        "price_label": "₹4.90",
        "is_free": False,
        "note": "Fetches highest quality uploaded on YouTube (up to 4K/8K)",
    },
}


def format_inr(paise: int) -> str:
    if paise <= 0:
        return "FREE"
    rupees = paise / 100
    if paise % 100 == 0:
        return f"₹{int(rupees)}"
    return f"₹{rupees:.2f}"


def get_tier(preset: QualityPreset) -> PricingTier:
    return PRICING_TIERS.get(preset, PRICING_TIERS["max"])


def calculate_order_pricing(items: list[DownloadItemRequest]) -> tuple[int, list[dict]]:
    total_paise = 0
    breakdown: list[dict] = []
    for item in items:
        tier = get_tier(item.quality)
        total_paise += tier["price_paise"]
        breakdown.append(
            {
                "title": item.title or item.url,
                "url": item.url,
                "quality": item.quality,
                "quality_label": tier["short_label"],
                "price_paise": tier["price_paise"],
                "price_label": tier["price_label"],
            }
        )
    return total_paise, breakdown
