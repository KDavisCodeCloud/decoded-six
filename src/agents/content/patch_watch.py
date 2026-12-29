"""Patch watch for patch-sensitive articles (Kelvin, Batch 2, 2026-12-02).

Runs every 6 h from the ops scheduler (so a patch is acted on well inside
24 h). Two signals:

  1. Rockstar's official GTA VI patch-notes page(s) in PATCH_NOTES_URLS
     (env override, comma-separated).
  2. Headlines the discovery layer already fetched from the main GTA 6 news
     sources in the last 72 h (discovery_items), e.g.
     "GTA 6 Update 01.003.000 Rolling Out Now".

A version string only counts when it sits next to "update", "patch",
"title update" or "version", so "1.5 million" never looks like a patch.
Spellings are folded to one canonical version ('01.003.000', '1.0.3.0' and
'1.003' are all '1.3').

For each version not in game_patches yet: record it, then for every
patch_sensitive article (published / pending_review / needs_revision) whose
patch_checked_version differs, call run_update_agent with the patch
headlines as the fact brief. For a published article run_update_agent stages
the update in article_revisions (the live page stays up); nothing changes on
the site until Kelvin approves the revision in HITL.
Mission Control gets a map_alerts row (kind 'patch_sensitive_review') per
article+version, telling Kelvin to retest and retitle ("Patched in X") if
the glitch is gone. Audit log on every run, win or lose.
"""

from __future__ import annotations

import json
import os
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Optional

import httpx

AGENT_ID = "dsx-patch-watch"
DEFAULT_NOTES_URLS = (
    "https://support.rockstargames.com/articles/sN5pEdFYZdlvijKXd6xpJ/grand-theft-auto-vi-launch-updates-ps5-xbox-series-x-or-s",
)
_VERSION_RE = re.compile(
    r"\b(?:title\s+update|update|patch(?:\s+notes)?|version|v)\s*[:#-]?\s*v?(\d{1,2}(?:\.\d{1,3}){1,3})\b",
    re.IGNORECASE,
)
_VERSION_BEFORE_RE = re.compile(          # "1.0.3.0 Patch Notes", "1.003 update"
    r"\b(\d{1,2}(?:\.\d{1,3}){1,3})\s*(?:title\s+update|update|patch)\b", re.IGNORECASE)
_TAG_RE = re.compile(r"<[^>]+>")


def canonical_version(raw: str) -> Optional[str]:
    """'01.003.000' / '1.003' / '1.0.3.0' -> '1.3'; '1.002.002' -> '1.2.2'.
    Returns None for strings that are not plausible GTA 6 versions."""
    parts = [int(p) for p in raw.split(".")]
    if parts[0] not in (1, 2):
        return None
    while len(parts) > 2 and parts[-1] == 0:
        parts.pop()
    if len(parts) > 2 and parts[1] == 0:      # 1.0.3 (from 1.0.3.0) -> 1.3
        parts.pop(1)
    while len(parts) > 2 and parts[-1] == 0:
        parts.pop()
    if len(parts) == 2 and parts[1] == 0:
        return None                            # bare 1.0 / 2.0 is never a title update
    return ".".join(str(p) for p in parts)


def versions_in(text: str) -> dict[str, str]:
    """canonical -> first raw spelling, for every patch version mentioned."""
    out: dict[str, str] = {}
    hits = [*_VERSION_RE.finditer(text or ""), *_VERSION_BEFORE_RE.finditer(text or "")]
    for m in sorted(hits, key=lambda m: m.start()):
        c = canonical_version(m.group(1))
        if c:
            out.setdefault(c, m.group(1))
    return out


def _fetch_notes(urls: tuple[str, ...]) -> list[dict]:
    out = []
    for u in urls:
        try:
            r = httpx.get(u, timeout=25, follow_redirects=True,
                          headers={"User-Agent": "DecodedSix-patch-watch/1.0"})
        except httpx.HTTPError:
            continue
        if r.status_code == 200:
            text = re.sub(r"\s+", " ", _TAG_RE.sub(" ", r.text))
            out.append({"url": u, "title": "Rockstar GTA VI patch notes", "snippet": text[:6000]})
    return out


def _signals(sb: Any, now: datetime, notes: list[dict]) -> list[dict]:
    since = (now - timedelta(hours=72)).isoformat()
    rows = (sb.table("discovery_items").select("title, snippet, url, fetched_at")
            .gte("fetched_at", since).execute().data or [])
    news = [r for r in rows if re.search(r"gta\s*(6|vi)\b", (r.get("title") or ""), re.I)]
    return notes + news


def check(sb: Any, now: Optional[datetime] = None,
          fetch_notes: Callable[[tuple[str, ...]], list[dict]] = _fetch_notes,
          update_agent: Optional[Callable[..., dict]] = None) -> dict:
    now = now or datetime.now(timezone.utc)
    urls = tuple(u.strip() for u in (os.environ.get("PATCH_NOTES_URLS") or "").split(",") if u.strip()) \
        or DEFAULT_NOTES_URLS
    signals = _signals(sb, now, fetch_notes(urls))

    found: dict[str, dict] = {}
    for s in signals:
        for c, raw in versions_in(f"{s.get('title') or ''} {s.get('snippet') or ''}").items():
            f = found.setdefault(c, {"raw": set(), "items": []})
            f["raw"].add(raw)
            f["items"].append(s)

    known = {r["version"] for r in (sb.table("game_patches").select("version").execute().data or [])}
    new_versions = sorted((v for v in found if v not in known),
                          key=lambda v: [int(p) for p in v.split(".")])
    out: dict[str, Any] = {"signals": len(signals), "versions_seen": sorted(found), "new_versions": new_versions,
                           "queued": [], "skipped": []}
    if not new_versions:
        return out

    articles = (sb.table("articles").select("id, slug, title, status, patch_checked_version")
                .eq("patch_sensitive", True)
                .in_("status", ["published", "pending_review", "needs_revision", "approved"])
                .execute().data or [])
    if update_agent is None:
        from src.agents.content.content_agent import run_update_agent as update_agent

    for v in new_versions:
        info = found[v]
        urls_v = sorted({i.get("url") for i in info["items"] if i.get("url")})
        sb.table("game_patches").insert({
            "version": v, "raw_versions": sorted(info["raw"]), "source_urls": urls_v,
        }).execute()
    latest = new_versions[-1]
    info = found[latest]
    brief = "\n".join(
        [f"GTA 6 patch {sorted(info['raw'])[0]} (canonical {latest}) was detected {now:%B %d, %Y}.",
         "Reports that mention it (headline -- snippet -- url):"]
        + [f"- {(i.get('title') or '')[:200]} -- {(i.get('snippet') or '')[:400]} -- {i.get('url')}"
           for i in info["items"][:12]]
        + ["",
           "Write the update ONLY from what these reports actually say about this article's subject. "
           "If none of them mention it, say the patch is out, its effect on this is not confirmed yet, "
           "and DecodedSix is retesting -- never claim it still works or was patched without a report saying so."]
    )
    queued_ids = []
    for a in articles:
        if a.get("patch_checked_version") == latest:
            out["skipped"].append(a["slug"])
            continue
        update_agent(slug=a["slug"], topic=f"GTA 6 patch {sorted(info['raw'])[0]} released -- does it affect: {a['title']}",
                     fact_brief=brief)
        sb.table("articles").update({"patch_checked_version": latest, "patch_checked_at": now.isoformat()}
                                    ).eq("id", a["id"]).execute()
        sb.table("map_alerts").insert({
            "kind": "patch_sensitive_review", "severity": "warning", "ref": f"{a['id']}|{latest}",
            "title": f"Patch {sorted(info['raw'])[0]} is out -- retest: {a['slug']}",
            "detail": {"article_id": a["id"], "slug": a["slug"], "version": latest, "sources": urls_v[:10],
                       "how_to_fix": "An update block is waiting in the HITL queue. Retest in-game. If it is "
                                     "patched, retitle to 'Patched in <version>', change the opener, keep the "
                                     "page live and point readers to the money hub, then approve."},
        }).execute()
        queued_ids.append(a["id"])
        out["queued"].append(a["slug"])
    sb.table("game_patches").update({"articles_queued": queued_ids}).eq("version", latest).execute()
    return out


def run_check(sb: Any, check_fn: Optional[Callable[[Any], dict]] = None) -> dict:
    try:
        result = (check_fn or check)(sb)
    except Exception as exc:
        sb.table("audit_log").insert({"agent_id": AGENT_ID, "action": "patch_watch", "result": "failure",
                                      "error": f"{type(exc).__name__}: {exc}"[:2000]}).execute()
        raise
    sb.table("audit_log").insert({"agent_id": AGENT_ID, "action": "patch_watch",
                                  "result": json.dumps(result)[:4000]}).execute()
    return result
