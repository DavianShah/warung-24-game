/**
 * Game bootstrap: owns the renderer, scene, camera and loop.
 * Pure Three.js + TS: imports nothing from React.
 */

import * as THREE from 'three'
import { Input } from './input'
import { Player } from './Player'
import { InteractionSystem, type HitInteractable } from './InteractionSystem'
import { buildShop } from './world/Shop'
import { buildEnvironment, PEDESTRIAN_LANES, type Environment } from './world/Environment'
import { CustomerSystem } from './npc/CustomerSystem'
import { ServiceSystem } from './ServiceSystem'
import { AudioSystem } from './audio/AudioSystem'
import { getState, subscribe, update } from './state'
import type { CustomerOrder, ShelfStock } from './state'
import { subscribeBasket, getSlots } from './serving'
import { productPile } from './world/props'
import { PRODUCT_MAP } from './products'
import { DitherPass } from './DitherPass'
import { saveNow } from './state'

export interface Hooks {
  /** Called when the crosshair target changes. */
  onTarget: (hit: HitInteractable | null) => void
  /** Called when the player interacts with something. */
  onInteract: (hit: HitInteractable) => void
  /** Called when the pointer lock state changes. */
  onLockChange: (locked: boolean) => void
  /** Called when a tap interact happens on mobile. */
  onStats: (stats: { fps: number; calls: number; triangles: number }) => void
  /** In-game clock, hours 0..24. */
  onClock?: (hours: number) => void
}

export interface GameOptions {
  canvas: HTMLCanvasElement
  hooks: Hooks
  /** When true, the game is paused (panel open). */
  isPaused: () => boolean
}

const MIN_SCALE = 0.5
const MAX_SCALE = 1.15
/** One in-game hour per this many real seconds (full day = 8 minutes). */
const SECONDS_PER_HOUR = 20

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
  private dither: DitherPass
  private animations: { object: THREE.Object3D; speed: number; kind?: 'spin' | 'cat' }[] = []
  private syncStock: (stock: Record<string, ShelfStock>) => void
  private bell: { mesh: THREE.Object3D; rest: number }
  private bellSwing = 0
  private stepTimer = 0
  private elapsed = 0
  private lastPose = { x: 0, z: 0 }
  private onSfx = (e: Event): void => {
    const kind = (e as CustomEvent<string>).detail
    if (kind === 'packaging') this.audio.packaging()
    else if (kind === 'cardboard') this.audio.cardboard()
    else if (kind === 'coin') this.audio.coin()
  }
  private unsubscribe: () => void
  private unsubscribeBasket: () => void
  private counterTray: THREE.Group
  private trayPile: THREE.Group | null = null
  customers: CustomerSystem
  environment: Environment
  private debugGroup: THREE.Group
  /** In-game time of day, hours. Starts at 09:00. */
  hours = 9
  private shopLights: THREE.Light[] = []
  service: ServiceSystem
  audio: AudioSystem
  /** Latest sale, for the HUD toast. */
  onSale: ((summary: string, total: number, customer: string) => void) | null = null
  /** Front customer's order changed (arrived, served, left). */
  onFrontChange: ((order: CustomerOrder | null) => void) | null = null
  /** A customer cancelled out of impatience. */
  onCustomerCancel: ((order: CustomerOrder) => void) | null = null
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
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.setClearColor(0x87b8d8)

    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 140)
    this.camera.rotation.order = 'YXZ'

    this.scene.background = new THREE.Color(0x1b2340)
    this.scene.fog = new THREE.Fog(0xa8c8dc, 26, 85)

    this.dither = new DitherPass(1, 1)

    const state = getState()
    const shop = buildShop(state.fixtures, state.stage)
    this.scene.add(shop.group)
    this.shopLights = shop.lights
    this.environment = buildEnvironment(this.scene)
    this.animations = shop.animations
    this.syncStock = shop.syncStock
    this.bell = shop.bell
    this.counterTray = shop.counterTray
    // Any state change (restock, sale) redraws the physical products.
    this.unsubscribe = subscribe(() => {
      this.syncStock(getState().fixtures)
    })

    this.input = new Input(canvas)
    this.player = new Player([...shop.colliders, ...this.environment.colliders])
    // F3 debug view: collider boxes (red) + pedestrian/customer paths (green).
    this.debugGroup = new THREE.Group()
    for (const box of [...shop.colliders, ...this.environment.colliders]) {
      this.debugGroup.add(new THREE.Box3Helper(box, 0xff3333))
    }
    for (const lane of PEDESTRIAN_LANES) {
      const pts = lane.map(([x, z]) => new THREE.Vector3(x, 0.06, z))
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0x33ff66 }),
      )
      this.debugGroup.add(line)
      for (const p of pts) {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.07, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0x33ff66 }),
        )
        dot.position.copy(p)
        this.debugGroup.add(dot)
      }
    }
    this.debugGroup.visible = false
    this.scene.add(this.debugGroup)
    this.player.restore(state.player)
    this.interaction = new InteractionSystem(shop.interactables)
    this.customers = new CustomerSystem(this.scene, {
      onEnter: () => { this.ringBell(); this.audio.greeting() },
      onFrontChange: (order) => this.onFrontChange?.(order),
      onCancel: (order) => this.onCustomerCancel?.(order),
    })
    this.service = new ServiceSystem(this.customers)
    this.service.setSaleHandler((order, total) => {
      this.audio.register()
      this.audio.coin()
      const summary = order.order
        .map((l) => `${PRODUCT_MAP[l.productId]?.brand ?? l.productId}${l.qty > 1 ? ` ×${l.qty}` : ''}`)
        .join(', ')
      this.onSale?.(summary, total, order.name)
    })
    // Rebuild the 3D pile on the counter whenever the basket changes, and
    // note that the front customer is now being served.
    this.unsubscribeBasket = subscribeBasket(() => {
      this.customers.markServing()
      this.redrawTray()
    })
    this.audio = new AudioSystem()
    // Panels dispatch 'warung-sfx' so UI actions can make noise.
    window.addEventListener('warung-sfx', this.onSfx)

    canvas.addEventListener('click', this.onCanvasClick)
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

  /** F3 debug view: colliders + NPC paths. */
  setDebugVisible(visible: boolean): void {
    this.debugGroup.visible = visible
  }

  /**
   * Seamless mouse: while pointer-locked, left click interacts exactly
   * like E (crosshair target). While unlocked, a click only re-locks and
   * never interacts, so the locking click cannot reopen a panel.
   */
  private onCanvasClick = (e: MouseEvent): void => {
    if (this.options.isPaused() || this.input.isTouch || e.button !== 0) return
    if (this.input.pointerLocked) {
      this.input.interactPressed = true
    } else {
      this.input.clearPending()
      this.input.requestPointerLock()
    }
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

  /** Rebuild the 3D product pile on the counter from the carried slots. */
  private redrawTray(): void {
    if (!this.counterTray) return
    if (this.trayPile) {
      this.counterTray.remove(this.trayPile)
      this.trayPile.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose()
      })
      this.trayPile = null
    }
    const items = getSlots().flatMap((slot) => {
      const p = slot ? PRODUCT_MAP[slot.productId] : undefined
      return p && slot ? Array.from({ length: slot.qty }, () => ({ color: p.color, accent: p.accent })) : []
    })
    if (items.length === 0) return
    this.trayPile = productPile(items, 5, 0.085)
    this.trayPile.position.y = 0.015
    this.counterTray.add(this.trayPile)
  }

  /** Ring the door bell (a customer entered). */
  ringBell(): void {
    this.bellSwing = 1
    this.audio?.bell()
  }

  setJoystick(x: number, y: number): void {
    this.input.move.x = x
    this.input.move.y = y
  }

  triggerInteract(): void {
    if (this.options.isPaused()) return
    const hit = this.interaction.fromCenter(this.camera)
    if (hit) this.hooks.onInteract(hit)
  }

  resize(): void {
    const w = window.innerWidth
    const h = window.innerHeight
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const bw = Math.max(1, Math.floor(w * this.renderScale))
    const bh = Math.max(1, Math.floor(h * this.renderScale))
    this.renderer.setSize(bw, bh, false)
    this.dither.setSize(bw, bh)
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

    if (this.options.isPaused()) {
      // Panel owns the keyboard; never queue world input behind it.
      this.input.clearPending()
    } else {
      this.player.update(dt, this.input)
      // Footsteps while actually moving.
      const poseNow = this.player.getPose()
      const moved = Math.hypot(poseNow.x - this.lastPose.x, poseNow.z - this.lastPose.z)
      this.lastPose = { x: poseNow.x, z: poseNow.z }
      this.stepTimer -= dt
      if (moved > 0.001 && this.stepTimer <= 0) {
        this.audio.step()
        this.stepTimer = 0.38
      }
      this.customers.update(dt)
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

    // Day/night cycle + living street, even while a panel is open.
    this.hours = (this.hours + dt / SECONDS_PER_HOUR) % 24
    const daylight = this.environment.update(dt, this.hours, this.player.getPose())
    // Interior fluorescents matter most at night; ease them down by day.
    for (const light of this.shopLights) {
      if (light instanceof THREE.PointLight) light.intensity = (light.userData.base ??= light.intensity) * (1.15 - daylight * 0.45)
      else if (light instanceof THREE.HemisphereLight) light.intensity = 0.55 + daylight * 0.5
    }
    this.hooks.onClock?.(this.hours)

    this.player.applyToCamera(this.camera)
    // Cheap world animations (the ceiling fan): rotation only, no allocations.
    this.elapsed = (this.elapsed ?? 0) + dt
    for (const anim of this.animations) {
      if (anim.kind === 'cat') {
        // Breathing + occasional tail flick.
        const body = anim.object.userData.body as THREE.Mesh
        const tail = anim.object.userData.tail as THREE.Object3D
        body.scale.y = 0.55 + Math.sin(this.elapsed * 2.2) * 0.03
        tail.rotation.y = 0.7 + Math.max(0, Math.sin(this.elapsed * 0.9)) ** 8 * Math.sin(this.elapsed * 14) * 0.5
      } else {
        anim.object.rotation.y += anim.speed * dt
      }
    }
    // Door bell: a damped swing after a customer enters.
    if (this.bellSwing > 0) {
      this.bellSwing = Math.max(0, this.bellSwing - dt * 1.6)
      this.bell.mesh.rotation.z = Math.sin(this.bellSwing * 22) * 0.5 * this.bellSwing
    } else {
      this.bell.mesh.rotation.z = 0
    }
    this.dither.render(this.renderer, this.scene, this.camera)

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
    // Flush the last debounced save so closing the tab never loses progress.
    saveNow()
    this.input.exitPointerLock()
    this.input.dispose()
    this.unsubscribe()
    this.unsubscribeBasket()
    this.audio.dispose()
    this.renderer.domElement.removeEventListener('click', this.onCanvasClick)
    document.removeEventListener('pointerlockchange', this.onLockChange)
    document.removeEventListener('visibilitychange', this.onVisibility)
    window.removeEventListener('resize', this.resizeHandler)
    this.dither.dispose()
    this.renderer.dispose()
  }
}
