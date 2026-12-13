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

const SMOOTH_KEYS = new Set(['floor', 'wall', 'asphalt', 'ceiling', 'packaging-atlas'])

function cached(key: string, build: () => HTMLCanvasElement): THREE.CanvasTexture {
  const hit = cache.get(key)
  if (hit) return hit
  const tex = toTexture(build())
  if (SMOOTH_KEYS.has(key)) {
    // Large ground/wall planes shimmer and crawl ("floor glitching") with
    // nearest + no mipmaps at grazing angles. Mipmaps keep the pixelated
    // look up close and stop the flicker at distance.
    tex.minFilter = THREE.LinearMipmapLinearFilter
    tex.generateMipmaps = true
    tex.anisotropy = 4
  }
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
    const size = 256
    const [canvas, ctx] = makeCanvas(size)
    ctx.fillStyle = '#8f8271'
    ctx.fillRect(0, 0, size, size)
    const tile = 64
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
 * Fictional Indonesian packaging, drawn with the grammar of real warung
 * products — bold colour field, huge outlined brand, food/mascot medallion,
 * variant pill, promo starburst, dense fake small print — but every brand,
 * mascot and layout is invented here. No real logo or trade dress is copied.
 */
function starburst(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string): void {
  ctx.fillStyle = fill
  ctx.beginPath()
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    const rad = i % 2 === 0 ? r : r * 0.72
    const x = cx + Math.cos(a) * rad
    const y = cy + Math.sin(a) * rad
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()
}

/** Simple food/mascot medallion per product, flat shapes only. */
function drawMotif(ctx: CanvasRenderingContext2D, key: string, cx: number, cy: number): void {
  ctx.save()
  ctx.translate(cx, cy)
  if (key === 'mie-instan') {
    // Noodle bowl with steam and a chilli.
    ctx.fillStyle = '#fff7e0'
    ctx.beginPath(); ctx.arc(0, 2, 20, 0, Math.PI); ctx.fill()
    ctx.fillStyle = '#f7b731'
    ctx.beginPath(); ctx.ellipse(0, 0, 20, 6, 0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#d98a1f'; ctx.lineWidth = 2
    for (const x of [-10, -3, 4, 11]) { ctx.beginPath(); ctx.arc(x, -1, 4, Math.PI, 0); ctx.stroke() }
    ctx.fillStyle = '#c21807'
    ctx.beginPath(); ctx.ellipse(12, -6, 7, 3, -0.6, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2
    for (const x of [-8, 2]) { ctx.beginPath(); ctx.moveTo(x, -12); ctx.quadraticCurveTo(x + 4, -18, x, -24); ctx.stroke() }
  } else if (key === 'air-mineral') {
    // Mountain spring droplet.
    ctx.fillStyle = '#bfe9ff'
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.quadraticCurveTo(16, 2, 13, 12); ctx.quadraticCurveTo(8, 24, 0, 24); ctx.quadraticCurveTo(-8, 24, -13, 12); ctx.quadraticCurveTo(-16, 2, 0, -24); ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath(); ctx.ellipse(-5, 4, 4, 9, 0.4, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#1e7a4f'
    ctx.beginPath(); ctx.moveTo(-18, 24); ctx.lineTo(-6, 10); ctx.lineTo(2, 24); ctx.closePath(); ctx.fill()
    ctx.beginPath(); ctx.moveTo(-2, 24); ctx.lineTo(9, 12); ctx.lineTo(18, 24); ctx.closePath(); ctx.fill()
  } else if (key === 'kopi-sachet') {
    // Rocket coffee cup with speed lines.
    ctx.strokeStyle = '#f5b921'; ctx.lineWidth = 3
    for (const y of [-12, -4, 4]) { ctx.beginPath(); ctx.moveTo(-26, y); ctx.lineTo(-14, y); ctx.stroke() }
    ctx.fillStyle = '#fff7e0'
    ctx.fillRect(-10, -10, 24, 20)
    ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 4
    ctx.beginPath(); ctx.arc(17, 0, 7, -Math.PI / 2, Math.PI / 2); ctx.stroke()
    ctx.fillStyle = '#4a2410'
    ctx.beginPath(); ctx.ellipse(2, -10, 12, 4, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#e63b1f'
    ctx.beginPath(); ctx.moveTo(-4, 12); ctx.lineTo(2, 26); ctx.lineTo(8, 12); ctx.closePath(); ctx.fill()
  } else if (key === 'deterjen' || key === 'sabun') {
    // Flower with bubble afro.
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    for (const [x, y, r] of [[-14, -14, 7], [0, -20, 9], [14, -14, 7], [-18, -2, 5], [18, -2, 5]] as const) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
    }
    ctx.fillStyle = '#ff7ab6'
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * 10, 8 + Math.sin(a) * 10, 8, 5, a, 0, Math.PI * 2); ctx.fill()
    }
    ctx.fillStyle = '#f5b921'
    ctx.beginPath(); ctx.arc(0, 8, 7, 0, Math.PI * 2); ctx.fill()
  } else if (key === 'biskuit') {
    // Stack of round biscuits with chips.
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i % 2 ? '#d98a3a' : '#e8a94e'
      ctx.beginPath(); ctx.ellipse(0, 14 - i * 11, 20, 8, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#6b3a1f'
      for (const x of [-11, -2, 8]) { ctx.beginPath(); ctx.arc(x, 12 - i * 11, 2.4, 0, Math.PI * 2); ctx.fill() }
    }
  } else if (key === 'minyak-goreng') {
    // Golden oil drop over palm fronds.
    ctx.strokeStyle = '#1e7a4f'; ctx.lineWidth = 4
    for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) {
      ctx.beginPath(); ctx.moveTo(0, 22); ctx.quadraticCurveTo(Math.sin(a) * 22, 4, Math.sin(a) * 28, -8 - Math.cos(a) * 8); ctx.stroke()
    }
    ctx.fillStyle = '#ffd23a'
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.quadraticCurveTo(13, -2, 10, 8); ctx.quadraticCurveTo(6, 18, 0, 18); ctx.quadraticCurveTo(-6, 18, -10, 8); ctx.quadraticCurveTo(-13, -2, 0, -24); ctx.fill()
  } else if (key === 'beras') {
    // Rice sheaf.
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 3
    for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) {
      ctx.beginPath(); ctx.moveTo(0, 24); ctx.quadraticCurveTo(Math.sin(a) * 16, 0, Math.sin(a) * 24, -20); ctx.stroke()
      ctx.fillStyle = '#e8c95a'
      ctx.beginPath(); ctx.ellipse(Math.sin(a) * 24, -20, 4, 8, a, 0, Math.PI * 2); ctx.fill()
    }
    ctx.fillStyle = '#1e7a4f'; ctx.fillRect(-9, 12, 18, 6)
  } else if (key === 'telur') {
    for (const [x, y] of [[-13, 8], [0, 2], [13, 8], [-7, -10], [8, -10]] as const) {
      ctx.fillStyle = '#fff3d6'
      ctx.beginPath(); ctx.ellipse(x, y, 9, 12, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = 'rgba(217,138,58,0.5)'
      ctx.beginPath(); ctx.ellipse(x - 3, y - 4, 3, 5, 0.3, 0, Math.PI * 2); ctx.fill()
    }
  } else {
    // Keripik: chilli flames.
    ctx.fillStyle = '#f5b921'
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.quadraticCurveTo(20, -4, 12, 14); ctx.quadraticCurveTo(6, 26, 0, 26); ctx.quadraticCurveTo(-14, 20, -12, 2); ctx.quadraticCurveTo(-10, -12, 0, -26); ctx.fill()
    ctx.fillStyle = '#e63b1f'
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(11, 0, 6, 13); ctx.quadraticCurveTo(2, 20, 0, 20); ctx.quadraticCurveTo(-8, 14, -6, 2); ctx.quadraticCurveTo(-4, -6, 0, -12); ctx.fill()
  }
  ctx.restore()
}

export function productTexture(
  key: string,
  color: string,
  accent: string,
  brand: string,
  variant: string,
): THREE.CanvasTexture {
  return cached(`product:${key}`, () => {
    const size = 128
    const [canvas, ctx] = makeCanvas(size)
    // Bold colour field with a lighter top glow and diagonal swoosh.
    const grad = ctx.createLinearGradient(0, 0, 0, size)
    grad.addColorStop(0, accent)
    grad.addColorStop(0.35, color)
    grad.addColorStop(1, color)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
    ctx.fillStyle = 'rgba(255,255,255,0.88)'
    ctx.beginPath()
    ctx.moveTo(0, 88); ctx.quadraticCurveTo(64, 62, 128, 92); ctx.lineTo(128, 128); ctx.lineTo(0, 128)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, 98); ctx.quadraticCurveTo(64, 74, 128, 102); ctx.lineTo(128, 128); ctx.lineTo(0, 128)
    ctx.closePath(); ctx.fill()
    // Brand: huge, outlined, slightly slanted like real pack lettering.
    ctx.save()
    ctx.translate(64, 26)
    ctx.transform(1, 0, -0.08, 1, 0, 0)
    ctx.textAlign = 'center'
    const words = brand.split(' ')
    ctx.font = '900 21px Arial, sans-serif'
    words.forEach((word, i) => {
      const y = words.length > 1 ? i * 20 - 4 : 6
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.55)'
      ctx.strokeText(word, 0, y)
      ctx.fillStyle = '#ffffff'
      ctx.fillText(word, 0, y)
    })
    ctx.restore()
    // Medallion.
    ctx.fillStyle = 'rgba(255,255,255,0.95)'
    ctx.beginPath(); ctx.arc(52, 74, 30, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = accent; ctx.lineWidth = 4
    ctx.beginPath(); ctx.arc(52, 74, 30, 0, Math.PI * 2); ctx.stroke()
    drawMotif(ctx, key, 52, 74)
    // Promo starburst.
    starburst(ctx, 104, 58, 19, '#f5b921')
    ctx.fillStyle = '#c21807'
    ctx.font = '900 9px Arial, sans-serif'; ctx.textAlign = 'center'
    ctx.fillText('PROMO!', 104, 56)
    ctx.fillText('HEMAT', 104, 66)
    // Variant pill.
    ctx.fillStyle = '#26221c'
    ctx.beginPath(); ctx.roundRect(14, 106, 100, 15, 7); ctx.fill()
    ctx.fillStyle = '#f7efd8'
    ctx.font = '900 10px Arial, sans-serif'
    ctx.fillText(variant.slice(0, 18), 64, 117)
    // Fake small print + barcode corner.
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    for (let i = 0; i < 3; i++) ctx.fillRect(6, 44 + i * 5, 26 - i * 5, 2)
    ctx.fillStyle = '#ffffff'; ctx.fillRect(104, 104, 20, 18)
    ctx.fillStyle = '#111111'
    for (let x = 106; x < 122; x += 2) if ((x * 7) % 3) ctx.fillRect(x, 106, 1, 12)
    noise(ctx, size, brand.length * 13 + variant.length, 0.08)
    return canvas
  })
}

/** Printed cardboard carton face: kraft board, big fictional brand, contents. */
export function cartonTexture(brand: string, color: string, sub: string): THREE.CanvasTexture {
  return cached(`carton:${brand}:${sub}`, () => {
    const w = 128; const h = 96
    const canvas = document.createElement('canvas')
    canvas.width = w; canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#c49a68'; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(0, 0, w, 10)
    ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.strokeRect(5, 5, w - 10, h - 10)
    ctx.textAlign = 'center'
    ctx.fillStyle = color
    ctx.font = '900 24px Arial, sans-serif'
    brand.split(' ').forEach((word, i) => ctx.fillText(word, w / 2, 38 + i * 24))
    ctx.fillStyle = '#c21807'
    ctx.font = '900 13px Arial, sans-serif'
    ctx.fillText(sub, w / 2, h - 14)
    ctx.fillStyle = 'rgba(0,0,0,0.45)'
    ctx.font = 'bold 7px monospace'
    ctx.fillText('JANGAN DIBANTING · SIMPAN DI TEMPAT KERING', w / 2, 16)
    noise(ctx, w, brand.length * 31, 0.1)
    return canvas
  })
}

/** Handwritten price sign on white card, like the rice-bin signs. */
export function priceSignTexture(text: string): THREE.CanvasTexture {
  return cached(`pricesign:${text}`, () => {
    const w = 96; const h = 48
    const canvas = document.createElement('canvas')
    canvas.width = w; canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#f7f2e4'; ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.strokeRect(2, 2, w - 4, h - 4)
    ctx.fillStyle = '#33302a'; ctx.textAlign = 'center'
    ctx.font = `900 ${text.length > 10 ? 15 : 24}px "Comic Sans MS", Arial, sans-serif`
    ctx.save(); ctx.translate(w / 2, h / 2 + 8); ctx.rotate(-0.02)
    ctx.fillText(text, 0, 0); ctx.restore()
    return canvas
  })
}

/** Warung sign board: wide canvas matching the parapet plane aspect. */
export function signTexture(): THREE.CanvasTexture {
  return cached('sign', () => {
    const w = 512
    const h = 96
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#1e7a4f'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#f5b921'
    ctx.fillRect(0, h - 22, w, 22)
    ctx.strokeStyle = '#f7efd8'
    ctx.lineWidth = 4
    ctx.strokeRect(5, 5, w - 10, h - 10)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fff4dc'
    ctx.font = '900 52px Arial, sans-serif'
    ctx.fillText('WARUNG 24', w / 2, 56)
    ctx.fillStyle = '#26221c'
    ctx.font = '900 16px Arial, sans-serif'
    ctx.fillText('BUKA 24 JAM - MURAH - LENGKAP', w / 2, h - 6)
    noise(ctx, w, 21, 0.05)
    return canvas
  })
}

/** Wide banner (spanduk) with text fitted to the canvas, never clipped. */
export function bannerTexture(text: string, bg = '#f7f2e4', fg = '#26221c'): THREE.CanvasTexture {
  return cached(`banner:${text}:${bg}`, () => {
    const w = 512
    const h = 72
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#c93a2e'
    ctx.fillRect(0, 0, w, 7)
    ctx.fillRect(0, h - 7, w, 7)
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    let size = 40
    ctx.font = `900 ${size}px Arial, sans-serif`
    while (ctx.measureText(text).width > w - 36 && size > 12) {
      size -= 2
      ctx.font = `900 ${size}px Arial, sans-serif`
    }
    ctx.fillText(text, w / 2, h / 2 + size * 0.36)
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


/** Painted face for NPC heads: skin, eyes, brows, nose, mouth, blush. */
export function faceTexture(skin: string, variant: number): THREE.CanvasTexture {
  return cached(`face:${skin}:${variant}`, () => {
    const size = 128
    const [canvas, ctx] = makeCanvas(size)
    // Oval face mask with transparent corners so the plane blends into
    // the head sphere instead of reading as a pasted square.
    ctx.clearRect(0, 0, size, size)
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(64, 64, 56, 62, 0, 0, Math.PI * 2)
    ctx.clip()
    ctx.fillStyle = skin
    ctx.fillRect(0, 0, size, size)
    // Soft shading at the edges so the flat face reads as a rounded head.
    const grad = ctx.createRadialGradient(64, 58, 20, 64, 64, 78)
    grad.addColorStop(0, 'rgba(255,255,255,0.10)')
    grad.addColorStop(1, 'rgba(60,30,10,0.28)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
    // Ears hinted at the sides.
    ctx.fillStyle = 'rgba(90,50,25,0.35)'
    ctx.beginPath(); ctx.ellipse(4, 66, 5, 10, 0, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(124, 66, 5, 10, 0, 0, Math.PI * 2); ctx.fill()
    // Brows.
    ctx.strokeStyle = '#241a12'; ctx.lineWidth = 5; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(28, 46); ctx.quadraticCurveTo(40, 41, 52, 45); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(76, 45); ctx.quadraticCurveTo(88, 41, 100, 46); ctx.stroke()
    // Eyes with whites, iris, highlight, upper lash line.
    for (const cx of [40, 88]) {
      ctx.fillStyle = '#fffaf0'
      ctx.beginPath(); ctx.ellipse(cx, 58, 11, 7, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#2a1a10'
      ctx.beginPath(); ctx.arc(cx, 58, 4.6, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath(); ctx.arc(cx + 1.6, 56.4, 1.5, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#241a12'; ctx.lineWidth = 3
      ctx.beginPath(); ctx.ellipse(cx, 57, 11, 7, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke()
    }
    // Nose: bridge shadow + nostrils.
    ctx.strokeStyle = 'rgba(90,50,25,0.55)'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.moveTo(66, 62); ctx.quadraticCurveTo(70, 76, 64, 82); ctx.stroke()
    ctx.fillStyle = 'rgba(70,38,18,0.7)'
    ctx.beginPath(); ctx.ellipse(57, 84, 3, 2, 0, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(71, 84, 3, 2, 0, 0, Math.PI * 2); ctx.fill()
    // Mouth: variant 0 smile, 1 neutral, 2 moustache + smile (bapak).
    if (variant === 2) {
      ctx.fillStyle = '#2c2018'
      ctx.beginPath(); ctx.ellipse(64, 94, 20, 6, 0, 0, Math.PI); ctx.fill()
    }
    ctx.strokeStyle = '#8a4632'; ctx.lineWidth = 4
    ctx.beginPath()
    if (variant === 1) { ctx.moveTo(50, 100); ctx.lineTo(78, 100) }
    else ctx.arc(64, 94, 15, Math.PI * 0.18, Math.PI * 0.82)
    ctx.stroke()
    ctx.fillStyle = 'rgba(217,122,106,0.30)'
    ctx.beginPath(); ctx.ellipse(26, 80, 10, 6, 0, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(102, 80, 10, 6, 0, 0, Math.PI * 2); ctx.fill()
    noise(ctx, size, variant * 17 + skin.length, 0.05)
    ctx.restore()
    return canvas
  })
}

/** Daily Indonesian cloth: batik / daster floral / sarung plaid / plain. */
export function clothingTexture(
  pattern: 'batik' | 'daster' | 'sarung' | 'plain',
  base: string,
  accent: string,
): THREE.CanvasTexture {
  return cached(`cloth:${pattern}:${base}:${accent}`, () => {
    const size = 128
    const [canvas, ctx] = makeCanvas(size)
    ctx.fillStyle = base
    ctx.fillRect(0, 0, size, size)
    const rand = rng(base.length * 41 + pattern.length * 7)
    if (pattern === 'batik') {
      ctx.strokeStyle = accent; ctx.lineWidth = 2
      for (let y = 8; y < size; y += 24) {
        for (let x = 8; x < size; x += 24) {
          ctx.beginPath(); ctx.arc(x + ((y / 24) % 2) * 12, y, 7, 0, Math.PI * 2); ctx.stroke()
          ctx.fillStyle = accent
          ctx.beginPath(); ctx.arc(x + ((y / 24) % 2) * 12, y, 2.2, 0, Math.PI * 2); ctx.fill()
        }
      }
    } else if (pattern === 'daster') {
      for (let i = 0; i < 26; i++) {
        const x = rand() * size; const y = rand() * size
        ctx.fillStyle = accent
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2
          ctx.beginPath()
          ctx.ellipse(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4.5, 3, a, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = '#f7efd8'
        ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill()
      }
    } else if (pattern === 'sarung') {
      ctx.fillStyle = accent
      for (let x = 0; x < size; x += 32) ctx.fillRect(x, 0, 9, size)
      ctx.globalAlpha = 0.55
      for (let y = 0; y < size; y += 32) ctx.fillRect(0, y, size, 9)
      ctx.globalAlpha = 1
      ctx.fillStyle = 'rgba(247,239,216,0.8)'
      for (let x = 14; x < size; x += 32) ctx.fillRect(x, 0, 2, size)
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.08)'
      for (let y = 0; y < size; y += 6) ctx.fillRect(0, y, size, 2)
    }
    noise(ctx, size, 23, 0.06)
    return canvas
  })
}

/** Kampung house facade: painted wall, window with curtain, door, vents. */
export function facadeTexture(base: string, trim: string, seed: number): THREE.CanvasTexture {
  return cached(`facade:${base}:${trim}:${seed}`, () => {
    const w = 256; const h = 256
    const canvas = document.createElement('canvas')
    canvas.width = w; canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h)
    const rand = rng(seed * 131 + 7)
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `rgba(90,70,50,${0.03 + rand() * 0.06})`
      ctx.beginPath(); ctx.arc(rand() * w, rand() * h, 6 + rand() * 26, 0, Math.PI * 2); ctx.fill()
    }
    // Grime at the bottom, trim band at the top.
    ctx.fillStyle = 'rgba(70,60,45,0.35)'; ctx.fillRect(0, h - 26, w, 26)
    ctx.fillStyle = trim; ctx.fillRect(0, 0, w, 16)
    // Window with frame, glass, curtain, bars.
    ctx.fillStyle = '#f2ead8'; ctx.fillRect(28, 58, 84, 104)
    ctx.fillStyle = '#33414e'; ctx.fillRect(36, 66, 68, 88)
    ctx.fillStyle = 'rgba(180,220,240,0.5)'; ctx.fillRect(40, 70, 26, 80)
    ctx.fillStyle = trim; ctx.fillRect(36, 66, 20, 88); ctx.fillRect(84, 66, 20, 88)
    ctx.strokeStyle = 'rgba(30,30,30,0.8)'; ctx.lineWidth = 3
    for (let x = 48; x < 104; x += 14) { ctx.beginPath(); ctx.moveTo(x, 66); ctx.lineTo(x, 154); ctx.stroke() }
    // Door with panels and handle.
    ctx.fillStyle = trim; ctx.fillRect(158, 74, 66, 182)
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3
    ctx.strokeRect(168, 88, 46, 62); ctx.strokeRect(168, 162, 46, 76)
    ctx.fillStyle = '#d9b23a'; ctx.beginPath(); ctx.arc(214, 168, 5, 0, Math.PI * 2); ctx.fill()
    // Vent blocks (roster) above the door.
    ctx.fillStyle = 'rgba(0,0,0,0.4)'
    for (let i = 0; i < 5; i++) ctx.fillRect(160 + i * 13, 34, 8, 22)
    noise(ctx, w, seed, 0.07)
    return canvas
  })
}

/**
 * Shared packaging atlas: every product label in ONE 1024x768 canvas
 * (4x3 grid of 256px cells), so all shelf products share a single texture
 * upload. Original fictional designs only — invented brands, colors, logos
 * and layouts; category read comes from shape + big brand type readable at
 * 2 m. Cell order follows the PRODUCTS catalogue order.
 */
export const ATLAS_COLS = 4
export const ATLAS_ROWS = 3

export function packagingAtlas(
  products: { id: string; brand: string; variant: string; color: string; accent: string }[],
): THREE.CanvasTexture {
  return cached('packaging-atlas', () => {
    const cell = 256
    const canvas = document.createElement('canvas')
    canvas.width = ATLAS_COLS * cell
    canvas.height = ATLAS_ROWS * cell
    const ctx = canvas.getContext('2d')!
    products.forEach((p, i) => {
      const x = (i % ATLAS_COLS) * cell
      const y = Math.floor(i / ATLAS_COLS) * cell
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, cell, cell)
      ctx.clip()
      ctx.fillStyle = p.color
      ctx.fillRect(x, y, cell, cell)
      // Layout varies by cell so neighbours never share a composition.
      ctx.fillStyle = p.accent
      if (i % 3 === 0) {
        ctx.beginPath()
        ctx.moveTo(x, y + cell * 0.62)
        ctx.lineTo(x + cell, y + cell * 0.38)
        ctx.lineTo(x + cell, y + cell)
        ctx.lineTo(x, y + cell)
        ctx.closePath()
        ctx.fill()
      } else if (i % 3 === 1) {
        ctx.fillRect(x, y + cell * 0.68, cell, cell * 0.32)
        ctx.fillRect(x, y, cell, cell * 0.1)
      } else {
        ctx.beginPath()
        ctx.arc(x + cell * 0.82, y + cell * 0.2, cell * 0.34, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillRect(x, y + cell * 0.86, cell, cell * 0.14)
      }
      // Original logo medallion: star badge with brand initial.
      const cx = x + cell * 0.5
      const cy = y + cell * 0.34
      ctx.fillStyle = '#fff8e8'
      ctx.beginPath()
      for (let s = 0; s < 12; s++) {
        const a = (s / 12) * Math.PI * 2
        const r = s % 2 ? cell * 0.13 : cell * 0.17
        const px = cx + Math.cos(a) * r
        const py = cy + Math.sin(a) * r
        if (s === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = p.color
      ctx.font = `900 ${cell * 0.16}px Arial, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(p.brand.charAt(0), cx, cy + 2)
      // Brand, huge and slanted, auto-shrunk to fit.
      ctx.save()
      ctx.translate(cx, y + cell * 0.6)
      ctx.transform(1, 0, -0.12, 1, 0, 0)
      let size = cell * 0.19
      ctx.font = `900 italic ${size}px Arial, sans-serif`
      while (ctx.measureText(p.brand).width > cell * 0.92 && size > 18) {
        size -= 4
        ctx.font = `900 italic ${size}px Arial, sans-serif`
      }
      ctx.lineWidth = size * 0.16
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'
      ctx.strokeText(p.brand, 0, 0)
      ctx.fillStyle = '#ffffff'
      ctx.fillText(p.brand, 0, 0)
      ctx.restore()
      // Variant pill.
      ctx.font = `700 ${cell * 0.075}px Arial, sans-serif`
      const w = Math.min(cell * 0.9, ctx.measureText(p.variant).width + cell * 0.12)
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.beginPath()
      ctx.roundRect(cx - w / 2, y + cell * 0.74, w, cell * 0.11, cell * 0.055)
      ctx.fill()
      ctx.fillStyle = '#fff8e8'
      ctx.fillText(p.variant, cx, y + cell * 0.8)
      ctx.restore()
    })
    return canvas
  })
}
