import type { HitInteractable } from '../game/InteractionSystem'

interface Props {
  target: HitInteractable | null
  touch: boolean
}

/** "[Klik / E] Buka Rak Makanan" style prompt under the crosshair. */
export default function InteractPrompt({ target, touch }: Props) {
  if (!target) return null
  return (
    <div className="pointer-events-none absolute left-1/2 top-[calc(50%+26px)] -translate-x-1/2">
      <div className="price-tag flex items-center gap-2 rounded-sm px-3 py-1.5">
        <span className="rounded-sm bg-[#c93a2e] px-1.5 py-0.5 font-mono text-[11px] font-black text-white">
          {touch ? 'TAP' : 'Klik / E'}
        </span>
        <span className="text-[13px] font-black italic">Buka {target.label}</span>
      </div>
    </div>
  )
}
