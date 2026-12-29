import { supabase } from '@/lib/supabase'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { ArticleCard } from '@/components/ArticleCard'
import { MapPlaceholder } from '@/components/map/MapPlaceholder'
import { HeroContent } from '@/components/HeroContent'
import { RegionGrid } from '@/components/RegionGrid'
import { CharacterGrid } from '@/components/CharacterGrid'
import { CategoryGrid } from '@/components/CategoryGrid'
import { UTILITY_PAGE_SLUGS } from '@/lib/article-utils'
import type { Article } from '@/lib/types'

export const revalidate = 60

// Self-hosted (Tier 1 official art, credited on the hero) -- no hotlinking
// rockstargames.com (Google standing fix, 2026-12-29).
const COVER_ART = '/images/tier1/keyart/official-cover-art/Official_Cover_Art_landscape-1920.webp'

const PUBLIC_PIN_STATUSES = ['published', 'community_reported', 'verified']

interface TickerItem { label: string; href: string }

// Post-launch ticker: the newest guides plus this week's map activity. Was a
// hardcoded pre-launch list ('PC LAUNCH WINDOW', 'RUMOR MILL', 'MAP SIZE
// REVEALED') rendered twice in the markup.
async function getTicker(): Promise<TickerItem[]> {
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString()
  const [{ data: guides }, { count }] = await Promise.all([
    supabase.from('articles').select('slug, title').eq('status', 'published').eq('category', 'guide')
      .eq('noindex', false).order('published_at', { ascending: false }).limit(6),
    supabase.from('map_markers').select('id', { count: 'exact', head: true })
      .in('status', PUBLIC_PIN_STATUSES).gte('created_at', weekAgo),
  ])
  const items: TickerItem[] = ((guides as { slug: string; title: string }[] | null) ?? [])
    .map(g => ({ label: g.title, href: `/guides/${g.slug}` }))
  if (count) items.splice(Math.min(2, items.length), 0, { label: `Map: ${count} new pins this week`, href: '/map' })
  return items
}

async function getLatest(): Promise<Article[]> {
  const { data } = await supabase
    .from('articles')
    .select('*')
    .eq('status', 'published')
    .eq('noindex', false)
    .order('published_at', { ascending: false })
    .limit(20)
  const rows = (data as Article[]) ?? []
  // Utility placeholder pages all publish_at the moment they're created, so
  // an unfiltered top-7 query would surface them ahead of real news. Fetch
  // extra and filter before slicing so the section still fills with 7 real
  // articles.
  return rows.filter(a => !UTILITY_PAGE_SLUGS.has(a.slug)).slice(0, 7)
}

export default async function HomePage() {
  const [articles, ticker] = await Promise.all([getLatest(), getTicker()])
  const [featured, ...rest] = articles
  const latestGuides = articles.filter(a => a.category === 'guide').slice(0, 4)

  return (
    <>
      <Header />

      {/* ── HERO — full-bleed cover art ─────────────────────────── */}
      <section className="relative min-h-[88vh] overflow-hidden">
        {/* Background image */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `url('${COVER_ART}')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center top',
          }}
        />
        {/* Bottom gradient fade to bg */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.7) 100%)' }}
        />
        {/* Left-side text readability fade */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'linear-gradient(to right, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.25) 55%, transparent 85%)' }}
        />
        {/* © attribution */}
        <span className="absolute bottom-2 right-3 text-[9px] text-white/30 select-none">
          © Rockstar Games
        </span>

        {/* Content */}
        <div className="container relative z-10 min-h-[88vh] flex items-center">
          <div className="w-full md:w-[55%] py-20">
            <HeroContent />
          </div>
        </div>
      </section>

      {/* ── INTEL TICKER ────────────────────────────────────────── */}
      <div
        className="w-full overflow-hidden border-y py-2.5"
        style={{ background: '#0a0a0a', borderColor: 'rgba(255,255,255,0.08)' }}
      >
        <div className="ticker-track">
          <span className="font-ibm text-[11px] font-bold tracking-widest px-6" style={{ color: '#ec1272' }}>
            LATEST
          </span>
          {ticker.map(item => (
            <a
              key={item.href + item.label}
              href={item.href}
              className="font-ibm text-[11px] font-semibold tracking-wider pr-6 hover:text-white transition-colors"
              style={{ color: 'rgba(255,255,255,0.5)' }}
            >
              · {item.label}
            </a>
          ))}
        </div>
      </div>

      {/* ── LEONIDA REGIONS ─────────────────────────────────────── */}
      <div className="container py-16">
        <div className="flex items-center gap-3 mb-7">
          <div className="w-[3px] h-5 rounded-full" style={{ background: '#2fc4e8' }} />
          <h2 className="font-heading font-extrabold text-[13px] uppercase tracking-[0.1em] text-bright">
            Explore Leonida
          </h2>
          <span className="text-whisper text-[11px] font-ibm">6 regions</span>
        </div>

        <RegionGrid />
      </div>

      {/* ── MAIN CONTENT GRID ───────────────────────────────────── */}
      <div className="container pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-10">

          {/* Left: Featured + Latest */}
          <div>
            {featured && (
              <section className="mb-10">
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-[3px] h-5 rounded-full" style={{ background: '#ec1272' }} />
                  <h2 className="font-heading font-extrabold text-[13px] uppercase tracking-[0.1em] text-bright">
                    Featured
                  </h2>
                </div>
                <ArticleCard article={featured} featured />
              </section>
            )}

            {rest.length > 0 && (
              <section className="mb-10">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-[3px] h-5 rounded-full" style={{ background: '#2fc4e8' }} />
                    <h2 className="font-heading font-extrabold text-[13px] uppercase tracking-[0.1em] text-bright">
                      Latest
                    </h2>
                  </div>
                  <a
                    href="/news"
                    className="font-ibm text-[11px] font-semibold tracking-wider hover:text-bright transition-colors"
                    style={{ color: '#ec1272' }}
                  >
                    VIEW ALL →
                  </a>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {rest.slice(0, 4).map(a => <ArticleCard key={a.id} article={a} />)}
                </div>
              </section>
            )}

            {articles.length === 0 && (
              <section className="py-24 text-center">
                <h2 className="font-heading font-bold text-2xl text-bright mb-3">First stories dropping soon</h2>
                <p style={{ color: 'rgba(255,255,255,0.58)' }}>GTA 6 coverage loading. Check back shortly.</p>
              </section>
            )}
          </div>

          {/* Right: Guides + Map */}
          <div className="space-y-10">
            <section>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-[3px] h-5 rounded-full" style={{ background: '#f5a623' }} />
                <h2 className="font-heading font-extrabold text-[13px] uppercase tracking-[0.1em] text-bright">
                  New Guides
                </h2>
              </div>
              <ul
                className="rounded-xl border divide-y"
                style={{ background: '#0d0d0d', borderColor: 'rgba(255,255,255,0.08)' }}
              >
                {latestGuides.map(g => (
                  <li key={g.id} style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                    <a href={`/guides/${g.slug}`} className="block px-5 py-3.5 hover:bg-white/[0.03] transition-colors">
                      <span className="font-heading font-bold text-bright text-[14px] leading-snug">{g.title}</span>
                    </a>
                  </li>
                ))}
                <li style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                  <a href="/guides" className="block px-5 py-3 font-ibm text-[11px] font-bold tracking-wider" style={{ color: '#f5a623' }}>
                    ALL GUIDES →
                  </a>
                </li>
              </ul>
            </section>

            <section>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-[3px] h-5 rounded-full" style={{ background: '#2fc4e8' }} />
                <h2 className="font-heading font-extrabold text-[13px] uppercase tracking-[0.1em] text-bright">
                  Interactive Map
                </h2>
              </div>
              {process.env.NEXT_PUBLIC_MAP_LIVE === 'true' ? (
                <a
                  href="/map"
                  className="block rounded-xl p-6 text-center border hover:border-white/20 transition-colors"
                  style={{ background: '#0d0d0d', borderColor: 'rgba(255,255,255,0.08)' }}
                >
                  <div className="flex items-center justify-center gap-2 mb-3">
                    <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: '#3fd17a' }} />
                    <span className="font-ibm text-[10px] font-bold uppercase tracking-widest" style={{ color: '#3fd17a' }}>Live Now</span>
                  </div>
                  <p className="font-heading font-bold text-bright text-lg mb-1">Leonida Map</p>
                  <p className="text-[13px] mb-4" style={{ color: 'rgba(255,255,255,0.45)' }}>
                    Every confirmed location plotted.
                  </p>
                  <span className="font-ibm text-[11px] font-bold tracking-wider" style={{ color: '#2fc4e8' }}>
                    OPEN MAP →
                  </span>
                </a>
              ) : (
                <MapPlaceholder />
              )}
            </section>
          </div>
        </div>
      </div>

      {/* ── CHARACTERS ──────────────────────────────────────────── */}
      <div
        className="border-t border-white/[0.06] py-16"
        style={{ background: '#0a0a0a' }}
      >
        <div className="container">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-[3px] h-5 rounded-full" style={{ background: '#ec1272' }} />
            <h2 className="font-heading font-extrabold text-[13px] uppercase tracking-[0.1em] text-bright">
              The Protagonists
            </h2>
          </div>

          <CharacterGrid />
        </div>
      </div>

      {/* ── BROWSE ──────────────────────────────────────────────── */}
      <div className="border-t border-white/[0.06] py-16">
        <div className="container">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-[3px] h-5 rounded-full" style={{ background: '#ec1272' }} />
            <h2 className="font-heading font-extrabold text-[13px] uppercase tracking-[0.1em] text-bright">
              Browse
            </h2>
          </div>

          <CategoryGrid />
        </div>
      </div>

      <Footer />
    </>
  )
}
