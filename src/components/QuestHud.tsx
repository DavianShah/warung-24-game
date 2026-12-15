import { useEffect, useState } from 'react'
import { getState, subscribe } from '../game/state'
import { MAIN_QUEST, advanceQuests, currentSideQuest } from '../game/quests'

/** Objective line: current main quest + side quest, kertas-bon style. */
export default function QuestHud() {
  const [, setTick] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  useEffect(() => subscribe(() => {
    const msg = advanceQuests()
    if (msg) {
      setToast(msg)
      window.setTimeout(() => setToast(null), 4000)
    }
    setTick((t) => t + 1)
  }), [])
  const s = getState()
  const step = MAIN_QUEST[s.questStep]
  const { quest, progress } = currentSideQuest(s)
  return (
    <div className="pointer-events-none absolute left-3 top-[9.5rem] z-10 max-w-[16rem]">
      {toast && (
        <div className="price-tag mb-1.5 rounded-sm px-2.5 py-1.5 text-[12px] font-black shadow">
          ✓ {toast}
        </div>
      )}
      {step ? (
        <div className="bon-panel rounded-md px-3 py-2 shadow">
          <p className="text-[9px] font-black uppercase tracking-[0.25em] text-[#c21807]">
            Misi Utama {s.questStep + 1}/{MAIN_QUEST.length}
          </p>
          <p className="text-[13px] font-black leading-tight text-[#26221c]">{step.title}</p>
          <p className="mt-0.5 text-[11px] font-bold leading-snug text-[#26221c]/65">{step.hint}</p>
          <p className="mt-1 font-mono text-[11px] font-black text-[#0f4d2e]">{step.progress(s)}</p>
        </div>
      ) : (
        <div className="bon-panel rounded-md px-3 py-2 shadow">
          <p className="text-[12px] font-black text-[#26221c]">Warungmu, caramu. Selamat jualan!</p>
        </div>
      )}
      <div className="mt-1.5 rounded-md bg-[#26221c]/70 px-3 py-1.5 text-[11px] font-bold text-[#f7efd8] shadow">
        Sampingan: {quest.title} · {Math.min(progress, quest.target)}/{quest.target}
      </div>
    </div>
  )
}
