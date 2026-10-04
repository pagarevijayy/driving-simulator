// Keyboard input handler. Mounted once in the Simulator component.
// WASD + Arrows for driving; R toggles D/R; T = reset; C = camera.

import { useEffect } from 'react'
import { input, toggleDriveReverse, useUI } from '../sim/store'

export function useKeyboardControls(): void {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      // Only handle codes we know, avoid page scroll on arrows/space.
      const code = e.code
      const handled = [
        'KeyW', 'KeyA', 'KeyS', 'KeyD',
        'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
        'Space', 'KeyR', 'KeyT', 'KeyC',
      ].includes(code)
      if (!handled) return
      e.preventDefault()

      if (e.repeat) return

      input.keys.add(code)

      if (code === 'KeyR') toggleDriveReverse()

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
      input.steer = 0
      input.touch.accelerator = 0
      input.touch.brake = 0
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

  // Accelerator direction comes from the selected transmission gear.
  // S and Space remain brakes in every gear.
  input.brake = spaceDown || sDown ? 1 : 0
}
