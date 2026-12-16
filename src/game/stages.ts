/** Starting-from-zero stages: lapak -> gerobak -> kios -> warung -> ... */
export interface StageDef {
  name: string
  /** Cost to build THIS stage (from previous). */
  cost: number
  products: string[]
}
export const STAGES: StageDef[] = [
  { name: 'Lapak Tikar', cost: 0, products: ['mie-instan', 'kopi-sachet', 'keripik'] },
  { name: 'Gerobak', cost: 250000, products: ['biskuit', 'sabun'] },
  { name: 'Kios Kecil', cost: 750000, products: ['air-mineral', 'deterjen'] },
  { name: 'Warung', cost: 2000000, products: ['beras', 'minyak-goreng', 'telur'] },
  { name: 'Warung Lengkap', cost: 5000000, products: [] },
  { name: 'Warung Impian', cost: 12000000, products: [] },
]
export function unlockedProducts(stage: number): Set<string> {
  const out = new Set<string>()
  for (let i = 0; i <= Math.min(stage, STAGES.length - 1); i++) {
    for (const p of STAGES[i].products) out.add(p)
  }
  return out
}
