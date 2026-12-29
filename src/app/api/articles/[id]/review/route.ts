import { createServerClient } from '@supabase/ssr'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { afterLiveChange, revalidateArticleSurfaces, revalidateGuideGroup, sectionFor } from '@/lib/publish'
import { pingIndexNow } from '@/lib/indexnow'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.thedecodedsix.com'
import { nextReleaseSlot } from '@/lib/release-queue'

type Action = 'approve' | 'reject' | 'revise' | 'unpublish'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params

  const cookieStore = await cookies()
  const authClient = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        },
      },
    },
  )

  const { data: { user } } = await authClient.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json() as { action: Action; notes?: string }
  const { action, notes } = body

  if (!['approve', 'reject', 'revise', 'unpublish'].includes(action)) {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  }

  if (action === 'revise' && !notes?.trim()) {
    return NextResponse.json({ error: 'Revision notes required' }, { status: 400 })
  }

  // Service role key bypasses RLS — only used server-side here
  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  )

  const { data: article } = await sb
    .from('articles')
    .select('id, slug, status, category, article_type, guide_group, first_published_at')
    .eq('id', id)
    .single()

  if (!article) {
    return NextResponse.json({ error: 'Article not found' }, { status: 404 })
  }

  const now = new Date().toISOString()
  const reviewer = user.email ?? user.id

  let update: Record<string, string | null> = {
    hitl_reviewer: reviewer,
    hitl_reviewed_at: now,
  }

  let auditAction: string
  let scheduledFor: string | null = null
  const goesLiveNow = action === 'approve' && !!article.first_published_at

  if (action === 'unpublish') {
    if (article.status !== 'published') {
      return NextResponse.json(
        { error: `Cannot unpublish article with status '${article.status}'` },
        { status: 409 },
      )
    }
    update = { ...update, status: 'archived' }
    auditAction = 'article_unpublished'
  } else {
    // 'scheduled' (approved, waiting in the release queue) can still be
    // rejected or sent back for revision before it goes live.
    if (!['pending_review', 'needs_revision'].includes(article.status)
        && !(article.status === 'scheduled' && action !== 'approve')) {
      return NextResponse.json(
        { error: `Cannot review article with status '${article.status}'` },
        { status: 409 },
      )
    }
    const pastTense: Record<string, string> = {
      approve: 'approved', reject: 'rejected', revise: 'revised',
    }
    auditAction = `article_${pastTense[action]}`

    if (action === 'approve' && article.first_published_at) {
      // Re-approval of an article that was live before (legacy needs_revision
      // path). It goes straight back up with its ORIGINAL publish date; the
      // edit moves date_modified. Root cause of the Dec 13 re-dating: this
      // used to set published_at = now on every approve.
      update = { ...update, status: 'published', date_modified: now }
      auditAction = 'article_reapproved'
    } else if (action === 'approve') {
      // First publish: book a release slot (max 5/day, spread out). The
      // release job publishes it -- see src/lib/release-queue.ts.
      const slot = await nextReleaseSlot(sb, new Date(now))
      update = { ...update, status: 'scheduled', scheduled_publish_at: slot.toISOString() }
      auditAction = 'article_approved_scheduled'
      scheduledFor = slot.toISOString()
    } else if (action === 'reject') {
      update = { ...update, status: 'archived' }
    } else {
      // 'revision_in_progress' (not 'needs_revision') so the article leaves
      // the dashboard queue view immediately on click -- queue/page.tsx
      // only fetches status IN ('pending_review','needs_revision'). The
      // backend's revise agent moves it back to 'pending_review' (or
      // 'needs_revision' again if it still doesn't pass) when it finishes.
      update = { ...update, status: 'revision_in_progress', hitl_notes: notes! }
    }
  }

  const { error } = await sb.from('articles').update(update).eq('id', id)
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Only a live change touches the public site now: a re-approval of a live
  // article, a reject of a live one, or an unpublish. A first-publish approval
  // only books a release slot -- the release job does the live side effects.
  if (goesLiveNow) {
    await afterLiveChange(sb, article, { agentId: 'dsx-hitl-dashboard', translate: true })
  } else if (action === 'unpublish' || (action === 'reject' && article.status === 'published')) {
    revalidateArticleSurfaces(article.category, article.slug)
    await revalidateGuideGroup(sb, article.guide_group, article.slug)
    if (action === 'unpublish') {
      await pingIndexNow(sb, [`${siteUrl}/${sectionFor(article.category)}/${article.slug}`], id)
    }
  }

  await sb.from('audit_log').insert({
    agent_id: 'dsx-hitl-dashboard',
    action: auditAction,
    article_id: id,
    result: scheduledFor ? `success scheduled_publish_at=${scheduledFor}` : 'success',
    error: null,
  })

  // Additive: keeps the real hitl_queue row for this article in sync.
  // articles.status remains the source of truth for the dashboard UI —
  // this doesn't change that, it just stops hitl_queue from going stale
  // now that DSX-CA1's output_formatter creates a row here on entry.
  // 'revise'/'unpublish' don't map to hitl_queue's pending/approved/
  // rejected/held CHECK constraint, so only approve/reject resolve it;
  // a missing row (e.g. an article published before this existed) is not
  // an error — best-effort, matches this route's existing error handling.
  if (action === 'approve' || action === 'reject') {
    await sb
      .from('hitl_queue')
      .update({
        status: action === 'approve' ? 'approved' : 'rejected',
        action: auditAction,
        notes: notes ?? null,
        resolved_at: now,
      })
      .eq('article_id', id)
      .eq('status', 'pending')
  }

  // Trigger the actual revision agent. Unlike translation (which is a
  // nice-to-have after a successful publish), a failed trigger here can't
  // just be logged and dropped — the article was just moved to
  // 'revision_in_progress', which queue/page.tsx doesn't display at all, so
  // a silent failure would make the article vanish from the dashboard with
  // no agent ever actually running. If the trigger can't be sent (API URL
  // unset, backend unreachable), revert it to 'needs_revision' so it stays
  // visible and reviewable instead of stuck in an invisible status forever.
  //
  // AWAITED, not fire-and-forget. This was `void triggerRevision(...)`, which
  // meant the revert above was itself fire-and-forget: the response returned,
  // the serverless function terminated, and the pending revert never ran.
  // That is exactly what happened to gta-vi-album-november-19-launch-date on
  // 2026-09-23 21:06 — DECODEDSIX_API_URL was empty, the revert was queued and
  // dropped, and the article sat invisible in 'revision_in_progress' for nine
  // days. The whole point of the fallback is that it is guaranteed, so it has
  // to complete before the handler returns. It costs one fetch to the backend,
  // which already responds immediately (it queues the work in BackgroundTasks).
  if (action === 'revise') {
    await triggerRevision(id, sb, notes!)
  }

  return NextResponse.json({ success: true, article_id: id, action, scheduled_publish_at: scheduledFor })
}

async function triggerRevision(
  articleId: string,
  sb: SupabaseClient,
  hitlNotes: string,
): Promise<void> {
  const apiUrl = process.env.DECODEDSIX_API_URL
  const apiKey = process.env.DECODEDSIX_API_KEY

  const revert = (reason: string) =>
    sb.from('articles')
      .update({ status: 'needs_revision', hitl_notes: `${hitlNotes}\n\n[revision trigger failed: ${reason}]` })
      .eq('id', articleId)

  if (!apiUrl) {
    console.error(`[revise-trigger] DECODEDSIX_API_URL not set — reverting article ${articleId} to needs_revision`)
    await revert('backend URL not configured')
    return
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`

  try {
    const res = await fetch(`${apiUrl}/agents/decodedsix/revise/${articleId}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ hitl_notes: hitlNotes }),
    })
    if (!res.ok) {
      console.error(`[revise-trigger] backend returned ${res.status} for article ${articleId}`)
      await revert(`backend returned ${res.status}`)
    }
  } catch (err) {
    console.error(`[revise-trigger] failed for article ${articleId}:`, err)
    await revert('backend unreachable')
  }
}
