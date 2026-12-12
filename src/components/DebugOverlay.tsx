interface Props {
  stats: { fps: number; calls: number; triangles: number }
  visible: boolean
}

/** Small debug overlay (F3 toggles it from App). */
export default function DebugOverlay({ stats, visible }: Props) {
  if (!visible) return null
  return (
    <div className="pointer-events-none absolute left-3 top-3 rounded-md border border-white/10 bg-black/50 px-2.5 py-1.5 font-mono text-[11px] leading-relaxed text-neutral-300">
      <div>{stats.fps} fps</div>
      <div>{stats.calls} draws</div>
      <div>{(stats.triangles / 1000).toFixed(1)}k tris</div>
    </div>
  )
}
