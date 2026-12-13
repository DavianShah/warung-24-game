/**
 * The shopkeeper's hands: a three-slot inventory (like a hotbar) holding the
 * products being carried to a customer.
 *
 * Slots are distinct from shelf stock and from the customer order: the order
 * is what was asked for, the slots are what the player actually picked up.
 * Picking a unit takes it off the shelf immediately, so carrying goods is a
 * real commitment, and putting it back returns it to the shelf.
 *
 * Each slot holds one product type and stacks up to SLOT_STACK units of it.
 */

import { PRODUCT_MAP } from './products'
import type { OrderLine } from './state'

export interface Slot {
  productId: string
  qty: number
}

export const SLOT_COUNT = 3
export const SLOT_STACK = 3

type Listener = () => void

let slots: (Slot | null)[] = Array.from({ length: SLOT_COUNT }, () => null)
const listeners = new Set<Listener>()

function emit(): void {
  for (const fn of listeners) fn()
}

export function subscribeBasket(fn: Listener): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** Raw slot view, fixed length, null for empty slots. */
export function getSlots(): (Slot | null)[] {
  return slots.map((s) => (s ? { ...s } : null))
}

/** Carried products aggregated per product, for delivery comparison. */
export function getBasket(): OrderLine[] {
  const totals = new Map<string, number>()
  for (const slot of slots) {
    if (!slot) continue
    totals.set(slot.productId, (totals.get(slot.productId) ?? 0) + slot.qty)
  }
  return [...totals].map(([productId, qty]) => ({ productId, qty }))
}

export function basketCount(productId: string): number {
  return slots.reduce((sum, s) => (s && s.productId === productId ? sum + s.qty : sum), 0)
}

export function basketTotal(): number {
  return getBasket().reduce((sum, l) => sum + (PRODUCT_MAP[l.productId]?.price ?? 0) * l.qty, 0)
}

export function carriedUnits(): number {
  return slots.reduce((sum, s) => sum + (s?.qty ?? 0), 0)
}

export function freeSlots(): number {
  return slots.filter((s) => s === null).length
}

/** Whether one more unit of this product fits (stack room or an empty slot). */
export function canCarry(productId: string): boolean {
  return slots.some((s) => s === null || (s.productId === productId && s.qty < SLOT_STACK))
}

/**
 * Take up to `qty` units from the shelves into the slots, filling an existing
 * stack of the same product before using an empty slot.
 * Returns how many units were actually taken.
 */
export function collectProduct(
  productId: string,
  qty: number,
  takeFromShelf: (id: string, n: number) => number,
): number {
  let want = Math.max(0, Math.floor(qty))
  if (want === 0) return 0

  // Check the hands for room before touching the shelf, so a full inventory
  // never quietly eats stock.
  const room = slots.reduce((sum, s) => {
    if (!s) return sum + SLOT_STACK
    return s.productId === productId ? sum + (SLOT_STACK - s.qty) : sum
  }, 0)
  want = Math.min(want, room)
  if (want === 0) return 0

  const taken = takeFromShelf(productId, want)
  if (taken <= 0) return 0

  let remaining = taken
  for (const s of slots) {
    if (remaining === 0) break
    if (!s || s.productId !== productId) continue
    const put = Math.min(SLOT_STACK - s.qty, remaining)
    s.qty += put
    remaining -= put
  }
  for (let i = 0; i < slots.length && remaining > 0; i++) {
    if (slots[i]) continue
    const put = Math.min(SLOT_STACK, remaining)
    slots[i] = { productId, qty: put }
    remaining -= put
  }
  emit()
  return taken
}

/** Put units from one slot back on the shelf. Returns how many went back. */
export function returnSlot(
  index: number,
  qty: number,
  returnFn: (id: string, n: number) => number,
): number {
  const slot = slots[index]
  if (!slot) return 0
  const want = Math.min(slot.qty, Math.max(0, Math.floor(qty)))
  if (want <= 0) return 0
  // Only remove what the shelf actually accepted; the rest stays in hand.
  const back = Math.min(want, Math.max(0, returnFn(slot.productId, want)))
  if (back <= 0) return 0
  if (slot.qty - back === 0) slots[index] = null
  else slot.qty -= back
  emit()
  return back
}

export type DeliveryStatus = 'match' | 'missing' | 'extra'

/**
 * Compare carried products against an order.
 *  - 'match': exactly right, can check out
 *  - 'missing': some products still short
 *  - 'extra': something is carried that was not ordered (or too many)
 */
export function compareDelivery(order: OrderLine[], basketLines: OrderLine[] = getBasket()): {
  status: DeliveryStatus
  missing: OrderLine[]
  extra: OrderLine[]
} {
  const delivered = new Map<string, number>()
  for (const l of basketLines) delivered.set(l.productId, (delivered.get(l.productId) ?? 0) + l.qty)

  const missing: OrderLine[] = []
  const extra: OrderLine[] = []
  for (const line of order) {
    const have = delivered.get(line.productId) ?? 0
    if (have < line.qty) missing.push({ productId: line.productId, qty: line.qty - have })
    else if (have > line.qty) extra.push({ productId: line.productId, qty: have - line.qty })
    delivered.delete(line.productId)
  }
  for (const [productId, qty] of delivered) extra.push({ productId, qty })

  const status: DeliveryStatus = extra.length > 0 ? 'extra' : missing.length > 0 ? 'missing' : 'match'
  return { status, missing, extra }
}

/** Empty the slots after a successful checkout. */
export function clearBasket(): void {
  slots = Array.from({ length: SLOT_COUNT }, () => null)
  emit()
}

/** Hand every carried unit back to the shelves (order cancelled). */
export function emptyBasketToShelf(returnFn: (id: string, n: number) => number): void {
  slots = slots.map((slot) => {
    if (!slot) return null
    const back = Math.min(slot.qty, Math.max(0, returnFn(slot.productId, slot.qty)))
    return slot.qty - back > 0 ? { productId: slot.productId, qty: slot.qty - back } : null
  })
  emit()
}
