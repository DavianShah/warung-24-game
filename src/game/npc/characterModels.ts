/**
 * Rigged low-poly humans: Quaternius Ultimate Modular Men/Women (CC0 1.0),
 * stripped to Idle+Walk and meshopt-compressed (~191 KB each in
 * public/models/). Ten Indonesian character configs are built from the two
 * base bodies by recoloring materials, scaling, and attaching procedural
 * head accessories only (peci, cap, school cap, ojek helmet) on the Head
 * bone. No procedural clothing overlays: model's own clothes, recolored.
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js'
import { clothingTexture } from '../world/textures'

export interface CharacterConfig {
  id: string
  female: boolean
  height: number
  build: number
  skin: number
  hair: number
  shirt: number
  pants: number
  accessory: 'peci' | 'ojek' | 'batik-peci' | 'school' | 'cap' | 'none'
  accent: number
}

export const CHARACTERS: CharacterConfig[] = [
  { id: 'pak-hasan', female: false, height: 0.96, build: 1.05, skin: 0xa06a42, hair: 0x2a2a2a, shirt: 0xf2ead8, pants: 0x5a4a38, accessory: 'peci', accent: 0x2e7f5b },
  { id: 'bu-siti', female: true, height: 0.94, build: 1.08, skin: 0xb57a4e, hair: 0x1c1c1c, shirt: 0xc95a7a, pants: 0x7a3a5e, accessory: 'none', accent: 0xe8a0b8 },
  { id: 'mas-arif', female: false, height: 1.0, build: 0.95, skin: 0xc98e64, hair: 0x141414, shirt: 0x2ea84f, pants: 0x2e3440, accessory: 'ojek', accent: 0xf5b921 },
  { id: 'bu-yuli', female: true, height: 0.97, build: 0.95, skin: 0xd29c72, hair: 0x2a1c12, shirt: 0x3a7fc4, pants: 0x3a4a8a, accessory: 'cap', accent: 0x2e4a8a },
  { id: 'pak-rohim', female: false, height: 0.98, build: 1.12, skin: 0x8a5a3a, hair: 0x3a3a3a, shirt: 0x8a5a2e, pants: 0x4a3a2a, accessory: 'batik-peci', accent: 0xd9a441 },
  { id: 'dik-fajar', female: false, height: 0.82, build: 0.85, skin: 0xc98e64, hair: 0x141414, shirt: 0xf5f5f5, pants: 0xc93a2e, accessory: 'school', accent: 0xc93a2e },
  { id: 'bu-ningsih', female: true, height: 0.92, build: 1.15, skin: 0xa06a42, hair: 0x4a4a4a, shirt: 0x2e8a6b, pants: 0x2e6b5e, accessory: 'none', accent: 0xf7d34a },
  { id: 'pak-toha', female: false, height: 0.94, build: 1.0, skin: 0xb57a4e, hair: 0x6b6b6b, shirt: 0x6b7a8a, pants: 0x3a3f4a, accessory: 'peci', accent: 0x8a2c26 },
  { id: 'bu-sari', female: true, height: 0.99, build: 0.9, skin: 0xd29c72, hair: 0x1c1c1c, shirt: 0xe8a13a, pants: 0x6b4a8a, accessory: 'none', accent: 0x7a4a8a },
  { id: 'mas-dedi', female: false, height: 1.03, build: 1.02, skin: 0x8a5a3a, hair: 0x141414, shirt: 0xd9482b, pants: 0x2e4a6b, accessory: 'cap', accent: 0x2e4a8a },
]

const inUse = new Set<string>()

/** Pick a config for a name/seed that is not already on screen. */
export function pickCharacter(name: string, seed: number): CharacterConfig {
  const byName = CHARACTERS.find((c) => name.toLowerCase().includes(c.id.split('-')[1]))
  let start = byName ? CHARACTERS.indexOf(byName) : Math.abs(seed) % CHARACTERS.length
  for (let i = 0; i < CHARACTERS.length; i++) {
    const cfg = CHARACTERS[(start + i) % CHARACTERS.length]
    if (!inUse.has(cfg.id)) {
      inUse.add(cfg.id)
      return cfg
    }
  }
  return CHARACTERS[start]
}

export function releaseCharacter(cfg: CharacterConfig): void {
  inUse.delete(cfg.id)
}

interface LoadedModel {
  scene: THREE.Group
  clips: THREE.AnimationClip[]
}

let models: { male: LoadedModel; female: LoadedModel } | null = null
let loading: Promise<void> | null = null
const readyCallbacks: (() => void)[] = []

export function preloadCharacters(): Promise<void> {
  if (models) return Promise.resolve()
  if (!loading) {
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    // Models ship base64-encoded (.glb.b64): the repo push path is
    // UTF-8-only. Decode to an ArrayBuffer and parse in memory.
    const load = async (url: string): Promise<LoadedModel> => {
      const text = await (await fetch(url)).text()
      const binary = atob(text.replace(/\s/g, ''))
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
      const g = await loader.parseAsync(bytes.buffer, '')
      return { scene: g.scene, clips: g.animations }
    }
    loading = Promise.all([
      load('/models/character-male.glb.b64'),
      load('/models/character-female.glb.b64'),
    ]).then(([male, female]) => {
      models = { male, female }
      for (const cb of readyCallbacks.splice(0)) cb()
    }).catch(() => {
      // Load failure: primitive fallback people stay. Never break the game.
      loading = null
    })
  }
  return loading
}

export function onCharactersReady(cb: () => void): void {
  if (models) cb()
  else readyCallbacks.push(cb)
}

export interface RiggedPerson {
  group: THREE.Group
  update: (dt: number, moving: boolean) => void
}

function accessoryMesh(
  cfg: CharacterConfig,
  headSize: THREE.Vector3,
  seated = false,
): { head?: THREE.Group } {
  // Dimensions derived from the measured head mesh bounds, not guesses.
  const headR = Math.max(headSize.x, headSize.z) / 2
  const headH = headSize.y
  const mat = (color: number) => new THREE.MeshLambertMaterial({ color })
  const head = new THREE.Group()
  // Bones carry the armature's x100 scale; accessories are modelled in
  // metres, so counter-scale.
  head.scale.setScalar(0.01)
  const add = (parent: THREE.Group, mesh: THREE.Mesh, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    parent.add(mesh)
  }
  switch (seated ? 'ojek' : cfg.accessory) { // riders always wear a helmet
    case 'peci':
    case 'batik-peci': {
      add(head, new THREE.Mesh(new THREE.CylinderGeometry(headR * 0.9, headR * 0.98, headH * 0.42, 12), mat(0x1c1c22)), 0, headH * 0.42, 0)
      break
    }
    case 'ojek': {
      const helmet = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        mat(cfg.accent),
      )
      add(head, helmet, 0, headH * 0.14, 0)
      break
    }
    case 'school': {
      add(head, new THREE.Mesh(new THREE.CylinderGeometry(headR * 0.98, headR * 1.02, headH * 0.3, 12), mat(cfg.accent)), 0, headH * 0.4, 0)
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.015, 0.1), mat(cfg.accent))
      add(head, brim, 0, headH * 0.3, headR * 1.15)
      break
    }
    case 'cap': {
      add(head, new THREE.Mesh(new THREE.CylinderGeometry(headR, headR * 1.04, headH * 0.34, 12), mat(cfg.accent)), 0, headH * 0.4, 0)
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.015, 0.11), mat(cfg.accent))
      add(head, brim, 0, headH * 0.28, headR * 1.2)
      break
    }
  }
  return { head: head.children.length ? head : undefined }
}

/** Build a rigged character, or null while models are still loading. */
export function buildRiggedPerson(cfg: CharacterConfig, seated = false): RiggedPerson | null {
  if (!models) return null
  const src = cfg.female ? models.female : models.male
  const group = cloneSkeleton(src.scene) as THREE.Group
  group.scale.set(cfg.build, cfg.height, cfg.build)
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true
      const recolor = (m: THREE.Material): THREE.Material => {
        const c = m.clone() as THREE.MeshStandardMaterial
        // Named materials kept separate in the re-export (no palette
        // merging): male White/Red_Dark/LightBrown/Skin/Skin_Darker/
        // Eyebrows/Eye/Hair/LightBlue, female Skin/Red/Brown/LimeGreen/Gold.
        c.metalness = 0
        c.roughness = 1
        switch (m.name) {
          case 'Skin':
          case 'Skin_Darker':
            c.color.set(cfg.skin)
            break
          case 'Hair':
          case 'Eyebrows':
          case 'Brown':
            c.color.set(cfg.hair)
            break
          case 'Eye':
            c.color.set(0x1c1c1c)
            break
          case 'LightBrown':
          case 'LightBlue':
            c.color.set(cfg.pants)
            break
          default:
            c.color.set(cfg.shirt)
        }
        if (cfg.accessory === 'batik-peci' && c.color.getHex() === cfg.shirt) {
          c.map = clothingTexture('batik', '#8a5a2e', '#d9a441')
        }
        return c
      }
      obj.material = Array.isArray(obj.material) ? obj.material.map(recolor) : recolor(obj.material)
    }
  })
  const headBone = group.getObjectByName('Head')
  // Measure the actual head/leg mesh bounds in bind pose and place
  // accessories from those values (bone-local), not guessed offsets.
  group.updateMatrixWorld(true)
  const boundsOf = (needle: string): THREE.Box3 | null => {
    let found: THREE.Box3 | null = null
    group.traverse((o) => {
      if (!found && o instanceof THREE.Mesh && o.name.toLowerCase().includes(needle)) {
        found = new THREE.Box3().setFromObject(o)
      }
    })
    return found
  }
  const headBounds = boundsOf('head')
  const headSize = headBounds
    ? headBounds.getSize(new THREE.Vector3())
    : new THREE.Vector3(0.24, 0.3, 0.24)
  const acc = accessoryMesh(cfg, headSize, seated)
  if (acc.head && headBone) {
    if (headBounds) {
      const center = headBounds.getCenter(new THREE.Vector3())
      acc.head.position.copy(headBone.worldToLocal(center.clone()))
    }
    headBone.add(acc.head)
  }


  if (seated) {
    // No sitting clip in the CC0 pack (checked: Idle/Walk/Run/... only),
    // so pose the rig once from the motorcycle anchors (Environment.ts
    // MOTOR_ANCHORS: seat (-0.28,0.86), footrests (0.24,0.34,+-0.16),
    // grips (0.41,1.04,+-0.25), bike forward +x, rider local forward +z).
    // Thighs forward, knees bent so feet land on the footrests, torso
    // leaning in, arms reaching the grips. No mixer runs while riding,
    // so nothing can override the pose.
    // Bones live in Blender Z-up space (armature -90deg X), so Euler
    // rotation.x twists around the limb instead of pitching it — that
    // left riders standing through the bike. Rotate around the
    // character-space X/Z axes via quaternions instead.
    group.updateMatrixWorld(true)
    const pose = (name: string, x: number, z = 0): void => {
      // GLTFLoader may sanitize dotted bone names (UpperLeg.L -> UpperLegL),
      // so match on the alphanumeric form.
      const wanted = name.replace(/[^a-z0-9]/gi, '').toLowerCase()
      let bone: THREE.Object3D | undefined
      group.traverse((o) => {
        if (!bone && o.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === wanted) bone = o
      })
      if (!bone || !bone.parent) return
      const parentQ = new THREE.Quaternion()
      bone.parent.getWorldQuaternion(parentQ)
      const groupQ = new THREE.Quaternion()
      group.getWorldQuaternion(groupQ)
      const toLocal = parentQ.clone().invert()
      for (const [axis, angle] of [
        [new THREE.Vector3(1, 0, 0), x],
        [new THREE.Vector3(0, 0, 1), z],
      ] as const) {
        if (!angle) continue
        const worldAxis = axis.clone().applyQuaternion(groupQ)
        const q = new THREE.Quaternion().setFromAxisAngle(worldAxis, angle)
        bone.quaternion.copy(toLocal.clone().multiply(q).multiply(parentQ).multiply(bone.quaternion))
      }
      bone.updateMatrixWorld(true)
    }
    pose('UpperLeg.L', -1.3, 0.14)
    pose('UpperLeg.R', -1.3, -0.14)
    pose('LowerLeg.L', 1.15)
    pose('LowerLeg.R', 1.15)
    pose('Foot.L', -0.1)
    pose('Foot.R', -0.1)
    pose('Chest', 0.22)
    pose('UpperArm.L', -1.35, 0.18)
    pose('UpperArm.R', -1.35, -0.18)
    pose('LowerArm.L', -0.15)
    pose('LowerArm.R', -0.15)
    // Foot bones hang off Root, not the leg chain, so posing the legs
    // leaves the feet planted on the ground. Move them to the ankle
    // targets above the footrest anchors.
    for (const [name, x] of [['Foot.L', 0.16], ['Foot.R', -0.16]] as const) {
      const wanted = name.replace(/[^a-z0-9]/gi, '').toLowerCase()
      let foot: THREE.Object3D | undefined
      group.traverse((o) => {
        if (!foot && o.name.replace(/[^a-z0-9]/gi, '').toLowerCase() === wanted) foot = o
      })
      if (foot?.parent) {
        const target = group.localToWorld(new THREE.Vector3(x, 0.43, 0.46))
        foot.position.copy(foot.parent.worldToLocal(target))
        foot.updateMatrixWorld(true)
      }
    }
    return { group, update: () => {} }
  }
  const mixer = new THREE.AnimationMixer(group)
  const idleClip = src.clips.find((c) => c.name.endsWith('|Idle'))
  const walkClip = src.clips.find((c) => c.name.endsWith('|Walk'))
  const idle = idleClip ? mixer.clipAction(idleClip) : null
  const walk = walkClip ? mixer.clipAction(walkClip) : null
  idle?.play()
  let moving = false
  return {
    group,
    update: (dt, isMoving) => {
      if (isMoving !== moving) {
        moving = isMoving
        if (moving) {
          walk?.reset().fadeIn(0.18).play()
          idle?.fadeOut(0.18)
        } else {
          idle?.reset().fadeIn(0.18).play()
          walk?.fadeOut(0.18)
        }
      }
      if (walk) walk.timeScale = 1.15
      mixer.update(dt)
    },
  }
}
