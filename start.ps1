# One-click local launcher for PaperFlow Studio (Backend :8765 + Frontend :5178)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting PaperFlow Backend on http://127.0.0.1:8765 ..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; uv run uvicorn app.main:app --host 127.0.0.1 --port 8765 --reload"
Write-Host "Starting PaperFlow Frontend on http://127.0.0.1:5178 ..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"
Write-Host "Open http://127.0.0.1:5178 in your browser!"
