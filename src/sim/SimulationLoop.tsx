// The simulation loop. Runs inside <Canvas> via useFrame.
// Reads shared `input` and writes to shared `sim.vehicle` — no React state per frame.
// The HUD picks up values at ~10Hz via Zustand.

import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { stepVehicle, type DriveInput } from './physics'
import { computeCollisions } from './collision'
import { freeDriveObstaclesAt } from './obstacles'
import { getActiveVehicleProfile } from './vehicle'
import { CREEP_SPEED_MPS } from './config'
import { input, sim, useUI } from './store'
import { playCollisionSound, tickParkingSensorAudio } from './audio'
import type { DrivingDrill } from '../drills/DrivingDrill'
import { FreeDriveDrill } from '../drills/FreeDriveDrill'
import { ParallelParkingDrill } from '../drills/ParallelParkingDrill'
import { ManeuverDrills } from '../drills/ManeuverDrills'
import { saveAttempt } from '../drills/attemptHistory'

const UI_UPDATE_INTERVAL = 0.1 // seconds (10 Hz)

// Active drill registry.
const DRILLS: Record<string, DrivingDrill> = {
  'parallel-parking': ParallelParkingDrill,
  ...Object.fromEntries(ManeuverDrills.map((drill) => [drill.id, drill])),
  'free-drive': FreeDriveDrill,
}

let activeDrill: DrivingDrill = ParallelParkingDrill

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
    activeDrill = DRILLS[sim.drillId] ?? ParallelParkingDrill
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
    const clampedDt = Math.min(dt, 1 / 20)
    const v = sim.vehicle
    const profile = getActiveVehicleProfile()

    if (sim.drillId === 'free-drive') {
      sim.obstacles = freeDriveObstaclesAt(v.z, sim.roadLanes)
    }

    // Smoothly return cockpit head-look to center when pointer is released.
    if (!sim.headLookActive) {
      const decay = Math.exp(-12 * clampedDt)
      sim.headLookYaw *= decay
      sim.headLookPitch *= decay
      if (Math.abs(sim.headLookYaw) < 0.002) sim.headLookYaw = 0
      if (Math.abs(sim.headLookPitch) < 0.002) sim.headLookPitch = 0
    }

    const accel = Math.max(input.accelerator, input.touch.accelerator)
    if (accel > 0 && input.brakeLatched) {
      uiState.setBrakeLatched(false)
    }
    const rawBrake = Math.max(input.brake, input.touch.brake, input.brakeLatched ? 1 : 0)

    const keyOrTouchSteer = input.steer + input.touch.steer
    const effectiveSteer =
      Math.abs(keyOrTouchSteer) > 0.01
        ? keyOrTouchSteer
        : (input.heldSteer ?? 0)

    const drive: DriveInput = {
      accelerator: accel,
      brake: rawBrake,
      steer: effectiveSteer,
      gear: v.gear,
      creepSpeedMps: CREEP_SPEED_MPS[uiState.creep],
    }

    let next = stepVehicle(v, drive, profile, clampedDt, sim.roadGrade)
    next.y = sim.gradeOriginY + (sim.gradeOriginZ - next.z) * sim.roadGrade
    const previousCollision = computeCollisions(v, profile, sim.obstacles)
    let collision = computeCollisions(next, profile, sim.obstacles)

    if (collision.hasContact) {
      if (!previousCollision.hasContact) {
        sim.collisionCount += 1
        if (uiState.soundEnabled) playCollisionSound()
      }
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
          if (computeCollisions(candidate, profile, sim.obstacles).hasContact) high = amount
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
      collision = computeCollisions(next, profile, sim.obstacles)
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
    sim.sensors = collision.sensors
    if (collision.curbDist < sim.minCurbDist) sim.minCurbDist = collision.curbDist
    sim.hasContacted = collision.hasContact
    Object.assign(sim.vehicle, next)
    if (uiState.camera === 'reverse' && next.gear !== 'R' && next.velocity >= -0.01) {
      uiState.setCamera('driver')
    }

    // Advance the drill.
    activeDrill.update(sim.vehicle, clampedDt)
    sim.time += clampedDt

    // Parking sensor audio (in Practice mode when sensor aid is enabled).
    const activeSensorDist = next.gear === 'R'
      ? Math.min(collision.sensors.rearLeft, collision.sensors.rearCenter, collision.sensors.rearRight)
      : next.gear === 'D'
        ? Math.min(collision.sensors.frontLeft, collision.sensors.frontCenter, collision.sensors.frontRight)
        : collision.sensors.minAll
    const sensorEnabled = uiState.mode === 'practice' && uiState.aids.parkingSensor && uiState.soundEnabled
    tickParkingSensorAudio(
      sensorEnabled,
      activeSensorDist,
      (next.gear === 'R' || next.gear === 'D') && Math.abs(next.velocity) > 0.02,
    )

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
      ui.setCounters(
        sim.collisionCount,
        sim.correctionCount,
        sim.gearShifts,
        sim.curbDist,
        activeSensorDist,
        collision.sensors,
        sim.time,
        sim.stepIndex,
      )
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
