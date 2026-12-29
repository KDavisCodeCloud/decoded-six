// Shown on articles kept live as a pre-launch archive (noindex, 2026-12-29).
export function PrelaunchNotice({ reason }: { reason?: string | null }) {
  if (!reason || !reason.startsWith('pre-launch archive')) return null
  return (
    <div className="mb-8 rounded-lg border p-4 text-sm text-quiet" style={{ background: '#0d0d0d', borderColor: 'rgba(245,166,35,0.35)' }}>
      <strong className="text-bright">Pre-launch archive.</strong> This page was written before GTA 6 launched on
      November 19, 2026 and is kept for reference. For how things work in the released game, see the{' '}
      <a href="/guides" className="hover:underline" style={{ color: '#f5a623' }}>GTA 6 guides</a>.
    </div>
  )
}
