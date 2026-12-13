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
  bottleGeometry,
  boxMesh,
  clipStrip,
  contactShadow,
  eggTray,
  fillGrid,
  fluorescentTube,
  floorMat,
  gallonWater,
  hangingStrip,
  at,
  lpgCylinder,
  noodleCartons,
  packetGeometry,
  plasticBasket,
  poster,
  riceSack,
  shelfUnit,
} from './props'
import {
  cardboardMaterial,
  cartonMaterial,
  priceSignMaterial,
  bannerMaterial,
  ceilingMaterial,
  clockMaterial,
  counterMaterial,
  counterTopMaterial,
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
  neonSignMaterial,
  plainMaterial,
  priceTagMaterial,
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
  /** Objects animated by the game loop (e.g. the ceiling fan). */
  animations: { object: THREE.Object3D; speed: number }[]
  /** Redraw the physical products on every fixture from the current stock. */
  syncStock: (stock: Record<string, ShelfStock>) => void
  /** Door bell objects the game can ring when someone enters. */
  bell: { mesh: THREE.Object3D; rest: number }
  /** Tray on the counter where served products are placed. */
  counterTray: THREE.Group
}

const W = 5
const D = 9
const H = 3

/**
 * One product's physical presence on a fixture: an InstancedMesh with the
 * fixture's full capacity pre-allocated, so syncing stock only rewrites
 * instance matrices (never allocates geometry or materials).
 */
export interface ProductSlots {
  mesh: THREE.InstancedMesh
  sync: (count: number) => void
}

function makeSlots(
  parent: THREE.Object3D,
  productId: string,
  capacity: number,
  cols: number,
  spacingX: number,
  spacingZ: number,
  y: number,
  kind: 'packet' | 'bottle',
): ProductSlots {
  const product = PRODUCT_MAP[productId]
  const isBottle = kind === 'bottle'
  const geometry = isBottle ? bottleGeometry() : packetGeometry()
  const mesh = new THREE.InstancedMesh(geometry, productMaterial(product), Math.max(capacity, 1))
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const scale = isBottle
    ? new THREE.Vector3(1, 1, 1)
    : product.kind === 'sack'
      ? new THREE.Vector3(0.34, 0.3, 0.18)
      : product.kind === 'tray'
        ? new THREE.Vector3(0.32, 0.09, 0.22)
        : product.kind === 'box'
          ? new THREE.Vector3(0.15, 0.21, 0.06)
          : new THREE.Vector3(0.16, 0.24, 0.04)
  mesh.frustumCulled = false
  parent.add(mesh)
  const sync = (count: number): void => {
    // y is the shelf surface; instances are centred, so lift by half height.
    // Without this every packet sat sunk halfway into the shelf board.
    const lift = isBottle ? 0.12 : scale.y / 2
    fillGrid(mesh, Math.min(count, capacity), cols, spacingX, spacingZ, y + lift, scale)
  }
  sync(0)
  return { mesh, sync }
}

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

function collider(list: THREE.Box3[], x: number, z: number, w: number, d: number): void {
  list.push(
    new THREE.Box3(
      new THREE.Vector3(x - w / 2, 0, z - d / 2),
      new THREE.Vector3(x + w / 2, 3, z + d / 2),
    ),
  )
}

export function buildShop(stock: Record<string, ShelfStock>): ShopResult {
  const group = new THREE.Group()
  const interactables: THREE.Object3D[] = []
  const colliders: THREE.Box3[] = []
  const pendingColliders: THREE.Object3D[] = []
  const lights: THREE.Light[] = []
  const animations: { object: THREE.Object3D; speed: number }[] = []
  // Physical product slots, keyed by fixture -> product. Redrawn by syncStock.
  const slots = new Map<string, ProductSlots>()
  const syncStock = (next: Record<string, ShelfStock>): void => {
    for (const [key, slot] of slots) {
      const [fixtureId, productId] = key.split('::')
      const count = next[fixtureId]?.[productId] ?? 0
      slot.sync(count)
    }
  }

  // ---------------------------------------------------------------- shell
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMaterial())
  floor.rotation.x = -Math.PI / 2
  floor.position.y = 0.001
  floor.receiveShadow = true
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

  // Threshold strip.
  const threshold = boxMesh(W - 2.4, 0.02, 0.3, plainMaterial('threshold', 0x6f6a62))
  at(threshold, 0, 0.02, D / 2 - 0.15)
  group.add(threshold)

  // ---------------------------------------------------------- exterior shell
  // From the road the shop must read as a building, not a random box: solid
  // exterior walls (interior planes are single-sided), parapet + big sign,
  // pitched roof, corrugated awning (kanopi) over the forecourt on poles,
  // facade pillars, banner, foundation step and warm bulbs under the awning.
  const extWall = plainMaterial('ext-wall', 0xd8c8a8)
  const extTrim = plainMaterial('ext-trim', 0x1e7a4f)
  for (const sx of [-1, 1]) {
    const side = boxMesh(0.14, H + 0.25, D + 0.2, extWall)
    at(side, sx * (W / 2 + 0.08), (H + 0.25) / 2, 0) // inner face 1cm off the interior plane: no z-fight
    side.castShadow = true
    side.receiveShadow = true
    group.add(side)
    const stripe = boxMesh(0.16, 0.5, D + 0.22, extTrim)
    at(stripe, sx * (W / 2 + 0.07), 0.55, 0)
    group.add(stripe)
    // Facade pillars framing the opening.
    const pillar = boxMesh(0.34, H + 0.25, 0.34, extTrim)
    at(pillar, sx * (W / 2 - 0.17), (H + 0.25) / 2, D / 2 + 0.1)
    pillar.castShadow = true
    group.add(pillar)
  }
  const backExt = boxMesh(W + 0.28, H + 0.25, 0.14, extWall)
  at(backExt, 0, (H + 0.25) / 2, -D / 2 - 0.08) // ditto for the back wall
  group.add(backExt)
  // Parapet band + full-width sign board.
  const parapet = boxMesh(W + 0.5, 0.95, 0.3, extTrim)
  at(parapet, 0, H + 0.42, D / 2 + 0.05)
  parapet.castShadow = true
  group.add(parapet)
  const bigSign = poster(W + 0.3, 0.82, signTextureMaterial())
  at(bigSign, 0, H + 0.42, D / 2 + 0.21)
  group.add(bigSign)
  // Pitched corrugated roof behind the parapet.
  for (const sgn of [-1, 1]) {
    const slab = boxMesh(W + 0.7, 0.07, D / 2 + 0.7, metalMaterial())
    at(slab, 0, H + 0.95, sgn * (D / 4))
    slab.rotation.x = sgn * 0.24
    slab.castShadow = true
    group.add(slab)
  }
  const ridge = boxMesh(W + 0.7, 0.12, 0.3, plainMaterial('ridge', 0x8a4a38))
  at(ridge, 0, H + 1.32, 0)
  group.add(ridge)
  // Awning (kanopi) over the forecourt where customers queue.
  const awning = boxMesh(W + 0.9, 0.06, 2.3, plainMaterial('kanopi', 0x2e7d5b))
  at(awning, 0, 2.82, D / 2 + 1.05)
  awning.rotation.x = 0.13
  awning.castShadow = true
  group.add(awning)
  const awningEdge = boxMesh(W + 0.9, 0.22, 0.05, plainMaterial('kanopi-edge', 0xf5b921))
  at(awningEdge, 0, 2.62, D / 2 + 2.18)
  group.add(awningEdge)
  for (const sx of [-1, 1]) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 2.68, 8),
      darkMetalMaterial(),
    )
    pole.position.set(sx * (W / 2 + 0.25), 1.34, D / 2 + 2.05)
    pole.castShadow = true
    group.add(pole)
    collider(colliders, sx * (W / 2 + 0.25), D / 2 + 2.05, 0.24, 0.24)
  }
  // Banner on the awning fascia (the yellow edge band at y=2.62), not
  // hanging below it: at 3.4x0.48 / y=2.38 it blocked the view into the
  // shop. Sits 0.035 in front of the fascia face to avoid z-fighting.
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.24), bannerMaterial('MURAH - LENGKAP - BUKA 24 JAM'))
  at(banner, 0, 2.62, D / 2 + 2.24)
  group.add(banner)
  for (const bx of [-1.8, 0, 1.8]) {
    const bulbMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0 }),
    )
    bulbMesh.position.set(bx, 2.55, D / 2 + 1.5)
    group.add(bulbMesh)
  }
  const awningLight = new THREE.PointLight(0xffc478, 9, 9, 1.6)
  awningLight.position.set(0, 2.45, D / 2 + 1.4)
  group.add(awningLight)
  lights.push(awningLight)
  // Foundation step + exterior posters + AC unit on the side wall.
  const step = boxMesh(W + 0.6, 0.12, 1.1, plainMaterial('step', 0x9a8f7d))
  at(step, 0, 0.06, D / 2 + 0.45)
  step.receiveShadow = true
  group.add(step)
  const ac = boxMesh(0.24, 0.62, 0.85, plainMaterial('ac-unit', 0xd8d8d2))
  at(ac, W / 2 + 0.26, 2.3, 1.2)
  group.add(ac)
  const extPoster = poster(
    0.62,
    0.92,
    new THREE.MeshLambertMaterial({ map: posterTexture('ext-kopi', '#6b3a1f', '#f5b921') }),
  )
  at(extPoster, -(W / 2 - 0.6), 1.65, D / 2 + 0.03)
  group.add(extPoster)

  // The street/kampung now lives in Environment.ts (houses, road, life,
  // day/night). The shop shell only owns the interior + front opening.
  // Front wall strips block walking through the wall beside the opening.
  collider(colliders, -1.9, D / 2, 1.2, 0.24)
  collider(colliders, 1.9, D / 2, 1.2, 0.24)
  // Side/back walls as colliders so the expanded outdoor bounds stay honest.
  collider(colliders, -W / 2 - 0.1, 0, 0.2, D)
  collider(colliders, W / 2 + 0.1, 0, 0.2, D)
  collider(colliders, 0, -D / 2 - 0.1, W, 0.2)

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
    slots,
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
    slots,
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

  // ------------------------------------------------- everyday warung stock
  // Gallon water stacked by the fridge (galon isi ulang).
  for (let i = 0; i < 3; i++) {
    const galon = gallonWater(i < 2)
    at(galon, W / 2 - 0.28, 0, 0.55 - i * 0.34)
    group.add(galon)
  }

  // LPG 3 kg cylinders by the back wall, green and one bright orange.
  const lpgColors = [0x4f8f4a, 0x4f8f4a, 0xd97a2b]
  for (let i = 0; i < 3; i++) {
    const tank = lpgCylinder(lpgColors[i])
    at(tank, -W / 2 + 0.3 + i * 0.3, 0, -D / 2 + 0.5)
    group.add(tank)
  }

  // Stacked noodle cartons next to the food shelf.
  const noodleStack = noodleCartons(6)
  at(noodleStack, -W / 2 + 0.33, 0, -2.4)
  noodleStack.rotation.y = Math.PI / 2
  group.add(noodleStack)

  // Plastic baskets stacked by the entrance (for shoppers).
  for (let i = 0; i < 3; i++) {
    const basket = plasticBasket(i === 1 ? 0x3a7fc4 : 0xd44a3a)
    at(basket, 1.75, 0.03 + i * 0.13, D / 2 - 0.55)
    basket.rotation.y = 0.15
    group.add(basket)
  }

  // Woven mat in front of the counter.
  group.add(at(floorMat(1.3, 0.8), -1.3, 0, 2.35))

  // Hanging shampoo / soap sachet strips on the right wall.
  const soapStrip = clipStrip([0xe46fa0, 0x3f8fd6, 0xf5b942, 0x4f8f4a], 5)
  at(soapStrip, W / 2 - 0.06, 1.75, 2.85)
  soapStrip.rotation.y = -Math.PI / 2
  group.add(soapStrip)
  const coffeeStrip = clipStrip([0x6b3a1f, 0xd9482b, 0xe8c98a], 5)
  at(coffeeStrip, -W / 2 + 0.06, 1.7, 1.3)
  coffeeStrip.rotation.y = Math.PI / 2
  group.add(coffeeStrip)

  // Small desk fan on the counter, facing the customer.
  const deskFan = new THREE.Group()
  const fanBase = boxMesh(0.12, 0.03, 0.1, plainMaterial('deskfan-base', 0xd9d4c8))
  at(fanBase, 0, 0.015, 0)
  deskFan.add(fanBase)
  const fanHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.04, 10),
    plainMaterial('deskfan-head', 0xcfc9bb),
  )
  fanHead.rotation.x = Math.PI / 2
  at(fanHead, 0, 0.16, 0.02)
  deskFan.add(fanHead)
  at(deskFan, -2.05, 0.95, 2.85)
  deskFan.rotation.y = -0.4
  group.add(deskFan)

  // Wall calendar near the counter (common gift from a distributor).
  const cal2 = poster(0.42, 0.6, new THREE.MeshLambertMaterial({ map: calendarTexture() }))
  at(cal2, -W / 2 + 0.02, 1.9, 3.3)
  cal2.rotation.y = Math.PI / 2
  group.add(cal2)

  // -------------------------------------------------------------- fridge
  const fridge = buildFridge(stock['kulkas']?.['air-mineral'] ?? 0, slots)
  at(fridge, W / 2 - 0.42, 0, 1.7)
  fridge.rotation.y = -Math.PI / 2
  group.add(fridge)
  markInteractable(fridge, { id: 'kulkas', kind: 'fridge', label: 'Kulkas Minuman' })
  pendingColliders.push(fridge)
  interactables.push(fridge)
  group.add(at(contactShadow(0.9, 1.3), W / 2 - 0.45, 0, 1.7))

  // ----------------------------------------------------- display counter
  const etalase = buildDisplayCounter(shelfFixtures[2].id, stock[shelfFixtures[2].id] ?? {}, slots)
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

  // Tray on the shopkeeper's side of the counter: delivered products are
  // placed here as real 3D models, so the customer can see the goods.
  const counterTray = new THREE.Group()
  const trayBoard = boxMesh(0.55, 0.015, 0.32, plainMaterial('tray', 0x4a4a48))
  at(trayBoard, 0, 0.008, 0)
  counterTray.add(trayBoard)
  const trayRim = boxMesh(0.55, 0.03, 0.02, plainMaterial('tray-rim', 0x2f2f2e))
  at(trayRim, 0, 0.02, -0.16)
  counterTray.add(trayRim)
  at(counterTray, -1.95, 0.925, 2.95)
  counterTray.rotation.y = 0.25
  group.add(counterTray)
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

  // Wall clock: 03:10, deep in the night shift.
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), clockMaterial())
  at(clock, -1.2, 2.35, -D / 2 + 0.02)
  group.add(clock)

  // Hand-painted "BUKA 24 JAM" sign, lit, above the checkout counter.
  const neon = poster(1.3, 0.65, neonSignMaterial())
  at(neon, -1.5, 2.1, D / 2 - 0.06)
  neon.rotation.y = Math.PI
  group.add(neon)

  // Price tags clipped to the shelf edges (paper + red marker).
  const tagMat = priceTagMaterial()
  for (const [x, y, z] of [
    [-2.2, 1.05, -0.35],
    [-2.2, 1.65, -0.85],
    [2.2, 1.1, -1.4],
  ]) {
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.07), tagMat)
    at(tag, x, y, z)
    tag.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2
    group.add(tag)
  }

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

  // Ceiling fan, lazily spinning: the sound of every warung in Indonesia.
  const fan = new THREE.Group()
  const fanMotor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, 0.12, 8),
    plainMaterial('fan-motor', 0xd9d4c8),
  )
  at(fanMotor, 0, 0.06, 0)
  fan.add(fanMotor)
  const fanBlades = new THREE.Group()
  for (let i = 0; i < 3; i++) {
    const blade = boxMesh(0.9, 0.012, 0.16, plainMaterial('fan-blade', 0xcfc9bb))
    at(blade, 0.45, 0, 0)
    const arm = new THREE.Group()
    arm.rotation.y = (i / 3) * Math.PI * 2
    arm.add(blade)
    fanBlades.add(arm)
  }
  at(fanBlades, 0, 0.02, 0)
  fan.add(fanBlades)
  const fanRod = boxMesh(0.02, 0.35, 0.02, darkMetalMaterial())
  at(fanRod, 0, 0.29, 0)
  fan.add(fanRod)
  at(fan, 0, H - 0.5, 0.8)
  group.add(fan)
  // Slow lazy spin, ~1 turn every 5 seconds.
  animations.push({ object: fanBlades, speed: (Math.PI * 2) / 5 })

  // Cigarette display rack behind the counter: rows of packs, fictional brand.
  const cigRack = new THREE.Group()
  const rackBack = boxMesh(0.7, 0.5, 0.04, woodMaterial())
  at(rackBack, 0, 0.25, 0)
  cigRack.add(rackBack)
  const packColors = [0xb5423a, 0x2f6b4f, 0x3a4d8f, 0xd9b23a]
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const pack = boxMesh(0.1, 0.13, 0.03, plainMaterial(`cig-${(row + col) % 4}`, packColors[(row + col) % 4]))
      at(pack, -0.28 + col * 0.14, 0.1 + row * 0.15, 0.035)
      cigRack.add(pack)
    }
  }
  at(cigRack, -1.5, 1.35, D / 2 - 0.12)
  cigRack.rotation.y = Math.PI
  group.add(cigRack)

  // Flip calendar on the counter: a day nobody will ever know.
  const flipCal = new THREE.Group()
  const calBase = boxMesh(0.2, 0.03, 0.12, plainMaterial('cal-stand', 0x3a3630))
  at(calBase, 0, 0.015, 0)
  flipCal.add(calBase)
  const calCards = boxMesh(0.18, 0.08, 0.1, plainMaterial('cal-cards', 0xf2ecdc))
  at(calCards, 0, 0.07, 0)
  flipCal.add(calCards)
  at(flipCal, -2.0, 0.95, 2.7)
  group.add(flipCal)

  // Door bell hung over the entrance (rings when a customer comes in).
  const bellPivot = new THREE.Group()
  const bellArm = boxMesh(0.02, 0.1, 0.02, darkMetalMaterial())
  at(bellArm, 0, -0.05, 0)
  bellPivot.add(bellArm)
  const bellBody = new THREE.Mesh(
    new THREE.ConeGeometry(0.045, 0.08, 8),
    plainMaterial('bell', 0xc9a227),
  )
  at(bellBody, 0, -0.14, 0)
  bellPivot.add(bellBody)
  at(bellPivot, -0.55, 2.0, D / 2 - 0.12)
  group.add(bellPivot)

  // Sachet curtain framing the shop opening: the customer stands between
  // these strips and the counter goods. Kept to the edges so the centre
  // view (and the customer's face) stays clear.
  const curtainColors = [
    [0xb03ac9, 0xe63b1f, 0xf5b921],
    [0x29a7e0, 0x1e7a4f, 0xe46fa0],
    [0xf5b921, 0xb03ac9, 0x29a7e0],
    [0xe63b1f, 0x6b3a1f, 0x1e7a4f],
  ]
  ;[-1.25, -0.92, 0.92, 1.25].forEach((x, i) => {
    const strip = clipStrip(curtainColors[i], 5)
    at(strip, x, 1.95, D / 2 - 0.18)
    group.add(strip)
  })

  // Plastic chairs outside, where customers wait / neighbours nongkrong.
  for (const [x, z, ry, color] of [
    [1.85, D / 2 + 0.75, -0.4, 0xc93a2e],
    [2.35, D / 2 + 0.55, -0.9, 0x2e7fc2],
  ] as const) {
    const chair = new THREE.Group()
    const mat = plainMaterial(`chair-${color}`, color)
    const seat = boxMesh(0.42, 0.04, 0.4, mat)
    at(seat, 0, 0.44, 0)
    chair.add(seat)
    const back = boxMesh(0.42, 0.45, 0.04, mat)
    at(back, 0, 0.7, -0.19)
    back.rotation.x = -0.12
    chair.add(back)
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const leg = boxMesh(0.04, 0.44, 0.04, mat)
      at(leg, lx * 0.18, 0.22, lz * 0.17)
      chair.add(leg)
    }
    at(chair, x, 0, z)
    chair.rotation.y = ry
    group.add(chair)
  }

  // The warung cat, asleep on the rice sacks. Non-negotiable charm.
  const cat = new THREE.Group()
  const catMat = plainMaterial('cat-oren', 0xd98a3a)
  const catBody = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), catMat)
  catBody.scale.set(1.25, 0.55, 1)
  at(catBody, 0, 0.08, 0)
  cat.add(catBody)
  const catHead = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), catMat)
  at(catHead, 0.18, 0.09, 0.05)
  cat.add(catHead)
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 4), catMat)
    at(ear, 0.18 + sx * 0.05, 0.18, 0.05)
    cat.add(ear)
  }
  const tail = boxMesh(0.3, 0.035, 0.035, catMat)
  at(tail, -0.22, 0.05, 0.12)
  tail.rotation.y = 0.7
  cat.add(tail)
  at(cat, W / 2 - 0.5, 0.32, -0.15)
  cat.rotation.y = -0.5
  group.add(cat)

  // ------------------------------------------------- reference-photo density
  // Renceng snack bunches: inflated chip pillows clustered and hanging from
  // the ceiling, dominating the top of the frame exactly like a real warung.
  const bunchColors: [number, string][] = [
    [0xe63b1f, 'keripik'], [0xf5b921, 'biskuit'], [0x2ea84f, 'keripik'],
    [0x8a4a1f, 'kopi-sachet'], [0xe46fa0, 'sabun'], [0x29a7e0, 'deterjen'],
  ]
  const bunchSpots: [number, number][] = [
    [-1.7, 3.6], [-0.55, 3.9], [0.65, 3.7], [1.75, 3.9], [-1.9, 1.9], [1.95, 2.2],
  ]
  bunchSpots.forEach(([bx, bz], bi) => {
    const [color, pid] = bunchColors[bi % bunchColors.length]
    const count = 16
    const inst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.17, 0.24, 0.07),
      productMaterial(PRODUCT_MAP[pid]),
      count,
    )
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const one = new THREE.Vector3(1, 1, 1)
    let seed = 1234 + bi * 777
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2
      const r = rand() * 0.22
      e.set((rand() - 0.5) * 0.9, rand() * Math.PI, (rand() - 0.5) * 0.9)
      q.setFromEuler(e)
      m.compose(
        new THREE.Vector3(bx + Math.cos(a) * r, 2.55 - rand() * 0.55, bz + Math.sin(a) * r),
        q,
        one,
      )
      inst.setMatrixAt(i, m)
    }
    inst.instanceMatrix.needsUpdate = true
    inst.frustumCulled = false
    group.add(inst)
    const string = boxMesh(0.008, 0.5, 0.008, plainMaterial('bunch-string', 0x2a2a2a))
    at(string, bx, 2.85, bz)
    group.add(string)
    void color
  })

  // Carton wall: printed drink/noodle cartons stacked as furniture along the
  // front, fictional brands, big type facing the street.
  const cartonDefs: [string, string, string][] = [
    ['GAQWAT', '#1565a8', 'ISI TETAP 48 CUP'],
    ['DODONMI', '#c21807', '40 BUNGKUS'],
    ['KOPI NGEBUT', '#6b3a1f', '10 RENCENG'],
    ['TEH MELATI', '#1e7a4f', '24 BOTOL'],
  ]
  const cartonSpots: [number, number, number][] = [
    [1.55, 0, 3.85], [2.05, 0, 3.8], [1.8, 0.42, 3.82],
    [-2.05, 0, 3.9], [-2.05, 0.42, 3.88], [1.55, 0.84, 3.85],
  ]
  cartonSpots.forEach(([cx, cy, cz], i) => {
    const [brand, color, sub] = cartonDefs[i % cartonDefs.length]
    const carton = boxMesh(0.46, 0.4, 0.36, cardboardMaterial())
    at(carton, cx, cy + 0.2, cz)
    carton.rotation.y = (i % 3 - 1) * 0.06
    group.add(carton)
    pendingColliders.push(carton)
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.44, 0.34),
      cartonMaterial(brand, color, sub),
    )
    at(label, cx, cy + 0.2, cz + 0.185)
    label.rotation.y = carton.rotation.y
    group.add(label)
  })

  // Rice bins with handwritten price signs beside the counter.
  for (const [rx, price] of [[0.15, '15.000'], [0.75, '16.000']] as const) {
    const bin = boxMesh(0.52, 0.62, 0.5, plainMaterial('rice-bin', 0xd9d4c8))
    at(bin, rx, 0.31, 3.55)
    group.add(bin)
    pendingColliders.push(bin)
    const rice = boxMesh(0.46, 0.06, 0.44, plainMaterial('rice-top', 0xf3ead2))
    at(rice, rx, 0.63, 3.55)
    group.add(rice)
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), priceSignMaterial(price))
    at(sign, rx, 0.42, 3.81)
    group.add(sign)
  }

  // Cigarette-pack grid inside the etalase front: rows of tiny fictional
  // packs, the colour-blocked wall every warung counter has.
  const cigColors = [0xc93a2e, 0xf7efd8, 0x1e7a4f, 0x2e4a8a, 0xf5b921]
  cigColors.forEach((color, ci) => {
    const rows = 3
    const cols = 6
    const inst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.055, 0.085, 0.02),
      plainMaterial(`etalase-pack-${ci}`, color),
      rows * cols,
    )
    const m = new THREE.Matrix4()
    let idx = 0
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        m.makeTranslation(
          0.18 + ci * 0.24 + col * 0.035,
          0.88 + row * 0.1,
          2.56,
        )
        inst.setMatrixAt(idx++, m)
      }
    }
    inst.instanceMatrix.needsUpdate = true
    inst.frustumCulled = false
    group.add(inst)
  })

  // ------------------------------------------------------- v3: kill the empty
  // The room is 5x9 m and read as a warehouse. Fill the middle and back so
  // every sightline hits stock: centre gondola, back-wall cubbies, floor
  // piles, ceiling beams with more hanging rows.
  const gondola = new THREE.Group()
  for (const side of [-1, 1]) {
    const unit = shelfUnit(2.6, 1.55, 0.34, 4, plainMaterial('shelf-green-dark', 0x14532d), plainMaterial('shelf-green', 0x1e7a4f))
    at(unit, 0, 0, side * 0.19)
    if (side < 0) unit.rotation.y = Math.PI
    gondola.add(unit)
    // Horizontal piles per level: stacked packets, colour-blocked by row.
    const pilePids = ['mie-instan', 'biskuit', 'keripik', 'kopi-sachet']
    pilePids.forEach((pid, level) => {
      const y = 0.16 + level * 0.42
      const inst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.17, 0.045, 0.24),
        productMaterial(PRODUCT_MAP[pid]),
        36,
      )
      const m = new THREE.Matrix4()
      const q = new THREE.Quaternion()
      const e = new THREE.Euler()
      let idx = 0
      for (let col = 0; col < 9; col++) {
        for (let stack = 0; stack < 4; stack++) {
          e.set(0, (side > 0 ? 0 : Math.PI) + ((col + stack) % 3 - 1) * 0.05, 0)
          q.setFromEuler(e)
          m.compose(
            new THREE.Vector3(-1.12 + col * 0.28, y + stack * 0.048, side * 0.36),
            q,
            new THREE.Vector3(1, 1, 1),
          )
          inst.setMatrixAt(idx++, m)
        }
      }
      inst.instanceMatrix.needsUpdate = true
      inst.frustumCulled = false
      gondola.add(inst)
    })
  }
  at(gondola, -0.55, 0, -1.15)
  gondola.rotation.y = Math.PI / 2
  group.add(gondola)
  pendingColliders.push(gondola)

  // Back-wall cubbies flanking the curtained door, packed with piles.
  for (const bx of [-1.65, 1.65]) {
    const unit = shelfUnit(1.5, 2.2, 0.36, 5, plainMaterial('shelf-green-dark', 0x14532d), plainMaterial('shelf-green', 0x1e7a4f))
    at(unit, bx, 0, -D / 2 + 0.24)
    group.add(unit)
    pendingColliders.push(unit)
    const pids = ['deterjen', 'sabun', 'minyak-goreng', 'biskuit', 'mie-instan']
    pids.forEach((pid, level) => {
      const inst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.16, 0.23, 0.05),
        productMaterial(PRODUCT_MAP[pid]),
        14,
      )
      const m = new THREE.Matrix4()
      for (let i = 0; i < 14; i++) {
        m.makeTranslation(bx - 0.62 + (i % 7) * 0.2, 0.28 + level * 0.44 + Math.floor(i / 7) * 0.02, -D / 2 + 0.42)
        inst.setMatrixAt(i, m)
      }
      inst.instanceMatrix.needsUpdate = true
      inst.frustumCulled = false
      group.add(inst)
    })
  }

  // Ceiling beams + extra hanging rows down the middle of the shop.
  for (const bz of [-2.6, -0.6, 1.4]) {
    const beam = boxMesh(W, 0.14, 0.16, woodMaterial())
    at(beam, 0, H - 0.22, bz)
    group.add(beam)
    for (const hx of [-1.5, -0.5, 0.5, 1.5]) {
      const strip = clipStrip([0xe63b1f, 0xf5b921, 0x1e7a4f, 0x29a7e0], 4)
      at(strip, hx, H - 0.32, bz)
      group.add(strip)
    }
  }

  // Floor stock everywhere a real warung would put it: gallon rows, crate
  // stacks, sack piles along both walls.
  for (let i = 0; i < 4; i++) {
    const galon = gallonWater(i % 2 === 0)
    at(galon, -W / 2 + 0.32, 0, 0.9 + i * 0.36)
    group.add(galon)
  }
  for (const [cx, cz, color] of [[1.95, -3.4, 0xc93a2e], [1.95, -2.85, 0x2e7fc2], [-1.95, 2.9, 0x2ea84f]] as const) {
    for (let i = 0; i < 3; i++) {
      const crate = boxMesh(0.52, 0.3, 0.4, plainMaterial(`crate-${color}`, color))
      at(crate, cx, 0.15 + i * 0.31, cz)
      crate.rotation.y = (i - 1) * 0.07
      group.add(crate)
    }
    pendingColliders.push(at(boxMesh(0.52, 0.95, 0.4, invisibleMaterial()), cx, 0.48, cz))
    group.add(pendingColliders[pendingColliders.length - 1])
  }
  for (let i = 0; i < 3; i++) {
    const sack = riceSack(productMaterial(PRODUCT_MAP['beras']))
    at(sack, -1.7 + i * 0.55, 0, -3.55)
    group.add(sack)
  }

  // ----------------------------------------------------------------- lights
  const hemi = new THREE.HemisphereLight(0xf2f7e8, 0x6b5a44, 1.25)
  group.add(hemi)
  lights.push(hemi)

  const tubePositions = [1.7, -1.7]
  for (let i = 0; i < tubePositions.length; i++) {
    const tube = fluorescentTube(1.3)
    at(tube, 0, H - 0.08, tubePositions[i])
    group.add(tube)
    const light = new THREE.PointLight(0xf2f7e8, i === 0 ? 10 : 7, 10, 1.5)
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

  // Warm bulb over the checkout counter so the front of the shop is not a void.
  const counterLight = new THREE.PointLight(0xffd9a8, 5, 6, 1.7)
  at(counterLight, -1.3, 2.6, 2.2)
  group.add(counterLight)
  lights.push(counterLight)

  // ----------------------------------------------------------------- shadow
  // The street plane and its warm glow already imply the night outside; no
  // extra dark quad here (it would z-fight with the glow at the same height).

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

  return { group, interactables, colliders, lights, animations, syncStock, bell: { mesh: bellPivot, rest: 0 }, counterTray }
}

/** A metal shelf stocked with product rows according to saved counts. */
function buildStockedShelf(
  fixtureId: string,
  width: number,
  depth: number,
  height: number,
  levels: number,
  stock: ShelfStock | undefined,
  slots: Map<string, ProductSlots>,
): THREE.Group {
  const group = new THREE.Group()
  // Painted green cubby shelving, wall-to-wall, like the reference warungs.
  const unit = shelfUnit(
    width,
    height,
    depth,
    levels,
    plainMaterial('shelf-green-dark', 0x14532d),
    plainMaterial('shelf-green', 0x1e7a4f),
  )
  group.add(unit)

  const fixture = FIXTURES.find((f) => f.id === fixtureId)
  const products = fixture?.products ?? []
  const capacity = fixture?.capacity ?? 12

  const perLevel = Math.ceil(products.length / levels)
  products.forEach((pid, index) => {
    const product = PRODUCT_MAP[pid]
    if (!product) return
    const level = Math.floor(index / perLevel)
    const slotInLevel = index % perLevel
    const y = 0.14 + (level * (height - 0.2)) / (levels - 1)
    const xPos = perLevel === 1 ? 0 : (-width / 2 + 0.32) + (slotInLevel * (width - 0.64)) / (perLevel - 1)
    // Facings span their shelf segment (padat!): a narrow centred row on a
    // 2.6 m shelf was the main reason the shop felt generic/empty.
    const big = product.kind === 'sack' || product.kind === 'tray'
    const slotCols = product.kind === 'bottle' ? 8 : big ? 4 : capacity
    const segmentWidth = width / perLevel
    const spacingX =
      product.kind === 'bottle'
        ? 0.09
        : Math.min(big ? 0.38 : 0.22, (segmentWidth - 0.25) / Math.max(slotCols - 1, 1))
    const slot = makeSlots(
      group,
      pid,
      capacity,
      slotCols,
      spacingX,
      big ? 0.14 : 0.06,
      y,
      product.kind === 'bottle' ? 'bottle' : 'packet',
    )
    // The slot mesh sits at the shelf position; fillGrid lays instances around it.
    at(slot.mesh, xPos, 0, depth / 2 - 0.12)
    slot.sync(stock?.[pid] ?? 0)
    slots.set(`${fixtureId}::${pid}`, slot)
  })

  return group
}

function buildFridge(bottles: number, slots: Map<string, ProductSlots>): THREE.Group {
  const group = new THREE.Group()
  const w = 0.72
  const h = 1.95
  const d = 0.6

  // Thin panels, not a solid box: the solid body hid the glow plane and
  // bottles inside it, so the fridge rendered as a plain box.
  const t = 0.04
  const panels: [number, number, number, number, number, number][] = [
    // [width, height, depth, x, y, z]
    [w, h, t, 0, h / 2, -d / 2 + t / 2], // back
    [t, h, d, -w / 2 + t / 2, h / 2, 0], // left
    [t, h, d, w / 2 - t / 2, h / 2, 0], // right
    [w, t, d, 0, h - t / 2, 0], // top
    [w, t, d, 0, t / 2, 0], // bottom
  ]
  for (const [pw, ph, pd, px, py, pz] of panels) {
    const panel = boxMesh(pw, ph, pd, fridgeBodyMaterial())
    at(panel, px, py, pz)
    group.add(panel)
  }

  // Interior glow plane against the back panel.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.3), fridgeGlowMaterial())
  at(glow, 0, h / 2, -d / 2 + t + 0.01)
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

  // Bottles: three shelf levels, each a persistent slot.
  const water = PRODUCT_MAP['air-mineral']
  if (water) {
    const rows = [0.5, 0.95, 1.4]
    rows.forEach((y, i) => {
      const slot = makeSlots(group, 'air-mineral', 8, 6, 0.085, 0.07, y, 'bottle')
      at(slot.mesh, 0, 0, d / 2 - 0.14)
      // Split the total across the three shelves so a full fridge looks full.
      const share = i === 0 ? Math.min(bottles, 8) : i === 1 ? Math.min(Math.max(bottles - 8, 0), 8) : Math.min(Math.max(bottles - 16, 0), 8)
      slot.sync(share)
      // syncStock passes the TOTAL bottle count to every slot; without this
      // wrapper each of the three rows showed min(total, 8) and the fridge
      // visually tripled its stock after the first state change.
      const rowSync = slot.sync
      slot.sync = (total: number) => {
        rowSync(Math.min(Math.max(total - i * 8, 0), 8))
      }
      slots.set(`kulkas::air-mineral::${i}`, slot)
    })
  }

  // Shelves inside.
  for (const y of [0.45, 0.9, 1.35]) {
    const shelf = boxMesh(w - 0.12, 0.02, d - 0.2, glassMaterial())
    at(shelf, 0, y, 0)
    group.add(shelf)
  }

  return group
}

function buildDisplayCounter(fixtureId: string, stock: ShelfStock, slots: Map<string, ProductSlots>): THREE.Group {
  const group = new THREE.Group()
  const w = 1.6
  const d = 0.8

  const base = boxMesh(w, 0.75, d, counterMaterial())
  at(base, 0, 0.375, 0)
  group.add(base)

  const top = boxMesh(w + 0.06, 0.05, d + 0.06, counterTopMaterial())
  at(top, 0, 0.775, 0)
  group.add(top)

  // Glass case on top.
  const glassBox = boxMesh(w - 0.1, 0.35, d - 0.1, glassMaterial())
  at(glassBox, 0, 0.98, 0)
  group.add(glassBox)
  const glassTop = boxMesh(w - 0.06, 0.03, d - 0.06, glassMaterial())
  at(glassTop, 0, 1.17, 0)
  group.add(glassTop)

  // Products inside the glass case, one persistent slot per product.
  const fixture = FIXTURES.find((f) => f.id === fixtureId)
  let slotIndex = 0
  for (const pid of fixture?.products ?? []) {
    const product = PRODUCT_MAP[pid]
    if (!product) continue
    const slot = makeSlots(group, pid, 12, 6, 0.09, 0.06, 0.8, product.kind === 'bottle' ? 'bottle' : 'packet')
    at(slot.mesh, -0.5 + slotIndex * 0.5, 0, 0)
    slot.sync(stock[pid] ?? 0)
    slots.set(`${fixtureId}::${pid}`, slot)
    slotIndex++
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

  const top = boxMesh(w + 0.08, 0.05, d + 0.08, counterTopMaterial())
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
