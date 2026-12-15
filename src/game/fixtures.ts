/**
 * Fixtures that can be interacted with, and what they hold.
 * Shared by the 3D shop builder and the React inventory panel.
 */

export type FixtureKind = 'shelf' | 'fridge' | 'counter'

export interface FixtureDef {
  id: string
  label: string
  kind: FixtureKind
  products: string[]
  /** Max units per product on this fixture */
  capacity: number
}

export const FIXTURES: FixtureDef[] = [
  {
    id: 'rak-makanan',
    label: 'Rak Makanan',
    kind: 'shelf',
    products: ['mie-instan', 'biskuit', 'keripik', 'kopi-sachet'],
    capacity: 12,
  },
  {
    id: 'rak-sembako',
    label: 'Rak Sembako',
    kind: 'shelf',
    products: ['beras', 'minyak-goreng', 'telur', 'sabun', 'deterjen'],
    capacity: 12, // same density as rak-makanan; 8 read half-empty
  },
  {
    id: 'etalase',
    label: 'Etalase Kaca',
    kind: 'shelf',
    products: ['kopi-sachet', 'biskuit', 'keripik'],
    capacity: 20,
  },
  {
    id: 'kulkas',
    label: 'Kulkas Minuman',
    kind: 'fridge',
    products: ['air-mineral'],
    capacity: 24,
  },
  {
    id: 'kasir',
    label: 'Meja Kasir',
    kind: 'counter',
    products: [],
    capacity: 0,
  },
]

export const FIXTURE_MAP: Record<string, FixtureDef> = Object.fromEntries(
  FIXTURES.map((f) => [f.id, f]),
)
