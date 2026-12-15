import { useState } from 'react'
import { update } from '../game/state'

const PANELS = [
  {
    title: 'Merantau',
    text: 'Namaku Hasan. Dari Madura aku merantau ke kampung ini, cuma bawa tas, tikar, dan mimpi: punya warung sendiri. Buka 24 jam.',
  },
  {
    title: 'Mulai dari Nol',
    text: 'Belum ada toko. Belum ada rak. Cuma lapak kecil di pinggir jalan dan modal seadanya dari agen. Tapi semua warung besar mulai dari lapak.',
  },
  {
    title: 'Warung Impian',
    text: 'Layani pelanggan, jaga stok, tabung untungnya. Gerobak dulu, lalu kios, lalu warung lengkap. Suatu hari: WARUNG 24.',
  },
]

/** One-time intro story, kertas-bon panels. Skippable, saved in introSeen. */
export default function IntroStory({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0)
  const finish = () => {
    update((d) => { d.introSeen = true })
    onDone()
  }
  const panel = PANELS[i]
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#1b2340]/70 p-3">
      <div className="bon-panel w-full max-w-md rounded-md px-6 py-5 text-center">
        <p className="text-[10px] font-black uppercase tracking-[0.35em] text-[#c21807]">
          {i + 1} / {PANELS.length}
        </p>
        <h2 className="mt-1 text-3xl font-black italic text-[#0f4d2e]">{panel.title}</h2>
        <p className="mt-3 text-sm font-bold leading-relaxed text-[#26221c]/85">{panel.text}</p>
        <div className="mt-5 flex gap-2">
          <button onClick={finish} className="rounded-md border-2 border-[#26221c]/20 bg-white/60 px-4 py-2 text-sm font-black text-[#26221c]/70">
            Lewati
          </button>
          <button
            onClick={() => (i + 1 < PANELS.length ? setI(i + 1) : finish())}
            className="flex-1 rounded-md border-b-4 border-[#0f4d2e] bg-warung-green px-4 py-2 text-base font-black italic text-[#f7efd8] hover:brightness-110"
          >
            {i + 1 < PANELS.length ? 'Lanjut' : 'Mulai Jualan!'}
          </button>
        </div>
      </div>
    </div>
  )
}
