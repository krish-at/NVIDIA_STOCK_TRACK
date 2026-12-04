# NVIDIA (NVDA) Stock Tracker

FastAPI backend + React/Vite frontend that shows NVDA's current price, daily change, day high/low, volume, and a historical chart (1D / 5D / 1M / 6M / 1Y). Auto-refreshes every 60 seconds.

Data comes from [yfinance](https://github.com/ranaroussi/yfinance), so no API key is needed.

## Requirements

- Python 3.10+
- Node.js 20+

## Run

Backend (port 8000):

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

Frontend (port 5173, proxies `/api` to the backend):

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

## API

- `GET /api/quote`: price, change ($ and %), day high/low, volume
- `GET /api/history?range=1M`: closing prices; range is one of `1D`, `5D`, `1M`, `6M`, `1Y`

Every response looks like `{ "data": ..., "updated_at": "<ISO time>", "stale": false }`.

## Offline / rate-limit fallback

Each successful fetch is saved to `backend/cache.json`. If Yahoo fails or rate-limits, the API returns the last cached copy with `stale: true`, and the UI shows a **Stale data** label next to the "Last updated" time. If nothing has been cached yet, the API returns 503.

## Tests

```bash
cd backend && pytest
```
