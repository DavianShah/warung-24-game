/**
 * Shared material cache. One material per surface type keeps draw calls and
 * GPU state changes low. Materials are cheap Lambert/Basic only.
 */

import * as THREE from 'three'
import {
  asphaltTexture,
  cardboardTexture,
  cartonTexture,
  priceSignTexture,
  bannerTexture,
  ceilingTexture,
  clockTexture,
  curtainTexture,
  floorTileTexture,
  fridgeGlassTexture,
  metalTexture,
  neonSignTexture,
  priceTagTexture,
  ATLAS_COLS,
  ATLAS_ROWS,
  packagingAtlas,
  signTexture,
  streetGlowTexture,
  wallTexture,
} from './textures'
import { PRODUCTS, type Product } from '../products'

const cache = new Map<string, THREE.Material>()

function get<T extends THREE.Material>(key: string, build: () => T): T {
  const hit = cache.get(key)
  if (hit) return hit as T
  const mat = build()
  cache.set(key, mat)
  return mat
}

export function floorMaterial(): THREE.MeshLambertMaterial {
  return get('floor', () => {
    const tex = floorTileTexture()
    tex.repeat.set(4, 7)
    return new THREE.MeshLambertMaterial({ map: tex })
  })
}

export function wallMaterial(): THREE.MeshLambertMaterial {
  return get('wall', () => {
    const tex = wallTexture()
    tex.repeat.set(2, 1)
    return new THREE.MeshLambertMaterial({ map: tex })
  })
}

export function ceilingMaterial(): THREE.MeshLambertMaterial {
  return get('ceiling', () => {
    const tex = ceilingTexture()
    tex.repeat.set(3, 5)
    return new THREE.MeshLambertMaterial({ map: tex })
  })
}

export function metalMaterial(): THREE.MeshLambertMaterial {
  return get('metal', () => new THREE.MeshLambertMaterial({ map: metalTexture() }))
}

export function darkMetalMaterial(): THREE.MeshLambertMaterial {
  return get('dark-metal', () => new THREE.MeshLambertMaterial({ color: 0x4a4f52 }))
}

export function woodMaterial(): THREE.MeshLambertMaterial {
  return get('wood', () => new THREE.MeshLambertMaterial({ color: 0x7a5330 }))
}

/** Painted plywood of the checkout counter, a different tone than the shelf wood. */
export function counterMaterial(): THREE.MeshLambertMaterial {
  return get('counter', () => new THREE.MeshLambertMaterial({ color: 0x8a5a34 }))
}

export function counterTopMaterial(): THREE.MeshLambertMaterial {
  return get('counter-top', () => new THREE.MeshLambertMaterial({ color: 0xa8825a }))
}

export function asphaltMaterial(): THREE.MeshLambertMaterial {
  return get('asphalt', () => {
    const tex = asphaltTexture()
    tex.repeat.set(8, 6)
    return new THREE.MeshLambertMaterial({ map: tex })
  })
}

export function streetGlowMaterial(): THREE.MeshBasicMaterial {
  return get('street-glow', () =>
    new THREE.MeshBasicMaterial({
      map: streetGlowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    }),
  )
}

export function neonSignMaterial(): THREE.MeshBasicMaterial {
  return get('neon', () => new THREE.MeshBasicMaterial({ map: neonSignTexture() }))
}

export function clockMaterial(): THREE.MeshBasicMaterial {
  return get('clock', () =>
    new THREE.MeshBasicMaterial({ map: clockTexture(), transparent: true }),
  )
}

export function priceTagMaterial(): THREE.MeshLambertMaterial {
  return get('price-tag', () => new THREE.MeshLambertMaterial({ map: priceTagTexture() }))
}

export function cardboardMaterial(): THREE.MeshLambertMaterial {
  return get('cardboard', () => new THREE.MeshLambertMaterial({ map: cardboardTexture() }))
}

export function curtainMaterial(): THREE.MeshLambertMaterial {
  return get('curtain', () => new THREE.MeshLambertMaterial({ map: curtainTexture() }))
}

export function glassMaterial(): THREE.MeshLambertMaterial {
  return get('glass', () =>
    new THREE.MeshLambertMaterial({
      color: 0xbfe6ee,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  )
}

/** Raycast-only material: never drawn, only hit by the raycaster. */
export function invisibleMaterial(): THREE.MeshBasicMaterial {
  return get('invisible', () => {
    const mat = new THREE.MeshBasicMaterial({ visible: false })
    return mat
  })
}

export function fridgeGlassMaterial(): THREE.MeshLambertMaterial {
  return get('fridge-glass', () =>
    new THREE.MeshLambertMaterial({
      map: fridgeGlassTexture(),
      transparent: true,
      opacity: 0.55,
    }),
  )
}

export function fridgeBodyMaterial(): THREE.MeshLambertMaterial {
  return get('fridge-body', () => new THREE.MeshLambertMaterial({ color: 0xcfd8d4 }))
}

export function fluorescentMaterial(): THREE.MeshBasicMaterial {
  return get('fluorescent', () => new THREE.MeshBasicMaterial({ color: 0xfff6e6 }))
}

export function fridgeGlowMaterial(): THREE.MeshBasicMaterial {
  return get('fridge-glow', () => new THREE.MeshBasicMaterial({ color: 0xd8f4ff }))
}

export function productMaterial(product: Product): THREE.MeshLambertMaterial {
  return get(`product:${product.id}`, () => {
    // Shared packaging atlas: one texture upload for every product; each
    // material clones the texture transform to its atlas cell.
    const atlas = packagingAtlas(PRODUCTS)
    const index = Math.max(0, PRODUCTS.findIndex((p) => p.id === product.id))
    const map = atlas.clone()
    map.needsUpdate = true
    // Anti-glitch: linear magnification + anisotropy stop shimmer while
    // walking; inset UVs a hair so mipmaps never bleed neighbouring cells.
    map.magFilter = THREE.LinearFilter
    map.anisotropy = 8
    const pad = 0.002
    map.repeat.set(1 / ATLAS_COLS - pad * 2, 1 / ATLAS_ROWS - pad * 2)
    map.offset.set(
      (index % ATLAS_COLS) / ATLAS_COLS + pad,
      1 - (Math.floor(index / ATLAS_COLS) + 1) / ATLAS_ROWS + pad,
    )
    return new THREE.MeshLambertMaterial({ map })
  })
}

export function plainMaterial(key: string, color: number): THREE.MeshLambertMaterial {
  return get(`plain:${key}`, () => new THREE.MeshLambertMaterial({ color }))
}

export function posterMaterial(key: string, map: THREE.Texture): THREE.MeshLambertMaterial {
  return get(`poster:${key}`, () => new THREE.MeshLambertMaterial({ map }))
}

export function cartonMaterial(brand: string, color: string, sub: string): THREE.MeshLambertMaterial {
  return get(`carton:${brand}:${sub}`, () =>
    new THREE.MeshLambertMaterial({ map: cartonTexture(brand, color, sub) }),
  )
}

export function priceSignMaterial(text: string): THREE.MeshBasicMaterial {
  return get(`pricesign:${text}`, () =>
    new THREE.MeshBasicMaterial({ map: priceSignTexture(text) }),
  )
}

export function bannerMaterial(text: string, bg?: string, fg?: string): THREE.MeshBasicMaterial {
  return get(`banner:${text}:${bg ?? ''}`, () =>
    new THREE.MeshBasicMaterial({ map: bannerTexture(text, bg, fg) }),
  )
}

export function signTextureMaterial(): THREE.MeshLambertMaterial {
  return get('sign', () => new THREE.MeshLambertMaterial({ map: signTexture() }))
}

/** Dispose every cached material and texture (used on unmount in dev). */
export function disposeMaterials(): void {
  for (const mat of cache.values()) {
    const map = (mat as THREE.MeshLambertMaterial).map
    if (map) map.dispose()
    mat.dispose()
  }
  cache.clear()
}
