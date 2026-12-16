import { useEffect, useState } from 'react'
import { getState, saveNow, subscribe, update } from '../game/state'
import { STAGES } from '../game/stages'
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
      <UpgradeButton />
    </div>
  )
}

function UpgradeButton() {
  const s = getState()
  const next = STAGES[s.stage + 1]
  if (!next || s.stage >= 3) return null
  const afford = s.cash >= next.cost
  const build = () => {
    if (!afford) return
    if (!window.confirm(`Bangun ${next.name} seharga Rp${next.cost.toLocaleString('id-ID')}?`)) return
    update((d) => {
      d.cash -= next.cost
      d.stage += 1
      d.player = { x: 0, z: 3.1, yaw: Math.PI, pitch: 0 }
    })
    saveNow()
    window.location.reload() // rebuild world at the new stage
  }
  return (
    <button
      onClick={build}
      disabled={!afford}
      className={`pointer-events-auto mt-1.5 w-full rounded-md px-3 py-2 text-[12px] font-black shadow ${
        afford ? 'bg-[#f5b921] text-[#26221c] hover:brightness-110' : 'bg-[#26221c]/50 text-[#f7efd8]/70'
      }`}
    >
      Bangun {next.name} · Rp{next.cost.toLocaleString('id-ID')}
      {!afford && ` (kurang Rp${(next.cost - s.cash).toLocaleString('id-ID')})`}
    </button>
  )
}
