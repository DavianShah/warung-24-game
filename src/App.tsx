import { useCallback, useEffect, useRef, useState } from 'react'
import GameCanvas, { type GameStats } from './components/GameCanvas'
import Crosshair from './components/Crosshair'
import InteractPrompt from './components/InteractPrompt'
import InventoryPanel from './components/InventoryPanel'
import TouchControls from './components/TouchControls'
import DebugOverlay from './components/DebugOverlay'
import StartScreen from './components/StartScreen'
import type { HitInteractable } from './game/InteractionSystem'
import type { Game } from './game/Game'
import { getState } from './game/state'

export default function App() {
  const [target, setTarget] = useState<HitInteractable | null>(null)
  const [openFixture, setOpenFixture] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)
  const [started, setStarted] = useState(false)
  const [stats, setStats] = useState<GameStats>({ fps: 0, calls: 0, triangles: 0 })
  const [debug, setDebug] = useState(false)
  const gameRef = useRef<Game | null>(null)
  const touch = useRef(window.matchMedia('(pointer: coarse)').matches).current

  const onInteract = useCallback((hit: HitInteractable) => {
    setOpenFixture(hit.id)
    gameRef.current?.input.exitPointerLock()
  }, [])

  const closePanel = useCallback(() => {
    setOpenFixture(null)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'F3') {
        e.preventDefault()
        setDebug((d) => !d)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const paused = openFixture !== null

  const start = () => {
    setStarted(true)
    if (!touch) gameRef.current?.input.requestPointerLock()
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      <GameCanvas
        paused={paused}
        onTarget={setTarget}
        onInteract={onInteract}
        onLockChange={setLocked}
        onStats={setStats}
        onReady={(game) => {
          gameRef.current = game
        }}
      />

      {/* Retro post-process feel: scanlines + vignette (pure CSS, cheap). */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.16] mix-blend-multiply"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(0,0,0,0.9) 0px, rgba(0,0,0,0.9) 1px, transparent 1px, transparent 3px)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ boxShadow: 'inset 0 0 140px 40px rgba(0,0,0,0.65)' }}
      />

      {started && <Crosshair active={target !== null} />}
      {started && !paused && <InteractPrompt target={target} touch={touch} />}
      <DebugOverlay stats={stats} visible={debug} />

      {touch && started && !paused && (
        <TouchControls
          onMove={(x, y) => gameRef.current?.setJoystick(x, y)}
          onLook={(dx, dy) => gameRef.current?.applyTouchLook(dx, dy)}
          onInteract={() => gameRef.current?.triggerInteract()}
        />
      )}

      {openFixture && <InventoryPanel fixtureId={openFixture} onClose={closePanel} />}

      {!started && <StartScreen touch={touch} locked={false} onStart={start} />}
      {started && !touch && !locked && !paused && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-md bg-black/50 px-3 py-1 text-[11px] text-neutral-400">
          Klik layar untuk menangkap mouse · Esc untuk lepas
        </div>
      )}

      {/* First save happens on load so localStorage is seeded. */}
      <span className="hidden">{String(getState().version)}</span>
    </div>
  )
}
