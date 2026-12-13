interface Props {
  touch: boolean
  locked: boolean
  onStart: () => void
}

/** Start screen: explains controls, then requests pointer lock. */
export default function StartScreen({ touch, locked, onStart }: Props) {
  if (locked) return null
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#1b2340]/60 p-4">
      <div className="bon-panel w-full max-w-md overflow-hidden rounded-md">
        <div className="bg-warung-green px-6 py-4 text-center text-[#f7efd8]">
          <h1 className="text-3xl font-black tracking-tight">WARUNG 24</h1>
          <p className="text-[11px] font-black uppercase tracking-[0.3em] text-[#f5b921]">
            Buka 24 Jam · Prototipe
          </p>
        </div>
        <div className="px-6 pb-6">
        <p className="mt-3 text-center text-sm font-semibold text-[#26221c]/75">
          Warung kelontong Madura. Layani pelanggan, jaga rak, isi stok.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2 text-[12px]">
          {touch ? (
            <>
              <Key label="Joystick" hint="kiri bawah · jalan" />
              <Key label="Geser" hint="layar kanan · lihat" />
              <Key label="Tap / E" hint="interaksi" />
              <Key label="Landscape" hint="disarankan" />
            </>
          ) : (
            <>
              <Key label="W A S D" hint="jalan" />
              <Key label="Mouse" hint="lihat" />
              <Key label="E" hint="interaksi" />
              <Key label="Shift" hint="lari" />
            </>
          )}
        </div>

        <button
          onClick={onStart}
          className="mt-5 w-full rounded-md bg-warung-green px-4 py-3 text-base font-black text-[#f7efd8] transition hover:brightness-110 active:scale-[0.99]"
        >
          {touch ? 'Mulai Jualan' : 'Klik untuk Mulai Jualan'}
        </button>
        <p className="mt-2 text-center text-[10px] font-semibold text-[#26221c]/50">
          Progres tersimpan di browser ini saja.
        </p>
        </div>
      </div>
    </div>
  )
}

function Key({ label, hint }: { label: string; hint: string }) {
  return (
    <div className="flex items-center gap-2 rounded border border-[#26221c]/20 bg-white/45 px-2 py-1.5">
      <span className="rounded-sm border border-[#26221c]/30 bg-[#f7efd8] px-1.5 py-0.5 font-mono text-[10px] font-black">
        {label}
      </span>
      <span className="text-[11px] font-semibold text-[#26221c]/65">{hint}</span>
    </div>
  )
}
