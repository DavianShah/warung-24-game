interface Props {
  touch: boolean
  locked: boolean
  onStart: () => void
}

/** Start screen: explains controls, then requests pointer lock. */
export default function StartScreen({ touch, locked, onStart }: Props) {
  if (locked) return null
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-warung-panel/95 p-6 shadow-2xl">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-black tracking-tight text-neutral-50">WARUNG 24</h1>
          <span className="rounded bg-warung-red px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white">
            Prototipe
          </span>
        </div>
        <p className="mt-1 text-sm text-neutral-400">
          Warung kelontong Madura, buka 24 jam. Jaga rak, isi stok.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2 text-[12px] text-neutral-300">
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
          className="mt-5 w-full rounded-lg bg-warung-amber px-4 py-2.5 text-sm font-bold text-black transition hover:bg-amber-300 active:scale-[0.99]"
        >
          {touch ? 'Mulai' : 'Klik untuk mulai'}
        </button>
        <p className="mt-2 text-center text-[10px] text-neutral-500">
          Progres tersimpan di browser ini saja.
        </p>
      </div>
    </div>
  )
}

function Key({ label, hint }: { label: string; hint: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-white/10 bg-black/25 px-2 py-1.5">
      <span className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-neutral-100">
        {label}
      </span>
      <span className="text-[11px] text-neutral-400">{hint}</span>
    </div>
  )
}
