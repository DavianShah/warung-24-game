/**
 * Builds the warung interior: a narrow Madura-style kelontong shop.
 * Everything is procedural low-poly geometry with shared materials.
 *
 * Coordinate system: y up, shop interior 5 m wide (x), 9 m deep (z),
 * 3 m high. The open front faces +z (the street).
 */

import * as THREE from 'three'
import { PRODUCT_MAP } from '../products'
import { FIXTURES } from '../fixtures'
import {
  bottleRow,
  boxMesh,
  contactShadow,
  eggTray,
  fluorescentTube,
  hangingStrip,
  at,
  packetRow,
  poster,
  riceSack,
  shelfUnit,
} from './props'
import {
  cardboardMaterial,
  ceilingMaterial,
  counterMaterial,
  curtainMaterial,
  darkMetalMaterial,
  floorMaterial,
  fluorescentMaterial,
  fridgeBodyMaterial,
  fridgeGlassMaterial,
  fridgeGlowMaterial,
  glassMaterial,
  invisibleMaterial,
  metalMaterial,
  plainMaterial,
  productMaterial,
  signTextureMaterial,
  wallMaterial,
  woodMaterial,
} from './materials'
import { calendarTexture, posterTexture } from './textures'
import type { ShelfStock } from '../state'

export interface InteractableData {
  id: string
  kind: 'shelf' | 'fridge' | 'counter'
  label: string
}

export interface ShopResult {
  group: THREE.Group
  interactables: THREE.Object3D[]
  colliders: THREE.Box3[]
  lights: THREE.Light[]
}

const W = 5
const D = 9
const H = 3

function markInteractable(obj: THREE.Object3D, data: InteractableData): void {
  obj.userData.interactable = data
  obj.traverse((child) => {
    child.userData.interactable = data
  })
  // Invisible hitbox covering the whole fixture: thin shelf boards and gaps
  // would otherwise let the center ray slip between meshes.
  obj.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(obj)
  const size = box.getSize(new THREE.Vector3())
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(size.x, 0.1), Math.max(size.y, 0.1), Math.max(size.z, 0.1)),
    invisibleMaterial(),
  )
  box.getCenter(hitbox.position)
  hitbox.userData.interactable = data
  hitbox.userData.hitbox = true
  obj.parent?.add(hitbox)
}

/** Adds a collider box from an object's world bounding box. */
function addCollider(colliders: THREE.Box3[], obj: THREE.Object3D, pad = 0.02): void {
  obj.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(obj)
  box.expandByScalar(pad)
  box.min.y = 0
  box.max.y = Math.max(box.max.y, 1.2)
  colliders.push(box)
}

export function buildShop(stock: Record<string, ShelfStock>): ShopResult {
  const group = new THREE.Group()
  const interactables: THREE.Object3D[] = []
  const colliders: THREE.Box3[] = []
  const pendingColliders: THREE.Object3D[] = []
  const lights: THREE.Light[] = []

  // ---------------------------------------------------------------- shell
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMaterial())
  floor.rotation.x = -Math.PI / 2
  group.add(floor)

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilingMaterial())
  ceiling.rotation.x = Math.PI / 2
  ceiling.position.y = H
  group.add(ceiling)

  const wallGeo = new THREE.PlaneGeometry(D, H)
  const leftWall = new THREE.Mesh(wallGeo, wallMaterial())
  leftWall.rotation.y = Math.PI / 2
  leftWall.position.set(-W / 2, H / 2, 0)
  group.add(leftWall)

  const rightWall = new THREE.Mesh(wallGeo, wallMaterial())
  rightWall.rotation.y = -Math.PI / 2
  rightWall.position.set(W / 2, H / 2, 0)
  group.add(rightWall)

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), wallMaterial())
  backWall.position.set(0, H / 2, -D / 2)
  group.add(backWall)

  // Front wall with the shop opening: two side strips + lintel.
  const frontStripGeo = new THREE.PlaneGeometry(1.2, H)
  for (const sx of [-1, 1]) {
    const strip = new THREE.Mesh(frontStripGeo, wallMaterial())
    strip.position.set(sx * (W / 2 - 0.6), H / 2, D / 2)
    strip.rotation.y = Math.PI
    group.add(strip)
  }
  const lintel = new THREE.Mesh(new THREE.PlaneGeometry(W - 2.4, 1.0), wallMaterial())
  lintel.position.set(0, H - 0.5, D / 2)
  lintel.rotation.y = Math.PI
  group.add(lintel)

  // Rolling shutter, half raised.
  const shutter = boxMesh(W - 2.4, 0.7, 0.04, metalMaterial())
  at(shutter, 0, H - 0.85, D / 2 - 0.05)
  group.add(shutter)

  // Sign above the opening (outside face).
  const sign = poster(1.6, 0.8, signTextureMaterial())
  at(sign, 0, H - 0.45, D / 2 + 0.02)
  group.add(sign)

  // Threshold strip.
  const threshold = boxMesh(W - 2.4, 0.02, 0.3, plainMaterial('threshold', 0x6f6a62))
  at(threshold, 0, 0.01, D / 2 - 0.15)
  group.add(threshold)

  // ------------------------------------------------------------- shelves
  const shelfFixtures = FIXTURES.filter((f) => f.kind === 'shelf')

  // Left wall: food shelf (rak-makanan)
  const foodShelf = buildStockedShelf(
    shelfFixtures[0].id,
    2.6,
    0.45,
    1.9,
    4,
    stock[shelfFixtures[0].id],
  )
  at(foodShelf, -W / 2 + 0.42, 0, -0.6)
  foodShelf.rotation.y = Math.PI / 2
  group.add(foodShelf)
  markInteractable(foodShelf, { id: shelfFixtures[0].id, kind: 'shelf', label: shelfFixtures[0].label })
  pendingColliders.push(foodShelf)
  interactables.push(foodShelf)
  group.add(at(contactShadow(2.8, 0.6), -W / 2 + 0.34, 0, -0.6))

  // Right wall back: sembako shelf
  const sembakoShelf = buildStockedShelf(
    shelfFixtures[1].id,
    2.4,
    0.45,
    1.8,
    4,
    stock[shelfFixtures[1].id],
  )
  at(sembakoShelf, W / 2 - 0.42, 0, -1.7)
  sembakoShelf.rotation.y = -Math.PI / 2
  group.add(sembakoShelf)
  markInteractable(sembakoShelf, { id: shelfFixtures[1].id, kind: 'shelf', label: shelfFixtures[1].label })
  pendingColliders.push(sembakoShelf)
  interactables.push(sembakoShelf)
  group.add(at(contactShadow(2.6, 0.6), W / 2 - 0.34, 0, -1.7))

  // Rice sacks stacked under the sembako shelf.
  const riceMat = productMaterial(PRODUCT_MAP['beras'])
  for (let i = 0; i < 2; i++) {
    const sack = riceSack(riceMat)
    at(sack, W / 2 - 0.45 - i * 0.5, 0, -0.15)
    sack.rotation.y = 0.2 * i
    group.add(sack)
  }

  // -------------------------------------------------------------- fridge
  const fridge = buildFridge(stock['kulkas']?.['air-mineral'] ?? 0)
  at(fridge, W / 2 - 0.42, 0, 1.7)
  fridge.rotation.y = -Math.PI / 2
  group.add(fridge)
  markInteractable(fridge, { id: 'kulkas', kind: 'fridge', label: 'Kulkas Minuman' })
  pendingColliders.push(fridge)
  interactables.push(fridge)
  group.add(at(contactShadow(0.9, 1.3), W / 2 - 0.45, 0, 1.7))

  // ----------------------------------------------------- display counter
  const etalase = buildDisplayCounter(shelfFixtures[2].id, stock[shelfFixtures[2].id] ?? {})
  at(etalase, 0.7, 0, 2.2)
  group.add(etalase)
  markInteractable(etalase, { id: shelfFixtures[2].id, kind: 'shelf', label: shelfFixtures[2].label })
  pendingColliders.push(etalase)
  interactables.push(etalase)
  group.add(at(contactShadow(1.7, 0.9), 0.7, 0, 2.2))

  // ------------------------------------------------------ checkout counter
  const counter = buildCheckoutCounter()
  at(counter, -1.5, 0, 3.0)
  counter.rotation.y = 0.25
  group.add(counter)
  markInteractable(counter, { id: 'kasir', kind: 'counter', label: 'Meja Kasir' })
  pendingColliders.push(counter)
  interactables.push(counter)
  group.add(at(contactShadow(1.6, 0.9), -1.5, 0, 3.0))

  // ---------------------------------------------------------- cardboard boxes
  const boxStack = new THREE.Group()
  const boxMat = cardboardMaterial()
  const sizes: [number, number, number, number, number][] = [
    [0.5, 0.4, 0.4, 0, 0],
    [0.46, 0.34, 0.36, 0.05, 0.02],
    [0.42, 0.3, 0.34, -0.02, 0.03],
  ]
  let baseY = 0
  for (const [w, h, d, ox, oz] of sizes) {
    const b = boxMesh(w, h, d, boxMat)
    at(b, ox, baseY + h / 2, oz)
    b.rotation.y = (ox + oz) * 2
    boxStack.add(b)
    baseY += h
  }
  for (let i = 0; i < 2; i++) {
    const b = boxMesh(0.4, 0.32, 0.34, boxMat)
    at(b, 0.55 + i * 0.05, 0.16, -0.1 + i * 0.5)
    b.rotation.y = 0.2 * i
    boxStack.add(b)
  }
  at(boxStack, -1.9, 0, -3.8)
  group.add(boxStack)
  pendingColliders.push(boxStack)

  // ------------------------------------------------------- hanging sachets
  const stripKopi = hangingStrip(PRODUCT_MAP['kopi-sachet'], 4)
  at(stripKopi, -1.0, 1.9, 1.4)
  group.add(stripKopi)

  const stripKeripik = hangingStrip(PRODUCT_MAP['keripik'], 3)
  at(stripKeripik, -1.25, 1.9, 1.4)
  group.add(stripKeripik)

  // ------------------------------------------------------------------ decor
  const calendar = poster(0.5, 0.75, new THREE.MeshLambertMaterial({ map: calendarTexture() }))
  at(calendar, 0.9, 2.1, -D / 2 + 0.02)
  group.add(calendar)

  const poster1 = poster(
    0.6,
    0.9,
    new THREE.MeshLambertMaterial({ map: posterTexture('kopi', '#d9482b', '#f7d34a') }),
  )
  at(poster1, -W / 2 + 0.02, 1.7, 2.6)
  poster1.rotation.y = Math.PI / 2
  group.add(poster1)

  const poster2 = poster(
    0.6,
    0.9,
    new THREE.MeshLambertMaterial({ map: posterTexture('sabun', '#3f8fd6', '#eef6ff') }),
  )
  at(poster2, W / 2 - 0.02, 1.6, 3.3)
  poster2.rotation.y = -Math.PI / 2
  group.add(poster2)

  // Back doorway with curtain.
  const doorFrame = boxMesh(1.0, 2.2, 0.08, woodMaterial())
  at(doorFrame, 0, 1.1, -D / 2 + 0.04)
  group.add(doorFrame)
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.0), curtainMaterial())
  at(curtain, 0, 1.05, -D / 2 + 0.1)
  group.add(curtain)

  // Small stool near the counter.
  const stool = new THREE.Group()
  const seat = boxMesh(0.32, 0.04, 0.32, woodMaterial())
  at(seat, 0, 0.42, 0)
  stool.add(seat)
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const leg = boxMesh(0.03, 0.42, 0.03, woodMaterial())
    at(leg, sx * 0.13, 0.21, sz * 0.13)
    stool.add(leg)
  }
  at(stool, -1.9, 0, 2.3)
  group.add(stool)

  // ----------------------------------------------------------------- lights
  const hemi = new THREE.HemisphereLight(0xf4ffe8, 0x4a4238, 0.9)
  group.add(hemi)
  lights.push(hemi)

  const tubePositions = [1.7, -1.7]
  for (let i = 0; i < tubePositions.length; i++) {
    const tube = fluorescentTube(1.3)
    at(tube, 0, H - 0.08, tubePositions[i])
    group.add(tube)
    const light = new THREE.PointLight(0xe8ffe0, i === 0 ? 9 : 6, 9, 1.6)
    at(light, 0, H - 0.25, tubePositions[i])
    group.add(light)
    lights.push(light)
  }

  // Warm bulb near the back.
  const bulb = boxMesh(0.06, 0.06, 0.06, fluorescentMaterial())
  at(bulb, 1.6, 2.6, -3.6)
  group.add(bulb)
  const warm = new THREE.PointLight(0xffbe78, 6, 7, 1.8)
  at(warm, 1.6, 2.5, -3.6)
  group.add(warm)
  lights.push(warm)

  // ----------------------------------------------------------------- shadow
  // Dark quad outside the opening to imply night.
  const night = new THREE.Mesh(
    new THREE.PlaneGeometry(W, 4),
    new THREE.MeshBasicMaterial({ color: 0x05070a }),
  )
  night.rotation.x = -Math.PI / 2
  at(night, 0, -0.01, D / 2 + 2)
  group.add(night)

  // Colliders were queued while building; world matrices only exist once the
  // whole group is assembled, so resolve them here (positions are final).
  group.updateMatrixWorld(true)
  for (const pending of pendingColliders) {
    addCollider(colliders, pending)
  }
  // Hitboxes live beside the fixtures in the shop group; they are what the
  // interaction ray actually hits.
  group.traverse((obj) => {
    if (obj.userData.hitbox) interactables.push(obj)
  })

  return { group, interactables, colliders, lights }
}

/** A metal shelf stocked with product rows according to saved counts. */
function buildStockedShelf(
  fixtureId: string,
  width: number,
  depth: number,
  height: number,
  levels: number,
  stock: ShelfStock | undefined,
): THREE.Group {
  const group = new THREE.Group()
  const unit = shelfUnit(width, height, depth, levels, darkMetalMaterial(), metalMaterial())
  group.add(unit)

  const fixture = FIXTURES.find((f) => f.id === fixtureId)
  const products = fixture?.products ?? []

  productRowsOnLevels(group, width, depth, height, levels, products, stock)

  return group
}

function productRowsOnLevels(
  group: THREE.Group,
  width: number,
  depth: number,
  height: number,
  levels: number,
  productIds: string[],
  stock: ShelfStock | undefined,
): void {
  const perLevel = Math.ceil(productIds.length / levels)
  let index = 0
  for (let level = 0; level < levels; level++) {
    const y = 0.12 + (level * (height - 0.2)) / (levels - 1) + 0.013
    for (let slot = 0; slot < perLevel && index < productIds.length; slot++, index++) {
      const pid = productIds[index]
      const product = PRODUCT_MAP[pid]
      if (!product) continue
      const count = stock?.[pid] ?? 0
      if (count <= 0) continue
      const isBottle = product.kind === 'bottle'
      const maxPerRow = isBottle ? 8 : 6
      const row = isBottle
        ? bottleRow(product, count, maxPerRow)
        : packetRow(product, count, maxPerRow)
      const x = perLevel === 1 ? 0 : (-width / 2 + 0.35) + (slot * (width - 0.7)) / (perLevel - 1)
      at(row, x, y, depth / 2 - 0.12)
      group.add(row)
    }
  }
}

function buildFridge(bottles: number): THREE.Group {
  const group = new THREE.Group()
  const w = 0.72
  const h = 1.95
  const d = 0.6

  const body = boxMesh(w, h, d, fridgeBodyMaterial())
  at(body, 0, h / 2, 0)
  group.add(body)

  // Interior glow plane.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.3), fridgeGlowMaterial())
  at(glow, 0, h / 2, d / 2 - 0.02)
  group.add(glow)

  // Glass door.
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.2), fridgeGlassMaterial())
  at(glass, 0, h / 2, d / 2 + 0.005)
  group.add(glass)

  // Door frame + handle.
  const frame = boxMesh(w, 0.05, 0.06, darkMetalMaterial())
  at(frame, 0, h - 0.05, d / 2 + 0.02)
  group.add(frame)
  const handle = boxMesh(0.03, 0.5, 0.04, darkMetalMaterial())
  at(handle, w / 2 - 0.08, h / 2, d / 2 + 0.05)
  group.add(handle)

  // Bottles inside, arranged in rows on two shelves.
  const water = PRODUCT_MAP['air-mineral']
  const rows = [0.5, 0.95, 1.4]
  let remaining = Math.min(bottles, 24)
  for (const y of rows) {
    const rowCount = Math.min(remaining, 8)
    if (rowCount <= 0) break
    const row = bottleRow(water, rowCount, 8, 0.075)
    at(row, 0, y, d / 2 - 0.12)
    group.add(row)
    remaining -= rowCount
  }

  // Shelves inside.
  for (const y of [0.45, 0.9, 1.35]) {
    const shelf = boxMesh(w - 0.12, 0.02, d - 0.2, glassMaterial())
    at(shelf, 0, y, 0)
    group.add(shelf)
  }

  return group
}

function buildDisplayCounter(fixtureId: string, stock: ShelfStock): THREE.Group {
  const group = new THREE.Group()
  const w = 1.6
  const d = 0.8

  const base = boxMesh(w, 0.75, d, counterMaterial())
  at(base, 0, 0.375, 0)
  group.add(base)

  const top = boxMesh(w + 0.06, 0.05, d + 0.06, woodMaterial())
  at(top, 0, 0.775, 0)
  group.add(top)

  // Glass case on top.
  const glassBox = boxMesh(w - 0.1, 0.35, d - 0.1, glassMaterial())
  at(glassBox, 0, 0.98, 0)
  group.add(glassBox)
  const glassTop = boxMesh(w - 0.06, 0.03, d - 0.06, glassMaterial())
  at(glassTop, 0, 1.17, 0)
  group.add(glassTop)

  // Products inside the glass case.
  let slot = 0
  for (const pid of FIXTURES.find((f) => f.id === fixtureId)?.products ?? []) {
    const product = PRODUCT_MAP[pid]
    const count = stock[pid] ?? 0
    if (!product || count <= 0) continue
    const row = packetRow(product, Math.min(count, 4), 4, 0.1)
    at(row, -0.5 + slot * 0.5, 0.8, 0)
    group.add(row)
    slot++
  }

  return group
}

function buildCheckoutCounter(): THREE.Group {
  const group = new THREE.Group()
  const w = 1.5
  const h = 0.9
  const d = 0.75

  const base = boxMesh(w, h, d, woodMaterial())
  at(base, 0, h / 2, 0)
  group.add(base)

  const top = boxMesh(w + 0.08, 0.05, d + 0.08, counterMaterial())
  at(top, 0, h + 0.025, 0)
  group.add(top)

  // Old cash register / calculator.
  const register = boxMesh(0.3, 0.18, 0.24, darkMetalMaterial())
  at(register, -0.35, h + 0.14, 0)
  group.add(register)
  const screen = boxMesh(0.2, 0.08, 0.02, plainMaterial('screen', 0x9ff5c4))
  at(screen, -0.35, h + 0.2, 0.13)
  group.add(screen)

  // Plastic bag roll hanging.
  const bagMat = plainMaterial('bag', 0xe8e6e0)
  const bag = boxMesh(0.18, 0.28, 0.02, bagMat)
  at(bag, 0.4, h - 0.18, d / 2 + 0.02)
  group.add(bag)

  // Nail + string.
  const nail = boxMesh(0.02, 0.02, 0.02, darkMetalMaterial())
  at(nail, 0.4, h - 0.02, d / 2 + 0.03)
  group.add(nail)

  // Egg tray on the corner of the counter.
  const eggs = eggTray(8)
  at(eggs, 0.35, h + 0.05, -0.15)
  group.add(eggs)

  return group
}
