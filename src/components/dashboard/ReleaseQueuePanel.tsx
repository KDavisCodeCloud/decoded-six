'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'

// Release queue (2026-12-29): approved articles wait here for their slot.
// Max 5 first publishes per day at fixed times; the Railway ops tick releases
// whatever is due every 5 minutes (src/lib/release-queue.ts).
interface Scheduled {
  id: string
  slug: string
  title: string
  category: string
  scheduled_publish_at: string
}

function fmt(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

export function ReleaseQueuePanel({ compact = false }: { compact?: boolean }) {
  const [rows, setRows] = useState<Scheduled[] | null>(null)
  const [releasedToday, setReleasedToday] = useState(0)

  useEffect(() => {
    const sb = createClient()
    async function load() {
      const dayStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate())).toISOString()
      const [{ data }, { count }] = await Promise.all([
        sb.from('articles').select('id, slug, title, category, scheduled_publish_at')
          .eq('status', 'scheduled').order('scheduled_publish_at', { ascending: true }),
        sb.from('articles').select('id', { count: 'exact', head: true }).gte('first_published_at', dayStart),
      ])
      setRows((data as Scheduled[]) ?? [])
      setReleasedToday(count ?? 0)
    }
    load()
    const ch = sb.channel('release-queue')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'articles' }, () => load())
      .subscribe()
    return () => { sb.removeChannel(ch) }
  }, [])

  const list = compact ? (rows ?? []).slice(0, 6) : rows ?? []
  return (
    <section className="rounded-xl border border-dash-border p-4 sm:p-5" style={{ background: 'rgba(13,0,20,0.6)' }}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-pricedown text-gta-gold text-xl leading-none">RELEASE QUEUE</h2>
        <span className="font-mono text-xs text-quiet">
          {rows === null ? '…' : `${rows.length} scheduled · ${releasedToday}/5 released today (UTC)`}
        </span>
      </div>
      {rows !== null && rows.length === 0 && (
        <p className="text-sm text-quiet">Nothing waiting. Approved articles get the next free slot (max 5 a day).</p>
      )}
      <ol className="space-y-2">
        {list.map(r => (
          <li key={r.id} className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <span className="text-sm text-bright">{r.title}</span>
            <span className="shrink-0 font-mono text-xs" style={{ color: '#C8A84B' }}>
              {fmt(r.scheduled_publish_at)}
            </span>
          </li>
        ))}
      </ol>
      {compact && rows && rows.length > list.length && (
        <a href="/dashboard/queue" className="mt-3 inline-block text-xs text-quiet hover:text-bright">
          +{rows.length - list.length} more in the queue →
        </a>
      )}
    </section>
  )
}
