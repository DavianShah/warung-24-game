/**
 * Customer NPCs: low-poly people who walk in, pick a product, pay at the
 * counter and leave. Deterministic, tiny state machine, no pathfinding:
 * the shop is one open room, so straight-line walking between waypoints is
 * enough and a customer never walks through a fixture because waypoints
 * are chosen in front of them.
 */

import * as THREE from 'three'
import { PRODUCT_MAP } from '../products'
import { FIXTURE_MAP } from '../fixtures'
import { findStockFor, sellProduct } from '../state'

type Phase = 'entering' | 'toShelf' | 'browsing' | 'toCounter' | 'paying' | 'leaving' | 'done'

interface Customer {
  group: THREE.Group
  legs: THREE.Object3D[]
  arms: THREE.Object3D[]
  phase: Phase
  target: THREE.Vector3
  timer: number
  productId: string | null
  fixtureId: string | null
  qty: number
  walkTime: number
  name: string
}

export interface CustomerHooks {
  /** Fired when a customer completes a purchase. */
  onSale: (productId: string, qty: number, total: number, customer: string) => void
  /** Fired when a customer crosses the doorway (bell time). */
  onEnter: () => void
}

const NAMES = ['Pak Hasan', 'Bu Siti', 'Mas Arif', 'Bu Yuli', 'Pak Rohim', 'Dik Fajar', 'Bu Ningsih', 'Pak Toha']

const SHIRT_COLORS = [0x3a6fb4, 0xb44a3a, 0x4f8f6a, 0xd9a441, 0x8a5ab4, 0xd97a8a]
const SKIN = 0xb98a5e
const PANTS = 0x2f3438

/** A simple standing person: head, torso, two arms, two legs. */
function buildPerson(shirtColor: number): { group: THREE.Group; legs: THREE.Object3D[]; arms: THREE.Object3D[] } {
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

  // Peci / cap, the most Indonesian silhouette cue at this size.
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.07, 0.21), new THREE.MeshLambertMaterial({ color: 0x1a1a1a }))
  cap.position.y = 1.5
  group.add(cap)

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

  return { group, legs, arms }
}

export class CustomerSystem {
  private customers: Customer[] = []
  private hooks: CustomerHooks
  private spawnTimer = 4
  private nameIndex = 0
  private scene: THREE.Object3D
  /** Deterministic pseudo-random kept per customer so saves look the same. */
  private rand = (() => {
    let s = 1234567
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0
      return s / 4294967296
    }
  })()

  constructor(scene: THREE.Object3D, hooks: CustomerHooks) {
    this.scene = scene
    this.hooks = hooks
  }

  get activeCount(): number {
    return this.customers.filter((c) => c.phase !== 'done').length
  }

  /** Where the customer at index i heads: the aisle in front of a fixture. */
  private shelfSpot(fixtureId: string): THREE.Vector3 {
    switch (fixtureId) {
      case 'rak-makanan':
        return new THREE.Vector3(-1.5, 0, -0.6)
      case 'rak-sembako':
        return new THREE.Vector3(1.5, 0, -1.7)
      case 'kulkas':
        return new THREE.Vector3(1.35, 0, 1.7)
      case 'etalase':
        return new THREE.Vector3(0.7, 0, 1.35)
      default:
        return new THREE.Vector3(0, 0, 0)
    }
  }

  private spawn(): void {
    const shirt = SHIRT_COLORS[Math.floor(this.rand() * SHIRT_COLORS.length)]
    const person = buildPerson(shirt)
    const name = NAMES[this.nameIndex++ % NAMES.length]
    person.group.position.set((this.rand() - 0.5) * 1.2, 0, 5.8)
    this.scene.add(person.group)
    this.customers.push({
      group: person.group,
      legs: person.legs,
      arms: person.arms,
      phase: 'entering',
      target: new THREE.Vector3(0, 0, 1.6),
      timer: 0,
      productId: null,
      fixtureId: null,
      qty: 1,
      walkTime: 0,
      name,
    })
    this.hooks.onEnter()
  }

  private pickProduct(c: Customer): void {
    // Deterministic demand: customers want anything that is actually on a shelf.
    const candidates = Object.keys(PRODUCT_MAP).filter((pid) => findStockFor(pid) !== null)
    if (candidates.length === 0) {
      c.phase = 'leaving'
      c.target.set(0, 0, 5.5)
      return
    }
    const pid = candidates[Math.floor(this.rand() * candidates.length)]
    const where = findStockFor(pid)
    if (!where) return
    c.productId = pid
    c.fixtureId = where.fixtureId
    c.qty = this.rand() < 0.35 ? 2 : 1
    c.phase = 'toShelf'
    c.target.copy(this.shelfSpot(where.fixtureId))
  }

  update(dt: number): void {
    // Keep the shop small: at most 2 customers at once.
    this.spawnTimer -= dt
    if (this.spawnTimer <= 0 && this.activeCount < 2) {
      this.spawn()
      this.spawnTimer = 9 + this.rand() * 6
    }

    for (const c of this.customers) {
      if (c.phase === 'done') continue
      const pos = c.group.position
      const step = dt * 1.15

      switch (c.phase) {
        case 'entering':
          if (moveToward(pos, c.target, step)) {
            c.phase = 'browsing'
            c.timer = 0
            this.pickProduct(c)
          }
          break
        case 'toShelf':
          if (moveToward(pos, c.target, step)) {
            c.phase = 'browsing'
            c.timer = 1.6 + this.rand() * 1.2
          }
          break
        case 'browsing':
          c.timer -= dt
          if (c.timer <= 0) {
            c.phase = 'toCounter'
            c.target.set(-1.05, 0, 2.55)
          }
          break
        case 'toCounter':
          if (moveToward(pos, c.target, step)) {
            c.phase = 'paying'
            c.timer = 0.5
          }
          break
        case 'paying':
          c.timer -= dt
          if (c.timer <= 0) {
            const pid = c.productId
            const fid = c.fixtureId
            const product = pid ? PRODUCT_MAP[pid] : null
            if (pid && fid && product) {
              // The shelf may have sold out while the customer walked over.
              const sale = sellProduct(fid, pid, c.qty, product.price, c.name)
              if (sale) this.hooks.onSale(pid, sale.qty, sale.total, c.name)
            }
            c.phase = 'leaving'
            c.target.set((this.rand() - 0.5) * 1.0, 0, 6.2)
          }
          break
        case 'leaving':
          if (moveToward(pos, c.target, step)) {
            c.phase = 'done'
            this.scene.remove(c.group)
          }
          break
      }

      // Walk cycle: legs and arms swing while moving, settle when idle.
      const moving = c.phase !== 'browsing' && c.phase !== 'paying'
      if (moving) {
        c.walkTime += dt * 8
        const swing = Math.sin(c.walkTime) * 0.5
        c.legs[0].rotation.x = swing
        c.legs[1].rotation.x = -swing
        c.arms[0].rotation.x = -swing * 0.7
        c.arms[1].rotation.x = swing * 0.7
      } else {
        c.walkTime = 0
        for (const l of c.legs) l.rotation.x *= 0.85
        for (const a of c.arms) a.rotation.x *= 0.85
      }

      // Face the direction of travel.
      const dx = c.target.x - pos.x
      const dz = c.target.z - pos.z
      if (dx * dx + dz * dz > 0.01) c.group.rotation.y = Math.atan2(dx, dz)
    }

    this.customers = this.customers.filter((c) => c.phase !== 'done')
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

/** Fixture whose shelf a customer should visit for a product. */
export function fixtureForProduct(productId: string): string | null {
  for (const f of Object.values(FIXTURE_MAP)) {
    if (f.products.includes(productId)) return f.id
  }
  return null
}
