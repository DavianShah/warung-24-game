/**
 * Shared material cache. One material per surface type keeps draw calls and
 * GPU state changes low. Materials are cheap Lambert/Basic only.
 */

import * as THREE from 'three'
import {
  cardboardTexture,
  curtainTexture,
  floorTileTexture,
  fridgeGlassTexture,
  metalTexture,
  productTexture,
  signTexture,
  wallTexture,
} from './textures'
import type { Product } from '../products'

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
  return get('ceiling', () => new THREE.MeshLambertMaterial({ color: 0xd7d2c4 }))
}

export function metalMaterial(): THREE.MeshLambertMaterial {
  return get('metal', () => new THREE.MeshLambertMaterial({ map: metalTexture() }))
}

export function darkMetalMaterial(): THREE.MeshLambertMaterial {
  return get('dark-metal', () => new THREE.MeshLambertMaterial({ color: 0x4a4f52 }))
}

export function woodMaterial(): THREE.MeshLambertMaterial {
  return get('wood', () => new THREE.MeshLambertMaterial({ color: 0x6e4a2c }))
}

export function counterMaterial(): THREE.MeshLambertMaterial {
  return get('counter', () => new THREE.MeshLambertMaterial({ color: 0x9c7a52 }))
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
  return get('fluorescent', () => new THREE.MeshBasicMaterial({ color: 0xf4ffe8 }))
}

export function fridgeGlowMaterial(): THREE.MeshBasicMaterial {
  return get('fridge-glow', () => new THREE.MeshBasicMaterial({ color: 0xd8f4ff }))
}

export function productMaterial(product: Product): THREE.MeshLambertMaterial {
  return get(`product:${product.id}`, () =>
    new THREE.MeshLambertMaterial({
      map: productTexture(product.id, product.color, product.accent, product.brand, product.variant),
    }),
  )
}

export function plainMaterial(key: string, color: number): THREE.MeshLambertMaterial {
  return get(`plain:${key}`, () => new THREE.MeshLambertMaterial({ color }))
}

export function posterMaterial(key: string, map: THREE.Texture): THREE.MeshLambertMaterial {
  return get(`poster:${key}`, () => new THREE.MeshLambertMaterial({ map }))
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
