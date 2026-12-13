/**
 * First-person player: position, yaw/pitch camera, simple AABB collision
 * against shop colliders. No physics engine.
 */

import * as THREE from 'three'
import type { Input } from './input'

const EYE_HEIGHT = 1.6
const RADIUS = 0.22
const WALK_SPEED = 2.0
const SPRINT_MULT = 1.6
const MAX_PITCH = Math.PI / 2 - 0.05

export class Player {
  position = new THREE.Vector3(0, EYE_HEIGHT, 2.9)
  yaw = Math.PI // behind the etalase, facing the customer/street
  pitch = 0
  private colliders: THREE.Box3[] = []
  private bobTime = 0
  private bobOffset = 0

  constructor(colliders: THREE.Box3[]) {
    this.colliders = colliders
  }

  setColliders(colliders: THREE.Box3[]): void {
    this.colliders = colliders
  }

  restore(pose: { x: number; z: number; yaw: number; pitch: number }): void {
    // A save from an older layout (or a hand-edited one) must never spawn
    // the player inside a shelf or outside the shop bounds.
    let x = Math.max(-11, Math.min(11, pose.x))
    let z = Math.max(-4.2, Math.min(11, pose.z))
    // Old-layout saves may sit inside the etalase row; reset to spawn.
    if (z > 3.3 && z < 4.45 && x < 1.5) {
      x = 0
      z = 2.9
    }
    this.position.set(x, EYE_HEIGHT, z)
    this.yaw = pose.yaw
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pose.pitch))
  }

  getPose(): { x: number; z: number; yaw: number; pitch: number } {
    return { x: this.position.x, z: this.position.z, yaw: this.yaw, pitch: this.pitch }
  }

  update(dt: number, input: Input): void {
    // Look
    const look = input.consumeLook()
    this.yaw += look.x
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch + look.y))

    // Move input: keyboard or joystick
    let mx = input.move.x
    let mz = input.move.y
    if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) mz += 1
    if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) mz -= 1
    if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) mx -= 1
    if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) mx += 1
    const len = Math.hypot(mx, mz)
    if (len > 1) {
      mx /= len
      mz /= len
    }

    const speed = WALK_SPEED * (input.sprint ? SPRINT_MULT : 1)
    const sin = Math.sin(this.yaw)
    const cos = Math.cos(this.yaw)
    // Forward is -z rotated by yaw.
    const dx = (mx * cos - mz * sin) * speed * dt
    const dz = (-mx * sin - mz * cos) * speed * dt

    this.moveAxis(dx, 0)
    this.moveAxis(0, dz)

    // Subtle head bob while moving.
    const moving = Math.abs(mx) + Math.abs(mz) > 0.05
    if (moving) {
      this.bobTime += dt * 9
      this.bobOffset = Math.sin(this.bobTime) * 0.015
    } else {
      this.bobTime = 0
      this.bobOffset *= 0.85
    }
  }

  private moveAxis(dx: number, dz: number): void {
    const nextX = this.position.x + dx
    const nextZ = this.position.z + dz
    const probe = new THREE.Box3(
      new THREE.Vector3(nextX - RADIUS, 0, nextZ - RADIUS),
      new THREE.Vector3(nextX + RADIUS, EYE_HEIGHT, nextZ + RADIUS),
    )
    // Walkable: the shop interior, through the front opening, and the
    // kampung street/sidewalks outside. Walls and houses are colliders.
    const inShop = probe.min.x > -2.45 && probe.max.x < 2.45 && probe.min.z > -4.45 && probe.max.z < 4.7
    const outside = probe.min.x > -11.5 && probe.max.x < 11.5 && probe.min.z > 4.2 && probe.max.z < 11.4
    const inBounds = inShop || outside
    // Camera-height check so tall-but-low props (counters) do not block the view.
    const blocked = this.colliders.some((box) => box.max.y > 0.4 && box.intersectsBox(probe))
    if (inBounds && !blocked) {
      this.position.x = nextX
      this.position.z = nextZ
    }
  }

  applyToCamera(camera: THREE.PerspectiveCamera): void {
    camera.position.set(this.position.x, EYE_HEIGHT + this.bobOffset, this.position.z)
    camera.rotation.order = 'YXZ'
    camera.rotation.y = this.yaw
    camera.rotation.x = this.pitch
  }
}
