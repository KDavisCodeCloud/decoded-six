"""Release queue slot rule (2026-12-29): max 5 first publishes per UTC day,
fixed slots spread across the US day, never two articles on one slot."""
from datetime import datetime, timezone

from src.agents.ops import release_queue as rq

UTC = timezone.utc


def test_first_free_slot_after_now():
    now = datetime(2026, 12, 29, 14, 0, tzinfo=UTC)
    assert rq.pick_slot(now, [], {}) == datetime(2026, 12, 29, 15, 30, tzinfo=UTC)


def test_bulk_approval_spreads_over_days():
    now = datetime(2026, 12, 29, 12, 0, tzinfo=UTC)
    booked = []
    for _ in range(12):
        booked.append(rq.pick_slot(now, booked, {}))
    per_day = {}
    for b in booked:
        per_day[b.date()] = per_day.get(b.date(), 0) + 1
    assert max(per_day.values()) <= 5
    assert len(set(booked)) == 12
    assert len(per_day) == 3


def test_already_published_today_counts_toward_the_cap():
    now = datetime(2026, 12, 29, 12, 0, tzinfo=UTC)
    slot = rq.pick_slot(now, [], {"2026-12-29": 5})
    assert slot.date().isoformat() == "2026-12-30"


def test_tick_does_nothing_when_nothing_due(monkeypatch):
    class SB:
        def table(self, _): return self
        def select(self, *_): return self
        def eq(self, *_): return self
        def lte(self, *_): return self
        def limit(self, *_): return self
        def execute(self): return type("R", (), {"data": []})()
    called = []
    assert rq.tick(SB(), post=lambda *a: called.append(a)) == {"due": 0}
    assert called == []


class _Q:
    """Tiny chainable fake for verify_released: rows per (table, action)."""
    def __init__(self, store, inserts):
        self.store, self.inserts, self.t, self.action = store, inserts, None, None
    def table(self, t): q = _Q(self.store, self.inserts); q.t = t; return q
    def select(self, *_): return self
    def eq(self, k, v):
        if k == "action": self.action = v
        return self
    def gte(self, *_): return self
    def lte(self, *_): return self
    def limit(self, *_): return self
    def order(self, *_, **__): return self
    def like(self, *_): return self
    def single(self): self._single = True; return self
    def insert(self, row): self.inserts.append((self.t, row)); return self
    def execute(self):
        class R: pass
        r = R()
        rows = self.store.get((self.t, self.action), [])
        r.data = rows[0] if getattr(self, "_single", False) else rows
        return r


class _Resp:
    def __init__(self, code, text): self.status_code, self.text = code, text


def _fake(ping_result="success", in_sitemap=True, page_code=200):
    store = {
        ("audit_log", "article_released"): [{"article_id": "a1", "created_at": "2026-12-30T13:00:05+00:00"}],
        ("audit_log", "release_verified"): [],
        ("audit_log", "indexnow_ping"): [{"result": ping_result, "error": None}] if ping_result else [],
        ("articles", None): [{"slug": "gta-6-new-guide", "category": "guide", "status": "published"}],
    }
    url = f"{rq.SITE}/guides/gta-6-new-guide"
    get = lambda u: _Resp(page_code, "<html></html>") if u == url else _Resp(200, url if in_sitemap else "<urlset/>")
    return store, get


def test_release_check_passes_when_live_in_sitemap_and_pinged():
    store, get = _fake()
    inserts = []
    out = rq.verify_released(_Q(store, inserts), now=datetime(2026, 12, 30, 13, 10, tzinfo=UTC), get=get)
    assert out == [{"slug": "gta-6-new-guide", "ok": True, "problems": []}]
    assert [t for t, _ in inserts] == ["audit_log"] and inserts[0][1]["result"] == "success"


def test_release_check_alerts_on_missing_sitemap_and_ping():
    store, get = _fake(ping_result=None, in_sitemap=False)
    inserts = []
    out = rq.verify_released(_Q(store, inserts), now=datetime(2026, 12, 30, 13, 10, tzinfo=UTC), get=get)
    assert out[0]["ok"] is False
    assert set(out[0]["problems"]) == {"not in sitemap.xml", "no IndexNow ping logged"}
    assert ("map_alerts" in [t for t, _ in inserts])
