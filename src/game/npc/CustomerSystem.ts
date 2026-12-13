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
import { totalShelfStock } from '../state'
import { bubbleTexture } from '../world/props'

export interface CustomerActor {
  order: CustomerOrder
  group: THREE.Group
  legs: THREE.Object3D[]
  arms: THREE.Object3D[]
  torso: THREE.Object3D
  head: THREE.Object3D
  target: THREE.Vector3
  walkTime: number
  idleTime: number
  /** Queue slot this customer owns (0 = at the counter). */
  slot: number
  leaving: boolean
  /** Speech bubble above the head, shown while waiting for service. */
  bubble: THREE.Sprite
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

/** Maximum people in the shop at once (queue included). */
export const MAX_CUSTOMERS = 3

/** Seconds a customer waits before giving up, plus per-item extra. */
const BASE_PATIENCE = 90

const NAMES = ['Pak Hasan', 'Bu Siti', 'Mas Arif', 'Bu Yuli', 'Pak Rohim', 'Dik Fajar', 'Bu Ningsih', 'Pak Toha']

const SHIRT_COLORS = [0x3a6fb4, 0xb44a3a, 0x4f8f6a, 0xd9a441, 0x8a5ab4, 0xd97a8a]
const SKIN = 0xb98a5e
const PANTS = 0x2f3438

/** Queue positions, in front of the counter, customer side (z > counter). */
const COUNTER_SPOT = new THREE.Vector3(-0.9, 0, 4.1)
const QUEUE_SPACING = 0.75
const DOOR_SPOT = new THREE.Vector3(0, 0, 4.6)

function buildPerson(shirtColor: number, name: string): {
  group: THREE.Group
  legs: THREE.Object3D[]
  arms: THREE.Object3D[]
  torso: THREE.Object3D
  head: THREE.Object3D
} {
  const group = new THREE.Group()
  const shirt = new THREE.MeshLambertMaterial({ color: shirtColor })
  const skin = new THREE.MeshLambertMaterial({ color: SKIN })
  const pants = new THREE.MeshLambertMaterial({ color: PANTS })

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.2), shirt)
  torso.position.y = 1.05
  group.add(torso)

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.2), skin)
  head.position.y = 1.37
  group.add(head)

  // Headwear by archetype, not one peci for everybody: Bu = hijab drape,
  // Pak = peci, Mas/Dik = cap with a brim. Silhouette reads at PSX res.
  const dark = new THREE.MeshLambertMaterial({ color: 0x1a1a1a })
  if (name.startsWith('Bu')) {
    const hijab = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.34, 0.26),
      new THREE.MeshLambertMaterial({ color: shirtColor }),
    )
    hijab.position.y = 1.34
    group.add(hijab)
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.02), skin)
    face.position.set(0, 1.37, 0.12)
    group.add(face)
  } else if (name.startsWith('Pak')) {
    const peci = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.09, 0.21), dark)
    peci.position.y = 1.52
    group.add(peci)
  } else {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.22), dark)
    cap.position.y = 1.5
    group.add(cap)
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.12), dark)
    brim.position.set(0, 1.47, 0.16)
    group.add(brim)
  }

  const legs: THREE.Object3D[] = []
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(sx * 0.09, 0.84, 0)
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.14), pants)
    leg.position.y = -0.4
    pivot.add(leg)
    group.add(pivot)
    legs.push(pivot)
  }

  const arms: THREE.Object3D[] = []
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.position.set(sx * 0.22, 1.18, 0)
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.6, 0.11), shirt)
    arm.position.y = -0.28
    pivot.add(arm)
    group.add(pivot)
    arms.push(pivot)
  }

  return { group, legs, arms, torso, head }
}

export class CustomerSystem {
  private actors: CustomerActor[] = []
  private hooks: CustomerHooks
  private spawnTimer = 3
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
    const available = PRODUCTS.filter((p) => totalShelfStock(p.id) > 0)
    if (available.length === 0) return { order: [], total: 0 }
    const lineCount = 1 + Math.floor(this.rand() * Math.min(3, available.length))
    const picked = new Map<string, number>()
    for (let i = 0; i < lineCount; i++) {
      const p = available[Math.floor(this.rand() * available.length)]
      const cap = Math.min(2, totalShelfStock(p.id) - (picked.get(p.id) ?? 0))
      if (cap <= 0) continue
      const qty = 1 + Math.floor(this.rand() * cap)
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
    const person = buildPerson(shirt, name)
    person.group.position.copy(DOOR_SPOT)
    this.scene.add(person.group)

    const { order, total } = this.makeOrder()
    // Empty shelves: nobody comes in asking for nothing.
    if (order.length === 0) {
      this.scene.remove(person.group)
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
    bubble.position.set(0.0, 1.85, 0)
    bubble.scale.set(0.7, 0.52, 1)
    person.group.add(bubble)

    this.actors.push({
      order: customerOrder,
      group: person.group,
      legs: person.legs,
      arms: person.arms,
      torso: person.torso,
      head: person.head,
      target: this.slotPosition(slot),
      walkTime: 0,
      idleTime: this.rand() * 10,
      slot,
      leaving: false,
      bubble,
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
    // Order text, one product per line, abbreviated so it fits.
    ctx.fillStyle = '#26221c'
    ctx.font = 'bold 8px monospace'
    ctx.textAlign = 'left'
    // All lines: hiding the third item behind "..." made orders unreadable
    // without opening the counter panel.
    order.order.slice(0, 3).forEach((line, i) => {
      const p = PRODUCT_MAP[line.productId]
      const name = (p?.brand ?? line.productId).split(' ')[0].slice(0, 9)
      ctx.fillText(`${name} x${line.qty}`, 9, 13 + i * 9)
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
    this.spawnTimer -= dt
    if (this.spawnTimer <= 0 && this.activeCount < MAX_CUSTOMERS) {
      this.spawn()
      this.spawnTimer = 14 + this.rand() * 10
    }

    for (const a of this.actors) {
      const pos = a.group.position
      const step = dt * 1.05

      if (!a.leaving) {
        const arrived = moveToward(pos, a.target, step)
        if (arrived) {
          if (a.order.phase === 'ARRIVING') {
            a.order.phase = a.slot === 0 ? 'ORDERING' : 'WAITING'
            this.notifyFront()
          }
          // Face the shopkeeper (toward the counter, -z side).
          a.group.rotation.y = Math.atan2(COUNTER_SPOT.x - pos.x, 3.0 - pos.z)
        }
      } else if (moveToward(pos, a.target, step)) {
        this.scene.remove(a.group)
        this.actors = this.actors.filter((x) => x !== a)
        this.compactQueue()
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

      // Walk cycle while moving; subtle idle sway when standing.
      const moving = pos.distanceToSquared(a.target) > 0.02
      if (moving) {
        a.walkTime += dt * 8
        const swing = Math.sin(a.walkTime) * 0.5
        a.legs[0].rotation.x = swing
        a.legs[1].rotation.x = -swing
        a.arms[0].rotation.x = -swing * 0.7
        a.arms[1].rotation.x = swing * 0.7
      } else {
        a.walkTime = 0
        a.idleTime += dt
        // Breathe: tiny torso bob and head turn, so they never look frozen.
        a.torso.position.y = 1.05 + Math.sin(a.idleTime * 1.8) * 0.008
        a.head.rotation.y = Math.sin(a.idleTime * 0.5) * 0.25
        a.arms[0].rotation.x = Math.sin(a.idleTime * 1.8) * 0.04
        a.arms[1].rotation.x = -Math.sin(a.idleTime * 1.8) * 0.04
        for (const l of a.legs) l.rotation.x *= 0.8
      }
    }
  }

  private startLeaving(a: CustomerActor): void {
    a.leaving = true
    a.target.set(DOOR_SPOT.x, 0, 6.4)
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
