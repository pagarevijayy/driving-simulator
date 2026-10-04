// The simulation loop. Runs inside <Canvas> via useFrame.
// Reads shared `input` and writes to shared `sim.vehicle` — no React state.
// The HUD picks up values at ~10Hz by polling the sim store.

import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { stepVehicle, type DriveInput } from '../sim/physics'
import { computeCollisions } from '../sim/collision'
import { freeDriveObstaclesAt } from '../sim/obstacles'
import { INDIAN_HATCHBACK } from '../sim/vehicle'
import { input, sim, useUI } from '../sim/store'
import type { DrivingDrill } from '../drills/DrivingDrill'
import { FreeDriveDrill } from '../drills/FreeDriveDrill'
import { ParallelParkingDrill } from '../drills/ParallelParkingDrill'
import { ManeuverDrills } from '../drills/ManeuverDrills'
import { saveAttempt } from '../drills/attemptHistory'

const UI_UPDATE_INTERVAL = 0.1 // seconds (10 Hz)

// Active drill registry. The DrillSelector swaps between these.
const DRILLS: Record<string, DrivingDrill> = {
  'free-drive': FreeDriveDrill,
  'parallel-parking': ParallelParkingDrill,
  ...Object.fromEntries(ManeuverDrills.map((drill) => [drill.id, drill])),
}

let activeDrill: DrivingDrill = FreeDriveDrill

export function setActiveDrill(id: string): void {
  const drill = DRILLS[id]
  if (drill) {
    recordUnfinishedAttempt()
    activeDrill = drill
    activeDrill.setup()
  }
}

export function getActiveDrill(): DrivingDrill {
  return activeDrill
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
      recordUnfinishedAttempt()
      activeDrill.reset()
    }
  }, [resetCount])

  useFrame((_, dt) => {
    const uiState = useUI.getState()
    if (uiState.mode === 'exam' && uiState.result) return
    const clampedDt = Math.min(dt, 1 / 20) // avoid huge steps on lag
    const v = sim.vehicle
    if (sim.drillId === 'free-drive') {
      sim.obstacles = freeDriveObstaclesAt(v.z, sim.roadLanes)
    }
    const drive: DriveInput = {
      accelerator: Math.max(input.accelerator, input.touch.accelerator),
      brake: Math.max(input.brake, input.touch.brake),
      steer: input.steer + input.touch.steer,
      gear: v.gear,
    }
    let next = stepVehicle(v, drive, INDIAN_HATCHBACK, clampedDt, sim.roadGrade)
    next.y = sim.gradeOriginY + (sim.gradeOriginZ - next.z) * sim.roadGrade
    const previousCollision = computeCollisions(v, INDIAN_HATCHBACK, sim.obstacles)
    let collision = computeCollisions(next, INDIAN_HATCHBACK, sim.obstacles)

    if (collision.hasContact) {
      if (!previousCollision.hasContact) sim.collisionCount += 1
      if (previousCollision.hasContact) {
        next = { ...v, velocity: 0, brakeApplied: true }
      } else {
        let low = 0
        let high = 1
        for (let iteration = 0; iteration < 9; iteration += 1) {
          const amount = (low + high) / 2
          const candidate = {
            ...next,
            x: v.x + (next.x - v.x) * amount,
            z: v.z + (next.z - v.z) * amount,
            y: v.y + (next.y - v.y) * amount,
            heading: v.heading + (next.heading - v.heading) * amount,
          }
          if (computeCollisions(candidate, INDIAN_HATCHBACK, sim.obstacles).hasContact) high = amount
          else low = amount
        }
        next = {
          ...next,
          x: v.x + (next.x - v.x) * high,
          z: v.z + (next.z - v.z) * high,
          y: v.y + (next.y - v.y) * high,
          heading: v.heading + (next.heading - v.heading) * high,
          velocity: 0,
          brakeApplied: true,
        }
      }
      collision = computeCollisions(next, INDIAN_HATCHBACK, sim.obstacles)
    }

    const direction = next.velocity > 1e-3 ? 1 : next.velocity < -1e-3 ? -1 : 0
    if (direction !== 0 && direction !== sim.lastMoveDirection) {
      if (sim.lastMoveDirection !== 0) sim.correctionCount += 1
      if (direction > 0) sim.forwardMoves += 1
      else sim.reverseMoves += 1
      sim.lastMoveDirection = direction
    }
    sim.collisionContacts = collision.contacts
    sim.curbDist = collision.curbDist
    if (collision.curbDist < sim.minCurbDist) sim.minCurbDist = collision.curbDist
    sim.hasContacted = collision.hasContact
    Object.assign(sim.vehicle, next)
    if (useUI.getState().camera === 'reverse' && next.gear !== 'R' && next.velocity >= -0.01) {
      useUI.getState().setCamera('driver')
    }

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
      ui.setCounters(sim.collisionCount, sim.correctionCount, sim.curbDist, sim.time)
    }
  })

  return null
}

// Expose drill list for the selector.
export const DRILL_LIST = Object.values(DRILLS)

function recordUnfinishedAttempt(): void {
  if (sim.drillId === 'free-drive' || sim.time <= 1 || sim.completion !== null) return
  const result = activeDrill.evaluate(sim.vehicle)
  saveAttempt({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    drillId: activeDrill.id,
    drillName: activeDrill.name,
    mode: useUI.getState().mode,
    recordedAt: Date.now(),
    result: { ...result, completed: false, passed: false, message: 'Attempt ended before finishing.' },
  })
}
