// Everything that has to happen when an article goes live or changes on the
// live site, in one place. Used by the HITL review route (re-approvals), the
// release queue (scheduled first publishes) and revision approvals, so the
// three paths can never drift apart. Server-only.
import type { SupabaseClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { pingIndexNow } from '@/lib/indexnow'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.thedecodedsix.com'

export function sectionFor(category: string | null | undefined): 'guides' | 'news' {
  return category === 'guide' ? 'guides' : 'news'
}

// Listing pages only refresh when told to (see the long note that used to
// live in the review route, 2026-09-16): fire on every visible change.
// '/[locale]/...' with 'layout' matches every locale prefix.
export function revalidateArticleSurfaces(category: string, slug: string) {
  const listingSegment = sectionFor(category)
  revalidatePath(`/${listingSegment}`)
  revalidatePath(`/[locale]/${listingSegment}`, 'layout')
  revalidatePath(`/${listingSegment}/${slug}`)
  revalidatePath(`/[locale]/${listingSegment}/[slug]`, 'layout')
  revalidatePath('/')
  revalidatePath('/[locale]', 'layout')
  revalidatePath('/sitemap.xml')
}

// A guide's series nav lists only PUBLISHED siblings, so a change to one
// changes every sibling's page and the hub.
export async function revalidateGuideGroup(sb: SupabaseClient, group: string | null, slug: string) {
  if (!group) return [] as string[]
  const { data } = await sb.from('articles').select('slug').eq('guide_group', group).eq('status', 'published')
  const slugs = [...new Set([slug, ...((data as { slug: string }[] | null) ?? []).map(r => r.slug)])]
  for (const s of slugs) revalidatePath(`/guides/${s}`)
  return slugs
}

// Fire-and-forget translation into the 7 locales. A skip is never silent
// (DECODEDSIX_API_URL sat empty in production for 84 days, 2026-10-01).
export async function triggerTranslation(sb: SupabaseClient, articleId: string, agentId: string) {
  const apiUrl = process.env.DECODEDSIX_API_URL
  const apiKey = process.env.DECODEDSIX_API_KEY
  if (!apiUrl) {
    console.error(`[translate-trigger] DECODEDSIX_API_URL is unset/empty — translation SKIPPED for ${articleId}`)
    await sb.from('audit_log').insert({
      agent_id: agentId, action: 'translate_trigger_skipped', article_id: articleId, result: 'failure',
      error: 'DECODEDSIX_API_URL unset or empty — article published untranslated',
    })
    return
  }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`
  void fetch(`${apiUrl}/api/translate/${articleId}`, { method: 'POST', headers })
    .then(() => undefined)
    .catch(err => console.error(`[translate-trigger] failed for article ${articleId}:`, err))
}

export interface LiveArticleRef {
  id: string
  slug: string
  category: string
  guide_group?: string | null
}

// Article just went live (first publish) or its live content changed.
export async function afterLiveChange(
  sb: SupabaseClient,
  article: LiveArticleRef,
  opts: { agentId: string; translate: boolean },
) {
  revalidateArticleSurfaces(article.category, article.slug)
  await revalidateGuideGroup(sb, article.guide_group ?? null, article.slug)
  // English URL only -- locale pages are noindex (lib/seo.ts articleRobots).
  await pingIndexNow(sb, [`${siteUrl}/${sectionFor(article.category)}/${article.slug}`], article.id)
  if (opts.translate) await triggerTranslation(sb, article.id, opts.agentId)
}
