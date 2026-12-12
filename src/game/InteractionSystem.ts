/**
 * Raycast-based interaction: finds the interactable under the crosshair
 * (desktop) or under a tap (mobile) within range.
 */

import * as THREE from 'three'

const MAX_DISTANCE = 2.6

export interface HitInteractable {
  id: string
  kind: 'shelf' | 'fridge' | 'counter'
  label: string
  distance: number
}

export class InteractionSystem {
  private raycaster = new THREE.Raycaster()
  private targets: THREE.Object3D[]

  constructor(targets: THREE.Object3D[]) {
    this.targets = targets
    this.raycaster.far = MAX_DISTANCE
  }

  setTargets(targets: THREE.Object3D[]): void {
    this.targets = targets
  }

  /** Raycast from the camera center. */
  fromCenter(camera: THREE.Camera): HitInteractable | null {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), camera)
    return this.resolve(this.raycaster.intersectObjects(this.targets, true))
  }

  /** Raycast from normalized device coordinates (tap position). */
  fromNdc(camera: THREE.Camera, ndc: THREE.Vector2): HitInteractable | null {
    this.raycaster.setFromCamera(ndc, camera)
    return this.resolve(this.raycaster.intersectObjects(this.targets, true))
  }

  private resolve(hits: THREE.Intersection[]): HitInteractable | null {
    // Nearest first. Non-interactable geometry (walls, shadows) is skipped
    // rather than treated as an occluder: a wall directly behind a shelf must
    // not swallow the shelf's interaction.
    for (const hit of hits) {
      if (hit.distance > MAX_DISTANCE) break
      let obj: THREE.Object3D | null = hit.object
      while (obj) {
        const data = obj.userData.interactable as
          | { id: string; kind: 'shelf' | 'fridge' | 'counter'; label: string }
          | undefined
        if (data) return { ...data, distance: hit.distance }
        obj = obj.parent
      }
    }
    return null
  }
}
