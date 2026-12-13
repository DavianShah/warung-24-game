import { useEffect, useState } from 'react'
import { PRODUCT_MAP, formatRupiah } from '../game/products'
import { getState, subscribe } from '../game/state'

/** A short "Bu Siti membeli Mie Instan +Rp 3.500" toast after each sale. */
export function SaleToast() {
  const [sale, setSale] = useState<{ id: number; text: string; total: number } | null>(null)

  useEffect(() => {
    const onSale = (e: Event) => {
      const detail = (e as CustomEvent<{ productId: string; qty: number; total: number; customer: string; id: number }>).detail
      const p = PRODUCT_MAP[detail.productId]
      setSale({
        id: detail.id,
        text: `${detail.customer} beli ${p?.name ?? detail.productId}${detail.qty > 1 ? ` ×${detail.qty}` : ''}`,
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
        className="flex items-center gap-2 rounded-md border border-emerald-400/30 bg-black/70 px-3 py-1.5 text-[12px] text-neutral-200"
      >
        <span>{sale.text}</span>
        <span className="font-mono font-semibold text-emerald-300">+{formatRupiah(sale.total)}</span>
      </div>
    </div>
  )
}

/** Cash readout, bottom left, always visible during play. */
export function CashHud() {
  const [, force] = useState(0)
  useEffect(() => subscribe(() => force((n) => n + 1)), [])
  const cash = getState().cash
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-md border border-white/10 bg-black/55 px-2.5 py-1.5">
      <div className="text-[9px] uppercase tracking-widest text-neutral-500">Kas</div>
      <div className="font-mono text-sm font-bold text-emerald-300">{formatRupiah(cash)}</div>
    </div>
  )
}
