// The simulation loop. Runs inside <Canvas> via useFrame.
// Reads shared `input` and writes to shared `sim.vehicle` — no React state.
// The HUD picks up values at ~10Hz by polling the sim store.

import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { stepVehicle, type DriveInput } from '../sim/physics'
import { computeCollisions } from '../sim/collision'
import { INDIAN_HATCHBACK } from '../sim/vehicle'
import { input, sim, useUI } from '../sim/store'
import type { DrivingDrill } from '../drills/DrivingDrill'
import { FreeDriveDrill } from '../drills/FreeDriveDrill'
import { ParallelParkingDrill } from '../drills/ParallelParkingDrill'

const UI_UPDATE_INTERVAL = 0.1 // seconds (10 Hz)

// Active drill registry. The DrillSelector swaps between these.
const DRILLS: Record<string, DrivingDrill> = {
  'free-drive': FreeDriveDrill,
  'parallel-parking': ParallelParkingDrill,
}

let activeDrill: DrivingDrill = FreeDriveDrill

export function setActiveDrill(id: string): void {
  const drill = DRILLS[id]
  if (drill) {
    activeDrill = drill
    activeDrill.setup()
  }
}

export function SimulationLoop() {
  const uiTimer = useRef(0)
  const lastReset = useRef(0)

  // Init drill on mount.
  useEffect(() => {
    activeDrill = DRILLS[sim.drillId] ?? FreeDriveDrill
    activeDrill.setup()
  }, [])

  // Reset on reset request.
  const resetCount = useUI((s) => s.resetCount)
  useEffect(() => {
    if (resetCount !== lastReset.current) {
      lastReset.current = resetCount
      // If the current drill has a custom reset, use it; otherwise use the
      // default resetSim with the drill's starting config.
      if (sim.drillId === 'parallel-parking') {
        ParallelParkingDrill.reset()
      } else {
        FreeDriveDrill.reset()
      }
    }
  }, [resetCount])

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

    // Advance the drill.
    activeDrill.update(sim.vehicle, clampedDt)
    sim.time += clampedDt

    // Run collision detection (writes into sim.collisionContacts / curbDist).
    computeCollisions(sim.vehicle, INDIAN_HATCHBACK, sim.obstacles)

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

// Expose drill list for the selector.
export const DRILL_LIST = Object.values(DRILLS)
