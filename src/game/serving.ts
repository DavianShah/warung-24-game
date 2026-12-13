/**
 * The shopkeeper's serving basket: what the player has collected from the
 * shelves and not yet handed to the customer.
 *
 * Deliberately separate from shelf stock (the basket is not inventory) and
 * from the customer order (the order is what was asked for, the basket is
 * what the player actually picked). Collection takes units off the shelf
 * immediately, so a basket left on the counter is real stock, not a copy.
 */

import { PRODUCT_MAP } from './products'
import { totalShelfStock } from './state'
import type { OrderLine } from './state'

type Listener = () => void

const basket: Map<string, number> = new Map()
const listeners = new Set<Listener>()

function emit(): void {
  for (const fn of listeners) fn()
}

export function subscribeBasket(fn: Listener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Basket contents as an ordered list. */
export function getBasket(): OrderLine[] {
  return [...basket].map(([productId, qty]) => ({ productId, qty }))
}

export function basketCount(productId: string): number {
  return basket.get(productId) ?? 0
}

export function basketTotal(): number {
  return getBasket().reduce((sum, l) => sum + (PRODUCT_MAP[l.productId]?.price ?? 0) * l.qty, 0)
}

/**
 * Take up to `qty` units of a product from the shelves into the basket.
 * Returns how many were actually taken (limited by shelf stock).
 */
export function collectProduct(productId: string, qty: number, takeFromShelf: (id: string, n: number) => number): number {
  const want = Math.max(0, Math.floor(qty))
  if (want === 0) return 0
  const available = totalShelfStock(productId)
  const take = Math.min(want, available)
  if (take <= 0) return 0
  const taken = takeFromShelf(productId, take)
  if (taken <= 0) return 0
  basket.set(productId, basketCount(productId) + taken)
  emit()
  return taken
}

/** Put basket units back on the shelf (player changed their mind). */
export function returnToShelf(productId: string, qty: number, returnFn: (id: string, n: number) => void): void {
  const have = basketCount(productId)
  const back = Math.min(have, Math.max(0, Math.floor(qty)))
  if (back <= 0) return
  if (have - back === 0) basket.delete(productId)
  else basket.set(productId, have - back)
  returnFn(productId, back)
  emit()
}

/**
 * Compare basket vs order for one customer.
 *  - 'match': exactly right, can check out
 *  - 'missing': some products still short
 *  - 'extra': something is there that was not ordered (or too many)
 */
export type DeliveryStatus = 'match' | 'missing' | 'extra'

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

/** Empty the basket after a successful checkout. */
export function clearBasket(): void {
  basket.clear()
  emit()
}

/** Hand every unit back to the shelves (order cancelled / customer left). */
export function emptyBasketToShelf(returnFn: (id: string, n: number) => void): void {
  for (const [productId, qty] of basket) returnFn(productId, qty)
  basket.clear()
  emit()
}
