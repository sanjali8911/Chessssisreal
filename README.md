# SanjaliReviews — Local Chess Game Review

A full-stack localhost Chess Game Review web application inspired by Chess.com's Game Review, built with **React + Vite + Tailwind CSS + Chessground + chess.js + Recharts** on the frontend and **Python FastAPI + python-chess + Stockfish + Google Gemini (`gemini-3.6-flash` with fallback)** on the backend.

## Features
- **3 Game Import Options:**
  - Paste or upload `.pgn` files
  - Paste custom `FEN` positions
  - **Chess.com Username Importer** (fetches recent games via the public Chess.com archives API)
- **Stockfish Engine Review & Win% Classification:**
  - Expected Points / Win% drop classification (`Book`, `Brilliant`, `Great`, `Best`, `Excellent`, `Good`, `Inaccuracy`, `Mistake`, `Miss`, `Blunder`)
  - Bundled Lichess open-source ECO opening dataset (`backend/data/eco/*.tsv`)
  - Vertical Evaluation Bar, White/Black Accuracy %, and clickable Recharts Evaluation Graph
- **Interactive Variation Tree:**
  - Play alternative moves directly on the Walnut Chessground board at any point to create branches
  - Stockfish automatically evaluates custom branch moves; switch seamlessly between mainline and nested variations
- **Gemini Coach Explain Mode (On-Demand + Cached):**
  - Gemini (`gemini-3.6-flash` with automatic fallback models & Stockfish Coach offline fallback) is **only** called when you click **Explain**, never during initial PGN review
  - Grounded strictly in Stockfish's PV refutation line and verified `python-chess` tactical facts
  - Cached in backend memory and browser `localStorage` for `(FEN + move)`
  - Step move-by-move (`<` / `>` / `Got it!`) through the refutation/continuation directly on the board with arrows

## Configuration (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` (already created for your Stockfish path):
```env
STOCKFISH_PATH=C:\stockfish-windows-x86-64-universal
GEMINI_API_KEY=your_gemini_api_key_here
DEFAULT_ENGINE_DEPTH=16
```
You can also paste or update your Gemini API key directly inside the web UI via the **Settings (gear icon)** modal (sent via `X-Gemini-Api-Key`).

## Running the App

### Option 1: Single Launch Script / Desktop Shortcut
Double-click [`SanjaliReviews.bat`](SanjaliReviews.bat) or run:
```powershell
.\start.ps1
```
This starts both servers, opens `http://localhost:5173` automatically in your browser, and cleanly stops both when you close the window or press `Ctrl+C`.

To create a Desktop shortcut:
```powershell
.\create-shortcut.ps1
```

### Option 2: Run Backend & Frontend Separately
**Terminal 1 — FastAPI Backend:**
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

**Terminal 2 — Vite Frontend:**
```powershell
cd frontend
npm run dev
```
Then open `http://localhost:5173`.
