import { useEffect, useRef, useState } from 'react'

interface Props {
  onMove: (x: number, y: number) => void
  onLook: (dx: number, dy: number) => void
  onInteract: () => void
}

const STICK_RADIUS = 48

/**
 * Mobile controls: left joystick, right-half look drag, tap to interact.
 * No Pointer Lock API involved.
 */
export default function TouchControls({ onMove, onLook, onInteract }: Props) {
  const stickRef = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const stickTouch = useRef<number | null>(null)
  const lookTouch = useRef<{ id: number; x: number; y: number; moved: number } | null>(null)

  useEffect(() => {
    return () => {
      onMove(0, 0)
    }
  }, [onMove])

  const handleStickStart = (e: React.PointerEvent) => {
    if (stickTouch.current !== null) return
    stickTouch.current = e.pointerId
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }

  const handleStickMove = (e: React.PointerEvent) => {
    if (stickTouch.current !== e.pointerId || !stickRef.current) return
    const rect = stickRef.current.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    let dx = e.clientX - cx
    let dy = e.clientY - cy
    const len = Math.hypot(dx, dy)
    if (len > STICK_RADIUS) {
      dx = (dx / len) * STICK_RADIUS
      dy = (dy / len) * STICK_RADIUS
    }
    setKnob({ x: dx, y: dy })
    onMove(dx / STICK_RADIUS, -dy / STICK_RADIUS)
  }

  const handleStickEnd = (e: React.PointerEvent) => {
    if (stickTouch.current !== e.pointerId) return
    stickTouch.current = null
    setKnob({ x: 0, y: 0 })
    onMove(0, 0)
  }

  const handleLookStart = (e: React.PointerEvent) => {
    if (lookTouch.current !== null) return
    lookTouch.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const handleLookMove = (e: React.PointerEvent) => {
    const t = lookTouch.current
    if (!t || t.id !== e.pointerId) return
    const dx = e.clientX - t.x
    const dy = e.clientY - t.y
    t.x = e.clientX
    t.y = e.clientY
    t.moved += Math.abs(dx) + Math.abs(dy)
    onLook(dx, dy)
  }

  const handleLookEnd = (e: React.PointerEvent) => {
    const t = lookTouch.current
    if (!t || t.id !== e.pointerId) return
    // A tap (little movement) means interact.
    if (t.moved < 8) onInteract()
    lookTouch.current = null
  }

  return (
    <div className="pointer-events-none absolute inset-0 select-none">
      {/* Look / interact area: right 55% */}
      <div
        className="pointer-events-auto absolute inset-y-0 right-0 w-[55%] touch-none"
        onPointerDown={handleLookStart}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookEnd}
        onPointerCancel={handleLookEnd}
      />

      {/* Joystick */}
      <div
        ref={stickRef}
        className="pointer-events-auto absolute bottom-6 left-6 h-32 w-32 touch-none rounded-full border-2 border-[#f7efd8]/40 bg-[#14352a]/45"
        onPointerDown={handleStickStart}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickEnd}
        onPointerCancel={handleStickEnd}
      >
        <div
          className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full border-2 border-[#f7efd8]/60 bg-[#f7efd8]/35"
          style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
        />
      </div>

      {/* Interact button: square, a key you press, not a pill */}
      <button
        className="pointer-events-auto absolute bottom-8 right-6 h-16 w-20 touch-none rounded-md border-2 border-[#f7efd8]/70 bg-warung-green text-sm font-black text-[#f7efd8] shadow-lg active:brightness-125"
        onPointerDown={(e) => {
          e.stopPropagation()
          onInteract()
        }}
      >
        AMBIL
      </button>
    </div>
  )
}
