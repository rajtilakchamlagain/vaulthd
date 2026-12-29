# VaultHD one-click launcher for Windows PowerShell
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting VaultHD..." -ForegroundColor Cyan

# Ensure frontend build exists
if (-not (Test-Path "$Root\frontend\dist\index.html")) {
    Write-Host "Building frontend..." -ForegroundColor Yellow
    Push-Location "$Root\frontend"
    npm install --no-audit --no-fund
    npm run build
    Pop-Location
}

# Ensure Python venv exists
if (-not (Test-Path "$Root\backend\.venv\Scripts\python.exe")) {
    Write-Host "Setting up Python virtual environment..." -ForegroundColor Yellow
    Push-Location "$Root\backend"
    python -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
    Pop-Location
}

Write-Host "VaultHD is live at http://localhost:8000" -ForegroundColor Green
Push-Location "$Root"
& "$Root\backend\.venv\Scripts\python.exe" -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
Pop-Location
