import { useEffect, useState } from 'react'
import { PRODUCT_MAP, formatRupiah } from '../game/products'
import { getState, subscribe } from '../game/state'
import type { CustomerOrder } from '../game/state'
import { basketTotal, getBasket, subscribeBasket, compareDelivery } from '../game/serving'
import type { CheckoutResult } from '../game/ServiceSystem'

interface Props {
  order: CustomerOrder | null
  queueLength: number
  /** Same rule the checkout enforces, so the button never lies. */
  canCheckout: boolean
  onCheckout: () => CheckoutResult
  onClose: () => void
}

/**
 * Counter panel: the customer's order, what the shopkeeper has collected,
 * the match status and the payment action.
 */
export default function CounterPanel({ order, queueLength, canCheckout, onCheckout, onClose }: Props) {
  const [, force] = useState(0)
  const [result, setResult] = useState<CheckoutResult | null>(null)

  useEffect(() => subscribe(() => force((n) => n + 1)), [])
  useEffect(() => subscribeBasket(() => force((n) => n + 1)), [])

  // Only Escape closes the panel here: E is the pay/checkout key at the counter.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose()
      if (e.code === 'KeyE' && order && !e.repeat) {
        setResult(onCheckout())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, onCheckout, order])

  const state = getState()
  const basket = getBasket()
  const comparison = compareDelivery(order?.order ?? [], basket)
  const basketSum = basketTotal()
  const patienceRatio = order ? order.patience / order.maxPatience : 0
  const lowStock = Object.values(state.fixtures)
    .flatMap((shelf) => Object.entries(shelf).map(([pid, n]) => ({ pid, n })))
    .filter((x) => x.n <= 2)
    .slice(0, 4)

  const statusText =
    !order
      ? 'Tidak ada pelanggan'
      : order.phase === 'ARRIVING'
        ? 'Pelanggan masih menuju kasir'
        : comparison.status === 'match'
          ? 'Pesanan lengkap, siap dibayar'
          : comparison.status === 'extra'
            ? 'Ada barang berlebih'
            : 'Masih kurang'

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

        {!order ? (
          <div className="px-4 py-5 text-sm text-neutral-400">
            Belum ada pelanggan di depan kasir. Tunggu sebentar, atau isi rak dulu.
          </div>
        ) : (
          <>
            <div className="border-b border-white/10 px-4 py-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-neutral-100">{order.name}</span>
                <span className="text-[11px] uppercase tracking-wider text-neutral-500">
                  antre {queueLength}
                </span>
              </div>
              <div className="mt-1.5 mb-1 flex items-center justify-between text-[10px] uppercase tracking-wider text-neutral-500">
                <span>Kesabaran</span>
                <span>{Math.max(0, Math.ceil(order.patience))} detik</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full ${
                    patienceRatio > 0.5
                      ? 'bg-emerald-400/80'
                      : patienceRatio > 0.25
                        ? 'bg-amber-400/80'
                        : 'bg-red-500/80'
                  }`}
                  style={{ width: `${Math.max(0, patienceRatio * 100)}%` }}
                />
              </div>
            </div>

            <div className="max-h-[46vh] overflow-y-auto px-4 py-3">
              <div className="mb-2 text-[11px] uppercase tracking-wider text-neutral-500">Pesanan</div>
              <ul className="space-y-1">
                {order.order.map((line) => {
                  const p = PRODUCT_MAP[line.productId]
                  const have = basket.find((b) => b.productId === line.productId)?.qty ?? 0
                  const ok = have === line.qty
                  return (
                    <li
                      key={line.productId}
                      className="flex items-center justify-between rounded border border-white/5 bg-black/25 px-2 py-1.5 text-[12px]"
                    >
                      <span className="min-w-0 truncate text-neutral-300">
                        {p?.brand ?? line.productId}
                      </span>
                      <span className="ml-2 shrink-0 font-mono">
                        <span className={ok ? 'text-emerald-300' : have > 0 ? 'text-amber-300' : 'text-neutral-400'}>
                          {have}
                        </span>
                        <span className="text-neutral-500">/{line.qty}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>

              {comparison.extra.length > 0 && (
                <div className="mt-2 rounded border border-red-400/20 bg-red-500/10 px-2 py-1.5 text-[11px] text-red-200/90">
                  Berlebih:{' '}
                  {comparison.extra
                    .map((l) => `${PRODUCT_MAP[l.productId]?.brand ?? l.productId} ×${l.qty}`)
                    .join(', ')}
                </div>
              )}

              <div className="mt-3 mb-2 flex items-center justify-between text-[11px] uppercase tracking-wider text-neutral-500">
                <span>Di keranjang</span>
                <span className="font-mono normal-case text-neutral-300">{formatRupiah(basketSum)}</span>
              </div>
              {basket.length === 0 ? (
                <p className="text-xs text-neutral-500">Belum ada barang. Ambil dari rak dulu.</p>
              ) : (
                <ul className="space-y-1">
                  {basket.map((line) => (
                    <li
                      key={line.productId}
                      className="flex items-center justify-between rounded border border-white/5 bg-black/20 px-2 py-1 text-[12px] text-neutral-300"
                    >
                      <span className="truncate">
                        {PRODUCT_MAP[line.productId]?.brand ?? line.productId}
                      </span>
                      <span className="ml-2 font-mono text-neutral-400">×{line.qty}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t border-white/10 px-4 py-3">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-neutral-400">Total pesanan</span>
                <span className="font-mono font-semibold text-neutral-100">{formatRupiah(order.total)}</span>
              </div>
              <div
                className={`mt-1 text-[11px] ${
                  comparison.status === 'match'
                    ? 'text-emerald-300'
                    : comparison.status === 'extra'
                      ? 'text-red-300'
                      : 'text-amber-300/90'
                }`}
              >
                {statusText}
              </div>
              <button
                disabled={!canCheckout}
                onClick={() => setResult(onCheckout())}
                className="mt-2 w-full rounded-md bg-warung-amber px-3 py-2 text-sm font-bold text-black transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-neutral-500"
              >
                Bayar · {formatRupiah(order.total)}
              </button>
              {result && (
                <div className={`mt-1.5 text-[11px] ${result.ok ? 'text-emerald-300' : 'text-red-300'}`}>
                  {result.ok
                    ? `Pembayaran diterima · +${formatRupiah(result.total)}`
                    : result.reason === 'incomplete'
                      ? 'Pesanan belum lengkap.'
                      : result.reason === 'extra'
                        ? 'Ada barang berlebih, kembalikan dulu.'
                        : result.reason === 'not-ready'
                          ? 'Pelanggan belum siap dilayani (masih menuju kasir).'
                          : 'Transaksi gagal.'}
                </div>
              )}
            </div>
          </>
        )}

        {lowStock.length > 0 && (
          <div className="border-t border-white/10 px-4 py-2 text-[11px] text-amber-300/80">
            Hampir habis: {lowStock.map((x) => PRODUCT_MAP[x.pid]?.name ?? x.pid).join(', ')}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2">
          <span className="text-[10px] text-neutral-500">Kas · tersimpan otomatis</span>
          <span className="font-mono text-xs font-bold text-emerald-300">{formatRupiah(state.cash)}</span>
        </div>
      </div>
    </div>
  )
}
