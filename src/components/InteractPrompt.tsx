import type { HitInteractable } from '../game/InteractionSystem'

interface Props {
  target: HitInteractable | null
  touch: boolean
}

/** "E  Rak Makanan" style prompt under the crosshair. */
export default function InteractPrompt({ target, touch }: Props) {
  if (!target) return null
  return (
    <div className="pointer-events-none absolute left-1/2 top-[calc(50%+26px)] -translate-x-1/2">
      <div className="flex items-center gap-2 rounded-md border border-white/15 bg-black/55 px-3 py-1.5 backdrop-blur-sm">
        <span className="rounded border border-warung-amber/60 bg-warung-amber/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-warung-amber">
          {touch ? 'TAP' : 'E'}
        </span>
        <span className="text-[13px] text-neutral-100">{target.label}</span>
      </div>
    </div>
  )
}
