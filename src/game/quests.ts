/** Main quest tutorial chain + rotating side quests. Progress lives in save. */
import { getState, update, type GameState } from './state'

export interface QuestStep {
  title: string
  hint: string
  done: (s: GameState) => boolean
  progress: (s: GameState) => string
}

const rp = (n: number) => `Rp${n.toLocaleString('id-ID')}`

export const MAIN_QUEST: QuestStep[] = [
  {
    title: 'Layani pelanggan pertamamu',
    hint: 'Baca tiket order, ambil barang dari rak (Klik/E), lalu bayar di kasir.',
    done: (s) => s.stats.served >= 1,
    progress: (s) => `${Math.min(s.stats.served, 1)}/1`,
  },
  {
    title: 'Isi ulang stok dari agen',
    hint: 'Buka rak, tekan "Isi stok" untuk membeli barang dengan harga modal.',
    done: (s) => s.stats.restocked >= 1,
    progress: (s) => `${Math.min(s.stats.restocked, 1)}/1`,
  },
  {
    title: 'Kumpulkan omzet Rp100rb',
    hint: 'Terus layani pelanggan. Jaga stok jangan sampai kosong.',
    done: (s) => s.stats.earned >= 100000,
    progress: (s) => `${rp(Math.min(s.stats.earned, 100000))} / ${rp(100000)}`,
  },
  {
    title: 'Layani 10 pelanggan',
    hint: 'Pelanggan datang satu-satu. Waktu sepi pakai buat isi stok.',
    done: (s) => s.stats.served >= 10,
    progress: (s) => `${Math.min(s.stats.served, 10)}/10`,
  },
  {
    title: 'Tabung Rp250rb buat gerobak',
    hint: 'Modal gerobak: langkah pertama menuju warung impian.',
    done: (s) => s.cash >= 250000,
    progress: (s) => `${rp(Math.min(s.cash, 250000))} / ${rp(250000)}`,
  },
]

export interface SideQuest {
  title: string
  productId: string
  target: number
  reward: number
}

export const SIDE_QUESTS: SideQuest[] = [
  { title: 'Jual 5 Kopi Ngebut', productId: 'kopi-sachet', target: 5, reward: 5000 },
  { title: 'Jual 5 Dodonmi', productId: 'mie-instan', target: 5, reward: 8000 },
  { title: 'Jual 4 Biskuit Rame', productId: 'biskuit', target: 4, reward: 6000 },
  { title: 'Jual 4 Gaqwat', productId: 'air-mineral', target: 4, reward: 6000 },
  { title: 'Jual 3 Keripik Ngegas', productId: 'keripik', target: 3, reward: 5000 },
]

/** Side quest baseline is stored in owned[] as `side-base:<n>` at rotation. */
function sideBase(s: GameState): number {
  const tag = s.owned.find((o) => o.startsWith('side-base:'))
  return tag ? Number(tag.slice(10)) || 0 : 0
}

export function currentSideQuest(s: GameState): { quest: SideQuest; progress: number } {
  const quest = SIDE_QUESTS[s.sideQuest % SIDE_QUESTS.length]
  const progress = Math.max(0, (s.stats.byProduct[quest.productId] ?? 0) - sideBase(s))
  return { quest, progress }
}

/** Advance main/side quests if conditions met. Returns toast text or null. */
export function advanceQuests(): string | null {
  const s = getState()
  const step = MAIN_QUEST[s.questStep]
  if (step && step.done(s)) {
    update((d) => { d.questStep += 1 })
    return s.questStep + 1 >= MAIN_QUEST.length
      ? 'Misi utama selesai! Warungmu, caramu. Selamat jualan!'
      : `Misi selesai: ${step.title}`
  }
  const { quest, progress } = currentSideQuest(s)
  if (progress >= quest.target) {
    update((d) => {
      d.cash += quest.reward
      d.sideQuest += 1
      const next = SIDE_QUESTS[d.sideQuest % SIDE_QUESTS.length]
      d.owned = d.owned.filter((o) => !o.startsWith('side-base:'))
      d.owned.push(`side-base:${d.stats.byProduct[next.productId] ?? 0}`)
    })
    return `Misi sampingan selesai! Bonus ${rp(quest.reward)}`
  }
  return null
}
