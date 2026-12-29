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
