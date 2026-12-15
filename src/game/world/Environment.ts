/**
 * The kampung outside the warung: road, neighbouring houses, a warteg stall,
 * trees, poles and wires, parked and passing motorcycles, pedestrians, and a
 * full day/night sky. The player can walk out here; it must never be a black
 * void behind the shop opening again.
 */

import * as THREE from 'three'
import { buildPerson } from '../npc/CustomerSystem'
import { facadeTexture } from './textures'
import { asphaltMaterial, bannerMaterial, plainMaterial } from './materials'
import { at, boxMesh } from './props'

/** Clear pedestrian lanes (>=1.2 wide), kept free of props/colliders. */
export const PEDESTRIAN_LANES: [number, number][][] = [
  [[-11, 6.95], [11, 6.95]],
  [[-11, 12.7], [11, 12.7]],
  [[-0.45, 6.95], [-0.45, 4.85]],
]

/** Speech bubble sprite with wrapped Indonesian dialogue. */
function talkBubble(): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 96
  const tex = new THREE.CanvasTexture(canvas)
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }))
  sprite.scale.set(1.15, 0.43, 1)
  sprite.position.y = 2.05
  sprite.visible = false
  sprite.userData.setText = (text: string) => {
    const g = canvas.getContext('2d')!
    g.clearRect(0, 0, 256, 96)
    g.fillStyle = '#f7f2e4'
    g.strokeStyle = '#26221c'
    g.lineWidth = 4
    g.beginPath()
    g.roundRect(4, 4, 248, 76, 14)
    g.fill()
    g.stroke()
    g.beginPath()
    g.moveTo(112, 78)
    g.lineTo(128, 94)
    g.lineTo(144, 78)
    g.fillStyle = '#f7f2e4'
    g.fill()
    g.fillStyle = '#26221c'
    g.font = 'bold 21px sans-serif'
    g.textAlign = 'center'
    const words = text.split(' ')
    const lines: string[] = []
    let line = ''
    for (const w of words) {
      if ((line + ' ' + w).trim().length > 22) { lines.push(line.trim()); line = w } else line += ' ' + w
    }
    lines.push(line.trim())
    lines.slice(0, 2).forEach((l, i) => g.fillText(l, 128, 36 + i * 26))
    tex.needsUpdate = true
  }
  return sprite
}

const DIALOGUE: Record<string, string[]> = {
  'Bu Sari': ['Mas, kopinya kemarin enak!', 'Warungnya makin lengkap ya.', 'Titip salam buat kucingnya.'],
  'Pak Dedi': ['Semangat jualannya, Mas!', 'Dulu saya juga mulai dari lapak.', 'Hujan-hujan enaknya mie rebus.'],
  'Dik Rian': ['Bang, ada permen?', 'PR-ku susah banget...', 'Nanti sore main bola yuk!'],
  'Bu Warteg': ['Makan dulu, Mas, biar kuat!', 'Nasi ramesnya baru matang.', 'Tetangga harus saling bantu.'],
}

export interface Environment {
  group: THREE.Group
  colliders: THREE.Box3[]
  /** Advance life + sky. Returns daylight 0..1 for interior light balancing. */
  update: (dt: number, hours: number, player?: { x: number; z: number }) => number
}

interface Keyframe {
  h: number
  top: THREE.Color
  horizon: THREE.Color
  fog: THREE.Color
  sun: number
  hemi: number
}

const SKY: Keyframe[] = [
  { h: 0, top: new THREE.Color(0x060a1e), horizon: new THREE.Color(0x141c38), fog: new THREE.Color(0x10162c), sun: 0, hemi: 0.16 },
  { h: 5, top: new THREE.Color(0x0a1030), horizon: new THREE.Color(0x2a2a4a), fog: new THREE.Color(0x1c1e38), sun: 0, hemi: 0.2 },
  { h: 6.5, top: new THREE.Color(0x3a6ea8), horizon: new THREE.Color(0xf2a65a), fog: new THREE.Color(0xc98a6a), sun: 0.7, hemi: 0.55 },
  { h: 9, top: new THREE.Color(0x3f8fd6), horizon: new THREE.Color(0xbfe3f2), fog: new THREE.Color(0xa8c8dc), sun: 2.4, hemi: 0.95 },
  { h: 15, top: new THREE.Color(0x3578c4), horizon: new THREE.Color(0xcfe8f0), fog: new THREE.Color(0xaac4d4), sun: 2.2, hemi: 0.9 },
  { h: 17.8, top: new THREE.Color(0x2e4a8a), horizon: new THREE.Color(0xf2784a), fog: new THREE.Color(0xb0705a), sun: 0.8, hemi: 0.5 },
  { h: 19.2, top: new THREE.Color(0x101838), horizon: new THREE.Color(0x4a3050), fog: new THREE.Color(0x2a2438), sun: 0.05, hemi: 0.25 },
  { h: 24, top: new THREE.Color(0x060a1e), horizon: new THREE.Color(0x141c38), fog: new THREE.Color(0x10162c), sun: 0, hemi: 0.16 },
]

function skyAt(hours: number): { top: THREE.Color; horizon: THREE.Color; fog: THREE.Color; sun: number; hemi: number } {
  let a = SKY[0]
  let b = SKY[SKY.length - 1]
  for (let i = 0; i < SKY.length - 1; i++) {
    if (hours >= SKY[i].h && hours <= SKY[i + 1].h) {
      a = SKY[i]
      b = SKY[i + 1]
      break
    }
  }
  const t = b.h === a.h ? 0 : (hours - a.h) / (b.h - a.h)
  return {
    top: a.top.clone().lerp(b.top, t),
    horizon: a.horizon.clone().lerp(b.horizon, t),
    fog: a.fog.clone().lerp(b.fog, t),
    sun: a.sun + (b.sun - a.sun) * t,
    hemi: a.hemi + (b.hemi - a.hemi) * t,
  }
}

function collider(list: THREE.Box3[], x: number, z: number, w: number, d: number, h = 3): void {
  list.push(new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2), new THREE.Vector3(x + w / 2, h, z + d / 2)))
}

function house(x: number, z: number, w: number, base: string, trim: string, seed: number, ry = Math.PI): THREE.Group {
  const g = new THREE.Group()
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, 3.1, 3),
    [
      plainMaterial(`house-side-${base}`, new THREE.Color(base).getHex()),
      plainMaterial(`house-side-${base}`, new THREE.Color(base).getHex()),
      plainMaterial('house-top', 0x8a7a66),
      plainMaterial('house-bottom', 0x555555),
      new THREE.MeshLambertMaterial({ map: facadeTexture(base, trim, seed) }),
      plainMaterial(`house-back-${base}`, new THREE.Color(base).getHex()),
    ],
  )
  body.position.y = 1.55
  body.castShadow = true
  body.receiveShadow = true
  g.add(body)
  // Pitched tile roof.
  const roofMat = plainMaterial(`roof-${seed % 3}`, [0x9a4a38, 0x7a4a3a, 0x8a5a42][seed % 3])
  for (const s of [-1, 1]) {
    const slab = boxMesh(w + 0.5, 0.08, 2.1, roofMat)
    at(slab, 0, 3.55, s * 0.82)
    slab.rotation.x = s * 0.62
    slab.castShadow = true
    g.add(slab)
  }
  at(g, x, 0, z)
  g.rotation.y = ry
  return g
}

function tree(x: number, z: number, s = 1): THREE.Group {
  const g = new THREE.Group()
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.8, 7), plainMaterial('trunk', 0x5a4230))
  trunk.position.y = 0.9
  trunk.castShadow = true
  g.add(trunk)
  const greens = [0x2e6b34, 0x3a7d3e, 0x2a5e3a]
  ;[[0, 2.5, 0, 1.05], [-0.6, 2.1, 0.2, 0.75], [0.6, 2.2, -0.15, 0.8], [0.1, 3.1, 0.1, 0.7]].forEach(([fx, fy, fz, r], i) => {
    const blob = new THREE.Mesh(new THREE.SphereGeometry(r, 9, 7), plainMaterial(`leaf-${i % 3}`, greens[i % 3]))
    blob.position.set(fx, fy, fz)
    blob.scale.y = 0.82
    blob.castShadow = true
    g.add(blob)
  })
  at(g, x, 0, z)
  g.scale.setScalar(s)
  return g
}

/**
 * Rounded underbone/scooter build (bebek): curved leg shield, step-through
 * floorboard, spoked wheels, front fork, handlebars with mirrors, seat,
 * exhaust. Original generic design, no brand logos or model replica.
 * Forward is +x; wheels exposed in userData for traffic spin.
 */
/** Anchor points on the bike (local, forward +x) the rider pose aligns to. */
export const MOTOR_ANCHORS = {
  seat: new THREE.Vector3(-0.28, 0.86, 0),
  footrestL: new THREE.Vector3(0.24, 0.34, 0.16),
  footrestR: new THREE.Vector3(0.24, 0.34, -0.16),
  gripL: new THREE.Vector3(0.41, 1.04, 0.25),
  gripR: new THREE.Vector3(0.41, 1.04, -0.25),
}

function motorcycle(color: number, riderName?: string, seed = 0): THREE.Group {
  const g = new THREE.Group()
  const bodyMat = plainMaterial(`motor-${color}`, color)
  const dark = plainMaterial('motor-dark', 0x1c1c1e)
  const chrome = plainMaterial('motor-chrome', 0xb8bcc0)
  const add = (mesh: THREE.Mesh, x: number, y: number, z: number): THREE.Mesh => {
    mesh.position.set(x, y, z)
    g.add(mesh)
    return mesh
  }
  const ball = (r: number, mat: THREE.Material, sx: number, sy: number, sz: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat)
    m.scale.set(sx, sy, sz)
    return m
  }
  const tube = (
    from: [number, number, number],
    to: [number, number, number],
    r: number,
    mat: THREE.Material,
  ): THREE.Mesh => {
    const a = new THREE.Vector3(...from)
    const b = new THREE.Vector3(...to)
    const len = a.distanceTo(b)
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat)
    m.position.copy(a).add(b).multiplyScalar(0.5)
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize())
    g.add(m)
    return m
  }

  // Rounded bodywork: rear cowl, side covers, leg shield, front apron.
  add(ball(0.3, bodyMat, 1.7, 0.62, 0.52), -0.32, 0.58, 0)
  add(ball(0.24, bodyMat, 1.5, 0.7, 0.58), 0.02, 0.46, 0)
  const shield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.38, 0.62, 14, 1, false, -0.7, 1.4),
    bodyMat,
  )
  shield.rotation.z = -0.28
  shield.rotation.y = Math.PI / 2
  add(shield, 0.42, 0.62, 0)
  add(ball(0.2, bodyMat, 0.8, 1.15, 0.72), 0.55, 0.78, 0)
  // Floorboard + centre tunnel.
  add(ball(0.2, dark, 1.25, 0.18, 0.85), 0.24, 0.3, 0)
  add(ball(0.16, bodyMat, 1.6, 0.55, 0.6), 0.05, 0.42, 0)
  // Seat: long rounded saddle + rear rack + delivery box.
  add(ball(0.24, dark, 1.55, 0.34, 0.66), -0.28, 0.78, 0)
  add(ball(0.17, dark, 1.05, 0.95, 1.0), -0.72, 0.92, 0)
  // Engine block + exhaust with tapered muffler.
  add(ball(0.17, chrome, 1.2, 0.8, 0.8), -0.08, 0.3, 0)
  tube([0.05, 0.26, 0.1], [-0.38, 0.3, 0.16], 0.028, chrome)
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.42, 10), chrome)
  muffler.rotation.z = Math.PI / 2 - 0.06
  add(muffler, -0.58, 0.32, 0.17)
  // Front fork (twin legs), steering column, handlebars, mirrors.
  for (const sz of [-1, 1]) {
    tube([0.58, 0.26, sz * 0.055], [0.47, 0.92, sz * 0.045], 0.022, chrome)
    tube([0.47, 0.92, sz * 0.045], [0.42, 1.02, sz * 0.05], 0.026, bodyMat)
  }
  tube([0.42, 1.02, -0.27], [0.42, 1.04, 0.27], 0.018, chrome)
  for (const sz of [-1, 1]) {
    tube([0.42, 1.03, sz * 0.2], [0.4, 1.04, sz * 0.3], 0.026, dark)
    tube([0.42, 1.04, sz * 0.16], [0.36, 1.22, sz * 0.24], 0.01, dark)
    const mirror = ball(0.055, dark, 0.45, 0.85, 1.25)
    add(mirror, 0.35, 1.25, sz * 0.26)
    const glass = ball(0.048, chrome, 0.3, 0.75, 1.1)
    add(glass, 0.335, 1.25, sz * 0.26)
  }
  // Headlamp + tail lamp + indicators.
  add(ball(0.075, new THREE.MeshBasicMaterial({ color: 0xfff2b8 }), 0.7, 1, 1.25), 0.68, 0.86, 0)
  add(ball(0.045, new THREE.MeshBasicMaterial({ color: 0xd92b2b }), 0.6, 0.8, 1.3), -0.82, 0.68, 0)
  for (const sz of [-1, 1]) {
    add(ball(0.028, new THREE.MeshBasicMaterial({ color: 0xf5a623 }), 0.7, 0.8, 0.8), 0.62, 0.74, sz * 0.17)
  }
  // Spoked wheels with fenders.
  const wheels: THREE.Group[] = []
  for (const wx of [-0.58, 0.58]) {
    const wheel = new THREE.Group()
    wheel.position.set(wx, 0.26, 0)
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.05, 10, 22), dark)
    wheel.add(tire)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.016, 8, 22), chrome)
    wheel.add(rim)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.165, 5), chrome)
      spoke.position.set(Math.cos(a) * 0.0825, Math.sin(a) * 0.0825, (i % 2 ? 1 : -1) * 0.012)
      spoke.rotation.z = a - Math.PI / 2
      wheel.add(spoke)
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 10), chrome)
    hub.rotation.x = Math.PI / 2
    wheel.add(hub)
    g.add(wheel)
    wheels.push(wheel)
    const fender = new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.035, 8, 14, Math.PI * 0.75),
      bodyMat,
    )
    fender.position.set(wx, 0.28, 0)
    fender.rotation.z = Math.PI * 0.12
    fender.scale.z = 1.6
    g.add(fender)
  }
  g.userData.wheels = wheels
  // Swingarm + rear shocks.
  for (const sz of [-1, 1]) {
    tube([-0.58, 0.26, sz * 0.06], [-0.12, 0.34, sz * 0.07], 0.02, dark)
    tube([-0.52, 0.3, sz * 0.09], [-0.38, 0.68, sz * 0.1], 0.024, chrome)
  }
  if (riderName) {
    const rider = buildPerson(0x2e9e4f, riderName, seed, true) // rigged, seated bone pose
    // Hips (~0.95 above the rider origin) land on the seat anchor.
    rider.group.position.set(MOTOR_ANCHORS.seat.x, MOTOR_ANCHORS.seat.y - 0.95, 0)
    g.userData.rider = rider
    rider.group.rotation.y = Math.PI / 2
    rider.legs[0].rotation.x = -1.35
    rider.legs[1].rotation.x = -1.35
    rider.arms[0].rotation.x = -1.0
    rider.arms[1].rotation.x = -1.0
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10),
      plainMaterial('helmet', 0xe63b1f))
    helmet.position.set(0, 0.03, -0.01)
    rider.head.add(helmet)
    g.add(rider.group)
  } else {
    // Parked lean on the side stand.
    g.rotation.x = 0.07
    tube([-0.05, 0.28, 0.1], [-0.18, 0.01, 0.3], 0.016, dark)
  }
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true
  })
  return g
}

export function buildEnvironment(scene: THREE.Scene): Environment {
  const group = new THREE.Group()
  const colliders: THREE.Box3[] = []

  // Sky dome with gradient shader + sun/moon discs + stars.
  const skyUniforms = {
    top: { value: new THREE.Color(0x3f8fd6) },
    horizon: { value: new THREE.Color(0xbfe3f2) },
  }
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(60, 20, 14),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader:
        'uniform vec3 top; uniform vec3 horizon; varying vec3 vP;' +
        'void main(){ float t = clamp(normalize(vP).y * 1.6 + 0.12, 0.0, 1.0);' +
        ' gl_FragColor = vec4(mix(horizon, top, pow(t, 0.75)), 1.0); }',
    }),
  )
  group.add(sky)

  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(2.2, 20),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false, transparent: true }))
  group.add(sunDisc)
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(1.3, 20),
    new THREE.MeshBasicMaterial({ color: 0xe8ecf4, fog: false, transparent: true }))
  group.add(moonDisc)

  const starGeo = new THREE.BufferGeometry()
  const starPos: number[] = []
  let seed = 4242
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < 500; i++) {
    const a = rand() * Math.PI * 2
    const y = 12 + rand() * 42
    const r = Math.sqrt(Math.max(55 * 55 - y * y, 1))
    starPos.push(Math.cos(a) * r, y, Math.sin(a) * r)
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3))
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.14, fog: false, transparent: true, opacity: 0 })
  group.add(new THREE.Points(starGeo, starMat))

  // Clouds: flat white blobs drifting.
  const clouds: THREE.Group[] = []
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 })
  for (let i = 0; i < 7; i++) {
    const c = new THREE.Group()
    for (let j = 0; j < 4; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1.4 + rand() * 1.6, 9, 7), cloudMat)
      puff.position.set(j * 1.7 - 2.5, rand() * 0.5, rand() * 1.2)
      puff.scale.y = 0.42
      c.add(puff)
    }
    c.position.set(-30 + rand() * 60, 17 + rand() * 7, -18 + rand() * 42)
    clouds.push(c)
    group.add(c)
  }

  // Lights owned by the environment.
  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x6b7a52, 0.9)
  group.add(hemi)
  const sun = new THREE.DirectionalLight(0xfff2d8, 2.2)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.left = -16
  sun.shadow.camera.right = 16
  sun.shadow.camera.top = 16
  sun.shadow.camera.bottom = -16
  sun.shadow.camera.far = 70
  sun.shadow.bias = -0.0008
  group.add(sun)
  group.add(sun.target)

  // Ground: kampung concrete/grass base, road, sidewalks.
  const base = new THREE.Mesh(new THREE.PlaneGeometry(70, 60), plainMaterial('kampung-ground', 0x7d8a66))
  base.rotation.x = -Math.PI / 2
  base.position.set(0, -0.06, 12)
  base.receiveShadow = true
  group.add(base)

  const road = new THREE.Mesh(new THREE.PlaneGeometry(44, 4.6), asphaltMaterial())
  road.rotation.x = -Math.PI / 2
  road.position.set(0, -0.03, 9.8)
  road.receiveShadow = true
  group.add(road)
  // Road centre dashes + edge lines.
  for (let x = -20; x <= 20; x += 2.4) {
    const dash = boxMesh(1.1, 0.012, 0.13, plainMaterial('road-line', 0xf2ead2))
    at(dash, x, -0.015, 9.8)
    group.add(dash)
  }
  for (const z of [7.65, 11.95]) {
    const edge = boxMesh(44, 0.012, 0.1, plainMaterial('road-edge', 0xd8d2c2))
    at(edge, 0, -0.015, z)
    group.add(edge)
  }
  // Sidewalks / shop forecourt (concrete slabs, slightly raised, no z-fight).
  // Near sidewalk z 4.5-7.5 (3.0 wide), far sidewalk z 12.1-13.3.
  for (const [x, z, w, d] of [[0, 6.0, 36, 3.0], [0, 12.7, 36, 1.2]] as const) {
    const walk = boxMesh(w, 0.07, d, plainMaterial('sidewalk', 0xa89e8e))
    at(walk, x, 0.005, z)
    walk.receiveShadow = true
    group.add(walk)
  }

  // Houses across the road + beside the warung.
  const houseDefs: [number, number, number, string, string][] = [
    // >=1.5 gaps between far houses; >=2 gap shop-to-side-buildings.
    [-13, 16.0, 5, '#e8c9a8', '#8a4a38'],
    [-6.5, 16.2, 4.6, '#b8d4c8', '#2e6b5e'],
    [0, 16.1, 5, '#f2ddb8', '#a85a2e'],
    [6.5, 16.2, 4.8, '#d8b8cc', '#7a3a5e'],
    [13, 16.0, 5.2, '#bcd0e8', '#33507a'],
    [-10.2, 3.1, 5, '#e8d8b0', '#6b5a2e'],
    [7.4, 3.2, 5.2, '#c8e0d0', '#2e5e4a'],
  ]
  houseDefs.forEach(([x, z, w, baseCol, trim], i) => {
    const ry = z > 10 ? Math.PI : x < 0 ? Math.PI / 2 : -Math.PI / 2
    group.add(house(x, z, w, baseCol, trim, i + 1, ry))
    collider(colliders, x, z, z > 10 ? w : 3.2, z > 10 ? 3.2 : w, 3.4)
  })

  // Mosque silhouette down the road: dome + minaret.
  const mosque = new THREE.Group()
  const mBody = boxMesh(4.5, 3.4, 4, plainMaterial('mosque', 0xe8e4d4))
  at(mBody, 0, 1.7, 0)
  mosque.add(mBody)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.7, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    plainMaterial('dome', 0x2e8a6b))
  dome.position.y = 3.4
  mosque.add(dome)
  const minaret = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 7.5, 8), plainMaterial('minaret', 0xe8e4d4))
  minaret.position.set(3, 3.75, 0)
  mosque.add(minaret)
  const mTop = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 8), plainMaterial('dome', 0x2e8a6b))
  mTop.position.set(3, 8.1, 0)
  mosque.add(mTop)
  at(mosque, -16.5, 0, 16.4)
  group.add(mosque)

  // Warteg stall to the left: cart, tarp, banner sign, stools, steam pots.
  const warteg = new THREE.Group()
  const cart = boxMesh(2.2, 1.05, 0.9, plainMaterial('warteg-cart', 0x3a7fc4))
  at(cart, 0, 0.62, 0)
  warteg.add(cart)
  const glassCase = boxMesh(2.0, 0.55, 0.7, plainMaterial('warteg-glass', 0xcfe4ea))
  at(glassCase, 0, 1.42, 0)
  warteg.add(glassCase)
  for (const px of [-1, 1]) {
    const post = boxMesh(0.06, 2.3, 0.06, plainMaterial('warteg-post', 0x6b4a2e))
    at(post, px * 1.25, 1.15, 0.55)
    warteg.add(post)
  }
  const tarp = boxMesh(2.9, 0.05, 1.9, plainMaterial('tarp', 0xe6782e))
  at(tarp, 0, 2.32, 0.25)
  tarp.rotation.x = 0.16
  warteg.add(tarp)
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.34), bannerMaterial('WARTEG BAROKAH', '#fff7e0', '#8a2c26'))
  at(banner, 0, 2.02, 0.98)
  warteg.add(banner)
  for (let i = 0; i < 3; i++) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.2, 10), plainMaterial('pot', 0xb8bcc0))
    pot.position.set(-0.7 + i * 0.55, 1.22, 0.55)
    warteg.add(pot)
    const stool = new THREE.Group()
    const seat = boxMesh(0.34, 0.05, 0.34, plainMaterial(`stool-${i}`, [0xc93a2e, 0x2e7fc2, 0x2ea84f][i]))
    at(seat, 0, 0.44, 0)
    stool.add(seat)
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const leg = boxMesh(0.045, 0.44, 0.045, plainMaterial(`stool-${i}`, [0xc93a2e, 0x2e7fc2, 0x2ea84f][i]))
      at(leg, lx * 0.13, 0.22, lz * 0.13)
      stool.add(leg)
    }
    at(stool, -0.8 + i * 0.8, 0, 1.05)
    warteg.add(stool)
  }
  const cook = buildPerson(0xd9a441, 'Bu Warteg', 3)
  cook.group.position.set(0.5, 0, -0.85)
  warteg.add(cook.group)
  const cookBubble = talkBubble()
  cook.group.add(cookBubble)
  at(warteg, -6.3, 0, 4.9) // edge -4.7: >2 gap from shop wall -2.64
  warteg.rotation.y = 0.12
  group.add(warteg)
  collider(colliders, -6.3, 4.9, 2.8, 1.6, 2.4)

  // Trees, poles with sagging wires, street lamps.
  const lampLights: THREE.PointLight[] = []
  const lampGlows: THREE.Mesh[] = []
  for (const [x, z, s] of [[ -8.2, 5.6, 0.78], [5.4, 5.6, 0.85], [-8.5, 13.6, 0.95], [8.8, 13.6, 0.85], [12.5, 5.7, 1], [-12.8, 5.7, 0.9]] as const) {
    group.add(tree(x, z, s))
    collider(colliders, x, z, 0.4, 0.4, 2.5)
  }
  const poleXs = [-12, -6, 0.5, 7, 13]
  for (const x of poleXs) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 5.6, 7), plainMaterial('pole2', 0x4a4640))
    pole.position.set(x, 2.8, 13.55)
    pole.castShadow = true
    group.add(pole)
    const cross = boxMesh(1.1, 0.06, 0.06, plainMaterial('pole2', 0x4a4640))
    at(cross, x, 5.15, 13.55)
    group.add(cross)
    collider(colliders, x, 13.55, 0.3, 0.3, 3)
  }
  for (let i = 0; i < poleXs.length - 1; i++) {
    for (const dy of [0, -0.28]) {
      const x1 = poleXs[i]
      const x2 = poleXs[i + 1]
      const wire = boxMesh(x2 - x1, 0.018, 0.018, plainMaterial('wire2', 0x1c1b19))
      at(wire, (x1 + x2) / 2, 5.05 + dy, 13.55)
      wire.rotation.z = dy === 0 ? 0.012 : -0.012
      group.add(wire)
    }
  }
  for (const x of [-5.5, 5.8]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 4.2, 7), plainMaterial('lamp-pole', 0x3c4046))
    pole.position.set(x, 2.1, 7.4)
    group.add(pole)
    const arm = boxMesh(0.06, 0.06, 0.9, plainMaterial('lamp-pole', 0x3c4046))
    at(arm, x, 4.18, 7.8)
    group.add(arm)
    const headMat = new THREE.MeshBasicMaterial({ color: 0xffe9b0 })
    const head = boxMesh(0.22, 0.09, 0.34, headMat)
    at(head, x, 4.12, 8.2)
    group.add(head)
    lampGlows.push(head)
    const light = new THREE.PointLight(0xffc478, 0, 11, 1.7)
    light.position.set(x, 3.95, 8.2)
    group.add(light)
    lampLights.push(light)
    collider(colliders, x, 7.4, 0.3, 0.3, 3)
  }

  // Parked motorcycles + a becak-ish cart + crates and gallons outside.
  const parked: [number, number, number, number][] = [
    [4.5, 5.2, 0.4, 0x8a2c26], [5.3, 5.35, -0.2, 0x2e4a8a], [-3.4, 5.6, 0.9, 0x222226],
  ]
  for (const [x, z, ry, color] of parked) {
    const m = motorcycle(color)
    at(m, x, 0, z)
    m.rotation.y = ry
    group.add(m)
    collider(colliders, x, z, 1.2, 0.6, 1.1)
  }

  // Passing traffic: two riders looping the road, opposite lanes.
  const traffic = [
    { obj: motorcycle(0x2e9e4f, 'Mas Ojek', 2), x: -16, z: 8.9, dir: 1, speed: 5.2 },
    { obj: motorcycle(0xe6782e, 'Bu Rina', 5), x: 14, z: 10.7, dir: -1, speed: 4.4 },
  ]
  // Debug: ?debugRider=1 parks one stationary rider on the forecourt with
  // anchor markers, so the seated pose can be checked from the side.
  if (new URLSearchParams(window.location.search).has('debugRider')) {
    const dbg = motorcycle(0x2e4a8a, 'Mas Ojek', 3)
    dbg.position.set(1.6, 0, 6.1)
    for (const anchor of Object.values(MOTOR_ANCHORS)) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.035, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff00ff }),
      )
      dot.position.copy(anchor)
      dbg.add(dot)
    }
    group.add(dbg)
  }
  for (const t of traffic) {
    t.obj.position.set(t.x, 0, t.z)
    t.obj.rotation.y = t.dir > 0 ? 0 : Math.PI
    const beam = new THREE.PointLight(0xffe9b0, 0, 6, 1.8)
    beam.position.set(0.9, 0.7, 0)
    t.obj.add(beam)
    t.obj.userData.beam = beam
    group.add(t.obj)
  }

  // Pedestrians follow waypoint routes along the clear lanes only:
  // near lane z 6.95, far lane z 12.7. Routes ping-pong at the ends and
  // never cross walls, props or the road.
  const walkers = [
    { p: buildPerson(0x8a5ab4, 'Bu Sari', 7), route: [[-11, 6.95], [11, 6.95]] as [number, number][], wp: 1, dir: 1, speed: 0.85, t: 0 },
    { p: buildPerson(0x3a6fb4, 'Pak Dedi', 4), route: [[11, 12.7], [-11, 12.7]] as [number, number][], wp: 1, dir: 1, speed: 0.75, t: 2 },
    { p: buildPerson(0xd9a441, 'Dik Rian', 1), route: [[11, 6.95], [-11, 6.95]] as [number, number][], wp: 1, dir: 1, speed: 1.05, t: 4 },
  ]
  const walkerNames = ['Bu Sari', 'Pak Dedi', 'Dik Rian']
  const walkerBubbles = walkers.map((w, i) => {
    w.p.group.position.set(w.route[0][0] + w.t * 3, 0, w.route[0][1])
    group.add(w.p.group)
    const bubble = talkBubble()
    w.p.group.add(bubble)
    return { bubble, name: walkerNames[i], group: w.p.group }
  })

  // Chickens pecking near the warteg.
  const chickens: THREE.Group[] = []
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Group()
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), plainMaterial(`ayam-${i}`, [0xf2ead8, 0xb57a4e, 0x8a5a3a][i]))
    body.scale.set(1.2, 0.95, 0.9)
    body.position.y = 0.16
    c.add(body)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), plainMaterial(`ayam-${i}`, [0xf2ead8, 0xb57a4e, 0x8a5a3a][i]))
    head.position.set(0.13, 0.27, 0)
    c.add(head)
    const comb = boxMesh(0.05, 0.05, 0.02, plainMaterial('comb', 0xc93a2e))
    at(comb, 0.13, 0.33, 0)
    c.add(comb)
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 6), plainMaterial('beak', 0xf5b921))
    beak.rotation.z = -Math.PI / 2
    beak.position.set(0.2, 0.26, 0)
    c.add(beak)
    const tail = boxMesh(0.12, 0.1, 0.03, plainMaterial(`ayam-${i}`, [0xf2ead8, 0xb57a4e, 0x8a5a3a][i]))
    at(tail, -0.14, 0.26, 0)
    tail.rotation.z = 0.7
    c.add(tail)
    for (const lz of [-0.04, 0.04]) {
      const leg = boxMesh(0.015, 0.12, 0.015, plainMaterial('beak', 0xf5b921))
      at(leg, 0, 0.06, lz)
      c.add(leg)
    }
    c.position.set(-5.0 + i * 0.45, 0, 5.9 + (i % 2) * 0.2) // near moved warteg
    chickens.push(c)
    group.add(c)
  }

  scene.add(group)
  let elapsed = 0

  const update = (dt: number, hours: number, player?: { x: number; z: number }): number => {
    elapsed += dt
    const skyState = skyAt(hours)
    skyUniforms.top.value.copy(skyState.top)
    skyUniforms.horizon.value.copy(skyState.horizon)
    scene.background = skyState.fog.clone()
    if (scene.fog instanceof THREE.Fog) scene.fog.color.copy(skyState.fog)
    hemi.intensity = skyState.hemi
    hemi.color.copy(skyState.horizon).lerp(new THREE.Color(0xffffff), 0.35)

    // Sun arc: rises 6h east, sets 18h west. Moon opposite.
    const sunAngle = ((hours - 6) / 12) * Math.PI
    const sunUp = Math.sin(sunAngle)
    sun.intensity = skyState.sun
    sun.position.set(Math.cos(sunAngle) * 26, Math.max(sunUp, -0.2) * 24 + 2, 14)
    sun.color.setHSL(0.11, 0.75, 0.62 + Math.max(sunUp, 0) * 0.25)
    sunDisc.position.set(Math.cos(sunAngle) * 52, sunUp * 40, -34)
    sunDisc.lookAt(0, 2, 6)
    ;(sunDisc.material as THREE.MeshBasicMaterial).opacity = sunUp > -0.08 ? 1 : 0
    const moonAngle = ((hours - 18 + 24) % 24) / 12 * Math.PI
    const moonUp = Math.sin(moonAngle)
    moonDisc.position.set(Math.cos(moonAngle) * 50, moonUp * 38 + 4, -36)
    moonDisc.lookAt(0, 2, 6)
    ;(moonDisc.material as THREE.MeshBasicMaterial).opacity = moonUp > 0 ? 0.95 : 0
    const daylight = THREE.MathUtils.clamp(skyState.sun / 2.2, 0, 1)
    starMat.opacity = (1 - daylight) * (hours > 18.5 || hours < 5 ? 0.9 : 0.25)
    cloudMat.opacity = 0.25 + daylight * 0.63
    for (const c of clouds) {
      c.position.x += dt * 0.35
      if (c.position.x > 38) c.position.x = -38
    }

    // Street lamps + headlamps on at night.
    const night = 1 - daylight
    for (const l of lampLights) l.intensity = night * 42
    for (const g of lampGlows) {
      ;(g.material as THREE.MeshBasicMaterial).color.setHSL(0.1, 0.85, 0.35 + night * 0.45)
    }
    for (const t of traffic) {
      t.x += t.dir * t.speed * dt
      if (t.x > 19) t.x = -19
      if (t.x < -19) t.x = 19
      t.obj.position.x = t.x
      t.obj.position.y = Math.abs(Math.sin(elapsed * 22 + t.z)) * 0.012
      // No dir multiplier: opposite-lane bikes are flipped with rotation.y,
      // so local forward is +x in both lanes.
      for (const w of t.obj.userData.wheels as THREE.Group[]) w.rotation.z -= t.speed * dt / 0.26
      ;(t.obj.userData.rider as { update: (dt: number, moving: boolean) => void } | undefined)?.update(dt, false)
      ;(t.obj.userData.beam as THREE.PointLight).intensity = night * 9
    }
    for (const w of walkers) {
      w.t += dt
      const target = w.route[w.wp]
      const pos = w.p.group.position
      const dx = target[0] - pos.x
      const dz = target[1] - pos.z
      const dist = Math.hypot(dx, dz)
      if (dist < 0.1) {
        // Ping-pong along the route.
        w.wp += w.dir
        if (w.wp >= w.route.length || w.wp < 0) {
          w.dir *= -1
          w.wp += w.dir * 2
        }
      } else {
        const step = Math.min(dist, w.speed * dt)
        pos.x += (dx / dist) * step
        pos.z += (dz / dist) * step
        w.p.group.rotation.y = Math.atan2(dx, dz)
      }
      w.p.update(dt, true)
      const swing = Math.sin(w.t * 7) * 0.55
      // Same garment rule as customers: short steps, no cloth pitch.
      const legSwing = w.p.garment ? swing * 0.2 : swing
      w.p.legs[0].rotation.x = legSwing
      w.p.legs[1].rotation.x = -legSwing
      if (w.p.garment) {
        w.p.garment.rotation.x = 0
        w.p.garment.rotation.z = Math.cos(w.t * 7) * 0.05
      }
      w.p.arms[0].rotation.x = -swing * 0.7
      w.p.arms[1].rotation.x = swing * 0.7
      w.p.group.position.y = Math.abs(Math.sin(w.t * 7)) * 0.02
    }
    cook.update(dt, false)
    // NPC talk: dialogue bubble when the player is near, rotating lines.
    if (player) {
      const talkers = [...walkerBubbles, { bubble: cookBubble, name: 'Bu Warteg', group: cook.group }]
      for (const t of talkers) {
        const wp = new THREE.Vector3()
        t.group.getWorldPosition(wp)
        const near = Math.hypot(wp.x - player.x, wp.z - player.z) < 2.4
        t.bubble.visible = near
        if (near) {
          const lines = DIALOGUE[t.name]
          const idx = Math.floor(elapsed / 5 + t.name.length) % lines.length
          if (t.bubble.userData.line !== idx) {
            t.bubble.userData.line = idx
            ;(t.bubble.userData.setText as (s: string) => void)(lines[idx])
          }
        }
      }
    }
    chickens.forEach((c, i) => {
      c.rotation.y = Math.sin(elapsed * 0.7 + i * 2.1) * 1.2
      c.rotation.z = Math.max(0, Math.sin(elapsed * 3.2 + i * 1.7)) * 0.35
      c.position.x += Math.sin(elapsed * 0.4 + i) * dt * 0.08
    })
    return daylight
  }

  return { group, colliders, update }
}
