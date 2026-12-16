import { useEffect, useState } from 'react'
import { FIXTURE_MAP } from '../game/fixtures'
import { PRODUCT_MAP, formatRupiah } from '../game/products'
import { getState, putOnShelf, refillShelf, subscribe, takeFromShelf } from '../game/state'
import { unlockedProducts } from '../game/stages'
import {
  basketCount,
  canCarry,
  collectProduct,
  getSlots,
  returnSlot,
  subscribeBasket,
} from '../game/serving'

interface Props {
  fixtureId: string
  onClose: (relock?: boolean) => void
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
      if (e.code === 'Escape') onClose()
      else if ((e.code === 'KeyQ' || e.code === 'KeyE') && !e.repeat) onClose(true)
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
      <div className="pointer-events-auto w-full max-w-sm bon-panel max-h-[92dvh] overflow-y-auto rounded-t-md">
        <div className="flex items-center justify-between border-b-4 border-warung-green bg-warung-green text-[#f7efd8] px-4 py-3">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-[#f5b921]">
              {fixture.kind === 'fridge' ? 'Kulkas' : 'Rak'}
            </div>
            <div className="text-base font-black">{fixture.label}</div>
          </div>
          <button
            onClick={() => onClose(true)}
            className="rounded-sm border-2 border-[#f7efd8]/70 px-2.5 py-1 text-xs font-bold hover:bg-white/15"
          >
            Tutup
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto px-4 py-3">
          <div className="mb-2 flex items-center justify-between text-[11px] uppercase tracking-wider text-[#26221c]/55">
            <span>Produk</span>
            <span>Rak · Dibawa</span>
          </div>
          <ul className="space-y-1.5">
            {fixture.products.filter((pid) => unlockedProducts(state.stage).has(pid)).map((pid) => {
              const product = PRODUCT_MAP[pid]
              if (!product) return null
              const onShelf = shelf[pid] ?? 0
              const carried = basketCount(pid)
              const slotIndex = slots.findIndex((s) => s !== null && s.productId === pid)
              const canBuy = onShelf < fixture.capacity && state.cash >= product.cost
              return (
                <li key={pid} className="rounded-lg border border-[#26221c]/20 bg-white/45 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="flex h-10 w-8 shrink-0 items-center justify-center rounded-[2px] border border-black/30 text-[8px] font-black italic leading-none text-white shadow"
                      style={{ backgroundColor: product.color, transform: 'skewX(-4deg)' }}
                      aria-hidden="true"
                    >
                      {product.brand.split(' ')[0].slice(0, 4)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-black italic text-[#26221c]">
                        {product.name}
                      </div>
                      <div className="truncate text-[11px] text-[#26221c]/55">
                        Jual {formatRupiah(product.price)} · Modal {formatRupiah(product.cost)}
                      </div>
                    </div>
                    <div className="shrink-0 font-mono text-[11px] text-[#26221c]/65">
                      <span className="font-black text-[#9a6a00]">{onShelf}</span>
                      <span className="mx-1 text-[#26221c]/40">·</span>
                      <span className="text-warung-green">{carried}</span>
                    </div>
                  </div>

                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    <button
                      className="rounded-md border border-warung-green bg-warung-green/15 px-2 py-1.5 text-[11px] font-semibold text-warung-green hover:bg-warung-green/30 disabled:opacity-30"
                      disabled={!canBuy}
                      onClick={() => { if (refillShelf(fixtureId, pid, 1) > 0) window.dispatchEvent(new CustomEvent('warung-sfx', { detail: 'cardboard' })) }}
                      title={`Beli 1 dari agen · ${formatRupiah(product.cost)}`}
                    >
                      Isi stok
                    </button>
                    <button
                      className="rounded-md border border-[#9a6a00]/60 bg-warung-amber/25 px-2 py-1.5 text-[11px] font-semibold text-[#7a5200] hover:bg-warung-amber/45 disabled:opacity-30"
                      disabled={onShelf <= 0 || !canCarry(pid)}
                      onClick={() => { collectProduct(pid, 1, takeFromShelf); window.dispatchEvent(new CustomEvent('warung-sfx', { detail: 'packaging' })) }}
                    >
                      Ambil
                    </button>
                    <button
                      className="rounded-md border border-white/15 px-2 py-1.5 text-[11px] text-[#26221c]/85 hover:bg-[#26221c]/10 disabled:opacity-30"
                      disabled={carried <= 0}
                      onClick={() => slotIndex >= 0 && returnSlot(slotIndex, 1, putOnShelf)}
                    >
                      Balikin
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="flex items-center justify-between border-t border-dashed border-[#26221c]/30 px-4 py-2 text-[10px] text-[#26221c]/55">
          <span>Kas</span>
          <span className="font-mono text-xs font-semibold text-warung-green">{formatRupiah(state.cash)}</span>
        </div>
      </div>
    </div>
  )
}
