'use client'

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeRaw from 'rehype-raw'
import type { Components } from 'react-markdown'
import { VideoEmbed, type VideoEmbedData } from './VideoEmbed'
import { ScreenshotSlot, type ScreenshotSlotData } from './ScreenshotSlot'

// Launch-guide markers (2026-11-23), each on its own line in the body:
//   {{video:N}}               -> Nth entry of articles.video_embeds (1-based)
//   {{screenshot:<file>.webp}} -> matching articles.screenshot_slots entry
// Content without markers renders exactly as before. A marker with no data
// behind it (broken video, unfilled slot) renders nothing, never raw text.
const MARKER_LINE_RE = /^[ \t]*\{\{\s*(video|screenshot):([^}\s]+)\s*\}\}[ \t]*$/gm

// Strip FAQ section — rendered separately as cards below the article body
function stripFaqSection(md: string): string {
  return md
    .replace(/^#{1,3}\s+(frequently asked questions|faq)\b[\s\S]*/im, '')
    .trim()
}

const components: Components = {
  h2({ children }) {
    return (
      <h2 className="font-heading font-bold text-2xl text-bright mt-10 mb-4 leading-tight">
        {children}
      </h2>
    )
  },
  h3({ children }) {
    return (
      <h3 className="font-heading font-bold text-lg text-bright mt-8 mb-3 leading-snug">
        {children}
      </h3>
    )
  },
  p({ children }) {
    return (
      <p className="text-quiet leading-[1.85] mb-6 text-base">
        {children}
      </p>
    )
  },
  ul({ children }) {
    return (
      <ul className="list-disc list-outside pl-5 space-y-2 text-quiet mb-6">
        {children}
      </ul>
    )
  },
  ol({ children }) {
    return (
      <ol className="list-decimal list-outside pl-5 space-y-2 text-quiet mb-6">
        {children}
      </ol>
    )
  },
  li({ children }) {
    return (
      <li className="text-quiet leading-relaxed pl-1">
        {children}
      </li>
    )
  },
  strong({ children }) {
    return <strong className="text-bright font-semibold">{children}</strong>
  },
  em({ children }) {
    // Credit lines like "*Image credit: Rockstar Games*" render tight under figures
    const text = typeof children === 'string' ? children : ''
    if (text.toLowerCase().startsWith('image credit')) {
      return (
        <em className="block text-xs text-center text-whisper not-italic -mt-5 mb-6 opacity-70">
          {children}
        </em>
      )
    }
    return <em className="italic text-quiet">{children}</em>
  },
  a({ href, children }) {
    // Internal links (site-relative, or absolute against our own domain)
    // navigate in-tab like normal site nav -- only external citations open
    // in a new tab. Previously every link forced target="_blank", which
    // made in-body internal links (e.g. to /guides/...) behave like an
    // external source instead of site navigation.
    const isInternal = !!href && (href.startsWith('/') || href.includes('thedecodedsix.com'))
    return (
      <a
        href={href ?? '#'}
        {...(!isInternal && { target: '_blank', rel: 'noopener noreferrer' })}
        className="text-flame hover:underline underline-offset-2"
      >
        {children}
      </a>
    )
  },
  blockquote({ children }) {
    return (
      <blockquote className="border-l-4 border-flame/60 pl-5 italic text-quiet my-6 bg-white/[0.02] py-3 pr-4 rounded-r-lg">
        {children}
      </blockquote>
    )
  },
  hr() {
    return <hr className="border-0 border-t border-white/[0.06] my-10" />
  },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  code(props: any) {
    const { children, className } = props
    const isBlock = Boolean(className)
    if (isBlock) {
      return (
        <pre className="bg-white/[0.04] border border-white/[0.06] rounded-lg p-4 overflow-x-auto my-6">
          <code className="text-quiet text-sm font-mono">{children}</code>
        </pre>
      )
    }
    return (
      <code className="font-mono text-sm bg-white/[0.06] text-flame px-1.5 py-0.5 rounded">
        {children}
      </code>
    )
  },
  table({ children }) {
    return (
      <div className="overflow-x-auto my-6">
        <table className="w-full border-collapse text-sm">{children}</table>
      </div>
    )
  },
  th({ children }) {
    return (
      <th className="text-left px-4 py-2 text-quiet font-semibold border-b border-white/[0.08] bg-white/[0.03]">
        {children}
      </th>
    )
  },
  td({ children }) {
    return (
      <td className="px-4 py-2 text-quiet border-b border-white/[0.04]">
        {children}
      </td>
    )
  },
  // Images render as figure with figcaption — alt text becomes the caption
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  img(props: any) {
    const { src } = props
    if (!src) return null
    // Never ship an empty alt (2026-12-29): fall back to the file name
    // ("screenshot-Vice_City_02.jpg" -> "Vice City 02 screenshot, GTA 6").
    const alt = (props.alt && String(props.alt).trim()) || altFromSrc(String(src))
    return (
      <figure className="my-8">
        <img
          src={src}
          alt={alt}
          // object-contain, not object-cover -- cover fills the box and
          // crops whatever overflows it. That's fine for wide editorial
          // screenshots (roughly matching this box's aspect ratio
          // already), but it silently cropped a portrait product photo
          // down to just the seat and armrests on the gaming-chair
          // affiliate card (reported by owner 2026-08-23, screenshot
          // showed the Secretlab TITAN Evo with its back and base cut
          // off). contain always shows the whole image, letterboxed
          // against the site background if the aspect ratio doesn't
          // match -- the right tradeoff any time the image is something
          // a reader needs to see in full, not just decorative.
          className="w-full rounded-lg object-contain bg-black/20"
          style={{ maxHeight: '480px' }}
          loading="lazy"
        />
        {alt && (
          <figcaption className="text-sm text-whisper mt-2 text-center">
            {alt}
          </figcaption>
        )}
      </figure>
    )
  },
}

interface ArticleMarkdownProps {
  content: string
  stripFaq?: boolean
  className?: string
  videos?: VideoEmbedData[] | null
  screenshots?: ScreenshotSlotData[] | null
  // Dashboard preview only: show unfilled screenshot slots as visible boxes.
  showPlaceholders?: boolean
}

type Segment = { kind: 'md'; text: string } | { kind: 'video' | 'screenshot'; ref: string }

function splitMarkers(md: string): Segment[] {
  const out: Segment[] = []
  let last = 0
  for (const m of md.matchAll(MARKER_LINE_RE)) {
    if (m.index! > last) out.push({ kind: 'md', text: md.slice(last, m.index) })
    out.push({ kind: m[1] as 'video' | 'screenshot', ref: m[2] })
    last = m.index! + m[0].length
  }
  if (last < md.length) out.push({ kind: 'md', text: md.slice(last) })
  return out
}

function Markdown({ text }: { text: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw]} components={components}>
      {text}
    </ReactMarkdown>
  )
}

function altFromSrc(src: string): string {
  const file = decodeURIComponent(src.split('/').pop() ?? '').replace(/\.[a-z0-9]+$/i, '')
  const words = file.replace(/^(screenshot|image|img)[-_]/i, '').replace(/[-_]+/g, ' ').trim()
  return words ? `${words} screenshot, GTA 6` : 'GTA 6 screenshot'
}

export function ArticleMarkdown({ content, stripFaq = true, className, videos, screenshots, showPlaceholders }: ArticleMarkdownProps) {
  const processed = stripFaq ? stripFaqSection(content) : content
  const segments = splitMarkers(processed)

  return (
    <div className={className}>
      {segments.map((seg, i) => {
        if (seg.kind === 'md') return seg.text.trim() ? <Markdown key={i} text={seg.text} /> : null
        if (seg.kind === 'video') {
          const v = videos?.[Number(seg.ref) - 1]
          return v && v.status !== 'broken' ? <VideoEmbed key={i} video={v} /> : null
        }
        const slot = screenshots?.find(s => s.filename === seg.ref)
        if (showPlaceholders && slot?.status !== 'filled') {
          return (
            <div key={i} className="my-8 rounded-lg border-2 border-dashed border-gta-gold/40 p-4 text-xs text-gta-gold">
              <p className="font-mono uppercase tracking-widest">Screenshot needed</p>
              <p className="mt-1 text-quiet">{slot?.shot ?? 'Unknown slot'}</p>
              <p className="mt-1 font-mono text-whisper">{seg.ref}</p>
              {slot?.alt && <p className="mt-1 text-whisper">alt: {slot.alt}</p>}
            </div>
          )
        }
        return <ScreenshotSlot key={i} slot={slot} />
      })}
    </div>
  )
}
