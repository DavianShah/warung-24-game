import { useEffect, useState } from 'react'
import { PRODUCT_MAP, formatRupiah } from '../game/products'
import { getState, subscribe } from '../game/state'

interface Props {
  onClose: () => void
}

/** Counter panel: cash, sales log and a quick read of what is running low. */
export default function CounterPanel({ onClose }: Props) {
  const [, force] = useState(0)

  useEffect(() => subscribe(() => force((n) => n + 1)), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyE') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const state = getState()
  const lowStock = Object.entries(state.fixtures)
    .flatMap(([fid, shelf]) => Object.entries(shelf).map(([pid, n]) => ({ fid, pid, n })))
    .filter((x) => x.n <= 2)
    .slice(0, 5)

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center p-3 sm:justify-end sm:p-4">
      <div className="pointer-events-auto w-full max-w-sm overflow-hidden rounded-xl border border-white/15 bg-warung-panel/95 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 bg-white/5 px-4 py-3">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-warung-amber/80">Kasir</div>
            <div className="text-sm font-semibold text-neutral-100">Meja Kasir</div>
          </div>
          <button
            onClick={onClose}
            className="rounded-md border border-white/15 px-2.5 py-1 text-xs text-neutral-300 hover:bg-white/10"
          >
            Tutup
          </button>
        </div>

        <div className="flex items-baseline justify-between px-4 py-3">
          <span className="text-[11px] uppercase tracking-wider text-neutral-500">Uang di laci</span>
          <span className="font-mono text-lg font-bold text-emerald-300">{formatRupiah(state.cash)}</span>
        </div>

        <div className="border-t border-white/10 px-4 py-3">
          <div className="mb-2 flex items-center justify-between text-[11px] uppercase tracking-wider text-neutral-500">
            <span>Riwayat penjualan</span>
            <span>{state.sales.length}</span>
          </div>
          {state.sales.length === 0 ? (
            <p className="py-3 text-xs text-neutral-500">
              Belum ada pembeli. Stok rak dan biarkan pelanggan masuk.
            </p>
          ) : (
            <ul className="max-h-48 space-y-1 overflow-y-auto">
              {state.sales.map((s) => {
                const p = PRODUCT_MAP[s.productId]
                return (
                  <li
                    key={s.id}
                    className="flex items-center justify-between rounded border border-white/5 bg-black/20 px-2 py-1.5 text-[12px]"
                  >
                    <span className="min-w-0 truncate text-neutral-300">
                      {p?.brand ?? s.productId} ×{s.qty}
                      <span className="ml-1 text-neutral-500">· {s.customer}</span>
                    </span>
                    <span className="ml-2 shrink-0 font-mono text-emerald-300/90">
                      +{formatRupiah(s.total)}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {lowStock.length > 0 && (
          <div className="border-t border-white/10 px-4 py-2 text-[11px] text-amber-300/80">
            Hampir habis: {lowStock.map((x) => PRODUCT_MAP[x.pid]?.name ?? x.pid).join(', ')}
          </div>
        )}

        <div className="border-t border-white/10 px-4 py-2 text-[10px] text-neutral-500">
          Pelanggan membayar di sini · tersimpan otomatis
        </div>
      </div>
    </div>
  )
}
