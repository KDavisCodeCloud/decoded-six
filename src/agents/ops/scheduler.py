"""In-process schedule for ops checks (same claim pattern as
src/agents/map/scheduler.py, so two Railway instances never double-run).

  vercel usage   every 12 h (twice daily) -> vercel_usage_checks,
                 Mission Control alerts at VERCEL_USAGE_ALERT_PCT (70%).

  rockstar map   every 30 min -> map_alerts when the official Leonida map
                 download appears on rockstargames.com/VI (Kelvin 2026-11-19).

  guide videos   every 12 h -> oEmbed check of every launch-guide YouTube pick;
                 dead embeds hidden + Mission Control alert (2026-11-23).

  patch watch    every 6 h -> new GTA 6 patch versions (Rockstar notes +
                 discovery headlines) queue an update-agent revision for every
                 patch_sensitive article, inside 24 h (2026-12-02).

  release queue  every tick (5 min) -> publishes the next due 'scheduled' article
                 via /api/release-queue/run, max 5 first publishes a day (2026-12-29).

VERCEL_USAGE_DISABLED=1 / ROCKSTAR_MAP_WATCH_DISABLED=1 / GUIDE_VIDEO_HEALTH_DISABLED=1 / PATCH_WATCH_DISABLED=1 /
RELEASE_QUEUE_DISABLED=1
turn them off for an instance.
"""

from __future__ import annotations

import asyncio
import logging
import os
from datetime import timedelta
from typing import Any, Callable, Optional

from src.agents.map.scheduler import _claim, _now, due

log = logging.getLogger(__name__)

VERCEL_USAGE_INTERVAL = timedelta(hours=12)
ROCKSTAR_MAP_INTERVAL = timedelta(minutes=30)
GUIDE_VIDEO_INTERVAL = timedelta(hours=12)
PATCH_WATCH_INTERVAL = timedelta(hours=6)
TICK_SECONDS = 300


def tick(sb: Any, check: Optional[Callable[..., dict]] = None,
         map_watch: Optional[Callable[[Any], dict]] = None,
         video_health: Optional[Callable[[Any], dict]] = None,
         patch_watch: Optional[Callable[[Any], dict]] = None,
         release: Optional[Callable[[Any], dict]] = None,
         release_check: Optional[Callable[[Any], list]] = None) -> dict:
    now = _now()
    ran: dict = {}
    if os.environ.get("VERCEL_USAGE_DISABLED") != "1":
        if due(sb, "vercel_usage_claim", VERCEL_USAGE_INTERVAL, now) and _claim(sb, "vercel_usage_claim", now):
            if check is None:
                from src.agents.ops.vercel_usage import check_vercel_usage as check
            try:
                ran["vercel_usage"] = check(sb, trigger="schedule")
            except Exception as exc:   # already recorded in vercel_usage_checks + audit_log
                ran["vercel_usage"] = {"error": str(exc)}
    if os.environ.get("ROCKSTAR_MAP_WATCH_DISABLED") != "1":
        if due(sb, "rockstar_map_claim", ROCKSTAR_MAP_INTERVAL, now) and _claim(sb, "rockstar_map_claim", now):
            if map_watch is None:
                from src.agents.map.rockstar_map_watch import run_check as map_watch
            try:
                ran["rockstar_map"] = map_watch(sb)
            except Exception as exc:   # already in audit_log
                ran["rockstar_map"] = {"error": str(exc)}
    if os.environ.get("GUIDE_VIDEO_HEALTH_DISABLED") != "1":
        if due(sb, "guide_video_claim", GUIDE_VIDEO_INTERVAL, now) and _claim(sb, "guide_video_claim", now):
            if video_health is None:
                from src.agents.content.guide_video_health import run_check as video_health
            try:
                ran["guide_videos"] = video_health(sb)
            except Exception as exc:   # already in audit_log
                ran["guide_videos"] = {"error": str(exc)}
    if os.environ.get("PATCH_WATCH_DISABLED") != "1":
        if due(sb, "patch_watch_claim", PATCH_WATCH_INTERVAL, now) and _claim(sb, "patch_watch_claim", now):
            if patch_watch is None:
                from src.agents.content.patch_watch import run_check as patch_watch
            try:
                ran["patch_watch"] = patch_watch(sb)
            except Exception as exc:   # already in audit_log
                ran["patch_watch"] = {"error": str(exc)}
    if os.environ.get("RELEASE_QUEUE_DISABLED") != "1":
        # Every tick, no claim: the route publishes at most one article per
        # call and its status-guarded UPDATE makes a double call harmless.
        if release is None:
            from src.agents.ops.release_queue import tick as release
        try:
            ran["release_queue"] = release(sb)
        except Exception as exc:   # already in audit_log
            ran["release_queue"] = {"error": str(exc)}
        # Live check of recent releases: page 200 + indexable, in sitemap.xml,
        # IndexNow ping logged. Each release is checked once; failures alert.
        if release_check is None:
            from src.agents.ops.release_queue import verify_released as release_check
        try:
            checked = release_check(sb)
            if checked:
                ran["release_check"] = checked
        except Exception as exc:
            ran["release_check"] = {"error": str(exc)}
    return ran


async def ops_loop(clients: Callable[[], tuple[Any, Any]]) -> None:
    await asyncio.sleep(150)
    while True:
        try:
            sb, _ = clients()
            await asyncio.to_thread(tick, sb)
        except Exception as exc:  # keep the loop alive
            log.error("[ops-scheduler] tick raised: %s", exc)
        await asyncio.sleep(TICK_SECONDS)
