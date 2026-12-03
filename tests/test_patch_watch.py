"""Patch watch for patch-sensitive articles (no network, no LLM)."""
from datetime import datetime, timezone

from src.agents.content import patch_watch as pw


def test_canonical_version_folds_spellings():
    assert pw.canonical_version("01.003.000") == "1.3"
    assert pw.canonical_version("1.0.3.0") == "1.3"
    assert pw.canonical_version("1.003") == "1.3"
    assert pw.canonical_version("01.002.002") == "1.2.2"
    assert pw.canonical_version("1.0") is None
    assert pw.canonical_version("5.1") is None


def test_versions_need_patch_context():
    assert pw.versions_in("GTA 6 Update 01.004.000 Rolling Out Now") == {"1.4": "01.004.000"}
    assert pw.versions_in("New GTA VI Update Released, 1.0.4.0 Patch Notes") == {"1.4": "1.0.4.0"}
    assert pw.versions_in("GTA 6 sold 1.5 million copies in Nov 1.2") == {}


class SB:
    def __init__(self, items, known, articles):
        self.items, self.known, self.articles = items, known, articles
        self.inserts, self.updates = [], []

    def table(self, name):
        sb = self

        class Q:
            def select(self, *a): return self
            def gte(self, *a): return self
            def eq(self, *a): return self
            def in_(self, *a): return self
            def insert(self, p): sb.inserts.append((name, p)); return self
            def update(self, p): sb.updates.append((name, p)); return self
            def execute(self):
                class R: pass
                r = R()
                r.data = {"discovery_items": sb.items, "game_patches": [{"version": v} for v in sb.known],
                          "articles": sb.articles}.get(name, [])
                return r
        return Q()


NOW = datetime(2026, 12, 10, tzinfo=timezone.utc)


def test_new_patch_queues_update_agent_and_alert():
    sb = SB([{"title": "GTA 6 Update 01.004.000 patch notes", "snippet": "", "url": "https://x/1"}],
            ["1.2.2", "1.3"],
            [{"id": "a1", "slug": "gta-6-stash-bag-money-glitch", "title": "Glitch", "status": "published",
              "patch_checked_version": "1.3"}])
    calls = []
    out = pw.check(sb, now=NOW, fetch_notes=lambda u: [], update_agent=lambda **k: calls.append(k) or {})
    assert out["new_versions"] == ["1.4"] and out["queued"] == ["gta-6-stash-bag-money-glitch"]
    assert calls and calls[0]["slug"] == "gta-6-stash-bag-money-glitch"
    assert "01.004.000" in calls[0]["fact_brief"]
    assert any(n == "map_alerts" and p["kind"] == "patch_sensitive_review" for n, p in sb.inserts)
    assert any(n == "game_patches" and p["version"] == "1.4" for n, p in sb.inserts)


def test_known_patch_does_nothing():
    sb = SB([{"title": "GTA 6 Update 01.003.000 patch notes", "snippet": "", "url": "https://x/1"}],
            ["1.2.2", "1.3"], [{"id": "a1", "slug": "s", "title": "t", "status": "published",
                                "patch_checked_version": None}])
    calls = []
    out = pw.check(sb, now=NOW, fetch_notes=lambda u: [], update_agent=lambda **k: calls.append(k) or {})
    assert out["new_versions"] == [] and not calls
