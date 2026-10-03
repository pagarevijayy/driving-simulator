// The simulation loop. Runs inside <Canvas> via useFrame.
// Reads shared `input` and writes to shared `sim.vehicle` — no React state.
// The HUD picks up values at ~10Hz by polling the sim store.

import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { stepVehicle, type DriveInput } from '../sim/physics'
import { INDIAN_HATCHBACK } from '../sim/vehicle'
import { input, sim, useUI, resetSim } from '../sim/store'
import { FreeDriveDrill } from '../drills/DrivingDrill'

const UI_UPDATE_INTERVAL = 0.1 // seconds (10 Hz)

export function SimulationLoop() {
  const uiTimer = useRef(0)
  const drill = useRef(FreeDriveDrill)
  const lastReset = useRef(0)

  // Reset on reset request.
  const resetCount = useUI((s) => s.resetCount)
  useEffect(() => {
    if (resetCount !== lastReset.current) {
      lastReset.current = resetCount
      resetSim()
      drill.current.reset()
    }
  }, [resetCount])

  // Init drill.
  useEffect(() => {
    drill.current.setup()
  }, [])

  useFrame((_, dt) => {
    const clampedDt = Math.min(dt, 1 / 20) // avoid huge steps on lag
    const v = sim.vehicle
    const drive: DriveInput = {
      accelerator: input.accelerator,
      brake: input.brake,
      reverse: input.reverse,
      steer: input.steer,
      gear: input.gear,
    }
    const next = stepVehicle(v, drive, INDIAN_HATCHBACK, clampedDt)
    Object.assign(sim.vehicle, next)
    sim.time += clampedDt
    drill.current.update(sim.vehicle, clampedDt)

    // HUD throttled update.
    uiTimer.current += dt
    if (uiTimer.current >= UI_UPDATE_INTERVAL) {
      uiTimer.current = 0
      const ui = useUI.getState()
      ui.setSpeed(Math.abs(next.velocity) * 3.6)
      ui.setSteering((next.steeringAngle * 180) / Math.PI)
      ui.setGear(next.gear)
      ui.setBrake(next.brakeApplied)
      ui.setReverse(next.reverseApplied)
    }
  })

  return null
}
