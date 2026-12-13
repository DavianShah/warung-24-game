import { useEffect, useState } from 'react'
import { PRODUCT_MAP } from '../game/products'
import { SLOT_STACK, getSlots, subscribeBasket } from '../game/serving'

/**
 * The carried-goods hotbar: three slots, each holding one product type with
 * a stack count, like a Minecraft inventory row.
 */
export default function Hotbar() {
  const [, force] = useState(0)
  useEffect(() => subscribeBasket(() => force((n) => n + 1)), [])
  const slots = getSlots()

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center">
      <div className="bon-panel flex gap-1.5 rounded-md p-1.5">
        {slots.map((slot, i) => {
          const product = slot ? PRODUCT_MAP[slot.productId] : null
          return (
            <div
              key={i}
              className="relative flex h-12 w-12 items-center justify-center rounded-md border-2 border-[#26221c]/25 bg-white/50"
              aria-label={product ? `${product.name} ×${slot?.qty}` : `Slot ${i + 1} kosong`}
            >
              {product && slot ? (
                <>
                  {/* Packet icon, drawn from the product's own colours. */}
                  <div
                    className="h-7 w-6 rounded-[2px] border border-black/40 shadow-sm"
                    style={{ backgroundColor: product.color }}
                  >
                    <div className="mt-1.5 h-1.5 w-full" style={{ backgroundColor: product.accent }} />
                    <div className="mt-1 h-0.5 w-4/5 bg-black/35" />
                    <div className="mt-0.5 h-0.5 w-3/5 bg-black/25" />
                  </div>
                  <span className="absolute bottom-0.5 right-1 font-mono text-[11px] font-bold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                    {slot.qty}
                  </span>
                  <span className="absolute inset-x-1 top-0.5 truncate text-center text-[7px] font-black uppercase tracking-wide text-[#26221c]/80">
                    {product.brand.split(' ')[0]}
                  </span>
                </>
              ) : (
                <span className="font-mono text-[10px] font-bold text-[#26221c]/30">{i + 1}</span>
              )}
            </div>
          )
        })}
      </div>
      {/* Stack cap hint, only while the hands are full. */}
      {slots.some((s) => s && s.qty >= SLOT_STACK) && (
        <div className="cardboard-tag absolute -top-6 rounded-sm px-1.5 py-0.5 text-[10px] font-bold">slot penuh ({SLOT_STACK}/slot)</div>
      )}
    </div>
  )
}
