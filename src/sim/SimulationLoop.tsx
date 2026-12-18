// The simulation loop. Runs inside <Canvas> via useFrame.
// Reads shared `input` (or the active demo driver) and writes to shared `sim.vehicle`.
// The HUD picks up values at ~20Hz via Zustand.

import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { stepKeyboardSteer, stepVehicle, type DriveInput } from './physics'
import { computeCollisions } from './collision'
import { freeDriveObstaclesAt } from './obstacles'
import { getActiveVehicleProfile } from './vehicle'
import { CREEP_SPEED_MPS } from './config'
import { input, requestGearChange, sim, useUI } from './store'
import { playCollisionSound, playPassSound, tickParkingSensorAudio } from './audio'
import type { DrivingDrill } from '../drills/DrivingDrill'
import { FreeDriveDrill } from '../drills/FreeDriveDrill'
import { ParallelParkingDrill } from '../drills/ParallelParkingDrill'
import { ManeuverDrills } from '../drills/ManeuverDrills'
import { saveAttempt } from '../drills/attemptHistory'
import {
  trackDemoStarted,
  trackDrillAbandoned,
  trackDrillCompleted,
  trackDrillStarted,
} from '../analytics/posthog'
import {
  createDemoState,
  getDemoContextFromSim,
  isDrillDemoSupported,
  stepDemoDriver,
  type DemoState,
} from '../drills/demoDriver'

const UI_UPDATE_INTERVAL = 0.05 // seconds (20 Hz)

// Active drill registry.
const DRILLS: Record<string, DrivingDrill> = {
  'parallel-parking': ParallelParkingDrill,
  ...Object.fromEntries(ManeuverDrills.map((drill) => [drill.id, drill])),
  'free-drive': FreeDriveDrill,
}

let activeDrill: DrivingDrill = ParallelParkingDrill
let activeDemo: DemoState | null = null

export function setActiveDrill(id: string): void {
  const drill = DRILLS[id]
  if (drill) {
    stopDrillDemo()
    recordUnfinishedAttempt()
    activeDrill = drill
    activeDrill.setup()
    const ui = useUI.getState()
    trackDrillStarted({
      drillId: drill.id,
      drillName: drill.name,
      mode: ui.mode,
      vehicleId: ui.vehicleId,
      difficulty: ui.difficulty,
      trafficSide: ui.trafficSide,
      trigger: 'select',
    })
  }
}

export function getActiveDrill(): DrivingDrill {
  return activeDrill
}

export function startDrillDemo(drillId?: string): void {
  const target = drillId ? DRILLS[drillId] : activeDrill
  if (!target || !isDrillDemoSupported(target)) return
  const ui = useUI.getState()
  if (ui.mode === 'exam') {
    ui.setMode('practice')
  }
  if ((target.id === 'parallel-parking' || target.id === 'pulling-out-tight-spot') && ui.difficulty !== 'NORMAL') {
    ui.setDifficulty('NORMAL')
    ui.showToast('Demo running at Normal bay size')
  }
  ui.setSetupOpen(false)
  ui.setControlPanelOpen(false)
  if (typeof window !== 'undefined' && window.innerWidth >= 768) {
    ui.setStepsOpen(true)
  }
  activeDrill = target
  activeDrill.setup()
  activeDemo = createDemoState(target.id)
  trackDemoStarted(target.id, ui.demoSpeed)
  ui.setDemoState({
    demoActive: true,
    demoPaused: false,
    demoStatus: 'Starting demo…',
    isDemoResult: false,
  })
}

export function stopDrillDemo(): void {
  activeDemo = null
  if (sim.demoActive || useUI.getState().demoActive) {
    useUI.getState().setDemoState({
      demoActive: false,
      demoPaused: false,
      demoStatus: null,
    })
  }
}

function advancePhysicsFrame(drive: DriveInput, dt: number): number {
  const uiState = useUI.getState()
  const v = sim.vehicle
  const profile = getActiveVehicleProfile()

  let next = stepVehicle(v, drive, profile, dt, sim.roadGrade)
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

  activeDrill.update(sim.vehicle, dt)
  sim.time += dt

  return next.gear === 'R'
    ? Math.min(collision.sensors.rearLeft, collision.sensors.rearCenter, collision.sensors.rearRight)
    : next.gear === 'D'
      ? Math.min(collision.sensors.frontLeft, collision.sensors.frontCenter, collision.sensors.frontRight)
      : collision.sensors.minAll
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
      activeDemo = null
      recordUnfinishedAttempt()
      activeDrill.reset()
    }
  }, [resetCount])

  useFrame((_, dt) => {
    const uiState = useUI.getState()
    if (uiState.mode === 'exam' && uiState.result) return
    const clampedDt = Math.min(dt, 1 / 20)
    const v = sim.vehicle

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

    let activeSensorDist = sim.sensors.minAll

    if (sim.demoActive && activeDemo) {
      if (sim.demoPaused) return
      const subSteps = sim.demoSpeed
      for (let i = 0; i < subSteps; i += 1) {
        if (!activeDemo || !sim.demoActive) break
        const cmd = stepDemoDriver(
          activeDemo,
          sim.vehicle,
          getDemoContextFromSim(sim.roadGrade, uiState.trafficSide, uiState.difficulty, uiState.creep),
          clampedDt,
        )
        if (cmd.gear !== sim.vehicle.gear) {
          requestGearChange(cmd.gear, { force: true })
        }
        sim.demoStatus = cmd.status
        activeSensorDist = advancePhysicsFrame(
          {
            accelerator: cmd.accelerator,
            brake: cmd.brake,
            steer: cmd.steer,
            gear: sim.vehicle.gear,
            creepSpeedMps: 0,
          },
          clampedDt,
        )
        if (cmd.done) {
          activeDemo = null
          const demoResult = activeDrill.evaluate(sim.vehicle)
          sim.completion = demoResult
          uiState.setDemoState({
            demoActive: false,
            demoPaused: false,
            demoStatus: null,
            isDemoResult: true,
          })
          uiState.setResult(demoResult)
          trackDrillCompleted({
            drillId: activeDrill.id,
            drillName: activeDrill.name,
            mode: uiState.mode,
            vehicleId: uiState.vehicleId,
            difficulty: uiState.difficulty,
            trafficSide: uiState.trafficSide,
            result: demoResult,
            isDemo: true,
          })
          if (demoResult.passed && uiState.soundEnabled) {
            playPassSound()
          }
          break
        }
      }
    } else {
      const accel = Math.max(input.accelerator, input.touch.accelerator)
      if (accel > 0 && input.brakeLatched) {
        uiState.setBrakeLatched(false)
      }
      const rawBrake = Math.max(input.brake, input.touch.brake, input.brakeLatched ? 1 : 0)

      const rawDir = (input.steer > 0.01 ? 1 : input.steer < -0.01 ? -1 : 0) as -1 | 0 | 1
      let effectiveSteer = 0
      if (Math.abs(input.touch.steer) > 0.01) {
        input.keyboardSteer = 0
        input.keyboardSteerHoldSec = 0
        input.keyboardSteerDir = 0
        effectiveSteer = input.touch.steer
      } else if (rawDir === 0 && uiState.steerHoldMode && Math.abs(input.keyboardSteer) > 1e-4) {
        const latched = Math.abs(input.keyboardSteer) < 0.025 ? null : input.keyboardSteer
        input.keyboardSteer = 0
        input.keyboardSteerHoldSec = 0
        input.keyboardSteerDir = 0
        uiState.setHeldSteer(latched, false)
        effectiveSteer = latched ?? 0
      } else if (rawDir !== 0 || (input.heldSteer === null && Math.abs(input.keyboardSteer) > 1e-4)) {
        const shaped = stepKeyboardSteer(
          {
            steer: input.keyboardSteer,
            holdSec: input.keyboardSteerHoldSec,
            dir: input.keyboardSteerDir,
          },
          rawDir,
          v.velocity,
          input.precisionSteer,
          clampedDt,
        )
        input.keyboardSteer = shaped.steer
        input.keyboardSteerHoldSec = shaped.holdSec
        input.keyboardSteerDir = shaped.dir
        effectiveSteer = shaped.steer
      } else {
        input.keyboardSteer = 0
        input.keyboardSteerHoldSec = 0
        input.keyboardSteerDir = 0
        effectiveSteer = input.heldSteer ?? 0
      }

      activeSensorDist = advancePhysicsFrame(
        {
          accelerator: accel,
          brake: rawBrake,
          steer: effectiveSteer,
          gear: v.gear,
          creepSpeedMps: CREEP_SPEED_MPS[uiState.creep],
        },
        clampedDt,
      )
    }

    // Parking sensor audio (in Practice mode when sensor aid is enabled, muted when demo paused).
    const sensorEnabled = uiState.mode === 'practice' && uiState.aids.parkingSensor && uiState.soundEnabled
    tickParkingSensorAudio(
      sensorEnabled,
      activeSensorDist,
      (sim.vehicle.gear === 'R' || sim.vehicle.gear === 'D') && Math.abs(sim.vehicle.velocity) > 0.02,
    )

    // HUD throttled update.
    uiTimer.current += dt
    if (uiTimer.current >= UI_UPDATE_INTERVAL) {
      uiTimer.current = 0
      const ui = useUI.getState()
      const current = sim.vehicle
      ui.setSpeed(Math.abs(current.velocity) * 3.6)
      ui.setSteering((current.steeringAngle * 180) / Math.PI)
      ui.setGear(current.gear)
      ui.setBrake(current.brakeApplied)
      ui.setReverse(current.reverseApplied)
      ui.setCounters(
        sim.collisionCount,
        sim.correctionCount,
        sim.gearShifts,
        sim.curbDist,
        activeSensorDist,
        sim.sensors,
        sim.time,
        sim.stepIndex,
      )
      if (sim.demoActive && sim.demoStatus !== ui.demoStatus) {
        ui.setDemoState({ demoStatus: sim.demoStatus })
      }
    }
  })

  return null
}

// Expose drill list for the selector.
export const DRILL_LIST = Object.values(DRILLS)

function recordUnfinishedAttempt(): void {
  if (sim.demoActive || sim.drillId === 'free-drive' || sim.time <= 1 || sim.completion !== null) return
  const result = activeDrill.evaluate(sim.vehicle)
  const mode = useUI.getState().mode
  trackDrillAbandoned({
    drillId: activeDrill.id,
    drillName: activeDrill.name,
    mode,
    timeSec: sim.time,
    collisions: sim.collisionCount,
  })
  saveAttempt({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    drillId: activeDrill.id,
    drillName: activeDrill.name,
    mode,
    recordedAt: Date.now(),
    result: { ...result, completed: false, passed: false, message: 'Attempt ended before finishing.' },
  })
}
