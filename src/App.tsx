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
import OrderTicket from './components/OrderTicket'
import IntroStory from './components/IntroStory'
import QuestHud from './components/QuestHud'
import { getState } from './game/state'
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
  const [lockPending, setLockPending] = useState(false)
  const [clock, setClock] = useState('09:00')
  const [intro, setIntro] = useState(() => !getState().introSeen)
  const gameRef = useRef<Game | null>(null)
  const touch = useRef(window.matchMedia('(pointer: coarse)').matches).current

  const onInteract = useCallback((hit: HitInteractable) => {
    setOpenFixture(hit.id)
    gameRef.current?.input.exitPointerLock()
  }, [])
  const requestLock = useCallback(() => {
    if (touch) return
    setLockPending(true)
    gameRef.current?.input.requestPointerLock(() => setLockPending(false))
    // If the browser neither locks nor rejects (older engines), fall back
    // to showing the overlay instead of hiding it forever.
    window.setTimeout(() => setLockPending(false), 800)
  }, [touch])

  const closePanel = useCallback(
    (relock = false) => {
      // The press/click that closes a panel must never reopen it: drop any
      // queued world input first.
      gameRef.current?.input.clearPending()
      setOpenFixture(null)
      // X / Q / E close: re-lock synchronously inside the gesture handler.
      // Esc close passes relock=false (browser forbids immediate re-lock),
      // so the "Klik untuk lanjut" overlay takes over.
      if (relock) requestLock()
    },
    [requestLock],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'F3') {
        e.preventDefault()
        setDebug((d) => {
          gameRef.current?.setDebugVisible(!d)
          return !d
        })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Front order is a snapshot; refresh it so patience, phase and the
  // checkout button never show stale values.
  useEffect(() => {
    if (!started) return
    const t = setInterval(() => {
      const game = gameRef.current
      if (!game) return
      const order = game.customers.front?.order ?? null
      setFrontOrder(order ? { ...order } : null)
      setQueueLength(game.customers.queue.length)
    }, 400)
    return () => clearInterval(t)
  }, [started])

  const paused = openFixture !== null

  const start = () => {
    setStarted(true)
    gameRef.current?.audio.start()
    requestLock()
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      <GameCanvas
        paused={paused}
        onTarget={setTarget}
        onInteract={onInteract}
        onLockChange={(isLocked) => {
          setLocked(isLocked)
          if (isLocked) setLockPending(false)
        }}
        onStats={setStats}
        onClock={(hours) => {
          const label = `${String(Math.floor(hours)).padStart(2, '0')}:${String(Math.floor((hours % 1) * 60)).padStart(2, '0')}`
          setClock((prev) => (prev === label ? prev : label))
        }}
        onReady={(game) => {
          gameRef.current = game
          game.onFrontChange = (order) => {
            setFrontOrder(order ? { ...order } : null)
            setQueueLength(game.customers.queue.length)
          }
          game.onSale = (summary, total, customer) => {
            window.dispatchEvent(
              new CustomEvent('warung:sale', {
                detail: { summary, total, customer, id: Date.now() },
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
      {started && <OrderTicket order={frontOrder} queueLength={queueLength} />}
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

      {!started && !intro && <StartScreen touch={touch} locked={false} onStart={start} />}
      {intro && <IntroStory onDone={() => setIntro(false)} />}
      {started && <QuestHud />}
      {started && (
        <div className="price-tag pointer-events-none absolute right-3 top-[4.25rem] z-10 rounded-sm px-2.5 py-1 font-mono text-sm font-black">
          {clock}
        </div>
      )}
      {started && !touch && !paused && !locked && !lockPending && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            gameRef.current?.input.clearPending()
            requestLock()
          }}
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/45"
        >
          <span className="spanduk rounded-md px-6 py-3 text-lg font-black italic text-[#f7efd8]">
            Klik untuk lanjut
          </span>
        </button>
      )}
    </div>
  )
}
