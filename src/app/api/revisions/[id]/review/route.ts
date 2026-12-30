import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { afterLiveChange } from '@/lib/publish'

// HITL review of a staged revision to a LIVE article (article_revisions,
// migration 046). The live page kept serving the old version the whole time;
// approve swaps the revision in and moves date_modified (a real content
// edit) -- published_at never changes. Reject just closes the revision.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const cookieStore = await cookies()
  const authClient = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll() { return cookieStore.getAll() }, setAll() {} } },
  )
  const { data: { user } } = await authClient.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { action, notes } = (await request.json()) as { action: 'approve' | 'reject'; notes?: string }
  if (!['approve', 'reject'].includes(action)) {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  }
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data: rev } = await sb.from('article_revisions').select('*').eq('id', id).single()
  if (!rev) return NextResponse.json({ error: 'Revision not found' }, { status: 404 })
  if (rev.status !== 'pending') {
    return NextResponse.json({ error: `Revision is already ${rev.status}` }, { status: 409 })
  }
  const { data: article } = await sb.from('articles')
    .select('id, slug, category, guide_group, status').eq('id', rev.article_id).single()
  if (!article) return NextResponse.json({ error: 'Article not found' }, { status: 404 })

  const now = new Date().toISOString()
  const reviewer = user.email ?? user.id

  if (action === 'approve') {
    const patch: Record<string, unknown> = {
      content: rev.content, date_modified: now, hitl_reviewer: reviewer, hitl_reviewed_at: now,
    }
    if (rev.word_count != null) patch.word_count = rev.word_count
    if (rev.title) patch.title = rev.title
    if (rev.excerpt) patch.excerpt = rev.excerpt
    if (rev.faq_pairs) { patch.faq_pairs = rev.faq_pairs; patch.schema_faq = null }
    if (Array.isArray(rev.sources)) patch.sources = rev.sources
    const { error } = await sb.from('articles').update(patch).eq('id', article.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }
  await sb.from('article_revisions').update({
    status: action === 'approve' ? 'approved' : 'rejected',
    reviewed_at: now, reviewer, review_notes: notes ?? null,
  }).eq('id', id)

  if (action === 'approve' && article.status === 'published') {
    // Translations are rebuilt from the new English version.
    await afterLiveChange(sb, article, { agentId: 'dsx-hitl-dashboard', translate: true })
  }
  await sb.from('audit_log').insert({
    agent_id: 'dsx-hitl-dashboard',
    action: action === 'approve' ? 'article_revision_approved' : 'article_revision_rejected',
    article_id: article.id, result: `success revision=${id} kind=${rev.kind}`, error: null,
  })
  return NextResponse.json({ success: true, revision_id: id, action })
}
