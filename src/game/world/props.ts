/**
 * Reusable low-poly prop builders. Everything returns plain Three.js objects
 * so they can be composed freely inside Shop.ts.
 */

import * as THREE from 'three'
import type { Product } from '../products'
import { productMaterial } from './materials'

/** Shared geometries: created once, reused by every prop. */
const geo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  plane: new THREE.PlaneGeometry(1, 1),
  bottle: new THREE.CylinderGeometry(0.035, 0.04, 0.24, 6),
  bottleCap: new THREE.CylinderGeometry(0.018, 0.018, 0.03, 6),
  can: new THREE.CylinderGeometry(0.045, 0.045, 0.13, 8),
  egg: new THREE.SphereGeometry(0.025, 6, 4),
  // Pillow pouch: subdivided unit box (depth 0.36) with a rectangular
  // front, slightly bulging middle and flat crimped seals top/bottom.
  // Box UVs keep the label upright on the front (+z) face.
  pouch: (() => {
    const g = new THREE.BoxGeometry(1, 1, 0.36, 6, 8, 2)
    const pos = g.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const z = pos.getZ(i)
      const bulge = Math.max(0, 1 - (2 * x) ** 2) * Math.max(0, 1 - (2 * y) ** 2)
      let nz = z + Math.sign(z) * bulge * 0.07
      if (Math.abs(y) > 0.4) nz *= 0.22 // crimped seal
      pos.setZ(i, nz)
    }
    g.computeVertexNormals()
    return g
  })(),
}

/** Shared unit geometries for persistent product slots. */
export function packetGeometry(): THREE.BufferGeometry {
  return geo.pouch
}

export function bottleGeometry(): THREE.BufferGeometry {
  return geo.bottle
}

export function boxMesh(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo.box, material)
  mesh.scale.set(w, h, d)
  return mesh
}

export function at<T extends THREE.Object3D>(obj: T, x: number, y: number, z: number): T {
  obj.position.set(x, y, z)
  return obj
}

/** Metal bolt-together shelf: 4 posts + horizontal boards. */
export function shelfUnit(
  width: number,
  height: number,
  depth: number,
  levels: number,
  postMat: THREE.Material,
  boardMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group()
  const post = 0.035
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = boxMesh(post, height, post, postMat)
      at(p, (sx * (width - post)) / 2, height / 2, (sz * (depth - post)) / 2)
      group.add(p)
    }
  }
  for (let i = 0; i < levels; i++) {
    const y = 0.12 + (i * (height - 0.2)) / (levels - 1)
    const board = boxMesh(width, 0.025, depth, boardMat)
    at(board, 0, y, 0)
    group.add(board)
  }
  return group
}

/** A row of upright product packets as one InstancedMesh (one draw call). */
export function packetRow(
  product: Product,
  count: number,
  maxPerRow: number,
  spacing = 0.115,
): THREE.InstancedMesh {
  const visible = Math.max(0, Math.min(count, maxPerRow))
  const mesh = new THREE.InstancedMesh(geo.pouch, productMaterial(product), Math.max(visible, 1))
  mesh.count = visible
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const s = new THREE.Vector3(0.1, 0.19, 0.1)
  const p = new THREE.Vector3()
  for (let i = 0; i < visible; i++) {
    p.set((i - (visible - 1) / 2) * spacing, 0.095, 0)
    m.compose(p, q, s)
    mesh.setMatrixAt(i, m)
  }
  mesh.instanceMatrix.needsUpdate = true
  return mesh
}

/** A row of bottles. */
export function bottleRow(
  product: Product,
  count: number,
  maxPerRow: number,
  spacing = 0.085,
): THREE.InstancedMesh {
  const visible = Math.max(0, Math.min(count, maxPerRow))
  const mesh = new THREE.InstancedMesh(geo.bottle, productMaterial(product), Math.max(visible, 1))
  mesh.count = visible
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const s = new THREE.Vector3(1, 1, 1)
  const p = new THREE.Vector3()
  for (let i = 0; i < visible; i++) {
    p.set((i - (visible - 1) / 2) * spacing, 0.12, 0)
    m.compose(p, q, s)
    mesh.setMatrixAt(i, m)
  }
  mesh.instanceMatrix.needsUpdate = true
  return mesh
}

/** Bottles filling a width, wrapping into rows behind each other. */
export function bottleCluster(
  product: Product,
  count: number,
  maxCols = 8,
  spacing = 0.085,
): THREE.InstancedMesh {
  const total = Math.max(0, count)
  const cols = Math.max(1, Math.min(total, maxCols))
  const mesh = new THREE.InstancedMesh(geo.bottle, productMaterial(product), Math.max(total, 1))
  mesh.count = total
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const s = new THREE.Vector3(1, 1, 1)
  const p = new THREE.Vector3()
  for (let i = 0; i < total; i++) {
    const col = i % cols
    const row = Math.floor(i / cols)
    const inRow = Math.min(cols, total - row * cols)
    p.set((col - (inRow - 1) / 2) * spacing, 0.12, row * 0.07)
    m.compose(p, q, s)
    mesh.setMatrixAt(i, m)
  }
  mesh.instanceMatrix.needsUpdate = true
  return mesh
}

/**
 * Fill the first `count` instances of a persistent InstancedMesh using a
 * grid layout (columns across, rows backwards). The mesh keeps its full
 * capacity forever, so syncing stock never allocates a new mesh.
 */
export function fillGrid(
  mesh: THREE.InstancedMesh,
  count: number,
  cols: number,
  spacingX: number,
  spacingZ: number,
  y: number,
  scale: THREE.Vector3,
): void {
  const total = Math.max(0, Math.min(count, mesh.instanceMatrix.count))
  mesh.count = total
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const p = new THREE.Vector3()
  const c = Math.max(1, cols)
  for (let i = 0; i < total; i++) {
    const col = i % c
    const row = Math.floor(i / c)
    const inRow = Math.min(c, total - row * c)
    p.set((col - (inRow - 1) / 2) * spacingX, y, row * spacingZ)
    m.compose(p, q, scale)
    mesh.setMatrixAt(i, m)
  }
  mesh.instanceMatrix.needsUpdate = true
}

/** Bottle caps for the fridge door rows (cheap detail). */
export function bottleCapRow(count: number, spacing = 0.085, y = 0.255): THREE.InstancedMesh {
  const mat = new THREE.MeshLambertMaterial({ color: 0xd9e6ef })
  const mesh = new THREE.InstancedMesh(geo.bottleCap, mat, Math.max(count, 1))
  mesh.count = count
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const s = new THREE.Vector3(1, 1, 1)
  const p = new THREE.Vector3()
  for (let i = 0; i < count; i++) {
    p.set((i - (count - 1) / 2) * spacing, y, 0)
    m.compose(p, q, s)
    mesh.setMatrixAt(i, m)
  }
  mesh.instanceMatrix.needsUpdate = true
  return mesh
}

/** Stack of eggs in a cardboard tray. */
export function eggTray(eggs: number): THREE.Group {
  const group = new THREE.Group()
  const trayMat = new THREE.MeshLambertMaterial({ color: 0xc9a86a })
  const eggMat = new THREE.MeshLambertMaterial({ color: 0xe9d8b4 })
  const tray = boxMesh(0.42, 0.05, 0.3, trayMat)
  at(tray, 0, 0.025, 0)
  group.add(tray)
  const visible = Math.min(eggs, 10)
  const inst = new THREE.InstancedMesh(geo.egg, eggMat, Math.max(visible, 1))
  inst.count = visible
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const s = new THREE.Vector3(1, 1.3, 1)
  const p = new THREE.Vector3()
  for (let i = 0; i < visible; i++) {
    const col = i % 5
    const row = Math.floor(i / 5)
    p.set((col - 2) * 0.075, 0.075, (row - 0.5) * 0.12)
    m.compose(p, q, s)
    inst.setMatrixAt(i, m)
  }
  inst.instanceMatrix.needsUpdate = true
  group.add(inst)
  return group
}

/** Rice sack. */
export function riceSack(material: THREE.Material): THREE.Mesh {
  const sack = boxMesh(0.42, 0.3, 0.26, material)
  at(sack, 0, 0.15, 0)
  return sack
}

/** Hanging strip of sachets, hung from the ceiling on a nail. */
export function hangingStrip(product: Product, count: number): THREE.Group {
  const group = new THREE.Group()
  const string = boxMesh(0.006, 0.7, 0.006, new THREE.MeshBasicMaterial({ color: 0x2a2a2a }))
  at(string, 0, 0.35, 0)
  group.add(string)
  const visible = Math.min(count, 6)
  const inst = new THREE.InstancedMesh(geo.box, productMaterial(product), Math.max(visible, 1))
  inst.count = visible
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const s = new THREE.Vector3(0.12, 0.16, 0.03)
  const p = new THREE.Vector3()
  for (let i = 0; i < visible; i++) {
    p.set(0, 0.66 - i * 0.13, 0)
    m.compose(p, q, s)
    inst.setMatrixAt(i, m)
  }
  inst.instanceMatrix.needsUpdate = true
  group.add(inst)
  return group
}

/** Fluorescent tube on the ceiling. */
export function fluorescentTube(length: number): THREE.Group {
  const group = new THREE.Group()
  const housing = boxMesh(length, 0.06, 0.16, new THREE.MeshLambertMaterial({ color: 0xdedbd2 }))
  group.add(housing)
  const tube = boxMesh(length - 0.08, 0.03, 0.1, new THREE.MeshBasicMaterial({ color: 0xfff6e6 }))
  at(tube, 0, -0.04, 0)
  group.add(tube)
  return group
}

/** Blue 19 L gallon water jug on a small stand (galon isi ulang). */
export function gallonWater(hasWater = true): THREE.Group {
  const group = new THREE.Group()
  const bodyMat = hasWater
    ? new THREE.MeshLambertMaterial({ color: 0x9fd0e8, transparent: true, opacity: 0.85 })
    : new THREE.MeshLambertMaterial({ color: 0xcfe4ee, transparent: true, opacity: 0.55 })
  // Lathed profile: ribbed body, shoulder, neck - one piece, like a real
  // galon, instead of a plain cylinder with a cone on top.
  const profile: [number, number][] = [
    [0, 0], [0.13, 0], [0.15, 0.03], [0.14, 0.12], [0.15, 0.15],
    [0.14, 0.18], [0.15, 0.3], [0.11, 0.37], [0.045, 0.41], [0.045, 0.45],
  ]
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 20),
    bodyMat,
  )
  group.add(body)
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.05, 8),
    new THREE.MeshLambertMaterial({ color: 0x2f6fd4 }),
  )
  at(cap, 0, 0.46, 0)
  group.add(cap)
  return group
}

/** LPG 3 kg cylinder: squat body, collar, valve. */
export function lpgCylinder(color = 0x4f8f4a): THREE.Group {
  const group = new THREE.Group()
  const mat = new THREE.MeshLambertMaterial({ color })
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.32, 10), mat)
  at(body, 0, 0.16, 0)
  group.add(body)
  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 0.06, 10), mat)
  at(shoulder, 0, 0.35, 0)
  group.add(shoulder)
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.06, 8, 1, true),
    new THREE.MeshLambertMaterial({ color: 0x8a8f92, side: THREE.DoubleSide }),
  )
  at(collar, 0, 0.4, 0)
  group.add(collar)
  const valve = boxMesh(0.04, 0.05, 0.04, new THREE.MeshLambertMaterial({ color: 0xb0b4b6 }))
  at(valve, 0, 0.42, 0)
  group.add(valve)
  return group
}

/** Stack of noodle cartons, the way warungs display instant noodles. */
export function noodleCartons(count: number): THREE.Group {
  const group = new THREE.Group()
  const mat = new THREE.MeshLambertMaterial({ color: 0xd94a2b })
  const perRow = 4
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / perRow)
    const col = i % perRow
    const c = boxMesh(0.24, 0.16, 0.16, mat)
    at(c, (col - (perRow - 1) / 2) * 0.26, 0.08 + row * 0.165, 0)
    group.add(c)
  }
  return group
}

/** Shallow slotted plastic basket used for eggs / snacks. */
export function plasticBasket(color = 0xd44a3a): THREE.Group {
  const group = new THREE.Group()
  const mat = new THREE.MeshLambertMaterial({ color })
  const base = boxMesh(0.34, 0.02, 0.26, mat)
  at(base, 0, 0.01, 0)
  group.add(base)
  for (const [w, h, d, x, z] of [
    [0.34, 0.1, 0.02, 0, -0.12],
    [0.34, 0.1, 0.02, 0, 0.12],
    [0.02, 0.1, 0.24, -0.16, 0],
    [0.02, 0.1, 0.24, 0.16, 0],
  ] as const) {
    const side = boxMesh(w, h, d, mat)
    at(side, x, 0.06, z)
    group.add(side)
  }
  // Slat texture impression: a few dark gaps on the long sides.
  for (let i = 0; i < 5; i++) {
    const gap = boxMesh(0.03, 0.05, 0.022, new THREE.MeshLambertMaterial({ color: 0x1a1a1a }))
    at(gap, -0.12 + i * 0.06, 0.06, 0.121)
    group.add(gap)
  }
  return group
}

/** Woven floor mat (tikar) in front of the counter. */
export function floorMat(w = 1.2, d = 0.7, mat?: THREE.Material): THREE.Mesh {
  const material =
    mat ??
    new THREE.MeshLambertMaterial({ color: 0xc8a05a })
  const mesh = new THREE.Mesh(geo.plane, material)
  mesh.rotation.x = -Math.PI / 2
  mesh.scale.set(w, d, 1)
  mesh.position.y = 0.02
  mesh.renderOrder = 2
  return mesh
}

/** A hanging cluster of sachets on a rotating clip strip (gantungan sachet). */
export function clipStrip(colors: number[], count = 5): THREE.Group {
  const group = new THREE.Group()
  const rod = boxMesh(0.01, 0.45, 0.01, new THREE.MeshBasicMaterial({ color: 0x555555 }))
  at(rod, 0, 0.22, 0)
  group.add(rod)
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshLambertMaterial({ color: colors[i % colors.length] })
    const sachet = boxMesh(0.09, 0.14, 0.02, mat)
    at(sachet, 0, 0.4 - i * 0.1, 0)
    group.add(sachet)
  }
  return group
}

/**
 * A small 3D pile of product packets standing on a surface (the counter).
 * Rebuilt from scratch on each change, which is cheap at this size
 * (a handful of tiny boxes) and keeps it simple.
 */
export function productPile(
  items: { color: string; accent: string }[],
  maxPerRow = 6,
  spacing = 0.09,
): THREE.Group {
  const group = new THREE.Group()
  items.slice(0, 24).forEach((item, i) => {
    const row = Math.floor(i / maxPerRow)
    const col = i % maxPerRow
    const mat = new THREE.MeshLambertMaterial({ color: new THREE.Color(item.color) })
    const packet = boxMesh(0.075, 0.13, 0.03, mat)
    at(packet, (col - (maxPerRow - 1) / 2) * spacing, 0.065 + row * 0.02, row * 0.04)
    packet.rotation.y = (i % 3) * 0.12 - 0.12
    group.add(packet)
    // Accent stripe so piles read as distinct brands, not grey blobs.
    const stripe = boxMesh(0.075, 0.03, 0.031, new THREE.MeshLambertMaterial({ color: new THREE.Color(item.accent) }))
    at(stripe, packet.position.x, packet.position.y + 0.03, packet.position.z)
    stripe.rotation.y = packet.rotation.y
    group.add(stripe)
  })
  return group
}

/** Speech bubble sprite texture: white rounded box with a tail. */
export function bubbleTexture(color = '#f7f2e4'): THREE.CanvasTexture {
  const w = 256
  const h = 192
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = color
  ctx.strokeStyle = '#2a2722'
  ctx.scale(4, 4) // path authored at 64x48, rendered at 256x192 for readable text
  ctx.lineWidth = 2
  // Rounded top box + triangular tail.
  ctx.beginPath()
  ctx.moveTo(8, 4)
  ctx.lineTo(w - 8, 4)
  ctx.quadraticCurveTo(w - 4, 4, w - 4, 8)
  ctx.lineTo(w - 4, 30)
  ctx.quadraticCurveTo(w - 4, 34, w - 8, 34)
  ctx.lineTo(34, 34)
  ctx.lineTo(26, 44)
  ctx.lineTo(26, 34)
  ctx.lineTo(8, 34)
  ctx.quadraticCurveTo(4, 34, 4, 30)
  ctx.lineTo(4, 8)
  ctx.quadraticCurveTo(4, 4, 8, 4)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  const tex = new THREE.CanvasTexture(canvas)
  tex.magFilter = THREE.NearestFilter
  tex.minFilter = THREE.NearestFilter
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Fake soft contact shadow quad under a prop. */
export function contactShadow(w: number, d: number): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  })
  const mesh = new THREE.Mesh(geo.plane, mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.scale.set(w, d, 1)
  mesh.position.y = 0.015
  mesh.renderOrder = 1
  return mesh
}

/** Wall poster plane. */
export function poster(w: number, h: number, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geo.plane, material)
  mesh.scale.set(w, h, 1)
  return mesh
}

export { geo as sharedGeometry }
