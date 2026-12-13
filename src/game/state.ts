/**
 * Game state: inventory, shelf stock, player pose.
 * Plain module with a tiny subscribe/update pattern so React panels can read
 * it without any state library, and Three.js code can write to it.
 */

import { PRODUCTS } from './products'
import { FIXTURES } from './fixtures'

export const SAVE_KEY = 'warung24.save.v1'
const SAVE_VERSION = 1

export type ShelfStock = Record<string, number>

/** One completed sale, shown in the counter's sales log. */
export interface SaleRecord {
  id: number
  productId: string
  qty: number
  total: number
  at: number
  customer: string
}

/** Explicit transaction states for a served customer. */
export type CustomerPhase =
  | 'ARRIVING'
  | 'WAITING'
  | 'ORDERING'
  | 'SERVING'
  | 'READY_FOR_CHECKOUT'
  | 'COMPLETED'
  | 'LEAVING'
  | 'CANCELLED'

/** One line of a customer's order. */
export interface OrderLine {
  productId: string
  qty: number
}

/**
 * A customer being served. Runtime-only (never saved): the order, what has
 * been handed over, and patience live here, while shelf stock and cash live
 * in the persisted state. Delivered products are separate from the order so
 * a mismatch can be detected instead of silently accepted.
 */
export interface CustomerOrder {
  id: number
  name: string
  phase: CustomerPhase
  order: OrderLine[]
  delivered: OrderLine[]
  /** Seconds of patience left before the customer gives up. */
  patience: number
  maxPatience: number
  /** Total value of the order, in rupiah. */
  total: number
  /** What the customer can pay; payment is exact for now. */
  budget: number
}

export interface GameState {
  version: number
  /** Cash on hand, in rupiah */
  cash: number
  /** Stock in the back storage, per product id */
  storage: Record<string, number>
  /** Units on each fixture, per fixture id -> product id -> count */
  fixtures: Record<string, ShelfStock>
  /** Completed transactions, newest first */
  sales: SaleRecord[]
  player: { x: number; z: number; yaw: number; pitch: number }
}

/** Max units a product can hold in storage. */
export const STORAGE_CAPACITY = 60
export const STARTING_CASH = 150000

function defaultState(): GameState {
  const storage: Record<string, number> = {}
  for (const p of PRODUCTS) storage[p.id] = 24

  const fixtures: Record<string, ShelfStock> = {}
  for (const f of FIXTURES) {
    const stock: ShelfStock = {}
    for (const pid of f.products) {
      // Start shelves ~2/3 full: the shop reads as stocked, restocking still matters.
      stock[pid] = Math.floor((f.capacity * 2) / 3)
    }
    fixtures[f.id] = stock
  }

  return {
    version: SAVE_VERSION,
    cash: STARTING_CASH,
    storage,
    fixtures,
    sales: [],
    player: { x: 0, z: 0.6, yaw: 0, pitch: 0 },
  }
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

/** Load from localStorage, tolerating a corrupted or older save. */
function loadState(): GameState {
  const base = defaultState()
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Partial<GameState>
    if (parsed?.version !== SAVE_VERSION) return base
    if (isFiniteNumber(parsed.cash)) base.cash = Math.max(0, Math.floor(parsed.cash))
    if (Array.isArray(parsed.sales)) {
      base.sales = parsed.sales
        .filter((s) => s && typeof s.productId === 'string' && isFiniteNumber(s.total))
        .slice(0, 30)
    }
    if (parsed.storage && typeof parsed.storage === 'object') {
      for (const p of PRODUCTS) {
        const v = parsed.storage[p.id]
        if (isFiniteNumber(v)) {
          base.storage[p.id] = Math.max(0, Math.min(STORAGE_CAPACITY, Math.floor(v)))
        }
      }
    }
    if (parsed.fixtures && typeof parsed.fixtures === 'object') {
      for (const f of FIXTURES) {
        const saved = parsed.fixtures[f.id]
        if (!saved || typeof saved !== 'object') continue
        for (const pid of f.products) {
          const v = saved[pid]
          if (isFiniteNumber(v)) {
            base.fixtures[f.id][pid] = Math.max(0, Math.min(f.capacity, Math.floor(v)))
          }
        }
      }
    }
    const pl = parsed.player
    if (pl && isFiniteNumber(pl.x) && isFiniteNumber(pl.z)) {
      base.player = {
        x: pl.x,
        z: pl.z,
        yaw: isFiniteNumber(pl.yaw) ? pl.yaw : base.player.yaw,
        pitch: isFiniteNumber(pl.pitch) ? pl.pitch : 0,
      }
    }
    return base
  } catch {
    return base
  }
}

let state: GameState = loadState()
const listeners = new Set<() => void>()
let saveTimer: ReturnType<typeof setTimeout> | null = null

export function getState(): GameState {
  return state
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function emit(): void {
  for (const fn of listeners) fn()
}

/** Persist to localStorage (debounced). */
export function saveNow(): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state))
  } catch {
    // Storage can be full or disabled (private mode); the game keeps running.
  }
}

function scheduleSave(): void {
  if (saveTimer !== null) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    saveNow()
  }, 500)
}

/** Apply a mutation to state, notify listeners and schedule a save. */
export function update(mutator: (draft: GameState) => void): void {
  mutator(state)
  emit()
  scheduleSave()
}

export function resetProgress(): void {
  state = defaultState()
  emit()
  saveNow()
}

/** Move units from storage onto a fixture (the "restock" action). */
export function restock(fixtureId: string, productId: string, amount = 1): number {
  let moved = 0
  update((draft) => {
    const shelf = draft.fixtures[fixtureId]
    if (!shelf) return
    const current = shelf[productId] ?? 0
    const fixtureCap = FIXTURES.find((f) => f.id === fixtureId)?.capacity ?? 0
    const room = Math.max(0, fixtureCap - current)
    const available = draft.storage[productId] ?? 0
    moved = Math.max(0, Math.min(amount, room, available))
    shelf[productId] = current + moved
    draft.storage[productId] = available - moved
  })
  return moved
}

/** Set an exact count on a shelf, trading the difference with storage. */
export function setShelfCount(fixtureId: string, productId: string, next: number): void {
  update((draft) => {
    const shelf = draft.fixtures[fixtureId]
    if (!shelf) return
    const current = shelf[productId] ?? 0
    const fixtureCap = FIXTURES.find((f) => f.id === fixtureId)?.capacity ?? 0
    const clamped = Math.max(0, Math.min(fixtureCap, Math.floor(next)))
    const diff = clamped - current
    const storage = draft.storage[productId] ?? 0
    if (diff > 0) {
      const take = Math.min(diff, storage)
      shelf[productId] = current + take
      draft.storage[productId] = storage - take
    } else if (diff < 0) {
      shelf[productId] = clamped
      draft.storage[productId] = Math.min(STORAGE_CAPACITY, storage - diff)
    }
  })
}

let saleId = 1

/**
 * Complete a multi-product sale atomically: validate every line against the
 * shelves first, then apply all changes in one update. If anything is short,
 * nothing changes at all, so a double click can never duplicate a sale or
 * push stock negative. Returns the sale records, or null when it failed.
 */
export function sellOrder(
  lines: { productId: string; qty: number }[],
  customer: string,
): SaleRecord[] | null {
  if (lines.length === 0) return null

  // 1. Validate against the current state without touching it.
  const shelfCopy: Record<string, ShelfStock> = {}
  for (const f of FIXTURES) shelfCopy[f.id] = { ...(state.fixtures[f.id] ?? {}) }
  const records: SaleRecord[] = []
  for (const line of lines) {
    const product = PRODUCTS.find((p) => p.id === line.productId)
    if (!product || line.qty <= 0) return null
    let remaining = line.qty
    for (const f of FIXTURES) {
      const available = shelfCopy[f.id][line.productId] ?? 0
      if (available <= 0) continue
      const take = Math.min(available, remaining)
      shelfCopy[f.id][line.productId] = available - take
      remaining -= take
      if (remaining === 0) break
    }
    if (remaining > 0) return null
    records.push({
      id: saleId++,
      productId: line.productId,
      qty: line.qty,
      total: line.qty * product.price,
      at: Date.now(),
      customer,
    })
  }

  // 2. Apply everything in one update (listeners see one consistent state).
  const total = records.reduce((sum, r) => sum + r.total, 0)
  update((draft) => {
    for (const line of lines) {
      let remaining = line.qty
      for (const f of FIXTURES) {
        const available = draft.fixtures[f.id][line.productId] ?? 0
        if (available <= 0) continue
        const take = Math.min(available, remaining)
        draft.fixtures[f.id][line.productId] = available - take
        remaining -= take
        if (remaining === 0) break
      }
    }
    draft.cash += total
    draft.sales = [...records.slice().reverse(), ...draft.sales].slice(0, 20)
  })
  return records
}

/** Find the first fixture holding at least one unit of a product. */
export function findStockFor(productId: string): { fixtureId: string; count: number } | null {
  for (const f of FIXTURES) {
    const count = state.fixtures[f.id]?.[productId] ?? 0
    if (count > 0) return { fixtureId: f.id, count }
  }
  return null
}

/** Total units of a product across every shelf. */
export function totalShelfStock(productId: string): number {
  let total = 0
  for (const f of FIXTURES) total += state.fixtures[f.id]?.[productId] ?? 0
  return total
}

/**
 * Remove up to n units of a product from the shelves (into the serving
 * basket). Returns how many were actually removed.
 */
export function takeFromShelf(productId: string, n: number): number {
  let taken = 0
  update((draft) => {
    let remaining = Math.max(0, Math.floor(n))
    for (const f of FIXTURES) {
      if (remaining === 0) break
      const available = draft.fixtures[f.id]?.[productId] ?? 0
      if (available <= 0) continue
      const take = Math.min(available, remaining)
      draft.fixtures[f.id][productId] = available - take
      remaining -= take
      taken += take
    }
  })
  return taken
}

/** Put n units of a product back onto a shelf with room (respects capacity). */
export function putOnShelf(productId: string, n: number): void {
  let remaining = Math.max(0, Math.floor(n))
  if (remaining === 0) return
  update((draft) => {
    for (const f of FIXTURES) {
      if (remaining === 0) break
      if (!f.products.includes(productId)) continue
      const current = draft.fixtures[f.id]?.[productId] ?? 0
      const room = f.capacity - current
      if (room <= 0) continue
      const put = Math.min(room, remaining)
      draft.fixtures[f.id][productId] = current + put
      remaining -= put
    }
  })
}
