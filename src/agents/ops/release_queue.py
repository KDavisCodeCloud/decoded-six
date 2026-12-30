"""Release-queue ticker (Kelvin, Google standing fix 2026-12-29).

HITL approval books a release slot (status 'scheduled', scheduled_publish_at);
the actual publish -- status flip, revalidation, IndexNow, translation -- runs
in Next.js at POST /api/release-queue/run so it shares one code path with the
dashboard (src/lib/publish.ts). This module is the clock: every ops tick it
checks for a due article and, only then, calls that route with the shared
DECODEDSIX_API_KEY. The route itself enforces the 5-per-day cap and releases
one article per call. Audit log on every call, win or lose.
"""
from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Any, Callable, Optional

import httpx

AGENT_ID = "dsx-release-queue"
SITE = os.getenv("NEXT_PUBLIC_SITE_URL", "https://www.thedecodedsix.com").rstrip("/")


def _post(url: str, key: str) -> dict:
    r = httpx.post(url, headers={"Authorization": f"Bearer {key}"}, timeout=60)
    if r.status_code >= 400:
        raise RuntimeError(f"release route returned {r.status_code}: {r.text[:300]}")
    return r.json()


def _get(url: str) -> httpx.Response:
    return httpx.get(url, timeout=40, headers={"User-Agent": "DecodedSix-release-check/1.0", "Cache-Control": "no-cache"})


def verify_released(sb: Any, now: Optional[datetime] = None, get: Callable[[str], Any] = _get) -> list[dict]:
    """End-to-end check of every release in the last 6 hours (owner ask 2026-12-29):
    the page is live (200, no noindex), it is in sitemap.xml, and an IndexNow
    ping was logged for it. Runs once per release, at least 3 minutes after it
    (ISR + sitemap revalidation settle). audit 'release_verified' either way;
    a failure also raises a Mission Control alert (map_alerts)."""
    from datetime import timedelta
    now = now or datetime.now(timezone.utc)
    rel = (sb.table("audit_log").select("article_id,created_at").eq("action", "article_released")
           .like("result", "success%").gte("created_at", (now - timedelta(hours=6)).isoformat())
           .lte("created_at", (now - timedelta(minutes=3)).isoformat()).execute().data or [])
    out = []
    for r in rel:
        aid = r["article_id"]
        if not aid:
            continue
        done = (sb.table("audit_log").select("id").eq("action", "release_verified").eq("article_id", aid)
                .gte("created_at", r["created_at"]).limit(1).execute().data or [])
        if done:
            continue
        a = sb.table("articles").select("slug,category,status").eq("id", aid).single().execute().data
        url = f"{SITE}/{'guides' if a['category'] == 'guide' else 'news'}/{a['slug']}"
        problems = []
        try:
            page = get(url)
            if page.status_code != 200:
                problems.append(f"page returned {page.status_code}")
            elif 'name="robots" content="noindex' in page.text:
                problems.append("page is live but noindex")
        except Exception as exc:
            problems.append(f"page fetch failed: {exc}")
        try:
            if url not in get(f"{SITE}/sitemap.xml").text:
                problems.append("not in sitemap.xml")
        except Exception as exc:
            problems.append(f"sitemap fetch failed: {exc}")
        ping = (sb.table("audit_log").select("result,error").eq("action", "indexnow_ping").eq("article_id", aid)
                .gte("created_at", (datetime.fromisoformat(r["created_at"].replace("Z", "+00:00"))
                                    - timedelta(minutes=10)).isoformat())
                .order("created_at", desc=True).limit(1).execute().data or [])
        if not ping:
            problems.append("no IndexNow ping logged")
        elif ping[0]["result"] != "success":
            problems.append(f"IndexNow ping {ping[0]['result']}")
        ok = not problems
        sb.table("audit_log").insert({"agent_id": AGENT_ID, "action": "release_verified", "article_id": aid,
                                      "result": "success" if ok else "failure",
                                      "error": None if ok else f"{url}: " + "; ".join(problems)}).execute()
        if not ok:
            sb.table("map_alerts").insert({"product_id": "decodedsix", "kind": "release_check_failed", "severity": "warning",
                                           "ref": f"release:{aid}", "title": f"Released article failed its live check: {a['slug']}",
                                           "detail": {"url": url, "problems": problems}}).execute()
        out.append({"slug": a["slug"], "ok": ok, "problems": problems})
    return out


def tick(sb: Any, now: Optional[datetime] = None, post: Callable[[str, str], dict] = _post) -> dict:
    now = now or datetime.now(timezone.utc)
    due = (sb.table("articles").select("id").eq("status", "scheduled")
           .lte("scheduled_publish_at", now.isoformat()).limit(1).execute().data or [])
    if not due:
        return {"due": 0}
    key = os.getenv("DECODEDSIX_API_KEY")
    if not key:
        sb.table("audit_log").insert({"agent_id": AGENT_ID, "action": "release_tick", "result": "failure",
                                      "error": "DECODEDSIX_API_KEY unset -- scheduled articles cannot be released"}).execute()
        raise RuntimeError("DECODEDSIX_API_KEY unset -- release queue is stalled")
    try:
        res = post(f"{SITE}/api/release-queue/run", key)
    except Exception as exc:
        sb.table("audit_log").insert({"agent_id": AGENT_ID, "action": "release_tick", "result": "failure",
                                      "error": f"{type(exc).__name__}: {exc}"[:2000]}).execute()
        raise
    sb.table("audit_log").insert({"agent_id": AGENT_ID, "action": "release_tick",
                                  "result": f"success {res}"[:2000]}).execute()
    return res


# Same slot rule as src/lib/release-queue.ts (keep the two in step): at most
# MAX_PER_DAY first publishes per UTC day at fixed times spread across the US day.
MAX_PER_DAY = 5
SLOT_TIMES_UTC = ((13, 0), (15, 30), (18, 0), (20, 30), (23, 0))


def pick_slot(now: datetime, booked: list[datetime], published_per_day: dict[str, int]) -> datetime:
    from datetime import timedelta
    booked_set = {b.timestamp() for b in booked}
    per_day = dict(published_per_day)
    for b in booked:
        per_day[b.date().isoformat()] = per_day.get(b.date().isoformat(), 0) + 1
    for i in range(400):
        day = (now + timedelta(days=i)).date()
        if per_day.get(day.isoformat(), 0) >= MAX_PER_DAY:
            continue
        for h, m in SLOT_TIMES_UTC:
            slot = datetime(day.year, day.month, day.day, h, m, tzinfo=timezone.utc)
            if slot.timestamp() < now.timestamp() + 300 or slot.timestamp() in booked_set:
                continue
            return slot
    raise RuntimeError("release queue: no free slot in the next 400 days")


def next_slot(sb: Any, now: Optional[datetime] = None) -> datetime:
    now = now or datetime.now(timezone.utc)
    day_start = datetime(now.year, now.month, now.day, tzinfo=timezone.utc).isoformat()
    sched = (sb.table("articles").select("scheduled_publish_at").eq("status", "scheduled")
             .not_.is_("scheduled_publish_at", "null").execute().data or [])
    pub = (sb.table("articles").select("first_published_at").gte("first_published_at", day_start)
           .execute().data or [])
    booked = [datetime.fromisoformat(r["scheduled_publish_at"].replace("Z", "+00:00")) for r in sched]
    per_day: dict[str, int] = {}
    for r in pub:
        k = r["first_published_at"][:10]
        per_day[k] = per_day.get(k, 0) + 1
    return pick_slot(now, booked, per_day)
