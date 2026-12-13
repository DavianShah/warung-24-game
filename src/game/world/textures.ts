/**
 * Procedural pixel-art textures drawn on canvas.
 * No external image assets: everything is generated at boot, cached by key.
 * Nearest filtering is applied by materials.ts.
 */

import * as THREE from 'three'

const cache = new Map<string, THREE.CanvasTexture>()

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas context unavailable')
  ctx.imageSmoothingEnabled = false
  return [canvas, ctx]
}

function toTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.magFilter = THREE.NearestFilter
  tex.minFilter = THREE.NearestFilter
  tex.generateMipmaps = false
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  return tex
}

function cached(key: string, build: () => HTMLCanvasElement): THREE.CanvasTexture {
  const hit = cache.get(key)
  if (hit) return hit
  const tex = toTexture(build())
  cache.set(key, tex)
  return tex
}

/** Deterministic pseudo-random so textures look the same every boot. */
function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function noise(ctx: CanvasRenderingContext2D, size: number, seed: number, amount: number): void {
  const rand = rng(seed)
  for (let i = 0; i < size * size * 0.35; i++) {
    const x = Math.floor(rand() * size)
    const y = Math.floor(rand() * size)
    const a = rand() * amount
    ctx.fillStyle = `rgba(0,0,0,${a})`
    ctx.fillRect(x, y, 1, 1)
  }
}

/** Small warm beige floor tiles with grout lines. */
export function floorTileTexture(): THREE.CanvasTexture {
  return cached('floor', () => {
    const size = 128
    const [canvas, ctx] = makeCanvas(size)
    ctx.fillStyle = '#a89a86'
    ctx.fillRect(0, 0, size, size)
    const tile = 32
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        const shade = 168 + Math.floor(rng(x * 31 + y * 17)() * 22)
        ctx.fillStyle = `rgb(${shade},${shade - 10},${shade - 24})`
        ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2)
      }
    }
    ctx.strokeStyle = '#7a6f60'
    for (let i = 0; i <= size; i += tile) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i, size)
      ctx.moveTo(0, i)
      ctx.lineTo(size, i)
      ctx.stroke()
    }
    noise(ctx, size, 7, 0.18)
    return canvas
  })
}

/** Warm cream wall paint with stains near the bottom. */
export function wallTexture(): THREE.CanvasTexture {
  return cached('wall', () => {
    const size = 128
    const [canvas, ctx] = makeCanvas(size)
    ctx.fillStyle = '#e8dcc4'
    ctx.fillRect(0, 0, size, size)
    const rand = rng(99)
    for (let i = 0; i < 40; i++) {
      const x = rand() * size
      const y = rand() * size
      const r = 4 + rand() * 14
      ctx.fillStyle = `rgba(140,115,80,${0.04 + rand() * 0.05})`
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(120,95,65,0.14)'
    ctx.fillRect(0, size - 18, size, 18)
    noise(ctx, size, 3, 0.13)
    return canvas
  })
}

/** Corrugated metal shelf board. */
export function metalTexture(): THREE.CanvasTexture {
  return cached('metal', () => {
    const size = 64
    const [canvas, ctx] = makeCanvas(size)
    ctx.fillStyle = '#8d9497'
    ctx.fillRect(0, 0, size, size)
    for (let y = 0; y < size; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.16)'
      ctx.fillRect(0, y, size, 2)
    }
    noise(ctx, size, 11, 0.2)
    return canvas
  })
}

/** Cardboard with tape. */
export function cardboardTexture(): THREE.CanvasTexture {
  return cached('cardboard', () => {
    const size = 64
    const [canvas, ctx] = makeCanvas(size)
    ctx.fillStyle = '#b98a5c'
    ctx.fillRect(0, 0, size, size)
    ctx.fillStyle = 'rgba(120,80,40,0.35)'
    ctx.fillRect(0, size / 2 - 6, size, 12)
    ctx.fillStyle = 'rgba(230,220,190,0.5)'
    ctx.fillRect(0, size / 2 - 1, size, 3)
    noise(ctx, size, 5, 0.25)
    return canvas
  })
}

/**
 * Generic product packaging texture: base colour, brand band, variant band.
 * Stretched over boxes/packets; readable enough at 64 px.
 */
export function productTexture(
  key: string,
  color: string,
  accent: string,
  brand: string,
  variant: string,
): THREE.CanvasTexture {
  return cached(`product:${key}`, () => {
    const size = 64
    const [canvas, ctx] = makeCanvas(size)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, size, size)
    ctx.fillStyle = accent
    ctx.fillRect(4, 10, size - 8, 16)
    ctx.fillStyle = color
    ctx.font = 'bold 9px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(brand.slice(0, 10), size / 2, 22)
    ctx.fillStyle = 'rgba(255,255,255,0.92)'
    ctx.fillRect(6, 34, size - 12, 10)
    ctx.fillStyle = color
    ctx.font = 'bold 6px monospace'
    ctx.fillText(variant.slice(0, 11), size / 2, 42)
    ctx.fillStyle = 'rgba(0,0,0,0.25)'
    ctx.fillRect(6, 50, size - 12, 8)
    noise(ctx, size, brand.length * 13 + variant.length, 0.15)
    return canvas
  })
}

/** Warung sign: red plate, chunky white lettering. */
export function signTexture(): THREE.CanvasTexture {
  return cached('sign', () => {
    const w = 128
    const h = 64
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#b5423a'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#f1ece3'
    ctx.lineWidth = 3
    ctx.strokeRect(4, 4, w - 8, h - 8)
    ctx.fillStyle = '#fff4dc'
    ctx.textAlign = 'center'
    ctx.font = 'bold 22px monospace'
    ctx.fillText('WARUNG', w / 2, 30)
    ctx.font = 'bold 20px monospace'
    ctx.fillText('24 JAM', w / 2, 52)
    noise(ctx, w, 21, 0.12)
    return canvas
  })
}

/** Wall calendar with a tiny landscape. */
export function calendarTexture(): THREE.CanvasTexture {
  return cached('calendar', () => {
    const w = 64
    const h = 96
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#f3ead2'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#5b8fb0'
    ctx.fillRect(0, 0, w, 34)
    ctx.fillStyle = '#4d7a4a'
    ctx.fillRect(0, 26, w, 14)
    ctx.fillStyle = '#e8c33a'
    ctx.beginPath()
    ctx.arc(w - 14, 12, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#3a3630'
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 7; col++) {
        ctx.fillRect(6 + col * 8, 44 + row * 9, 5, 5)
      }
    }
    ctx.fillStyle = '#b5423a'
    ctx.fillRect(6 + 2 * 8, 44 + 2 * 9, 5, 5)
    return canvas
  })
}

/** Fridge glass with a frost halo and a few stickers. */
export function fridgeGlassTexture(): THREE.CanvasTexture {
  return cached('fridge-glass', () => {
    const size = 64
    const [canvas, ctx] = makeCanvas(size)
    ctx.fillStyle = 'rgba(200,235,245,0.92)'
    ctx.fillRect(0, 0, size, size)
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.fillRect(4, 4, size - 8, 20)
    const stickers = ['#e46fa0', '#f5b942', '#3f8fd6']
    stickers.forEach((c, i) => {
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.arc(14 + i * 18, 46, 6, 0, Math.PI * 2)
      ctx.fill()
    })
    return canvas
  })
}

/** Vertical striped curtain for the back doorway. */
export function curtainTexture(): THREE.CanvasTexture {
  return cached('curtain', () => {
    const size = 64
    const [canvas, ctx] = makeCanvas(size)
    for (let x = 0; x < size; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? '#7a2f2a' : '#a34538'
      ctx.fillRect(x, 0, 8, size)
    }
    noise(ctx, size, 33, 0.12)
    return canvas
  })
}

/** Plain colour texture helper for posters etc. */
export function posterTexture(key: string, base: string, accent: string): THREE.CanvasTexture {
  return cached(`poster:${key}`, () => {
    const w = 64
    const h = 96
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = base
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = accent
    ctx.fillRect(6, 10, w - 12, 30)
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    for (let i = 0; i < 3; i++) ctx.fillRect(8, 48 + i * 12, w - 16, 6)
    noise(ctx, w, key.length * 7, 0.15)
    return canvas
  })
}

/** Aged ceiling: off-white paint, water stains, a hairline crack. */
export function ceilingTexture(): THREE.CanvasTexture {
  return cached('ceiling', () => {
    const size = 128
    const [canvas, ctx] = makeCanvas(size)
    ctx.fillStyle = '#d7d2c4'
    ctx.fillRect(0, 0, size, size)
    const rand = rng(41)
    // Water stains: irregular brown rings.
    for (let i = 0; i < 5; i++) {
      const x = rand() * size
      const y = rand() * size
      const r = 6 + rand() * 18
      const grd = ctx.createRadialGradient(x, y, 0, x, y, r)
      grd.addColorStop(0, 'rgba(150,120,70,0.28)')
      grd.addColorStop(0.7, 'rgba(160,135,85,0.12)')
      grd.addColorStop(1, 'rgba(160,135,85,0)')
      ctx.fillStyle = grd
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    // Hairline crack.
    ctx.strokeStyle = 'rgba(90,80,65,0.35)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(20, 0)
    ctx.lineTo(30, 30)
    ctx.lineTo(24, 60)
    ctx.lineTo(38, 100)
    ctx.stroke()
    noise(ctx, size, 17, 0.12)
    return canvas
  })
}

/** Asphalt with gravel speckle for the street outside. */
export function asphaltTexture(): THREE.CanvasTexture {
  return cached('asphalt', () => {
    const size = 128
    const [canvas, ctx] = makeCanvas(size)
    ctx.fillStyle = '#2a2c2d'
    ctx.fillRect(0, 0, size, size)
    const rand = rng(23)
    for (let i = 0; i < 900; i++) {
      const v = Math.floor(48 + rand() * 50)
      ctx.fillStyle = `rgb(${v},${v},${v - 2})`
      ctx.fillRect(rand() * size, rand() * size, 1, 1)
    }
    return canvas
  })
}

/** Warm pool of shop light spilling onto the street (radial gradient). */
export function streetGlowTexture(): THREE.CanvasTexture {
  return cached('street-glow', () => {
    const size = 128
    const [canvas, ctx] = makeCanvas(size)
    ctx.clearRect(0, 0, size, size)
    const grd = ctx.createRadialGradient(size / 2, size * 0.25, 4, size / 2, size * 0.3, size * 0.85)
    grd.addColorStop(0, 'rgba(255,220,160,0.55)')
    grd.addColorStop(0.45, 'rgba(220,170,110,0.18)')
    grd.addColorStop(1, 'rgba(180,140,90,0)')
    ctx.fillStyle = grd
    ctx.fillRect(0, 0, size, size)
    return canvas
  })
}

/** Wall clock face. */
export function clockTexture(): THREE.CanvasTexture {
  return cached('clock', () => {
    const size = 64
    const [canvas, ctx] = makeCanvas(size)
    ctx.clearRect(0, 0, size, size)
    ctx.fillStyle = '#f2ecdc'
    ctx.beginPath()
    ctx.arc(32, 32, 30, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#3a3630'
    ctx.lineWidth = 3
    ctx.stroke()
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      ctx.fillStyle = '#3a3630'
      ctx.fillRect(32 + Math.sin(a) * 24 - 1, 32 - Math.cos(a) * 24 - 1, 2, 2)
    }
    // Hands: 03:10, a late-night hour.
    ctx.strokeStyle = '#2a2722'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(32, 32)
    ctx.lineTo(46, 32)
    ctx.stroke()
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(32, 32)
    ctx.lineTo(36, 16)
    ctx.stroke()
    ctx.fillStyle = '#b5423a'
    ctx.beginPath()
    ctx.arc(32, 32, 2.5, 0, Math.PI * 2)
    ctx.fill()
    return canvas
  })
}

/** Hand-painted "BUKA 24 JAM" sign, emissive. */
export function neonSignTexture(): THREE.CanvasTexture {
  return cached('neon', () => {
    const w = 128
    const h = 64
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#2a1210'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#e8574a'
    ctx.lineWidth = 2
    ctx.strokeRect(3, 3, w - 6, h - 6)
    ctx.fillStyle = '#ff8a7a'
    ctx.textAlign = 'center'
    ctx.font = 'bold 26px monospace'
    ctx.fillText('BUKA', w / 2, 30)
    ctx.fillStyle = '#ffd36e'
    ctx.font = 'bold 24px monospace'
    ctx.fillText('24 JAM', w / 2, 56)
    return canvas
  })
}

/** Small price tag strip: white paper, red price scribble. */
export function priceTagTexture(): THREE.CanvasTexture {
  return cached('price-tag', () => {
    const w = 32
    const h = 16
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#f4efdf'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#b5423a'
    ctx.font = 'bold 9px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('3.500', w / 2, 11)
    ctx.fillStyle = 'rgba(0,0,0,0.2)'
    ctx.fillRect(0, h - 3, w, 3)
    return canvas
  })
}
