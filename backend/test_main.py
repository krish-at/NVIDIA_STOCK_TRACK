from fastapi.testclient import TestClient

import main


def test_falls_back_to_cache_when_fetch_fails(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "CACHE_FILE", tmp_path / "cache.json")
    client = TestClient(main.app)

    monkeypatch.setattr(main, "fetch_quote", lambda: {"price": 100.0})
    live = client.get("/api/quote").json()
    assert live["stale"] is False and live["data"]["price"] == 100.0

    def boom():
        raise RuntimeError("rate limited")

    monkeypatch.setattr(main, "fetch_quote", boom)
    cached = client.get("/api/quote").json()
    assert cached["stale"] is True
    assert cached["data"]["price"] == 100.0
    assert cached["updated_at"] == live["updated_at"]


def test_no_cache_returns_503(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "CACHE_FILE", tmp_path / "cache.json")
    monkeypatch.setattr(main, "fetch_history", lambda r: (_ for _ in ()).throw(RuntimeError("down")))
    assert TestClient(main.app).get("/api/history?range=1M").status_code == 503


def test_bad_range_is_400():
    assert TestClient(main.app).get("/api/history?range=7X").status_code == 400
