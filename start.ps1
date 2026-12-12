$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"
$PythonExe = Join-Path $BackendDir ".venv\Scripts\python.exe"

function Test-UrlReady([string]$Url) {
    try {
        $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 2
        return ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 500)
    }
    catch {
        return $false
    }
}

function Stop-ProcessTree([int]$PidToKill) {
    if ($PidToKill -gt 0) {
        & taskkill /PID $PidToKill /T /F *> $null
    }
}

# If both servers are already running, just open the browser
if ((Test-UrlReady "http://127.0.0.1:8000/api/health") -and (Test-UrlReady "http://localhost:5173")) {
    Write-Host "SanjaliReviews is already running. Opening http://localhost:5173 ..." -ForegroundColor Green
    Start-Process "http://localhost:5173"
    exit 0
}

if (-not (Test-Path $PythonExe)) {
    Write-Host "Creating Python virtual environment and installing backend dependencies..." -ForegroundColor Yellow
    python -m venv (Join-Path $BackendDir ".venv")
    & $PythonExe -m pip install -r (Join-Path $BackendDir "requirements.txt")
}

if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "Installing frontend dependencies..." -ForegroundColor Yellow
    Push-Location $FrontendDir
    npm install
    Pop-Location
}

$backendProc = $null
$frontendProc = $null

try {
    if (-not (Test-UrlReady "http://127.0.0.1:8000/api/health")) {
        Write-Host "Starting FastAPI backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
        $backendProc = Start-Process -FilePath $PythonExe `
            -ArgumentList "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000" `
            -WorkingDirectory $BackendDir `
            -PassThru `
            -NoNewWindow
    } else {
        Write-Host "FastAPI backend already running on http://127.0.0.1:8000" -ForegroundColor Cyan
    }

    if (-not (Test-UrlReady "http://localhost:5173")) {
        Write-Host "Starting Vite frontend on http://localhost:5173 ..." -ForegroundColor Green
        $frontendProc = Start-Process -FilePath "cmd.exe" `
            -ArgumentList "/c", "npm run dev -- --host localhost --port 5173" `
            -WorkingDirectory $FrontendDir `
            -PassThru `
            -NoNewWindow
    } else {
        Write-Host "Vite frontend already running on http://localhost:5173" -ForegroundColor Green
    }

    # Wait briefly for both backend and Vite to come up, then open the browser automatically
    for ($i = 0; $i -lt 40; $i++) {
        if ((Test-UrlReady "http://127.0.0.1:8000/api/health") -and (Test-UrlReady "http://localhost:5173")) {
            break
        }
        Start-Sleep -Milliseconds 500
    }

    Write-Host ""
    Write-Host "SanjaliReviews is running!" -ForegroundColor Yellow
    Write-Host "  Frontend: http://localhost:5173"
    Write-Host "  Backend:  http://127.0.0.1:8000/docs"
    Write-Host "Keep this window open while using SanjaliReviews. Press Ctrl+C or close this window to stop." -ForegroundColor DarkGray

    Start-Process "http://localhost:5173"

    while ($true) {
        if ($backendProc -and $backendProc.HasExited) {
            Write-Host "Backend process exited unexpectedly." -ForegroundColor Red
            break
        }
        if ($frontendProc -and $frontendProc.HasExited) {
            Write-Host "Frontend process exited unexpectedly." -ForegroundColor Red
            break
        }
        Start-Sleep -Milliseconds 500
    }
}
catch {
    Write-Host "Error starting SanjaliReviews: $_" -ForegroundColor Red
    Read-Host "Press Enter to close"
}
finally {
    if ($backendProc -and -not $backendProc.HasExited) {
        Stop-ProcessTree $backendProc.Id
    }
    if ($frontendProc -and -not $frontendProc.HasExited) {
        Stop-ProcessTree $frontendProc.Id
    }
}
