# VaultHD — Ultra-HD YouTube Video & Selective Playlist Downloader

**VaultHD** is a sleek, full-stack web application for inspecting and downloading YouTube videos and playlists in **maximum available quality** (8K, 4K HDR, 2K Quad HD, 1080p60 Full HD, and 320kbps MP3 / M4A) straight into a built-in media gallery.

## ✨ Highlights

- **Maximum HD Quality Engine** — Powered by `yt-dlp` + **FFmpeg** adaptive stream muxing so you get true 8K, 4K, 2K, and 1080p60 MP4s paired with highest-bitrate audio (never stuck at 720p).
- **Selective Playlist Studio** — Paste any playlist link to inspect all videos instantly. Filter by keyword, select/deselect individually, invert selection, use **range picking** (e.g. `1-5, 8, 12-15`), override quality per track, and batch download only the videos you want.
- **Built-In Cinema Gallery** — Responsive media vault backed by SQLite with playlist album grouping, resolution badges (`8K`, `4K`, `2K`, `1080p60`, `HDR`, `MP3`), favorites, search/sort, storage stats, and an instant HTML5 player modal.
- **Live SSE Download Queue** — Real-time Server-Sent Events stream download progress, speed (`MB/s`), ETA, and FFmpeg merge status with instant cancel & retry.
- **One-Click ZIP Export** — Multi-select saved items or full playlist albums in your Gallery and export them together as a ZIP archive.
- **SEO & High-Traffic Ready** — Rich Open Graph metadata, Twitter cards, JSON-LD `WebApplication` schema, semantic structure, quality matrix, FAQ accordion, dark/light cinema theme, and `⌘K` / `/` keyboard shortcuts.

## 🏗 Architecture

```text
vaulthd/
├── backend/                # FastAPI + yt-dlp + FFmpeg + SQLite
│   ├── app/
│   │   ├── config.py       # Paths, CORS, FFmpeg auto-detection (system or imageio-ffmpeg)
│   │   ├── database.py     # SQLite persistence for gallery metadata & stats
│   │   ├── downloader.py   # Metadata extraction, quality presets, threaded queue & SSE
│   │   ├── main.py         # REST API + SSE stream + static SPA serving
│   │   ├── models.py       # Pydantic schemas
│   │   └── utils.py        # YouTube URL validation, filename sanitization, helpers
│   └── requirements.txt
├── frontend/               # React 18 + Vite + TypeScript + Tailwind + Framer Motion
│   ├── index.html          # SEO metadata & JSON-LD structured data
│   └── src/
│       ├── components/     # Hero, VideoStudio, PlaylistStudio, Gallery, Player, Queue
│       └── lib/            # Typed API client, SSE subscriber, format utilities
├── Dockerfile              # Multi-stage production build (Node + Python + FFmpeg)
├── docker-compose.yml      # Persistent local/server deployment
├── render.yaml             # One-click Render blueprint
├── start.ps1               # Windows launcher
└── start.sh                # macOS/Linux launcher
```

## 🚀 Quick Start

### Option 1: One-Click Script

**Windows (PowerShell):**
```powershell
.\start.ps1
```

**macOS / Linux:**
```bash
chmod +x start.sh && ./start.sh
```

Then open **http://localhost:8000**.

### Option 2: Docker

```bash
docker compose up --build
```

Downloaded videos persist in `./backend/downloads` and gallery metadata persists in `./backend/data`.

### Option 3: Development Mode (Hot Reload)

**Backend:**
```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** (API requests proxy automatically to `http://127.0.0.1:8000`).

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Engine & FFmpeg status |
| `POST` | `/api/inspect` | Inspect a YouTube video or playlist URL |
| `POST` | `/api/downloads` | Queue a single HD video/audio download |
| `POST` | `/api/downloads/batch` | Queue selective or full playlist downloads |
| `GET` | `/api/downloads` | List current queue tasks |
| `GET` | `/api/downloads/events` | Real-time SSE progress stream |
| `POST` | `/api/downloads/{task_id}/cancel` | Cancel an active download |
| `GET` | `/api/gallery` | List & filter saved gallery items + stats |
| `PATCH` | `/api/gallery/{item_id}` | Toggle favorite or rename item |
| `DELETE` | `/api/gallery/{item_id}` | Delete item and media file |
| `GET` | `/api/gallery/{item_id}/stream` | Stream media in built-in player |
| `GET` | `/api/gallery/{item_id}/download` | Download media file to device |
| `POST` | `/api/gallery/export-zip` | Pack selected gallery items into a ZIP |

## ▲ Deploying with Vercel (Frontend) + Render/Railway (Backend)

Vercel serves the React frontend globally on its edge CDN with zero cold starts, while the backend runs `yt-dlp` + **FFmpeg** inside Docker (Vercel Serverless cannot run FFmpeg or store downloaded HD videos).

1. **Deploy the Backend** (`Dockerfile` at repo root) to Render, Railway, or Fly.io.
   - Set env vars: `PAYMENTS_ENABLED=true`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `ADMIN_BYPASS_KEY`, and `ALLOWED_ORIGINS=https://your-vercel-domain.vercel.app`.
2. **Deploy the Frontend on Vercel**:
   - Import this GitHub repo → set **Root Directory** to `frontend`.
   - `frontend/vercel.json` is already configured with SPA rewrites and immutable asset caching.
   - Add one env var: `VITE_API_BASE_URL=https://your-backend-url.onrender.com`.

## ⚙️ Optional: YouTube Authentication (`cookies.txt`)

On some IP addresses or cloud hosts, YouTube asks `yt-dlp` to confirm you are signed in before serving high-definition video streams. VaultHD supports `yt-dlp`'s standard, documented cookie options via `backend/.env`:

```env
YTDLP_COOKIES_FILE=/path/to/cookies.txt
# or on local desktop:
# YTDLP_COOKIES_FROM_BROWSER=chrome
```

## ⚖️ Responsible Use

VaultHD is intended for downloading content you own, Creative Commons videos, or media you have explicit permission to save offline. Please respect creators and platform Terms of Service.
