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
  const mesh = new THREE.InstancedMesh(geo.box, productMaterial(product), Math.max(visible, 1))
  mesh.count = visible
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const s = new THREE.Vector3(0.1, 0.19, 0.035)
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
  const tube = boxMesh(length - 0.08, 0.03, 0.1, new THREE.MeshBasicMaterial({ color: 0xf4ffe8 }))
  at(tube, 0, -0.04, 0)
  group.add(tube)
  return group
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
  mesh.position.y = 0.006
  return mesh
}

/** Wall poster plane. */
export function poster(w: number, h: number, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geo.plane, material)
  mesh.scale.set(w, h, 1)
  return mesh
}

export { geo as sharedGeometry }
