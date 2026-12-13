/**
 * Input state shared between DOM events and the game loop.
 * Desktop: keyboard + mouse (pointer lock). Mobile: joystick + look drag.
 */

export interface LookDelta {
  x: number
  y: number
}

export class Input {
  keys = new Set<string>()
  /** Look delta accumulated since the last frame (radians). */
  look: LookDelta = { x: 0, y: 0 }
  /** Joystick vector, x right / y forward, length <= 1. */
  move = { x: 0, y: 0 }
  interactPressed = false
  sprint = false
  isTouch = false

  private target: HTMLElement

  constructor(target: HTMLElement) {
    this.target = target
    this.isTouch = window.matchMedia('(pointer: coarse)').matches

    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onBlur)
    document.addEventListener('mousemove', this.onMouseMove)
    document.addEventListener('pointerlockchange', this.onPointerLockChange)
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
    document.removeEventListener('mousemove', this.onMouseMove)
    document.removeEventListener('pointerlockchange', this.onPointerLockChange)
  }

  get pointerLocked(): boolean {
    return document.pointerLockElement === this.target
  }

  requestPointerLock(): void {
    if (this.isTouch) return
    try {
      const result = this.target.requestPointerLock() as unknown
      // Older browsers return undefined, newer ones return a Promise.
      if (result && typeof (result as Promise<void>).catch === 'function') {
        ;(result as Promise<void>).catch(() => {
          // Pointer lock can be refused (e.g. unsecured context or an
          // embedded document). The game must keep working: mouse look
          // simply stays off and the HUD hint explains how to retry.
        })
      }
    } catch {
      // Same reasoning: never let pointer lock break the game.
    }
  }

  exitPointerLock(): void {
    if (this.pointerLocked) document.exitPointerLock()
  }

  /** Called by the game loop after consuming the look delta. */
  consumeLook(): LookDelta {
    const l = this.look
    this.look = { x: 0, y: 0 }
    return l
  }

  /**
   * Drop queued one-shot input. Called while a panel is open so an E press
   * meant for the panel (close / pay) cannot fire again in the world the
   * moment the panel closes and instantly reopen it.
   */
  clearPending(): void {
    this.interactPressed = false
    this.look = { x: 0, y: 0 }
  }

  /** Called by the game loop after consuming the interact press. */
  consumeInteract(): boolean {
    const pressed = this.interactPressed
    this.interactPressed = false
    return pressed
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys.add(e.code)
    if (e.code === 'KeyE' && !e.repeat) this.interactPressed = true
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.sprint = true
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault()
    }
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code)
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.sprint = false
  }

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.pointerLocked) return
    this.look.x -= e.movementX * 0.0022
    this.look.y -= e.movementY * 0.0022
  }

  private onBlur = (): void => {
    // A key released while the window is unfocused never sends keyup;
    // without this the player keeps walking/sprinting forever on return.
    this.keys.clear()
    this.sprint = false
    this.clearPending()
  }

  private onPointerLockChange = (): void => {
    if (!this.pointerLocked) this.onBlur()
  }
}
