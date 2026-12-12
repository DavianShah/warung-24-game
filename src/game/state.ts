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

export interface GameState {
  version: number
  /** Stock in the back storage, per product id */
  storage: Record<string, number>
  /** Units on each fixture, per fixture id -> product id -> count */
  fixtures: Record<string, ShelfStock>
  player: { x: number; z: number; yaw: number; pitch: number }
}

/** Max units a product can hold in storage. */
export const STORAGE_CAPACITY = 60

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
    storage,
    fixtures,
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
