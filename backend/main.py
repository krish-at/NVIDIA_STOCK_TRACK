import json
from datetime import datetime, timezone
from pathlib import Path

import yfinance as yf
from fastapi import FastAPI, HTTPException, Query

TICKER = "NVDA"
CACHE_FILE = Path(__file__).parent / "cache.json"
# range -> (yfinance period, interval)
RANGES = {
    "1D": ("1d", "5m"),
    "5D": ("5d", "30m"),
    "1M": ("1mo", "1h"),
    "6M": ("6mo", "1d"),
    "1Y": ("1y", "1d"),
}

app = FastAPI(title="NVDA Tracker")


def _load_cache() -> dict:
    try:
        return json.loads(CACHE_FILE.read_text())
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


def _with_cache(key: str, fetch):
    """Run fetch(); on success save it, on failure return the last saved copy marked stale."""
    try:
        data = fetch()
        entry = {"data": data, "updated_at": datetime.now(timezone.utc).isoformat()}
        cache = _load_cache()
        cache[key] = entry
        CACHE_FILE.write_text(json.dumps(cache))
        return {**entry, "stale": False}
    except Exception as exc:
        entry = _load_cache().get(key)
        if not entry:
            raise HTTPException(503, f"Live fetch failed and no cached data: {exc}")
        return {**entry, "stale": True}


def fetch_quote() -> dict:
    df = yf.Ticker(TICKER).history(period="5d", interval="1d")
    if len(df) < 2:
        raise ValueError("not enough quote data")
    today, prev = df.iloc[-1], df.iloc[-2]
    price, prev_close = float(today["Close"]), float(prev["Close"])
    return {
        "symbol": TICKER,
        "price": round(price, 2),
        "change": round(price - prev_close, 2),
        "change_pct": round((price - prev_close) / prev_close * 100, 2),
        "high": round(float(today["High"]), 2),
        "low": round(float(today["Low"]), 2),
        "volume": int(today["Volume"]),
    }


def fetch_history(rng: str) -> list:
    period, interval = RANGES[rng]
    df = yf.Ticker(TICKER).history(period=period, interval=interval)
    if df.empty:
        raise ValueError("empty history")
    return [{"time": ts.isoformat(), "close": round(float(c), 2)} for ts, c in df["Close"].items()]


@app.get("/api/quote")
def quote():
    return _with_cache("quote", fetch_quote)


@app.get("/api/history")
def history(range: str = Query("1M")):
    rng = range.upper()
    if rng not in RANGES:
        raise HTTPException(400, f"range must be one of {list(RANGES)}")
    return _with_cache(f"history:{rng}", lambda: fetch_history(rng))
