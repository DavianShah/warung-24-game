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
    brand: 'DODONMI',
    variant: 'GORENG SPESIAL',
    price: 3500,
    cost: 2900,
    unit: 'bungkus',
    kind: 'packet',
    color: '#e63b1f',
    accent: '#f7d34a',
    category: 'makanan',
  },
  {
    id: 'air-mineral',
    name: 'Air Mineral',
    brand: 'GAQWAT',
    variant: '600 ML',
    price: 4000,
    cost: 2600,
    unit: 'botol',
    kind: 'bottle',
    color: '#29a7e0',
    accent: '#eef6ff',
    category: 'minuman',
  },
  {
    id: 'kopi-sachet',
    name: 'Kopi Sachet',
    brand: 'KOPI NGEBUT',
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
    brand: 'BISKUIT RAME',
    variant: 'RASA KELAPA',
    price: 8500,
    cost: 7000,
    unit: 'bungkus',
    kind: 'packet',
    color: '#f5b921',
    accent: '#8a3d16',
    category: 'makanan',
  },
  {
    id: 'minyak-goreng',
    name: 'Minyak Goreng',
    brand: 'SAWIT EMAS',
    variant: '1 LITER',
    price: 17000,
    cost: 15500,
    unit: 'pouch',
    kind: 'packet',
    color: '#e8a317',
    accent: '#c0392b',
    category: 'sembako',
  },
  {
    id: 'sabun',
    name: 'Sabun Mandi',
    brand: 'SABUN MELATI',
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
    brand: 'TELUR KAMPUNG',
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
    brand: 'PADI MAKMUR',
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
    brand: 'CUCIWANGI',
    variant: 'WANGI BUNGA',
    price: 12000,
    cost: 9500,
    unit: 'bungkus',
    kind: 'packet',
    color: '#b03ac9',
    accent: '#e9f4ff',
    category: 'rumah',
  },
  {
    id: 'keripik',
    name: 'Keripik',
    brand: 'KERIPIK NGEGAS',
    variant: 'PEDAS MANIS',
    price: 6000,
    cost: 4500,
    unit: 'bungkus',
    kind: 'packet',
    color: '#c21807',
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
