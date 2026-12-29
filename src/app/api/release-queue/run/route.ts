import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { afterLiveChange } from '@/lib/publish'
import { MAX_PER_DAY } from '@/lib/release-queue'

// Release job (2026-12-29). Ticked every 5 minutes by the Railway ops
// scheduler (src/agents/ops/scheduler.py -> release_queue), Bearer
// DECODEDSIX_API_KEY. Publishes the single most-overdue 'scheduled' article
// per call, never more than MAX_PER_DAY first publishes per UTC day, so even
// a backlog drains as a steady trickle rather than a same-day batch.
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const key = process.env.DECODEDSIX_API_KEY
  if (!key || request.headers.get('authorization') !== `Bearer ${key}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const now = new Date()
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString()

  const { count, error: countErr } = await sb.from('articles')
    .select('id', { count: 'exact', head: true }).gte('first_published_at', dayStart)
  if (countErr) return NextResponse.json({ error: countErr.message }, { status: 500 })
  if ((count ?? 0) >= MAX_PER_DAY) {
    return NextResponse.json({ published: null, reason: `daily cap ${MAX_PER_DAY} reached` })
  }

  const { data: due, error } = await sb.from('articles')
    .select('id, slug, category, guide_group, scheduled_publish_at')
    .eq('status', 'scheduled').lte('scheduled_publish_at', now.toISOString())
    .order('scheduled_publish_at', { ascending: true }).limit(1)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const article = (due ?? [])[0]
  if (!article) return NextResponse.json({ published: null, reason: 'nothing due' })

  const iso = now.toISOString()
  // status guard in the WHERE: two overlapping ticks can't both publish it.
  const { data: updated, error: upErr } = await sb.from('articles')
    .update({ status: 'published', published_at: iso, first_published_at: iso })
    .eq('id', article.id).eq('status', 'scheduled').select('id')
  if (upErr) {
    await sb.from('audit_log').insert({
      agent_id: 'dsx-release-queue', action: 'article_released', article_id: article.id,
      result: 'failure', error: upErr.message,
    })
    return NextResponse.json({ error: upErr.message }, { status: 500 })
  }
  if (!updated?.length) return NextResponse.json({ published: null, reason: 'already released' })

  await afterLiveChange(sb, article, { agentId: 'dsx-release-queue', translate: true })
  await sb.from('audit_log').insert({
    agent_id: 'dsx-release-queue', action: 'article_released', article_id: article.id,
    result: `success slot=${article.scheduled_publish_at}`, error: null,
  })
  return NextResponse.json({ published: article.slug, slot: article.scheduled_publish_at })
}
