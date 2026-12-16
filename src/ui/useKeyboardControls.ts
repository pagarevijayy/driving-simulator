// Keyboard input handler.
// WASD / Arrows: drive & steer; 1-7: steering presets; R: D/R; P: Park & check;
// Enter: Finish; T / Backspace: Reset; C: Camera; E: Mode; H/V/B/M: Aids & Sound.

import { useEffect } from 'react'
import { input, requestGearChange, sim, toggleDriveReverse, useUI } from '../sim/store'
import { getActiveVehicleProfile } from '../sim/vehicle'
import { steeringInputForTurns, steeringTurnsFromDeg } from '../sim/physics'

const PRESET_VALUES = [1, 0.67, 0.33, 0, -0.33, -0.67, -1] // 1=Full Left .. 4=Center .. 7=Full Right

function nudgeHeldSteerByTurns(deltaTurns: number): void {
  const ui = useUI.getState()
  const profile = getActiveVehicleProfile()
  const currentDeg = (sim.vehicle.steeringAngle * 180) / Math.PI
  const baseTurns =
    input.heldSteer !== null
      ? Math.round(steeringTurnsFromDeg(currentDeg, profile) * 10) / 10
      : Math.round(steeringTurnsFromDeg(currentDeg, profile) * 10) / 10
  const maxTurns = (profile.maxSteeringAngleDeg * profile.steeringWheelRatio) / 360
  const nextTurns = Math.max(-maxTurns, Math.min(maxTurns, Math.round((baseTurns + deltaTurns) * 10) / 10))
  const nextInput = Math.abs(nextTurns) < 0.05 ? null : steeringInputForTurns(nextTurns, profile)
  input.keyboardSteer = 0
  input.keyboardSteerHoldSec = 0
  input.keyboardSteerDir = 0
  ui.setHeldSteer(nextInput)
}

export function useKeyboardControls(onFinish?: () => void): void {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      // Never hijack browser/OS shortcuts like Cmd+R, Ctrl+R, Cmd+W, etc.
      if (e.metaKey || e.ctrlKey || e.altKey) return

      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return
      }

      input.precisionSteer = e.shiftKey

      const code = e.code
      const handled = [
        'KeyW', 'KeyA', 'KeyS', 'KeyD',
        'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
        'Space', 'KeyR', 'KeyP', 'KeyT', 'Backspace',
        'KeyC', 'KeyE', 'KeyF', 'KeyG', 'KeyH', 'KeyV', 'KeyB', 'KeyM',
        'Comma', 'Period',
        'Enter', 'Escape',
        'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7',
      ].includes(code)
      if (!handled) return
      e.preventDefault()

      if (e.repeat) return

      const ui = useUI.getState()

      if (ui.demoActive) {
        if (code === 'Space') {
          ui.setDemoState({ demoPaused: !ui.demoPaused })
        } else if (code === 'Escape' || code === 'KeyT' || code === 'Backspace') {
          ui.requestReset()
        } else if (code === 'KeyC') {
          ui.cycleCamera()
        } else if (code === 'KeyM') {
          ui.toggleSound()
        }
        return
      }

      if (code === 'Escape') {
        if (ui.result) {
          sim.completion = null
          ui.setResult(null)
        } else if (ui.setupOpen) {
          ui.setSetupOpen(false)
        } else if (ui.controlPanelOpen) {
          ui.setControlPanelOpen(false)
        }
        return
      }

      if (code === 'Enter') {
        if (ui.result) {
          ui.requestReset()
        } else if (sim.drillId !== 'free-drive') {
          onFinish?.()
        }
        return
      }

      if (code === 'KeyP') {
        const shifted = requestGearChange('P')
        if (shifted && sim.drillId !== 'free-drive' && sim.time > 1.5 && !ui.result) {
          onFinish?.()
        }
        return
      }

      if (code === 'KeyR') {
        toggleDriveReverse()
        return
      }
      if (code === 'KeyT' || code === 'Backspace') {
        ui.requestReset()
        return
      }
      if (code === 'KeyC') {
        ui.cycleCamera()
        return
      }
      if (code === 'KeyE') {
        ui.setMode(ui.mode === 'practice' ? 'exam' : 'practice')
        return
      }
      if (code === 'KeyF') {
        ui.toggleSteerHoldMode()
        const holdOn = !ui.steerHoldMode
        ui.showToast(holdOn ? 'Steering Hold ON (keeps angle on release)' : 'Steering Auto-Center ON')
        return
      }
      if (code === 'KeyG') {
        ui.toggleAid('coachCalls')
        ui.showToast(ui.aids.coachCalls ? 'Coaching banner hidden' : 'Coaching banner shown')
        return
      }
      if (code === 'KeyH') {
        ui.toggleAid('guideLines')
        return
      }
      if (code === 'KeyV') {
        ui.toggleAid('reverseCamera')
        return
      }
      if (code === 'KeyB') {
        ui.toggleAid('steeringPresets')
        return
      }
      if (code === 'KeyM') {
        ui.toggleSound()
        return
      }

      // , / . or Shift+Steer step and hold the steering wheel in exact 0.1-turn increments.
      if (code === 'Comma' || (e.shiftKey && (code === 'KeyA' || code === 'ArrowLeft'))) {
        nudgeHeldSteerByTurns(0.1)
        return
      }
      if (code === 'Period' || (e.shiftKey && (code === 'KeyD' || code === 'ArrowRight'))) {
        nudgeHeldSteerByTurns(-0.1)
        return
      }

      if (code.startsWith('Digit')) {
        const idx = Number(code.slice(5)) - 1
        if (idx >= 0 && idx < PRESET_VALUES.length) {
          const val = PRESET_VALUES[idx]
          ui.setHeldSteer(val === 0 ? null : val)
        }
        return
      }

      // Pressing W / Up from Park automatically engages Drive (D) so the car starts smoothly.
      if ((code === 'KeyW' || code === 'ArrowUp') && !ui.result && sim.vehicle.gear === 'P') {
        if (requestGearChange('D')) {
          ui.showToast('Drive (D) engaged')
        }
      }

      // Keyboard A/D clears held steering preset so wheel centers naturally on release,
      // seeding the progressive steer state from the current wheel fraction for smooth handoff.
      if (code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyD' || code === 'ArrowRight') {
        if (input.heldSteer !== null) {
          input.keyboardSteer = input.heldSteer
          input.keyboardSteerHoldSec = 0
          ui.setHeldSteer(null, false)
        }
      }

      input.keys.add(code)
      recomputeAnalog()
    }

    const up = (e: KeyboardEvent) => {
      input.keys.delete(e.code)
      input.precisionSteer = e.shiftKey
      recomputeAnalog()
    }

    const blur = () => {
      input.keys.clear()
      input.accelerator = 0
      input.brake = 0
      input.steer = 0
      input.precisionSteer = false
      input.keyboardSteer = 0
      input.keyboardSteerHoldSec = 0
      input.keyboardSteerDir = 0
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
  }, [onFinish])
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
  input.brake = spaceDown || sDown ? 1 : 0
}
