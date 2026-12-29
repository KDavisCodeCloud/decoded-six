// One rule for article dates everywhere (Google standing fix, 2026-12-29):
// the page shows "Published <date>", and adds "Updated <date>" only when a
// real content edit landed on a later day. JSON-LD and Open Graph use the
// exact same two values, so structured data always matches what readers see.
// date_modified moves only on real content edits (DB guard, migration 046).

function dayOf(iso: string) {
  return new Date(iso).toISOString().slice(0, 10)
}

export function effectiveModified(published: string, modified?: string | null): string | null {
  if (!modified) return null
  if (new Date(modified).getTime() <= new Date(published).getTime()) return null
  return dayOf(modified) === dayOf(published) ? null : modified
}

export function jsonLdDates(published: string, modified?: string | null) {
  return { datePublished: published, dateModified: effectiveModified(published, modified) ?? published }
}

function fmt(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale, { month: 'long', day: 'numeric', year: 'numeric' })
}

export function ArticleDates({
  published, modified, locale, style,
}: {
  published: string
  modified?: string | null
  locale: string
  style?: React.CSSProperties
}) {
  const updated = effectiveModified(published, modified)
  return (
    <>
      <time dateTime={published} className="text-sm font-ibm" style={style}>
        Published {fmt(published, locale)}
      </time>
      {updated && (
        <time dateTime={updated} className="text-sm font-ibm" style={style}>
          Updated {fmt(updated, locale)}
        </time>
      )}
    </>
  )
}
