import { useEffect, useState } from 'react'
import { formatRupiah } from '../game/products'
import { getState, subscribe } from '../game/state'

/** A short "Bu Siti membeli Mie Instan +Rp 3.500" toast after each sale. */
export function SaleToast() {
  const [sale, setSale] = useState<{ id: number; text: string; total: number } | null>(null)

  useEffect(() => {
    const onSale = (e: Event) => {
      const detail = (e as CustomEvent<{ summary: string; total: number; customer: string; id: number }>).detail
      setSale({
        id: detail.id,
        text: `${detail.customer} beli ${detail.summary}`,
        total: detail.total,
      })
    }
    window.addEventListener('warung:sale', onSale)
    return () => window.removeEventListener('warung:sale', onSale)
  }, [])

  useEffect(() => {
    if (!sale) return
    const t = setTimeout(() => setSale(null), 2600)
    return () => clearTimeout(t)
  }, [sale])

  if (!sale) return null
  return (
    <div className="pointer-events-none absolute left-1/2 top-4 z-10 -translate-x-1/2">
      <div
        key={sale.id}
        className="bon-panel flex items-center gap-2 rounded-sm px-3 py-1.5 font-mono text-[12px] font-bold"
      >
        <span>{sale.text}</span>
        <span className="font-mono font-black text-warung-green">+{formatRupiah(sale.total)}</span>
      </div>
    </div>
  )
}

/** Cash readout: chalkboard, top right (bottom corners belong to touch controls). */
export function CashHud() {
  const [, force] = useState(0)
  useEffect(() => subscribe(() => force((n) => n + 1)), [])
  const cash = getState().cash
  return (
    <div className="chalkboard pointer-events-none absolute right-3 top-3 z-10 rounded-md px-2.5 py-1.5">
      <div className="text-[9px] font-bold uppercase tracking-widest text-[#f2f7e8]/60">Kas</div>
      <div className="font-mono text-sm font-black text-[#f2f7e8]">{formatRupiah(cash)}</div>
    </div>
  )
}
