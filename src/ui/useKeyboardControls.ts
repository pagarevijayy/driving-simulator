// Keyboard input handler. Mounted once in the Simulator component.
// WASD + Arrows for driving; R = Reverse; T = reset; C = camera.
// Numbers 1-4 set gear: 1=P, 2=R, 3=N, 4=D (P=1..D=4 mapping for easy reach).

import { useEffect } from 'react'
import { input, useUI } from '../sim/store'

export function useKeyboardControls(): void {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      // Only handle codes we know, avoid page scroll on arrows/space.
      const code = e.code
      const handled = [
        'KeyW', 'KeyA', 'KeyS', 'KeyD',
        'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
        'Space', 'KeyR', 'KeyT', 'KeyC',
        'Digit1', 'Digit2', 'Digit3', 'Digit4',
      ].includes(code)
      if (!handled) return
      e.preventDefault()

      input.keys.add(code)

      // Gear shortcuts — also recompute analog input since S's meaning
      // depends on whether we're in R or not.
      if (code === 'Digit1') { setGear('P'); recomputeAnalogAfterGearChange() }
      if (code === 'Digit2') { setGear('R'); recomputeAnalogAfterGearChange() }
      if (code === 'Digit3') { setGear('N'); recomputeAnalogAfterGearChange() }
      if (code === 'Digit4') { setGear('D'); recomputeAnalogAfterGearChange() }
      if (code === 'KeyR') { setGear('R'); recomputeAnalogAfterGearChange() }

      // Instant actions
      if (code === 'KeyT') useUI.getState().requestReset()
      if (code === 'KeyC') useUI.getState().cycleCamera()

      recomputeAnalog()
    }

    const up = (e: KeyboardEvent) => {
      input.keys.delete(e.code)
      recomputeAnalog()
    }

    const blur = () => {
      input.keys.clear()
      input.accelerator = 0
      input.brake = 0
      input.reverse = 0
      input.steer = 0
      input.touch.accelerator = 0
      input.touch.brake = 0
      input.touch.reverseOrBrake = 0
      input.touch.steer = 0
    }

    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [])
}

function setGear(g: 'P' | 'R' | 'N' | 'D'): void {
  input.gear = g
}

function recomputeAnalog(): void {
  const k = input.keys
  const sDown = k.has('KeyS') || k.has('ArrowDown')
  const spaceDown = k.has('Space')
  const accel = k.has('KeyW') || k.has('ArrowUp') ? 1 : 0
  const steer =
    (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) -
    (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0)

  input.accelerator = accel
  input.steer = steer

  // S / ArrowDown is context-dependent:
  // - In D (or any non-R gear): acts as brake.
  // - In R: acts as reverse throttle (brake only if Space is also held).
  // Space is always the brake pedal.
  if (input.gear === 'R' && sDown) {
    input.brake = spaceDown ? 1 : 0
    input.reverse = 1
  } else {
    input.brake = spaceDown || sDown ? 1 : 0
    input.reverse = 0
  }
}

function recomputeAnalogAfterGearChange(): void {
  recomputeAnalog()
}
