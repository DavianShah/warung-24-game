/**
 * Rigged low-poly humans: Quaternius Ultimate Modular Men/Women (CC0 1.0),
 * stripped to Idle+Walk and meshopt-compressed (~191 KB each in
 * public/models/). Ten Indonesian character configs are built from the two
 * base bodies by recoloring materials, scaling, and attaching procedural
 * accessories (peci, sarung, hijab, daster, school uniform, batik, ojek
 * jacket/helmet) to the Head/Hips bones.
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
  accessory: 'peci-sarung' | 'hijab-daster' | 'ojek' | 'batik-peci' | 'school' | 'daster' | 'cap' | 'hijab'
  accent: number
}

export const CHARACTERS: CharacterConfig[] = [
  { id: 'pak-hasan', female: false, height: 0.96, build: 1.05, skin: 0xa06a42, hair: 0x2a2a2a, shirt: 0xf2ead8, pants: 0x5a4a38, accessory: 'peci-sarung', accent: 0x2e7f5b },
  { id: 'bu-siti', female: true, height: 0.94, build: 1.08, skin: 0xb57a4e, hair: 0x1c1c1c, shirt: 0xc95a7a, pants: 0x7a3a5e, accessory: 'hijab-daster', accent: 0xe8a0b8 },
  { id: 'mas-arif', female: false, height: 1.0, build: 0.95, skin: 0xc98e64, hair: 0x141414, shirt: 0x2ea84f, pants: 0x2e3440, accessory: 'ojek', accent: 0xf5b921 },
  { id: 'bu-yuli', female: true, height: 0.97, build: 0.95, skin: 0xd29c72, hair: 0x2a1c12, shirt: 0x3a7fc4, pants: 0x3a4a8a, accessory: 'hijab', accent: 0x2e4a8a },
  { id: 'pak-rohim', female: false, height: 0.98, build: 1.12, skin: 0x8a5a3a, hair: 0x3a3a3a, shirt: 0x8a5a2e, pants: 0x4a3a2a, accessory: 'batik-peci', accent: 0xd9a441 },
  { id: 'dik-fajar', female: false, height: 0.82, build: 0.85, skin: 0xc98e64, hair: 0x141414, shirt: 0xf5f5f5, pants: 0xc93a2e, accessory: 'school', accent: 0xc93a2e },
  { id: 'bu-ningsih', female: true, height: 0.92, build: 1.15, skin: 0xa06a42, hair: 0x4a4a4a, shirt: 0x2e8a6b, pants: 0x2e6b5e, accessory: 'daster', accent: 0xf7d34a },
  { id: 'pak-toha', female: false, height: 0.94, build: 1.0, skin: 0xb57a4e, hair: 0x6b6b6b, shirt: 0x6b7a8a, pants: 0x3a3f4a, accessory: 'peci-sarung', accent: 0x8a2c26 },
  { id: 'bu-sari', female: true, height: 0.99, build: 0.9, skin: 0xd29c72, hair: 0x1c1c1c, shirt: 0xe8a13a, pants: 0x6b4a8a, accessory: 'hijab-daster', accent: 0x7a4a8a },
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
  hipWidth: number,
): { head?: THREE.Group; hips?: THREE.Group } {
  // Dimensions derived from the measured head mesh bounds, not guesses.
  const headR = Math.max(headSize.x, headSize.z) / 2
  const headH = headSize.y
  const mat = (color: number) => new THREE.MeshLambertMaterial({ color })
  const head = new THREE.Group()
  const hips = new THREE.Group()
  // Bones carry the armature's x100 scale; accessories are modelled in
  // metres, so counter-scale.
  head.scale.setScalar(0.01)
  hips.scale.setScalar(0.01)
  const add = (parent: THREE.Group, mesh: THREE.Mesh, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    parent.add(mesh)
  }
  switch (cfg.accessory) {
    case 'peci-sarung':
    case 'batik-peci': {
      add(head, new THREE.Mesh(new THREE.CylinderGeometry(headR * 0.9, headR * 0.98, headH * 0.42, 12), mat(0x1c1c22)), 0, headH * 0.42, 0)
      const sarung = new THREE.Mesh(
        new THREE.CylinderGeometry(hipWidth * 0.62, hipWidth * 0.72, 0.62, 12, 1, true),
        new THREE.MeshLambertMaterial({
          map: clothingTexture('sarung', '#2e5e4a', '#d9c98a'),
          side: THREE.DoubleSide,
        }),
      )
      add(hips, sarung, 0, -0.28, 0)
      break
    }
    case 'hijab':
    case 'hijab-daster': {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(headR * 1.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
        mat(cfg.accent),
      )
      dome.scale.set(1, headH / (headR * 2) + 0.18, 1.04)
      add(head, dome, 0, headH * 0.1, -headR * 0.08)
      const drape = new THREE.Mesh(
        new THREE.CylinderGeometry(headR * 1.18, headR * 1.75, 0.42, 12, 1, true, Math.PI * 0.72, Math.PI * 1.56),
        new THREE.MeshLambertMaterial({ color: cfg.accent, side: THREE.DoubleSide }),
      )
      add(head, drape, 0, -headH * 0.42, -headR * 0.1)
      if (cfg.accessory === 'hijab-daster') {
        const skirt = new THREE.Mesh(
          new THREE.CylinderGeometry(hipWidth * 0.6, hipWidth * 0.9, 0.72, 12, 1, true),
          new THREE.MeshLambertMaterial({
            map: clothingTexture('daster', '#7a3a5e', '#f2b8c6'),
            side: THREE.DoubleSide,
          }),
        )
        add(hips, skirt, 0, -0.34, 0)
      }
      break
    }
    case 'daster': {
      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(hipWidth * 0.6, hipWidth * 0.9, 0.72, 12, 1, true),
        new THREE.MeshLambertMaterial({
          map: clothingTexture('daster', '#2e6b5e', '#f7d34a'),
          side: THREE.DoubleSide,
        }),
      )
      add(hips, skirt, 0, -0.34, 0)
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
  return {
    head: head.children.length ? head : undefined,
    hips: hips.children.length ? hips : undefined,
  }
}

/** Build a rigged character, or null while models are still loading. */
export function buildRiggedPerson(cfg: CharacterConfig): RiggedPerson | null {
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
  const hipsBone = group.getObjectByName('Hips')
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
  const legBounds = boundsOf('legs')
  const headSize = headBounds
    ? headBounds.getSize(new THREE.Vector3())
    : new THREE.Vector3(0.24, 0.3, 0.24)
  const hipWidth = legBounds ? legBounds.getSize(new THREE.Vector3()).x : 0.34
  const acc = accessoryMesh(cfg, headSize, hipWidth)
  if (acc.head && headBone) {
    if (headBounds) {
      const center = headBounds.getCenter(new THREE.Vector3())
      acc.head.position.copy(headBone.worldToLocal(center.clone()))
    }
    headBone.add(acc.head)
  }
  if (acc.hips && hipsBone) {
    if (legBounds) {
      const top = legBounds.getCenter(new THREE.Vector3())
      top.y = legBounds.max.y
      acc.hips.position.copy(hipsBone.worldToLocal(top.clone()))
    }
    hipsBone.add(acc.hips)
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
