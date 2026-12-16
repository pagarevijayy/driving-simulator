// Pure headless rollout that computes physically accurate guidance trajectories
// and milestone positions for the active vehicle, traffic side, and difficulty.

import { computeCollisions } from '../sim/collision'
import type { Difficulty, TrafficSide } from '../sim/config'
import type { Obstacle } from '../sim/obstacles'
import { stepVehicle } from '../sim/physics'
import type { TrajectoryStepPoint } from '../sim/store'
import { createInitialVehicleState, type VehicleProfile } from '../sim/vehicle'
import { createDemoState, stepDemoDriver } from './demoDriver'

export interface GuidanceMilestone {
  x: number
  z: number
  heading: number
}

export interface DrillGuidanceResult {
  trajectory: TrajectoryStepPoint[]
  phaseEnd: Record<number, GuidanceMilestone>
  phaseMid: Record<number, GuidanceMilestone>
  done: boolean
}

const DT = 1 / 30
const MAX_STEPS = 2100 // 70 seconds simulated cap
const SAMPLE_MIN_DIST = 0.36

export function computeDrillGuidancePath(params: {
  drillId: string
  startPos: { x: number; z: number }
  heading: number
  obstacles: Obstacle[]
  roadGrade?: number
  trafficSide: TrafficSide
  difficulty: Difficulty
  profile: VehicleProfile
}): DrillGuidanceResult {
  const {
    drillId,
    startPos,
    heading,
    obstacles,
    roadGrade = 0,
    trafficSide,
    difficulty,
    profile,
  } = params

  let state = createInitialVehicleState()
  state.x = startPos.x
  state.z = startPos.z
  state.heading = heading
  state.gear = 'P'

  const demo = createDemoState(drillId)
  const ctx = {
    trafficSide,
    difficulty,
    profile,
    creep: 'OFF' as const,
    roadGrade,
  }

  const trajectory: TrajectoryStepPoint[] = []
  const phaseEnd: Record<number, GuidanceMilestone> = {}
  const phaseMid: Record<number, GuidanceMilestone> = {}
  const phaseTrace: Record<number, GuidanceMilestone[]> = {}

  let lastSampledX = state.x
  let lastSampledZ = state.z
  let lastGear: 'D' | 'R' | null = null
  let prevPhase = demo.phase
  let done = false

  for (let step = 0; step < MAX_STEPS; step += 1) {
    const cmd = stepDemoDriver(demo, state, ctx, DT)
    if (demo.phase !== prevPhase) {
      phaseEnd[prevPhase] = { x: state.x, z: state.z, heading: state.heading }
      prevPhase = demo.phase
    }

    if (cmd.gear === 'D' || cmd.gear === 'R') {
      if (!phaseTrace[demo.phase]) phaseTrace[demo.phase] = []
      phaseTrace[demo.phase].push({ x: state.x, z: state.z, heading: state.heading })
    }

    const next = stepVehicle(
      state,
      {
        accelerator: cmd.accelerator,
        brake: cmd.brake,
        steer: cmd.steer,
        gear: cmd.gear,
        creepSpeedMps: 0,
      },
      profile,
      DT,
      roadGrade,
    )

    const col = computeCollisions(next, profile, obstacles)
    state = col.hasContact ? { ...state, velocity: 0, brakeApplied: true } : next

    const moving = Math.abs(state.velocity) > 0.05
    if (moving && (state.gear === 'D' || state.gear === 'R')) {
      const dist = Math.hypot(state.x - lastSampledX, state.z - lastSampledZ)
      const gearChanged = lastGear !== null && lastGear !== state.gear
      if (trajectory.length === 0) {
        trajectory.push({ x: startPos.x, z: startPos.z, gear: state.gear })
        lastSampledX = startPos.x
        lastSampledZ = startPos.z
        lastGear = state.gear
      } else if (gearChanged || dist >= SAMPLE_MIN_DIST) {
        trajectory.push({ x: state.x, z: state.z, gear: state.gear })
        lastSampledX = state.x
        lastSampledZ = state.z
        lastGear = state.gear
      }
    }

    if (cmd.done) {
      done = true
      if (trajectory.length > 0) {
        const finalGear = lastGear ?? 'D'
        const tail = trajectory[trajectory.length - 1]
        if (Math.hypot(state.x - tail.x, state.z - tail.z) > 0.08) {
          trajectory.push({ x: state.x, z: state.z, gear: finalGear })
        }
      }
      phaseEnd[demo.phase] = { x: state.x, z: state.z, heading: state.heading }
      break
    }
  }

  for (const [phaseStr, pts] of Object.entries(phaseTrace)) {
    if (pts.length > 0) {
      phaseMid[Number(phaseStr)] = pts[Math.floor(pts.length / 2)]
    }
  }

  return { trajectory, phaseEnd, phaseMid, done }
}
