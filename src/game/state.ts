/**
 * Game state: inventory, shelf stock, player pose.
 * Plain module with a tiny subscribe/update pattern so React panels can read
 * it without any state library, and Three.js code can write to it.
 */

import { PRODUCTS } from './products'
import { FIXTURES } from './fixtures'

export const SAVE_KEY = 'warung24.save.v1'
const SAVE_VERSION = 2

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
  /** Units on each fixture, per fixture id -> product id -> count */
  fixtures: Record<string, ShelfStock>
  /** Completed transactions, newest first */
  sales: SaleRecord[]
  /** Progression stage (0 lapak .. 5 warung impian); v1 saves migrate to 3. */
  stage: number
  day: number
  owned: string[]
  stats: { served: number; earned: number; restocked: number; byProduct: Record<string, number> }
  introSeen: boolean
  questStep: number
  sideQuest: number
  player: { x: number; z: number; yaw: number; pitch: number }
}

export const STARTING_CASH = 50000 // modal awal lapak

function defaultState(): GameState {
  const fixtures: Record<string, ShelfStock> = {}
  for (const f of FIXTURES) {
    const stock: ShelfStock = {}
    for (const pid of f.products) {
      // Starting from zero: only lapak products, a few units in cardboard boxes.
      stock[pid] = ['mie-instan', 'kopi-sachet', 'keripik'].includes(pid) && f.id === 'rak-makanan' ? 6 : 0
    }
    fixtures[f.id] = stock
  }

  return {
    version: SAVE_VERSION,
    cash: STARTING_CASH,
    fixtures,
    sales: [],
    stage: 0,
    day: 1,
    owned: [],
    stats: { served: 0, earned: 0, restocked: 0, byProduct: {} },
    introSeen: false,
    questStep: 0,
    sideQuest: 0,
    player: { x: 0, z: 3.1, yaw: Math.PI, pitch: 0 }, // behind the lapak, facing street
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
    // Migrator: v1 (and any older/unknown) saves keep cash/stock/sales/pose;
    // new v2 fields default. Never silently wipe a player's progress.
    base.stage = isFiniteNumber(parsed.stage) ? Math.max(0, Math.min(5, Math.floor(parsed.stage))) : 3
    if (isFiniteNumber(parsed.day)) base.day = Math.max(1, Math.floor(parsed.day))
    if (Array.isArray(parsed.owned)) base.owned = parsed.owned.filter((o) => typeof o === 'string')
    if (parsed.stats && isFiniteNumber(parsed.stats.served) && isFiniteNumber(parsed.stats.earned)) {
      base.stats.served = Math.max(0, Math.floor(parsed.stats.served))
      base.stats.earned = Math.max(0, Math.floor(parsed.stats.earned))
      if (isFiniteNumber(parsed.stats.restocked)) base.stats.restocked = Math.max(0, Math.floor(parsed.stats.restocked))
      if (parsed.stats.byProduct && typeof parsed.stats.byProduct === 'object') {
        for (const [k, v] of Object.entries(parsed.stats.byProduct)) {
          if (isFiniteNumber(v)) base.stats.byProduct[k] = Math.max(0, Math.floor(v))
        }
      }
    }
    // Existing saves skip the intro; only brand-new players see the story.
    base.introSeen = typeof parsed.introSeen === 'boolean' ? parsed.introSeen : true
    if (isFiniteNumber(parsed.questStep)) base.questStep = Math.max(0, Math.floor(parsed.questStep))
    if (isFiniteNumber(parsed.sideQuest)) base.sideQuest = Math.max(0, Math.floor(parsed.sideQuest))
    if (isFiniteNumber(parsed.cash)) base.cash = Math.max(0, Math.floor(parsed.cash))
    if (Array.isArray(parsed.sales)) {
      base.sales = parsed.sales
        .filter((s) => s && typeof s.productId === 'string' && isFiniteNumber(s.total))
        .slice(0, 30)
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

ensurePlayable() // rescue a soft-locked save on load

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

/**
 * Anti-softlock: empty shelves + cash below the cheapest modal used to mean
 * no customers ever again. The agen lends modal bantuan so play can resume.
 * Returns the grant amount (0 if not needed).
 */
export function ensurePlayable(): number {
  const totalStock = Object.values(state.fixtures).reduce(
    (sum, stock) => sum + Object.values(stock).reduce((a, b) => a + b, 0), 0)
  const cheapest = Math.min(...PRODUCTS.map((p) => p.cost))
  if (totalStock > 0 || state.cash >= cheapest) return 0
  const grant = 50000
  update((draft) => { draft.cash += grant })
  return grant
}

export function exportSave(): string {
  return JSON.stringify(state, null, 2)
}

/** Import a previously exported save. Returns false if the JSON is invalid. */
export function importSave(json: string): boolean {
  try {
    const parsed = JSON.parse(json) as Partial<GameState>
    if (!parsed || typeof parsed !== 'object' || !isFiniteNumber(parsed.cash)) return false
    localStorage.setItem(SAVE_KEY, json)
    state = loadState()
    ensurePlayable()
    emit()
    saveNow()
    return true
  } catch {
    return false
  }
}

export function resetProgress(): void {
  state = defaultState()
  emit()
  saveNow()
}

/**
 * Fill a shelf from the agent, paying the purchase price per unit.
 * All or nothing: if the cash or the shelf room is short, nothing changes.
 * Returns how many units were bought.
 */
export function refillShelf(fixtureId: string, productId: string, amount: number): number {
  const fixture = FIXTURES.find((f) => f.id === fixtureId)
  const product = PRODUCTS.find((p) => p.id === productId)
  if (!fixture || !product) return 0
  const current = state.fixtures[fixtureId]?.[productId] ?? 0
  const room = Math.max(0, fixture.capacity - current)
  const affordable = Math.floor(state.cash / Math.max(1, product.cost))
  const bought = Math.max(0, Math.min(Math.floor(amount), room, affordable))
  if (bought === 0) return 0
  update((draft) => {
    draft.stats.restocked += bought
    draft.fixtures[fixtureId][productId] = current + bought
    draft.cash -= bought * product.cost
  })
  return bought
}

let saleId = 1

/**
 * Record a completed sale and add the money.
 *
 * The goods were already taken off the shelves when the player picked them
 * up (takeFromShelf), so this must NOT remove stock again: doing so failed
 * the sale whenever the shelf was nearly empty, even with a perfect order.
 * Stock is therefore never validated here; the caller validates the carried
 * goods against the order.
 */
export function recordSale(lines: OrderLine[], customer: string): SaleRecord[] | null {
  if (lines.length === 0) return null
  const records: SaleRecord[] = []
  for (const line of lines) {
    const product = PRODUCTS.find((p) => p.id === line.productId)
    if (!product || line.qty <= 0) return null
    records.push({
      id: saleId++,
      productId: line.productId,
      qty: line.qty,
      total: line.qty * product.price,
      at: Date.now(),
      customer,
    })
  }

  const total = records.reduce((sum, r) => sum + r.total, 0)
  update((draft) => {
    draft.cash += total
    draft.stats.served += 1
    draft.stats.earned += total
    for (const l of lines) draft.stats.byProduct[l.productId] = (draft.stats.byProduct[l.productId] ?? 0) + l.qty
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

/**
 * Put n units of a product back onto a shelf with room (respects capacity).
 * Returns how many actually fit. Callers must keep any remainder: units
 * that do not fit used to vanish silently when the shelf had been refilled
 * while the player was carrying them.
 */
export function putOnShelf(productId: string, n: number): number {
  let remaining = Math.max(0, Math.floor(n))
  if (remaining === 0) return 0
  const wanted = remaining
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
  return wanted - remaining
}
