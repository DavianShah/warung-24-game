import { useEffect, useState } from 'react'
import { FIXTURE_MAP } from '../game/fixtures'
import { PRODUCT_MAP, formatRupiah } from '../game/products'
import { getState, putOnShelf, refillShelf, subscribe, takeFromShelf } from '../game/state'
import {
  SLOT_STACK,
  basketCount,
  canCarry,
  collectProduct,
  getSlots,
  returnSlot,
  subscribeBasket,
} from '../game/serving'

interface Props {
  fixtureId: string
  onClose: () => void
}

/**
 * Shelf panel with exactly three actions per product: buy stock from the
 * agent, take stock to serve a customer, or put carried goods back.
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
  const slots = getSlots()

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
            <span>Rak · Dibawa</span>
          </div>
          <ul className="space-y-1.5">
            {fixture.products.map((pid) => {
              const product = PRODUCT_MAP[pid]
              if (!product) return null
              const onShelf = shelf[pid] ?? 0
              const carried = basketCount(pid)
              const slotIndex = slots.findIndex((s) => s !== null && s.productId === pid)
              const canBuy = onShelf < fixture.capacity && state.cash >= product.cost
              return (
                <li key={pid} className="rounded-lg border border-white/10 bg-black/25 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-neutral-100">
                        {product.name}
                      </div>
                      <div className="truncate text-[11px] text-neutral-500">
                        Jual {formatRupiah(product.price)} · Modal {formatRupiah(product.cost)}
                      </div>
                    </div>
                    <div className="shrink-0 font-mono text-[11px] text-neutral-400">
                      <span className="text-warung-amber">{onShelf}</span>
                      <span className="mx-1 text-neutral-600">·</span>
                      <span className="text-emerald-300">{carried}</span>
                    </div>
                  </div>

                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    <button
                      className="rounded-md border border-warung-green/60 bg-warung-green/25 px-2 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-warung-green/40 disabled:opacity-30"
                      disabled={!canBuy}
                      onClick={() => refillShelf(fixtureId, pid, 1)}
                      title={`Beli 1 dari agen · ${formatRupiah(product.cost)}`}
                    >
                      Isi stok
                    </button>
                    <button
                      className="rounded-md border border-warung-amber/50 bg-warung-amber/15 px-2 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-warung-amber/30 disabled:opacity-30"
                      disabled={onShelf <= 0 || !canCarry(pid)}
                      onClick={() => collectProduct(pid, 1, takeFromShelf)}
                    >
                      Ambil
                    </button>
                    <button
                      className="rounded-md border border-white/15 px-2 py-1.5 text-[11px] text-neutral-300 hover:bg-white/10 disabled:opacity-30"
                      disabled={carried <= 0}
                      onClick={() => slotIndex >= 0 && returnSlot(slotIndex, SLOT_STACK, putOnShelf)}
                    >
                      Balikin
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 text-[10px] text-neutral-500">
          <span>Kas</span>
          <span className="font-mono text-xs font-semibold text-emerald-300">{formatRupiah(state.cash)}</span>
        </div>
      </div>
    </div>
  )
}
