/**
 * Product catalogue. Every brand here is FICTIONAL (invented for the game).
 * Prices are in rupiah and loosely reflect real warung prices.
 */

export type ProductKind = 'packet' | 'bottle' | 'box' | 'sack' | 'tray'
export type ProductCategory = 'makanan' | 'minuman' | 'rumah' | 'sembako'

export interface Product {
  id: string
  /** Product type, e.g. "Mie Instan" */
  name: string
  /** Fictional brand printed on the package */
  brand: string
  variant: string
  /** Selling price to a customer */
  price: number
  /** Purchase price from the distributor (modal) */
  cost: number
  unit: string
  kind: ProductKind
  /** Main package colour */
  color: string
  /** Secondary package colour */
  accent: string
  category: ProductCategory
}

export const PRODUCTS: Product[] = [
  {
    id: 'mie-instan',
    name: 'Mie Instan',
    brand: 'SUKA MIE',
    variant: 'GORENG SPESIAL',
    price: 3500,
    cost: 2900,
    unit: 'bungkus',
    kind: 'packet',
    color: '#d9482b',
    accent: '#f7d34a',
    category: 'makanan',
  },
  {
    id: 'air-mineral',
    name: 'Air Mineral',
    brand: 'AIR SEGAR',
    variant: '600 ML',
    price: 4000,
    cost: 2600,
    unit: 'botol',
    kind: 'bottle',
    color: '#2f7fd4',
    accent: '#eef6ff',
    category: 'minuman',
  },
  {
    id: 'kopi-sachet',
    name: 'Kopi Sachet',
    brand: 'KOPI PAGI',
    variant: 'KOPI SUSU',
    price: 2000,
    cost: 1400,
    unit: 'sachet',
    kind: 'packet',
    color: '#6b3a1f',
    accent: '#e8c98a',
    category: 'minuman',
  },
  {
    id: 'biskuit',
    name: 'Biskuit',
    brand: 'BISKUIT LEMBUT',
    variant: 'RASA KELAPA',
    price: 8500,
    cost: 7000,
    unit: 'bungkus',
    kind: 'packet',
    color: '#e0a13a',
    accent: '#8a3d16',
    category: 'makanan',
  },
  {
    id: 'minyak-goreng',
    name: 'Minyak Goreng',
    brand: 'MINYAK GORENG',
    variant: '1 LITER',
    price: 17000,
    cost: 15500,
    unit: 'pouch',
    kind: 'packet',
    color: '#e8c33a',
    accent: '#c0392b',
    category: 'sembako',
  },
  {
    id: 'sabun',
    name: 'Sabun Mandi',
    brand: 'SABUN WANGI',
    variant: 'BUNGA MELATI',
    price: 5000,
    cost: 3800,
    unit: 'batang',
    kind: 'box',
    color: '#e46fa0',
    accent: '#fff1f7',
    category: 'rumah',
  },
  {
    id: 'telur',
    name: 'Telur',
    brand: 'TELUR',
    variant: 'AYAM KAMPUNG',
    price: 28000,
    cost: 25000,
    unit: 'kg',
    kind: 'tray',
    color: '#e9d8b4',
    accent: '#b07d3f',
    category: 'sembako',
  },
  {
    id: 'beras',
    name: 'Beras',
    brand: 'BERAS MEDIUM',
    variant: '5 KG',
    price: 65000,
    cost: 60000,
    unit: 'karung',
    kind: 'sack',
    color: '#d9cba8',
    accent: '#2f6b4f',
    category: 'sembako',
  },
  {
    id: 'deterjen',
    name: 'Deterjen',
    brand: 'SABUN CUCI',
    variant: 'WANGI BUNGA',
    price: 12000,
    cost: 9500,
    unit: 'bungkus',
    kind: 'packet',
    color: '#3f8fd6',
    accent: '#e9f4ff',
    category: 'rumah',
  },
  {
    id: 'keripik',
    name: 'Keripik',
    brand: 'KERIPIK PEDAS',
    variant: 'PEDAS MANIS',
    price: 6000,
    cost: 4500,
    unit: 'bungkus',
    kind: 'packet',
    color: '#c43b2f',
    accent: '#f7d34a',
    category: 'makanan',
  },
]

export const PRODUCT_MAP: Record<string, Product> = Object.fromEntries(
  PRODUCTS.map((p) => [p.id, p]),
)

export function formatRupiah(value: number): string {
  return 'Rp ' + value.toLocaleString('id-ID')
}
