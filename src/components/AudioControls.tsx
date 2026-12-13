import { useEffect, useState } from 'react'
import type { AudioSystem } from '../game/audio/AudioSystem'

interface Props {
  audio: AudioSystem | null
}

/** Mute toggle and volume slider, bottom right, keyboard friendly (M / [ ]). */
export default function AudioControls({ audio }: Props) {
  const [muted, setMuted] = useState(audio?.muted ?? false)
  const [volume, setVolume] = useState(audio?.volume ?? 0.6)

  useEffect(() => {
    if (!audio) return
    setMuted(audio.muted)
    setVolume(audio.volume)
  }, [audio])

  useEffect(() => {
    if (!audio) return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (e.code === 'KeyM') {
        audio.setMuted(!audio.muted)
        setMuted(audio.muted)
      } else if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
        const next = Math.min(1, Math.max(0, audio.volume + (e.code === 'BracketRight' ? 0.1 : -0.1)))
        audio.setVolume(next)
        setVolume(next)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [audio])

  if (!audio) return null

  return (
    <div className="pointer-events-auto absolute bottom-3 right-3 z-10 flex items-center gap-2 rounded-md border border-white/10 bg-black/55 px-2 py-1.5">
      <button
        onClick={() => {
          audio.setMuted(!audio.muted)
          setMuted(audio.muted)
        }}
        className="text-sm text-neutral-300 hover:text-white"
        aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
        title="M"
      >
        {muted ? '🔇' : '🔊'}
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.1}
        value={muted ? 0 : volume}
        onChange={(e) => {
          const v = Number(e.target.value)
          audio.setVolume(v)
          if (audio.muted && v > 0) audio.setMuted(false)
          setVolume(v)
          setMuted(audio.muted)
        }}
        className="h-1 w-16 accent-amber-400"
        aria-label="Volume"
      />
    </div>
  )
}
