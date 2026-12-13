import { useEffect, useState } from 'react'
import { FIXTURE_MAP } from '../game/fixtures'
import { PRODUCT_MAP, formatRupiah } from '../game/products'
import {
  STORAGE_CAPACITY,
  getState,
  putOnShelf,
  restock,
  setShelfCount,
  subscribe,
  takeFromShelf,
} from '../game/state'
import {
  basketCount,
  collectProduct,
  returnToShelf,
  subscribeBasket,
} from '../game/serving'

interface Props {
  fixtureId: string
  onClose: () => void
}

/**
 * Compact inventory / restock panel for one fixture.
 * Two jobs in one panel, like a real warung shelf: manage shelf stock, and
 * pick up goods for a waiting customer.
 */
export default function InventoryPanel({ fixtureId, onClose }: Props) {
  const [, force] = useState(0)
  const fixture = FIXTURE_MAP[fixtureId]

  useEffect(() => subscribe(() => force((n) => n + 1)), [])
  useEffect(() => subscribeBasket(() => force((n) => n + 1)), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyE') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  if (!fixture) return null
  const state = getState()
  const shelf = state.fixtures[fixtureId] ?? {}

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center p-3 sm:justify-end sm:p-4">
      <div className="pointer-events-auto w-full max-w-sm overflow-hidden rounded-xl border border-white/15 bg-warung-panel/95 shadow-2xl backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-white/10 bg-white/5 px-4 py-3">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-warung-amber/80">
              {fixture.kind === 'fridge' ? 'Kulkas' : 'Rak'}
            </div>
            <div className="text-sm font-semibold text-neutral-100">{fixture.label}</div>
          </div>
          <button
            onClick={onClose}
            className="rounded-md border border-white/15 px-2.5 py-1 text-xs text-neutral-300 hover:bg-white/10"
          >
            Tutup
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto px-4 py-3">
          <div className="mb-2 flex items-center justify-between text-[11px] uppercase tracking-wider text-neutral-500">
            <span>Produk</span>
            <span>Rak · Gudang · Dibawa</span>
          </div>
          <ul className="space-y-1.5">
            {fixture.products.map((pid) => {
              const product = PRODUCT_MAP[pid]
              if (!product) return null
              const onShelf = shelf[pid] ?? 0
              const storage = state.storage[pid] ?? 0
              const carried = basketCount(pid)
              return (
                <li key={pid} className="rounded-lg border border-white/10 bg-black/25 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-neutral-100">
                        {product.name}
                      </div>
                      <div className="truncate text-[11px] text-neutral-500">
                        {product.brand} · {formatRupiah(product.price)}/{product.unit}
                      </div>
                    </div>
                    <div className="shrink-0 font-mono text-[11px] text-neutral-400">
                      <span className="text-warung-amber">{onShelf}</span>
                      <span className="mx-1 text-neutral-600">·</span>
                      {storage}
                      <span className="mx-1 text-neutral-600">·</span>
                      <span className="text-emerald-300">{carried}</span>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      className="h-7 w-7 rounded-md border border-white/15 text-sm text-neutral-200 hover:bg-white/10 disabled:opacity-30"
                      disabled={onShelf <= 0}
                      onClick={() => setShelfCount(fixtureId, pid, onShelf - 1)}
                      aria-label={`Kurangi ${product.name}`}
                    >
                      −
                    </button>
                    <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-warung-amber/80"
                        style={{ width: `${Math.min(100, (onShelf / fixture.capacity) * 100)}%` }}
                      />
                    </div>
                    <button
                      className="h-7 w-7 rounded-md border border-white/15 text-sm text-neutral-200 hover:bg-white/10 disabled:opacity-30"
                      disabled={onShelf >= fixture.capacity || storage <= 0}
                      onClick={() => setShelfCount(fixtureId, pid, onShelf + 1)}
                      aria-label={`Tambah ${product.name}`}
                    >
                      +
                    </button>
                    <button
                      className="ml-1 rounded-md border border-warung-green/60 bg-warung-green/25 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-warung-green/40 disabled:opacity-30"
                      disabled={storage <= 0 || onShelf >= fixture.capacity}
                      onClick={() => restock(fixtureId, pid, 1)}
                    >
                      Isi
                    </button>
                  </div>

                  <div className="mt-1.5 flex items-center gap-1.5">
                    <button
                      className="flex-1 rounded-md border border-warung-amber/50 bg-warung-amber/15 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-warung-amber/30 disabled:opacity-30"
                      disabled={onShelf <= 0}
                      onClick={() => collectProduct(pid, 1, takeFromShelf)}
                    >
                      Ambil 1
                    </button>
                    <button
                      className="flex-1 rounded-md border border-warung-amber/50 bg-warung-amber/15 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-warung-amber/30 disabled:opacity-30"
                      disabled={onShelf < 2}
                      onClick={() => collectProduct(pid, 2, takeFromShelf)}
                    >
                      Ambil 2
                    </button>
                    <button
                      className="rounded-md border border-white/15 px-2 py-1 text-[11px] text-neutral-300 hover:bg-white/10 disabled:opacity-30"
                      disabled={carried <= 0}
                      onClick={() => returnToShelf(pid, 1, putOnShelf)}
                    >
                      Kembali
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="border-t border-white/10 px-4 py-2 text-[10px] text-neutral-500">
          Gudang maks {STORAGE_CAPACITY} per produk · "Ambil" memindahkan barang dari rak ke keranjang
        </div>
      </div>
    </div>
  )
}
