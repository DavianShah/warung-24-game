/**
 * Customers in a traditional warung: they queue in front of the cashier
 * counter and wait to be served. They never walk to shelves, never pick up
 * products and never pay on their own: the shopkeeper (the player) fetches
 * the goods and completes the checkout.
 *
 * Movement is straight-line between fixed waypoints (door -> queue slot),
 * which is enough for one open room and keeps customers out of fixtures.
 */

import * as THREE from 'three'
import { PRODUCT_MAP, PRODUCTS } from '../products'
import type { CustomerOrder, OrderLine } from '../state'
import { ensurePlayable, getState, totalShelfStock } from '../state'
import { unlockedProducts } from '../stages'
import { bubbleTexture } from '../world/props'
import { clothingTexture, faceTexture } from '../world/textures'
import {
  buildRiggedPerson,
  onCharactersReady,
  pickCharacter,
  preloadCharacters,
  releaseCharacter,
} from './characterModels'

export interface CustomerActor {
  order: CustomerOrder
  group: THREE.Group
  legs: THREE.Object3D[]
  arms: THREE.Object3D[]
  torso: THREE.Object3D
  head: THREE.Object3D
  /** Daster skirt / sarung pivot that sways with the walk cycle. */
  garment: THREE.Object3D | null
  target: THREE.Vector3
  /** Waypoints along the pedestrian lane, then to the etalase. */
  path: THREE.Vector3[]
  walkTime: number
  idleTime: number
  /** Personal walking speed, m/s. */
  speed: number
  /** Queue slot this customer owns (0 = at the counter). */
  slot: number
  leaving: boolean
  /** Speech bubble above the head, shown while waiting for service. */
  bubble: THREE.Sprite
  person: PersonHandle
  bubbleTexture: THREE.CanvasTexture
}

export interface CustomerHooks {
  /** A new customer appeared at the door. */
  onEnter: () => void
  /** A customer reached the front and is waiting to be served. */
  onFrontChange: (front: CustomerOrder | null) => void
  /** A customer gave up and left. */
  onCancel: (order: CustomerOrder) => void
}

/** One customer at a time: a real warung serves whoever is at the counter,
 * then the next person wanders in a little later. A permanent 3-person queue
 * read as crowded and fake in playtest screenshots. */
export const MAX_CUSTOMERS = 1
/** Random quiet gap between customers, seconds. */
const GAP_MIN = 7
const GAP_MAX = 22

/** Seconds a customer waits before giving up, plus per-item extra. */
const BASE_PATIENCE = 90

const NAMES = ['Pak Hasan', 'Bu Siti', 'Mas Arif', 'Bu Yuli', 'Pak Rohim', 'Dik Fajar', 'Bu Ningsih', 'Pak Toha']

const SHIRT_COLORS = [0x3a6fb4, 0xb44a3a, 0x4f8f6a, 0xd9a441, 0x8a5ab4, 0xd97a8a]

/** Queue positions OUTSIDE the etalase row, ordering across the glass. */
const COUNTER_SPOT = new THREE.Vector3(-0.45, 0, 4.85)
const QUEUE_SPACING = 0.8
const DOOR_SPOT = new THREE.Vector3(-0.45, 0, 6.95) // on the pedestrian lane

const SKIN_TONES = ['#c98e64', '#b57a4e', '#a06a42', '#d29c72']
const HIJAB_COLORS = ['#7a4a8a', '#2e7f86', '#c95a7a', '#3a6fb4', '#8a6a2e']
const DASTER_COLORS: [string, string][] = [
  ['#7a3a5e', '#f2b8c6'], ['#2e6b5e', '#f7d34a'], ['#8a4a2e', '#f2d8a8'], ['#3a4a8a', '#a8c8f2'],
]
const SARUNG_COLORS: [string, string][] = [
  ['#2e5e4a', '#173a2c'], ['#5e2e3a', '#381a22'], ['#2e3a6b', '#1a2244'], ['#6b4a1f', '#45300f'],
]

function hex(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`
}

/**
 * A daily Indonesian person, procedural but proportioned and dressed from
 * real life: ibu in hijab + daster with a tote bag, bapak in peci + baju
 * koko/batik + sarung plaid, mas in tee/hoodie + jeans + cap, dik in school
 * uniform. Painted face texture, skin-tone variation, sandals. No external
 * 3D asset: licensing and mobile weight ruled that out, so the realism
 * comes from proportion, cloth patterns and faces.
 */
function buildPrimitivePerson(shirtColor: number, name: string, seed = 0): {
  group: THREE.Group
  legs: THREE.Object3D[]
  arms: THREE.Object3D[]
  torso: THREE.Object3D
  head: THREE.Object3D
  garment: THREE.Object3D | null
} {
  let garment: THREE.Object3D | null = null
  const group = new THREE.Group()
  const kind = name.startsWith('Bu') ? 'ibu' : name.startsWith('Pak') ? 'bapak' : name.startsWith('Dik') ? 'dik' : 'mas'
  const skinTone = SKIN_TONES[Math.abs(seed + name.length) % SKIN_TONES.length]
  const skin = new THREE.MeshLambertMaterial({ color: new THREE.Color(skinTone) })
  const faceVariant = kind === 'bapak' ? 2 : kind === 'ibu' ? 0 : 1

  // Torso cloth by archetype.
  let torsoMat: THREE.Material
  if (kind === 'ibu') {
    const [base, accent] = DASTER_COLORS[Math.abs(seed) % DASTER_COLORS.length]
    torsoMat = new THREE.MeshLambertMaterial({ map: clothingTexture('daster', base, accent) })
  } else if (kind === 'bapak') {
    torsoMat = new THREE.MeshLambertMaterial({
      map: clothingTexture(seed % 2 ? 'batik' : 'plain', seed % 2 ? '#6b4a2e' : '#e8e2d2', '#d9b23a'),
    })
  } else if (kind === 'dik') {
    torsoMat = new THREE.MeshLambertMaterial({ map: clothingTexture('plain', '#f2f2ee', '#cccccc') })
  } else {
    torsoMat = new THREE.MeshLambertMaterial({ map: clothingTexture('plain', hex(shirtColor), '#ffffff') })
  }

  // Torso: tapered cylinder reads as shoulders-to-waist, not a crate.
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.185, 0.56, 10), torsoMat)
  torso.scale.z = 0.72
  torso.position.y = 1.08
  group.add(torso)
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), torsoMat)
  shoulders.scale.set(1.15, 0.55, 0.75)
  shoulders.position.y = 1.34
  group.add(shoulders)

  // Neck + head with painted face on the front.
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.09, 8), skin)
  neck.position.y = 1.42
  group.add(neck)
  const headGroup = new THREE.Group()
  headGroup.position.y = 1.56
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), skin)
  head.scale.set(0.92, 1.08, 0.98)
  headGroup.add(head)
  // Face painted on a spherical patch hugging the head, not a flat plane:
  // the plane read as a mask from any angle but dead-on. The texture draws
  // the nose, so no cone nose. Headwear bottoms (peci/caps y>=0.07, hijab
  // opening) sit above the eye line of this patch.
  const face = new THREE.Mesh(
    new THREE.SphereGeometry(0.1162, 16, 12, Math.PI / 2 - 0.8, 1.6, Math.PI / 2 - 0.85, 1.7),
    new THREE.MeshLambertMaterial({ map: faceTexture(skinTone, faceVariant), transparent: true, alphaTest: 0.4 }),
  )
  face.position.set(0, 0, 0)
  face.scale.set(0.92, 1.08, 0.98)
  headGroup.add(face)
  group.add(headGroup)

  const dark = new THREE.MeshLambertMaterial({ color: 0x1c1712 })
  if (kind === 'ibu') {
    // Hijab: cap over the head plus a drape to the shoulders, face open.
    const hijabMat = new THREE.MeshLambertMaterial({
      color: new THREE.Color(HIJAB_COLORS[Math.abs(seed + 1) % HIJAB_COLORS.length]),
    })
    // Partial sphere/cylinder leaving the face open: a full cap sphere sat
    // in FRONT of the face plane and swallowed it (playtest screenshot).
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 14, 12, Math.PI / 2 + 0.72, Math.PI * 2 - 1.44, 0, Math.PI * 0.92),
      hijabMat,
    )
    cap.scale.set(0.98, 1.12, 1.04)
    cap.position.set(0, 0.012, -0.012)
    headGroup.add(cap)
    const drape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.215, 0.36, 12, 1, true, 0.78, Math.PI * 2 - 1.56),
      new THREE.MeshLambertMaterial({ color: hijabMat.color, side: THREE.DoubleSide }),
    )
    drape.position.set(0, -0.2, -0.015)
    headGroup.add(drape)
    // Long daster skirt to the ankles.
    const skirtPivot = new THREE.Group()
    skirtPivot.position.y = 0.84
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.245, 0.7, 10), torsoMat)
    skirt.position.y = -0.35
    skirtPivot.add(skirt)
    group.add(skirtPivot)
    garment = skirtPivot
    // Tote / plastic shopping bag in one hand.
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.26, 0.08),
      new THREE.MeshLambertMaterial({ color: 0xe8e2d2 }),
    )
    bag.position.set(0.3, 0.62, 0.05)
    group.add(bag)
  } else if (kind === 'bapak') {
    const peci = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.09, 12), dark)
    peci.position.y = 0.115
    headGroup.add(peci)
    // Sarung plaid wrapped over the legs.
    const [base, accent] = SARUNG_COLORS[Math.abs(seed) % SARUNG_COLORS.length]
    const sarungPivot = new THREE.Group()
    sarungPivot.position.y = 0.84
    const sarung = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.17, 0.6, 10),
      new THREE.MeshLambertMaterial({ map: clothingTexture('sarung', base, accent) }),
    )
    sarung.position.y = -0.3
    sarungPivot.add(sarung)
    group.add(sarungPivot)
    garment = sarungPivot
  } else if (kind === 'dik') {
    // School cap + red tie stripe.
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.06, 12),
      new THREE.MeshLambertMaterial({ color: 0xb52e22 }))
    cap.position.y = 0.105
    headGroup.add(cap)
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.015, 0.1),
      new THREE.MeshLambertMaterial({ color: 0xb52e22 }))
    brim.position.set(0, 0.08, 0.14)
    headGroup.add(brim)
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.3, 0.012),
      new THREE.MeshLambertMaterial({ color: 0xb52e22 }))
    tie.position.set(0, 1.18, 0.135)
    group.add(tie)
    group.scale.setScalar(0.82)
  } else {
    // Mas: hair cap + baseball cap backwards sometimes.
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), dark)
    hair.scale.set(0.95, 0.82, 1)
    hair.position.set(0, 0.045, -0.015)
    headGroup.add(hair)
    if (seed % 2 === 0) {
      const capMat = new THREE.MeshLambertMaterial({ color: shirtColor })
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.124, 0.06, 12), capMat)
      cap.position.y = 0.1
      headGroup.add(cap)
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.015, 0.11), capMat)
      brim.position.set(0, 0.075, 0.145)
      headGroup.add(brim)
    }
  }

  // Legs with trousers/shorts, skin ankles and sandals (sendal jepit).
  const legMat = new THREE.MeshLambertMaterial({
    color: kind === 'dik' ? 0xb52e22 : kind === 'mas' ? 0x33455e : 0x3a3f45,
  })
  const legs: THREE.Object3D[] = []
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(sx * 0.085, 0.82, 0)
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.72, 8),
      kind === 'ibu' || kind === 'bapak' ? skin : legMat)
    leg.position.y = -0.38
    pivot.add(leg)
    const sandal = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.025, 0.22),
      new THREE.MeshLambertMaterial({ color: sx > 0 ? 0x2e7fc2 : 0x2e7fc2 }))
    sandal.position.set(0, -0.795, 0.045)
    pivot.add(sandal)
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.035, 0.17), skin)
    foot.position.set(0, -0.765, 0.035)
    pivot.add(foot)
    group.add(pivot)
    legs.push(pivot)
  }

  // Arms: sleeve upper arm, skin forearm + hand.
  const arms: THREE.Object3D[] = []
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(sx * 0.2, 1.3, 0)
    pivot.rotation.z = sx * 0.1
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.3, 8), torsoMat)
    upper.position.y = -0.15
    pivot.add(upper)
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.033, 0.28, 8), skin)
    fore.position.y = -0.43
    pivot.add(fore)
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), skin)
    hand.scale.set(0.8, 1.15, 0.9)
    hand.position.y = -0.6
    pivot.add(hand)
    group.add(pivot)
    arms.push(pivot)
  }

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true
  })
  return { group, legs, arms, torso, head: headGroup, garment }
}

export interface PersonHandle {
  group: THREE.Group
  legs: THREE.Object3D[]
  arms: THREE.Object3D[]
  torso: THREE.Object3D
  head: THREE.Object3D
  garment: THREE.Object3D | null
  /** Advance idle/walk animation. Rigged model swaps in once loaded. */
  update: (dt: number, moving: boolean) => void
  dispose: () => void
}

/**
 * A person: rigged CC0 glTF character (10 Indonesian configs, never two
 * identical on screen) with the procedural person as instant fallback
 * while models load or if loading fails.
 */
export function buildPerson(shirtColor: number, name: string, seed = 0, seated = false): PersonHandle {
  const primitive = buildPrimitivePerson(shirtColor, name, seed)
  const cfg = pickCharacter(name, seed)
  const group = new THREE.Group()
  group.add(primitive.group)
  let rigged: ReturnType<typeof buildRiggedPerson> = null
  const swap = (): void => {
    if (rigged) return
    rigged = buildRiggedPerson(cfg, seated)
    if (rigged) {
      group.remove(primitive.group)
      group.add(rigged.group)
    }
  }
  void preloadCharacters().then(swap)
  onCharactersReady(swap)
  return {
    group,
    legs: primitive.legs,
    arms: primitive.arms,
    torso: primitive.torso,
    head: primitive.head,
    garment: primitive.garment,
    update: (dt, moving) => rigged?.update(dt, moving),
    dispose: () => releaseCharacter(cfg),
  }
}

export class CustomerSystem {
  private actors: CustomerActor[] = []
  private hooks: CustomerHooks
  private spawnTimer = 5
  private nameIndex = 0
  private orderId = 1
  private scene: THREE.Object3D
  private rand = (() => {
    // Seeded per session: a fixed seed made every visit replay the same
    // customers in the same order with the same orders.
    let s = (Date.now() % 2147483647) || 987654321
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0
      return s / 4294967296
    }
  })()

  constructor(scene: THREE.Object3D, hooks: CustomerHooks) {
    this.scene = scene
    this.hooks = hooks
    // First customer arrives after a short random wait, not instantly.
    this.spawnTimer = 3 + this.rand() * 6
  }

  private scheduleNext(): void {
    this.spawnTimer = GAP_MIN + this.rand() * (GAP_MAX - GAP_MIN)
  }

  /** The customer currently at the front of the queue, if any. */
  get front(): CustomerActor | null {
    return this.actors.find((a) => a.slot === 0 && !a.leaving) ?? null
  }

  get queue(): CustomerActor[] {
    return this.actors.filter((a) => !a.leaving).sort((a, b) => a.slot - b.slot)
  }

  get activeCount(): number {
    return this.actors.filter((a) => !a.leaving).length
  }

  /** Generate a small, plausible order from products that are on the shelves. */
  private makeOrder(): { order: OrderLine[]; total: number } {
    // Never ask for more than the shop can actually supply, or the order
    // would be impossible and the customer would cancel through no fault
    // of the player.
    const unlocked = unlockedProducts(getState().stage)
    const available = PRODUCTS.filter((p) => unlocked.has(p.id) && totalShelfStock(p.id) > 0)
    if (available.length === 0) return { order: [], total: 0 }
    // Order size scales with stage (pacing retune): bigger shop, bigger
    // belanjaan. Stage 0 avg ~5 items/customer so Gerobak lands ~30
    // customers instead of ~55; costs unchanged.
    const stage = getState().stage
    const maxLines = Math.min(3, available.length)
    const minLines = stage === 0 ? Math.min(2, maxLines) : maxLines
    const lineCount = minLines + Math.floor(this.rand() * (maxLines - minLines + 1))
    const maxQty = 3 // basket stack cap
    const picked = new Map<string, number>()
    for (let i = 0; i < lineCount; i++) {
      const p = available[Math.floor(this.rand() * available.length)]
      const cap = Math.min(maxQty, totalShelfStock(p.id) - (picked.get(p.id) ?? 0))
      if (cap <= 0) continue
      const qty = Math.min(cap, 2 + Math.floor(this.rand() * 2)) // 2-3 per line
      picked.set(p.id, (picked.get(p.id) ?? 0) + qty)
    }
    if (picked.size === 0) return { order: [], total: 0 }
    const order: OrderLine[] = [...picked].map(([productId, qty]) => ({ productId, qty }))
    const total = order.reduce((sum, l) => sum + (PRODUCT_MAP[l.productId]?.price ?? 0) * l.qty, 0)
    return { order, total }
  }

  private spawn(): void {
    if (this.activeCount >= MAX_CUSTOMERS) return
    // Append behind everyone still queued. Taking the smallest free slot let
    // a newcomer jump to slot 0 while the front customer was leaving.
    const queued = this.actors.filter((a) => !a.leaving)
    const slot = queued.length === 0 ? 0 : Math.max(...queued.map((a) => a.slot)) + 1
    const shirt = SHIRT_COLORS[Math.floor(this.rand() * SHIRT_COLORS.length)]
    const name = NAMES[this.nameIndex % NAMES.length]
    const person = buildPerson(shirt, name, this.nameIndex)
    person.group.position.set((this.rand() - 0.5) * 11, 0, DOOR_SPOT.z)
    this.scene.add(person.group)

    const { order, total } = this.makeOrder()
    // Empty shelves: nobody comes in asking for nothing.
    if (order.length === 0) {
      this.scene.remove(person.group)
      ensurePlayable() // agen modal bantuan if soft-locked; player restocks
      return
    }
    const maxPatience = BASE_PATIENCE + order.reduce((s, l) => s + l.qty * 8, 0)
    const customerOrder: CustomerOrder = {
      id: this.orderId++,
      name: NAMES[this.nameIndex++ % NAMES.length], // advances past `name` above
      phase: 'ARRIVING',
      order,
      delivered: [],
      patience: maxPatience,
      maxPatience,
      total,
      budget: Math.ceil(total / 5000) * 5000 + 5000,
    }

    // Speech bubble sprite above the head, redrawn when the order changes.
    const tex = bubbleTexture()
    const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }))
    bubble.position.set(0.0, 2.0, 0)
    bubble.scale.set(0.82, 0.615, 1) // bigger: order text was cut off at 0.52 wide
    person.group.add(bubble)

    this.actors.push({
      order: customerOrder,
      group: person.group,
      legs: person.legs,
      arms: person.arms,
      torso: person.torso,
      head: person.head,
      garment: person.garment,
      target: this.slotPosition(slot),
      path: [DOOR_SPOT.clone(), this.slotPosition(slot)],
      walkTime: 0,
      speed: 0.85 + this.rand() * 0.35,
      idleTime: this.rand() * 10,
      slot,
      leaving: false,
      bubble,
      person,
      bubbleTexture: tex,
    })
    this.drawBubble(customerOrder, tex)
    this.hooks.onEnter()
    this.notifyFront()
  }

  /** Paint the customer's order onto their bubble ("2 Indomie, 1 Aqua"). */
  private drawBubble(order: CustomerOrder, tex: THREE.CanvasTexture): void {
    const canvas = tex.image as HTMLCanvasElement
    const ctx = canvas.getContext('2d')!
    const w = canvas.width
    const h = canvas.height
    ctx.clearRect(0, 0, w, h)
    ctx.save()
    ctx.scale(4, 4) // bubble path authored at 64x48 on a 256x192 canvas
    // Bubble body with tail (same shape as bubbleTexture).
    ctx.fillStyle = '#f7f2e4'
    ctx.strokeStyle = '#2a2722'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(8, 4)
    ctx.lineTo(w - 8, 4)
    ctx.quadraticCurveTo(w - 4, 4, w - 4, 8)
    ctx.lineTo(w - 4, 30)
    ctx.quadraticCurveTo(w - 4, 34, w - 8, 34)
    ctx.lineTo(34, 34)
    ctx.lineTo(26, 44)
    ctx.lineTo(26, 34)
    ctx.lineTo(8, 34)
    ctx.quadraticCurveTo(4, 34, 4, 30)
    ctx.lineTo(4, 8)
    ctx.quadraticCurveTo(4, 4, 8, 4)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
    // Order text: big, bold, auto-shrunk so no line is ever cut off.
    ctx.fillStyle = '#26221c'
    ctx.textAlign = 'left'
    // All lines: hiding the third item behind "..." made orders unreadable
    // without opening the counter panel.
    order.order.slice(0, 3).forEach((line, i) => {
      const p = PRODUCT_MAP[line.productId]
      const name = p?.brand ?? line.productId // full brand, same as shelf/packaging
      const text = `${name} x${line.qty}`
      let size = 40
      ctx.font = `900 ${size}px sans-serif`
      while (ctx.measureText(text).width > w - 36 && size > 20) {
        size -= 2
        ctx.font = `900 ${size}px sans-serif`
      }
      ctx.fillText(text, 20, 52 + i * 44)
    })
    tex.needsUpdate = true
  }

  private slotPosition(slot: number): THREE.Vector3 {
    if (slot === 0) return COUNTER_SPOT.clone()
    // Queue runs back toward the door, slightly offset so people are visible.
    return new THREE.Vector3(
      COUNTER_SPOT.x + slot * 0.12,
      0,
      COUNTER_SPOT.z + slot * QUEUE_SPACING,
    )
  }

  /** Tell the UI which order is at the front (and its phase). */
  private notifyFront(): void {
    this.hooks.onFrontChange(this.front?.order ?? null)
  }

  /** Reassign slots after someone leaves, then re-target everyone. */
  private compactQueue(): void {
    const waiting = this.actors.filter((a) => !a.leaving).sort((a, b) => a.slot - b.slot)
    waiting.forEach((a, i) => {
      if (a.slot !== i) {
        a.slot = i
        a.target.copy(this.slotPosition(i))
        if (a.order.phase === 'WAITING' && i === 0) a.order.phase = 'ORDERING'
      }
    })
    this.notifyFront()
  }

  /** Patience of the front customer only ticks down while being served. */
  update(dt: number): void {
    // One by one: the timer only runs while the shop is empty, so a new
    // customer can never arrive while the previous one is still here.
    if (this.actors.length === 0) {
      this.spawnTimer -= dt
      if (this.spawnTimer <= 0) {
        this.spawn()
        if (this.actors.length === 0) this.scheduleNext()
      }
    }

    for (const a of this.actors) {
      const pos = a.group.position
      const step = dt * a.speed

      if (a.path.length > 0) a.target.copy(a.path[0])
      if (!a.leaving) {
        const arrived = moveToward(pos, a.target, step) && a.path.length <= 1
        if (a.path.length > 0 && pos.distanceTo(a.path[0]) < 0.05) a.path.shift()
        if (arrived) {
          if (a.order.phase === 'ARRIVING') {
            a.order.phase = a.slot === 0 ? 'ORDERING' : 'WAITING'
            this.notifyFront()
          }
          // Face the shopkeeper (toward the counter, -z side).
          a.group.rotation.y = Math.atan2(COUNTER_SPOT.x - pos.x, 3.875 - pos.z)
        }
      } else if (this.followPath(a, pos, step)) {
        this.scene.remove(a.group)
        a.person.dispose()
        this.actors = this.actors.filter((x) => x !== a)
        this.compactQueue()
        // Shop is empty now: start the random gap before the next arrival.
        if (this.actors.length === 0) this.scheduleNext()
      }

      // Patience: only the front customer is under pressure.
      if (a.slot === 0 && !a.leaving && (a.order.phase === 'ORDERING' || a.order.phase === 'SERVING' || a.order.phase === 'READY_FOR_CHECKOUT')) {
        a.order.patience = Math.max(0, a.order.patience - dt)
        if (a.order.patience === 0) {
          a.order.phase = 'CANCELLED'
          this.hooks.onCancel(a.order)
          this.startLeaving(a)
        }
      }

      // Only the front customer's order bubble shows; queued bubbles overlap.
      a.bubble.visible = a.slot === 0 && !a.leaving

      // Walk cycle while moving; subtle idle sway when standing.
      const moving = pos.distanceToSquared(a.target) > 0.02
      a.person.update(dt, moving)
      if (moving) {
        // Face where we are walking; arrival code turns them to the counter.
        a.group.rotation.y = Math.atan2(a.target.x - pos.x, a.target.z - pos.z)
        a.walkTime += dt * 8
        const swing = Math.sin(a.walkTime) * 0.5
        // Under a daster/sarung the legs take very short steps and the cloth
        // does not pitch: rotating it with one leg makes the other foot poke
        // through the opposite side. Sway + bob sell the motion instead.
        const legSwing = a.garment ? swing * 0.2 : swing
        a.legs[0].rotation.x = legSwing
        a.legs[1].rotation.x = -legSwing
        a.arms[0].rotation.x = -swing * 0.7
        a.arms[1].rotation.x = swing * 0.7
        a.group.position.y = Math.abs(Math.sin(a.walkTime)) * 0.02
        if (a.garment) {
          a.garment.rotation.x = 0
          a.garment.rotation.z = Math.cos(a.walkTime) * 0.05
        }
      } else {
        a.walkTime = 0
        a.group.position.y = 0
        a.idleTime += dt
        // Breathe: tiny torso bob and head turn, so they never look frozen.
        a.torso.position.y = 1.08 + Math.sin(a.idleTime * 1.8) * 0.008
        a.head.rotation.y = Math.sin(a.idleTime * 0.5) * 0.25
        a.arms[0].rotation.x = Math.sin(a.idleTime * 1.8) * 0.04
        a.arms[1].rotation.x = -Math.sin(a.idleTime * 1.8) * 0.04
        for (const l of a.legs) l.rotation.x *= 0.8
        if (a.garment) {
          a.garment.rotation.x *= 0.8
          a.garment.rotation.z *= 0.8
        }
      }
    }
  }

  /** Move along waypoints; true when the final waypoint is reached. */
  private followPath(a: CustomerActor, pos: THREE.Vector3, step: number): boolean {
    const arrived = moveToward(pos, a.target, step)
    if (arrived && a.path.length > 0) a.path.shift()
    return arrived && a.path.length === 0
  }

  private startLeaving(a: CustomerActor): void {
    a.leaving = true
    a.path = [DOOR_SPOT.clone(), new THREE.Vector3((this.rand() - 0.5) * 11, 0, DOOR_SPOT.z)]
    a.target.copy(a.path[0])
    if (a.order.phase !== 'CANCELLED' && a.order.phase !== 'COMPLETED') {
      a.order.phase = 'LEAVING'
    }
    // Promote the queue now, not when the leaver reaches the door: otherwise
    // front is null for ~2s and a spawn can take slot 0 ahead of the queue.
    this.compactQueue()
  }

  /** Called by the checkout after payment: the customer got their goods. */
  completeServing(a: CustomerActor): void {
    a.order.phase = 'COMPLETED'
    this.startLeaving(a)
    this.notifyFront()
  }

  /** Called when the player hands over goods: updates the delivered list. */
  setDelivered(a: CustomerActor, delivered: OrderLine[]): void {
    a.order.delivered = delivered
    if (a.order.phase === 'ORDERING') a.order.phase = 'SERVING'
    this.notifyFront()
  }

  /**
   * The player started collecting goods for the front customer, so the
   * order moves from ORDERING to SERVING. Without this the checkout gate
   * would reject a fully collected order forever.
   */
  markServing(): void {
    const front = this.front
    if (front && front.order.phase === 'ORDERING') {
      front.order.phase = 'SERVING'
      this.notifyFront()
    }
  }
}

/** Move a position toward a target; returns true when it arrives. */
function moveToward(pos: THREE.Vector3, target: THREE.Vector3, step: number): boolean {
  const dx = target.x - pos.x
  const dz = target.z - pos.z
  const dist = Math.hypot(dx, dz)
  if (dist <= step) {
    pos.x = target.x
    pos.z = target.z
    return true
  }
  pos.x += (dx / dist) * step
  pos.z += (dz / dist) * step
  return false
}
