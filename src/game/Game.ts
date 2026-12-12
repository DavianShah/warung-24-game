/**
 * Game bootstrap: owns the renderer, scene, camera and loop.
 * Pure Three.js + TS: imports nothing from React.
 */

import * as THREE from 'three'
import { Input } from './input'
import { Player } from './Player'
import { InteractionSystem, type HitInteractable } from './InteractionSystem'
import { buildShop } from './world/Shop'
import { getState, update } from './state'

export interface Hooks {
  /** Called when the crosshair target changes. */
  onTarget: (hit: HitInteractable | null) => void
  /** Called when the player interacts with something. */
  onInteract: (hit: HitInteractable) => void
  /** Called when the pointer lock state changes. */
  onLockChange: (locked: boolean) => void
  /** Called when a tap interact happens on mobile. */
  onStats: (stats: { fps: number; calls: number; triangles: number }) => void
}

export interface GameOptions {
  canvas: HTMLCanvasElement
  hooks: Hooks
  /** When true, the game is paused (panel open). */
  isPaused: () => boolean
}

const MIN_SCALE = 0.5
const MAX_SCALE = 1.0

export class Game {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera: THREE.PerspectiveCamera
  input: Input
  player: Player
  interaction: InteractionSystem
  private clock = new THREE.Clock()
  private raf = 0
  private hooks: Hooks
  private options: GameOptions
  private renderScale = MAX_SCALE
  private frameSamples: number[] = []
  private lastTargetId: string | null = null
  private disposed = false
  private statsTimer = 0
  resizeHandler = (): void => this.resize()

  constructor(options: GameOptions) {
    this.options = options
    this.hooks = options.hooks
    const { canvas } = options

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    })
    this.renderer.setPixelRatio(1)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.setClearColor(0x0b0f0c)

    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 40)
    this.camera.rotation.order = 'YXZ'

    this.scene.background = new THREE.Color(0x0b0f0c)
    this.scene.fog = new THREE.Fog(0x0b0f0c, 14, 26)

    const state = getState()
    const shop = buildShop(state.fixtures)
    this.scene.add(shop.group)

    this.input = new Input(canvas)
    this.player = new Player(shop.colliders)
    this.player.restore(state.player)
    this.interaction = new InteractionSystem(shop.interactables)

    canvas.addEventListener('click', this.onCanvasClick)
    canvas.addEventListener('pointerdown', this.onPointerDown)
    document.addEventListener('pointerlockchange', this.onLockChange)
    document.addEventListener('visibilitychange', this.onVisibility)
    window.addEventListener('resize', this.resizeHandler)

    this.resize()
    this.loop()

    // Dev-only handle for debugging from the console (never in production).
    if (import.meta.env.DEV) {
      ;(window as unknown as { __warung?: Game }).__warung = this
    }
  }

  private onCanvasClick = (): void => {
    if (!this.options.isPaused()) this.input.requestPointerLock()
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (!this.input.isTouch || this.options.isPaused()) return
    if (e.pointerType !== 'touch') return
    const rect = this.renderer.domElement.getBoundingClientRect()
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -(((e.clientY - rect.top) / rect.height) * 2 - 1),
    )
    // Tap-to-look on the right half, tap-to-interact on interactables.
    const hit = this.interaction.fromNdc(this.camera, ndc)
    if (hit) this.hooks.onInteract(hit)
  }

  private onLockChange = (): void => {
    this.hooks.onLockChange(this.input.pointerLocked)
  }

  /**
   * Browsers throttle requestAnimationFrame in hidden tabs; skip work while
   * hidden and reset the clock so the first visible frame has a sane delta.
   */
  private onVisibility = (): void => {
    if (document.hidden) {
      cancelAnimationFrame(this.raf)
      this.raf = 0
    } else if (!this.disposed && this.raf === 0) {
      this.clock.getDelta()
      this.loop()
    }
  }

  /** Mobile look: update from the touch controls' drag delta. */
  applyTouchLook(dx: number, dy: number): void {
    this.input.look.x -= dx * 0.005
    this.input.look.y -= dy * 0.005
  }

  setJoystick(x: number, y: number): void {
    this.input.move.x = x
    this.input.move.y = y
  }

  triggerInteract(): void {
    if (this.options.isPaused()) return
    const hit = this.interaction.fromCenter(this.camera)
    if (hit) this.hooks.onInteract(hit)
    else this.input.interactPressed = true
  }

  resize(): void {
    const w = window.innerWidth
    const h = window.innerHeight
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(Math.max(1, Math.floor(w * this.renderScale)), Math.max(1, Math.floor(h * this.renderScale)), false)
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
  }

  private adaptResolution(frameMs: number): void {
    this.frameSamples.push(frameMs)
    if (this.frameSamples.length < 60) return
    const avg = this.frameSamples.reduce((a, b) => a + b, 0) / this.frameSamples.length
    this.frameSamples = []
    let next = this.renderScale
    if (avg > 26 && this.renderScale > MIN_SCALE) next = Math.max(MIN_SCALE, this.renderScale - 0.1)
    else if (avg < 15 && this.renderScale < MAX_SCALE) next = Math.min(MAX_SCALE, this.renderScale + 0.05)
    if (next !== this.renderScale) {
      this.renderScale = next
      this.resize()
    }
  }

  private loop = (): void => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const frameMs = dt * 1000

    if (!this.options.isPaused()) {
      this.player.update(dt, this.input)
      if (this.input.consumeInteract()) {
        const hit = this.interaction.fromCenter(this.camera)
        if (hit) this.hooks.onInteract(hit)
      }
      // Persist player pose occasionally.
      this.statsTimer += dt
      if (this.statsTimer > 5) {
        this.statsTimer = 0
        const pose = this.player.getPose()
        update((draft) => {
          draft.player = pose
        })
      }
    }

    this.player.applyToCamera(this.camera)
    this.renderer.render(this.scene, this.camera)

    // Crosshair target.
    const hit = this.options.isPaused() ? null : this.interaction.fromCenter(this.camera)
    const id = hit?.id ?? null
    if (id !== this.lastTargetId) {
      this.lastTargetId = id
      this.hooks.onTarget(hit)
    }

    this.adaptResolution(frameMs)

    // Stats once a second.
    if (this.statsTimer >= 0 && Math.floor(this.clock.elapsedTime) !== this.lastStatsSecond) {
      this.lastStatsSecond = Math.floor(this.clock.elapsedTime)
      const info = this.renderer.info.render
      this.hooks.onStats({
        fps: Math.round(1 / Math.max(dt, 0.0001)),
        calls: info.calls,
        triangles: info.triangles,
      })
    }
  }
  private lastStatsSecond = -1

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.input.exitPointerLock()
    this.input.dispose()
    this.renderer.domElement.removeEventListener('click', this.onCanvasClick)
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown)
    document.removeEventListener('pointerlockchange', this.onLockChange)
    document.removeEventListener('visibilitychange', this.onVisibility)
    window.removeEventListener('resize', this.resizeHandler)
    this.renderer.dispose()
  }
}
