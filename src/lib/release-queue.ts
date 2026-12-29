// Release queue (Kelvin, Google standing fix 2026-12-29).
//
// 23 guides went live on Nov 23, then batches on Dec 6-7 and Dec 13. Big
// same-day drops of generated pages are the pattern spam updates target, so
// HITL approval no longer publishes. It books the next free release slot:
// at most MAX_PER_DAY first publishes per UTC day, at fixed times spread
// across the US day. /api/release-queue/run (ticked every 5 min by the Railway
// ops scheduler) publishes whatever is due. Kelvin can approve in bulk;
// release stays steady.
import type { SupabaseClient } from '@supabase/supabase-js'

export const MAX_PER_DAY = 5
// UTC hh:mm -> 8:00, 10:30, 13:00, 15:30, 18:00 US Eastern (EST).
export const SLOT_TIMES_UTC: [number, number][] = [[13, 0], [15, 30], [18, 0], [20, 30], [23, 0]]
const LEAD_MS = 5 * 60 * 1000   // never book a slot that starts in under 5 min

function dayKey(d: Date) {
  return d.toISOString().slice(0, 10)
}

export function slotsForDay(day: Date): Date[] {
  return SLOT_TIMES_UTC.map(([h, m]) =>
    new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h, m)))
}

/** Pure slot picker (unit-tested): the first slot after `now` that is not
 *  booked, on a day that still has room under MAX_PER_DAY. */
export function pickSlot(now: Date, booked: Date[], publishedPerDay: Record<string, number>): Date {
  const bookedSet = new Set(booked.map(d => d.getTime()))
  const perDay: Record<string, number> = { ...publishedPerDay }
  for (const b of booked) perDay[dayKey(b)] = (perDay[dayKey(b)] ?? 0) + 1
  for (let i = 0; i < 400; i++) {
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + i))
    if ((perDay[dayKey(day)] ?? 0) >= MAX_PER_DAY) continue
    for (const slot of slotsForDay(day)) {
      if (slot.getTime() < now.getTime() + LEAD_MS) continue
      if (bookedSet.has(slot.getTime())) continue
      return slot
    }
  }
  throw new Error('release queue: no free slot in the next 400 days')
}

export async function nextReleaseSlot(sb: SupabaseClient, now = new Date()): Promise<Date> {
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString()
  const [{ data: sched, error: e1 }, { data: pub, error: e2 }] = await Promise.all([
    sb.from('articles').select('scheduled_publish_at').eq('status', 'scheduled').not('scheduled_publish_at', 'is', null),
    sb.from('articles').select('first_published_at').gte('first_published_at', since),
  ])
  if (e1 || e2) throw new Error(`release queue lookup failed: ${(e1 ?? e2)!.message}`)
  const booked = ((sched as { scheduled_publish_at: string }[] | null) ?? []).map(r => new Date(r.scheduled_publish_at))
  const perDay: Record<string, number> = {}
  for (const r of (pub as { first_published_at: string }[] | null) ?? []) {
    const k = dayKey(new Date(r.first_published_at))
    perDay[k] = (perDay[k] ?? 0) + 1
  }
  return pickSlot(now, booked, perDay)
}
