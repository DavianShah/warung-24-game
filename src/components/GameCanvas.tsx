import { useEffect, useRef } from 'react'
import { Game } from '../game/Game'
import type { HitInteractable } from '../game/InteractionSystem'

export interface GameStats {
  fps: number
  calls: number
  triangles: number
}

interface Props {
  paused: boolean
  onTarget: (hit: HitInteractable | null) => void
  onInteract: (hit: HitInteractable) => void
  onLockChange: (locked: boolean) => void
  onStats: (stats: GameStats) => void
  onCursorMode: (cursor: boolean) => void
  onClock: (hours: number) => void
  onReady: (game: Game) => void
}

/** Mounts the Three.js game once and keeps it alive across React renders. */
export default function GameCanvas({ paused, onTarget, onInteract, onLockChange, onStats, onCursorMode, onClock, onReady }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameRef = useRef<Game | null>(null)
  const pausedRef = useRef(paused)
  pausedRef.current = paused

  const hooksRef = useRef({ onTarget, onInteract, onLockChange, onStats, onCursorMode, onClock, onReady })
  hooksRef.current = { onTarget, onInteract, onLockChange, onStats, onCursorMode, onClock, onReady }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const game = new Game({
      canvas,
      isPaused: () => pausedRef.current,
      hooks: {
        onTarget: (hit) => hooksRef.current.onTarget(hit),
        onInteract: (hit) => hooksRef.current.onInteract(hit),
        onLockChange: (locked) => hooksRef.current.onLockChange(locked),
        onStats: (stats) => hooksRef.current.onStats(stats),
        onCursorMode: (cursor) => hooksRef.current.onCursorMode(cursor),
        onClock: (hours) => hooksRef.current.onClock(hours),
      },
    })
    gameRef.current = game
    hooksRef.current.onReady(game)
    return () => {
      game.dispose()
      gameRef.current = null
    }
  }, [])

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" />
}
