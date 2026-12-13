/**
 * Counter service: ties the queue, the serving basket and the checkout
 * together. This is the only place a transaction can complete, and it does
 * so atomically: the basket must match the order exactly, then stock, cash
 * and the sales log change together inside state.sellOrder().
 */

import type { CustomerOrder } from './state'
import { recordSale } from './state'
import { clearBasket, compareDelivery, getBasket } from './serving'
import type { CustomerSystem } from './npc/CustomerSystem'

export type CheckoutResult =
  | { ok: true; total: number; lines: number }
  | { ok: false; reason: 'no-customer' | 'incomplete' | 'extra' | 'not-ready' | 'stock' }

export class ServiceSystem {
  private customers: CustomerSystem
  private onSale: ((order: CustomerOrder, total: number) => void) | null = null

  constructor(customers: CustomerSystem) {
    this.customers = customers
  }

  setSaleHandler(fn: (order: CustomerOrder, total: number) => void): void {
    this.onSale = fn
  }

  /** The order currently at the counter, if any. */
  currentOrder(): CustomerOrder | null {
    return this.customers.front?.order ?? null
  }

  /** Validation status of the basket against the current order. */
  deliveryStatus() {
    const order = this.currentOrder()
    if (!order) return compareDelivery([], [])
    return compareDelivery(order.order)
  }

  /**
   * Whether the front customer can be paid right now: they must be at the
   * counter (not still walking in) and the carried goods must match the
   * order exactly. This is the single rule behind both the pay button and
   * the checkout itself, so they can never disagree.
   */
  canCheckout(): boolean {
    const order = this.currentOrder()
    if (!order) return false
    if (order.phase === 'ARRIVING' || order.phase === 'WAITING') return false
    return this.deliveryStatus().status === 'match'
  }

  /**
   * Hand the carried goods to the customer and complete the sale.
   * Never updates cash or stock unless the delivery is exactly right.
   */
  checkout(): CheckoutResult {
    const front = this.customers.front
    const order = front?.order
    if (!front || !order) return { ok: false, reason: 'no-customer' }
    if (order.phase === 'ARRIVING' || order.phase === 'WAITING') {
      return { ok: false, reason: 'not-ready' }
    }
    const status = this.deliveryStatus()
    if (status.status === 'missing') return { ok: false, reason: 'incomplete' }
    if (status.status === 'extra') return { ok: false, reason: 'extra' }

    const lines = getBasket()
    const records = recordSale(lines, order.name)
    if (!records) return { ok: false, reason: 'stock' }

    const total = records.reduce((sum, r) => sum + r.total, 0)
    this.customers.setDelivered(front, lines)
    clearBasket()
    this.customers.completeServing(front)
    this.onSale?.(order, total)
    return { ok: true, total, lines: lines.length }
  }
}
