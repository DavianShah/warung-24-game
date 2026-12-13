import { useEffect, useState } from 'react'
import { PRODUCT_MAP, formatRupiah } from '../game/products'
import type { CustomerOrder } from '../game/state'
import { getBasket, subscribeBasket } from '../game/serving'

interface Props {
  order: CustomerOrder | null
  queueLength: number
}

/**
 * The front customer's order as a kertas bon (receipt ticket), always
 * visible during play so the player never has to open the counter panel
 * just to remember what to fetch. Lines tick red as goods are collected.
 */
export default function OrderTicket({ order, queueLength }: Props) {
  const [, force] = useState(0)
  useEffect(() => subscribeBasket(() => force((n) => n + 1)), [])

  if (!order) return null
  const basket = getBasket()
  const patienceRatio = Math.max(0, Math.min(1, order.patience / order.maxPatience))

  return (
    <div className="pointer-events-none absolute left-3 top-3 z-10 w-44 -rotate-1">
      <div className="bon-panel overflow-hidden rounded-t-sm font-mono"><div className="spanduk-stripes h-1.5" /><div className="px-3 pb-2 pt-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[12px] font-black">{order.name}</span>
          {queueLength > 1 && (
            <span className="shrink-0 text-[9px] font-bold uppercase tracking-wider opacity-60">
              antre {queueLength}
            </span>
          )}
        </div>
        <div className="my-1 border-t border-dashed border-[#26221c]/40" />
        <ul className="space-y-0.5 text-[11px] font-bold leading-tight">
          {order.order.map((line) => {
            const have = basket.find((b) => b.productId === line.productId)?.qty ?? 0
            const done = have >= line.qty
            return (
              <li key={line.productId} className="flex items-baseline justify-between gap-2">
                <span className={done ? 'text-warung-red line-through decoration-2' : ''}>
                  {done ? '✓ ' : '· '}
                  {PRODUCT_MAP[line.productId]?.brand ?? line.productId}
                </span>
                <span className={done ? 'text-warung-red' : 'opacity-60'}>
                  {Math.min(have, line.qty)}/{line.qty}
                </span>
              </li>
            )
          })}
        </ul>
        <div className="my-1 border-t border-dashed border-[#26221c]/40" />
        <div className="flex items-baseline justify-between text-[11px] font-black">
          <span>TOTAL</span>
          <span>{formatRupiah(order.total)}</span>
        </div>
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[#26221c]/15">
          <div
            className={`h-full ${patienceRatio > 0.5 ? 'bg-warung-green' : patienceRatio > 0.25 ? 'bg-warung-amber' : 'bg-warung-red'}`}
            style={{ width: `${patienceRatio * 100}%` }}
          />
        </div>
        </div>
      </div>
      <div className="bon-edge" />
    </div>
  )
}
