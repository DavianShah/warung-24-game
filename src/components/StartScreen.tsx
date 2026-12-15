import { useRef, useState } from 'react'
import { exportSave, importSave, resetProgress } from '../game/state'

interface Props {
  touch: boolean
  locked: boolean
  onStart: () => void
}

const BRANDS = [
  { name: 'DODONMI', color: '#e63b1f' },
  { name: 'GAQWAT', color: '#29a7e0' },
  { name: 'KOPI NGEBUT', color: '#6b3a1f' },
  { name: 'CUCIWANGI', color: '#b03ac9' },
  { name: 'BISKUIT RAME', color: '#f5b921' },
]

/**
 * Start screen as a warung spanduk: green/yellow/red banner, hanging sachet
 * strips at the edges, fictional brand chips, promo sticker.
 */
export default function StartScreen({ touch, locked, onStart }: Props) {
  if (locked) return null
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#1b2340]/55 p-3">
      {/* Hanging sachet strips framing the banner, like the shop opening. */}
      <div className="sachet-strip pointer-events-none absolute left-2 top-0 hidden h-56 w-7 rounded-b-sm opacity-95 shadow-lg sm:block" />
      <div className="sachet-strip pointer-events-none absolute right-2 top-0 hidden h-56 w-7 rounded-b-sm opacity-95 shadow-lg sm:block" />
      <div className="sachet-strip pointer-events-none absolute left-12 top-0 hidden h-40 w-7 rounded-b-sm opacity-80 shadow-lg md:block" />
      <div className="sachet-strip pointer-events-none absolute right-12 top-0 hidden h-40 w-7 rounded-b-sm opacity-80 shadow-lg md:block" />

      <div className="bon-panel relative w-full max-w-lg overflow-hidden rounded-md">
        <div className="spanduk relative px-6 pb-5 pt-4 text-center text-[#f7efd8]">
          <div className="sticker absolute right-4 top-3 h-16 w-16 bg-[#ffe23a] text-center text-[10px] font-black leading-tight text-[#c21807]">
            BUKA
            <br />
            24 JAM!
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-[#ffe23a]">
            Warung Kelontong Madura
          </p>
          <h1
            className="mt-1 text-5xl font-black italic tracking-tight drop-shadow-[3px_3px_0_rgba(0,0,0,0.35)]"
            style={{ transform: 'skewX(-4deg)' }}
          >
            WARUNG <span className="text-[#ffe23a]">24</span>
          </h1>
          <p className="mt-2 inline-block -rotate-1 bg-[#c93a2e] px-3 py-0.5 text-[11px] font-black uppercase tracking-widest shadow">
            Murah · Lengkap · Ramah
          </p>
        </div>
        <div className="spanduk-stripes h-2.5" />

        <div className="px-5 pb-5">
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {BRANDS.map((b) => (
              <span
                key={b.name}
                className="rounded-sm px-2 py-1 text-[10px] font-black italic text-white shadow"
                style={{ backgroundColor: b.color, transform: 'skewX(-6deg)' }}
              >
                {b.name}
              </span>
            ))}
          </div>
          <p className="mt-3 text-center text-sm font-bold text-[#26221c]/80">
            Layani pelanggan, ambilkan barang dari rak — dan jalan keluar ke kampung: ada warteg, tetangga, motor lewat, siang berganti malam.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2 text-[12px]">
            {touch ? (
              <>
                <Key label="Joystick" hint="kiri bawah · jalan" />
                <Key label="Geser" hint="layar kanan · lihat" />
                <Key label="AMBIL" hint="interaksi" />
                <Key label="Landscape" hint="disarankan" />
              </>
            ) : (
              <>
                <Key label="W A S D" hint="jalan" />
                <Key label="Mouse" hint="lihat" />
                <Key label="Klik / E" hint="interaksi" />
                <Key label="Q / Esc" hint="tutup panel" />
              </>
            )}
          </div>

          <button
            onClick={onStart}
            className="mt-4 w-full rounded-md border-b-4 border-[#0f4d2e] bg-warung-green px-4 py-3 text-lg font-black italic text-[#f7efd8] shadow-lg transition hover:brightness-110 active:translate-y-0.5 active:border-b-2"
          >
            {touch ? 'MULAI JUALAN!' : 'KLIK UNTUK MULAI JUALAN!'}
          </button>
          <p className="mt-2 text-center text-[10px] font-semibold text-[#26221c]/50">
            Progres tersimpan di perangkat ini saja.
          </p>
          <SaveTools />
        </div>
      </div>
    </div>
  )
}

function Key({ label, hint }: { label: string; hint: string }) {
  return (
    <div className="flex items-center gap-2 rounded border-2 border-[#26221c]/15 bg-white/55 px-2 py-1.5">
      <span className="price-tag rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-black">
        {label}
      </span>
      <span className="text-[11px] font-bold text-[#26221c]/70">{hint}</span>
    </div>
  )
}

function SaveTools() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const btn = 'rounded border-2 border-[#26221c]/20 bg-white/60 px-2 py-1 text-[11px] font-black text-[#26221c]/70 hover:bg-white'
  const doExport = () => {
    const blob = new Blob([exportSave()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'warung24-save.json'
    a.click()
    URL.revokeObjectURL(a.href)
    setMsg('Save diekspor.')
  }
  const doImport = async (f: File | undefined) => {
    if (!f) return
    setMsg(importSave(await f.text()) ? 'Save diimpor. Selamat jualan lagi!' : 'File save tidak valid.')
  }
  const doReset = () => {
    if (window.confirm('Hapus progres dan mulai dari awal?')) {
      resetProgress()
      setMsg('Progres direset.')
    }
  }
  return (
    <div className="mt-2">
      <div className="flex justify-center gap-1.5">
        <button className={btn} onClick={doExport}>Ekspor Save</button>
        <button className={btn} onClick={() => fileRef.current?.click()}>Impor Save</button>
        <button className={btn} onClick={doReset}>Reset</button>
        <input ref={fileRef} type="file" accept="application/json" className="hidden"
          onChange={(e) => void doImport(e.target.files?.[0])} />
      </div>
      {msg && <p className="mt-1 text-center text-[11px] font-bold text-[#0f4d2e]">{msg}</p>}
    </div>
  )
}
