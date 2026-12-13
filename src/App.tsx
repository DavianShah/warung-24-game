import { useCallback, useEffect, useRef, useState } from 'react'
import GameCanvas, { type GameStats } from './components/GameCanvas'
import Crosshair from './components/Crosshair'
import InteractPrompt from './components/InteractPrompt'
import InventoryPanel from './components/InventoryPanel'
import CounterPanel from './components/CounterPanel'
import Hotbar from './components/Hotbar'
import { CashHud, SaleToast } from './components/SaleToast'
import AudioControls from './components/AudioControls'
import TouchControls from './components/TouchControls'
import DebugOverlay from './components/DebugOverlay'
import StartScreen from './components/StartScreen'
import type { HitInteractable } from './game/InteractionSystem'
import type { Game } from './game/Game'
import type { CustomerOrder } from './game/state'
import type { CheckoutResult } from './game/ServiceSystem'

export default function App() {
  const [target, setTarget] = useState<HitInteractable | null>(null)
  const [openFixture, setOpenFixture] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)
  const [started, setStarted] = useState(false)
  const [stats, setStats] = useState<GameStats>({ fps: 0, calls: 0, triangles: 0 })
  const [debug, setDebug] = useState(false)
  const [frontOrder, setFrontOrder] = useState<CustomerOrder | null>(null)
  const [queueLength, setQueueLength] = useState(0)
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
    gameRef.current?.audio.start()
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
          game.onFrontChange = (order) => {
            setFrontOrder(order ? { ...order } : null)
            setQueueLength(game.customers.queue.length)
          }
          game.onSale = (productId, qty, total, customer) => {
            window.dispatchEvent(
              new CustomEvent('warung:sale', {
                detail: { productId, qty, total, customer, id: Date.now() },
              }),
            )
          }
        }}
      />

      {/* Soft vignette; the dither/colour banding happens in the WebGL pass. */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ boxShadow: 'inset 0 0 90px 18px rgba(0,0,0,0.32)' }}
      />

      {started && <Crosshair active={target !== null} />}
      {started && !paused && <InteractPrompt target={target} touch={touch} />}
      {started && <CashHud />}
      {started && <Hotbar />}
      {started && <SaleToast />}
      {started && <AudioControls audio={gameRef.current?.audio ?? null} />}
      <DebugOverlay stats={stats} visible={debug} />

      {touch && started && !paused && (
        <TouchControls
          onMove={(x, y) => gameRef.current?.setJoystick(x, y)}
          onLook={(dx, dy) => gameRef.current?.applyTouchLook(dx, dy)}
          onInteract={() => gameRef.current?.triggerInteract()}
        />
      )}

      {openFixture === 'kasir' ? (
        <CounterPanel
          order={frontOrder}
          queueLength={queueLength}
          canCheckout={gameRef.current?.service.canCheckout() ?? false}
          onCheckout={() => gameRef.current?.service.checkout() ?? ({ ok: false, reason: 'no-customer' } as CheckoutResult)}
          onClose={closePanel}
        />
      ) : (
        openFixture && <InventoryPanel fixtureId={openFixture} onClose={closePanel} />
      )}

      {!started && <StartScreen touch={touch} locked={false} onStart={start} />}
      {started && !touch && !locked && !paused && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded bg-black/50 px-3 py-1 text-[11px] text-neutral-400">
          Klik layar untuk menangkap mouse · Esc untuk lepas
        </div>
      )}
    </div>
  )
}
