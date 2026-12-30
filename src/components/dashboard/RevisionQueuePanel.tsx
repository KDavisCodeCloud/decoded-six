'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { ArticleMarkdown } from '@/components/shared/ArticleMarkdown'
import type { ArticleRevision } from '@/lib/types'

// Staged revisions to LIVE articles (article_revisions, migration 046). The
// live page keeps serving the current version until a revision is approved
// here; approving swaps it in and moves date_modified. Lint counts show what
// the revision fixed (outlet names, hedges, pre-launch phrasing, ...).
type Row = ArticleRevision & { articles: { slug: string; title: string; category: string; article_type: string | null } | null }

// Hubs first (owner, 2026-12-29): approving a hub before its spokes means the
// page most internal links point to is clean when Google recrawls the spokes.
const hubFirst = (a: Row, b: Row) =>
  Number(b.articles?.article_type === 'guide_hub') - Number(a.articles?.article_type === 'guide_hub')

const LINT_KEYS: [string, string][] = [
  ['outlets', 'outlet names'], ['hedges', 'hedges'], ['prelaunch', 'pre-launch'],
  ['mechanical', 'typos'], ['bad_links', 'bad links'],
]

export function RevisionQueuePanel() {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const sb = createClient()
    const { data } = await sb.from('article_revisions')
      .select('*, articles(slug, title, category, article_type)')
      .eq('status', 'pending').order('created_at', { ascending: true })
    setRows(((data as Row[]) ?? []).sort(hubFirst))
  }, [])

  useEffect(() => { load() }, [load])

  async function review(id: string, action: 'approve' | 'reject') {
    setBusy(id); setError(null)
    try {
      const res = await fetch(`/api/revisions/${id}/review`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText)
      setRows(prev => (prev ?? []).filter(r => r.id !== id))
      if (open === id) setOpen(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(null)
    }
  }

  if (rows === null || rows.length === 0) return null
  return (
    <section className="mb-8 rounded-xl border border-dash-border p-4 sm:p-5" style={{ background: 'rgba(13,0,20,0.6)' }}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-pricedown text-gta-gold text-xl leading-none">REVISIONS TO LIVE PAGES</h2>
        <span className="font-mono text-xs text-quiet">{rows.length} waiting · live pages stay up until approved</span>
      </div>
      {error && <p className="mb-3 text-sm" style={{ color: '#FF2D6B' }}>{error}</p>}
      <ul className="space-y-3">
        {rows.map(r => (
          <li key={r.id} className="rounded-lg border border-dash-border p-3">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-bold text-bright">
                  {r.articles?.article_type === 'guide_hub' && <span className="mr-2 font-mono text-[10px] text-gta-gold">HUB</span>}
                  {r.title ?? r.articles?.title}
                </p>
                <p className="text-xs text-quiet">{r.kind} · {r.reason}</p>
                <p className="mt-1 font-mono text-[11px] text-quiet">
                  {LINT_KEYS.map(([k, label]) => `${label} ${r.lint_before?.[k] ?? 0}→${r.lint_after?.[k] ?? 0}`).join(' · ')}
                  {r.word_count != null && ` · ${r.word_count} body words`}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button onClick={() => setOpen(open === r.id ? null : r.id)} style={{ minHeight: 44 }}
                  className="rounded-lg border border-dash-border px-3 text-xs text-quiet hover:text-bright">
                  {open === r.id ? 'Hide' : 'Read'}
                </button>
                {r.articles && (
                  <a href={`/${r.articles.category === 'guide' ? 'guides' : 'news'}/${r.articles.slug}`} target="_blank"
                    rel="noopener noreferrer" style={{ minHeight: 44 }}
                    className="inline-flex items-center rounded-lg border border-dash-border px-3 text-xs text-quiet hover:text-bright">
                    Live
                  </a>
                )}
                <button disabled={busy === r.id} onClick={() => review(r.id, 'reject')} style={{ minHeight: 44 }}
                  className="rounded-lg border border-neon-pink/40 px-3 text-xs text-neon-pink disabled:opacity-50">
                  Reject
                </button>
                <button disabled={busy === r.id} onClick={() => review(r.id, 'approve')} style={{ minHeight: 44 }}
                  className="rounded-lg border border-[#3fd17a]/50 px-3 text-xs font-bold text-[#3fd17a] disabled:opacity-50">
                  {busy === r.id ? '…' : 'Approve'}
                </button>
              </div>
            </div>
            {open === r.id && (
              <div className="mt-4 max-h-[70vh] overflow-y-auto rounded-lg border border-dash-border p-4" style={{ background: '#0a0a0a' }}>
                {r.excerpt && <p className="mb-4 text-quiet italic">{r.excerpt}</p>}
                <ArticleMarkdown content={r.content} stripFaq={false} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
