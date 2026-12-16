// Closed-loop autopilot demo driver for all 10 drills.
// Drives through real DriveInput commands (gear, steer, throttle, brake) so
// steering wheel rotation, pedals, mirrors, sensors, and step coaching all
// respond authentically while completing each drill with zero collisions.

import type { DrivingDrill } from './DrivingDrill'
import { carCorners } from '../sim/obstacles'
import { CURB_CENTER_X, CURB_WIDTH } from '../sim/road'
import { getActiveVehicleProfile, type Gear, type VehicleProfile, type VehicleState } from '../sim/vehicle'
import type { CreepSetting, Difficulty, TrafficSide } from '../sim/config'

export interface DemoContext {
  trafficSide: TrafficSide
  difficulty: Difficulty
  profile: VehicleProfile
  creep: CreepSetting
  roadGrade: number
}

export interface DemoDriveCommand {
  gear: Gear
  accelerator: number
  brake: number
  steer: number
  status: string
  done: boolean
}

export interface DemoState {
  drillId: string
  phase: number
  timer: number
}

export function createDemoState(drillId: string): DemoState {
  return { drillId, phase: 0, timer: 0 }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

function angleDiff(a: number, b: number): number {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b))
}

function steerToTargetRad(steerInput: number, profile: VehicleProfile): number {
  const maxSteer = (profile.maxSteeringAngleDeg * Math.PI) / 180
  const s = clamp(steerInput, -1, 1)
  return Math.sign(s) * Math.pow(Math.abs(s), 1.12) * maxSteer
}

function isSteerReady(state: VehicleState, targetSteer: number, profile: VehicleProfile, tol = 0.03): boolean {
  return Math.abs(state.steeringAngle - steerToTargetRad(targetSteer, profile)) <= tol
}

function speedControl(
  state: VehicleState,
  gear: Gear,
  targetSpeedMps: number,
  roadGrade = 0,
): { accelerator: number; brake: number } {
  if (gear === 'P' || targetSpeedMps <= 0.01) {
    return { accelerator: 0, brake: 1 }
  }
  const travelSpeed = gear === 'R' ? -state.velocity : state.velocity
  const diff = targetSpeedMps - travelSpeed
  const gradeBoost = gear === 'D' && roadGrade > 0 ? (roadGrade * 9.81) / 4.5 : 0
  if (diff > 0.03) {
    return {
      accelerator: clamp(diff * 0.95 + gradeBoost + 0.08, 0.1, 0.72),
      brake: 0,
    }
  }
  if (diff < -0.14) {
    return {
      accelerator: 0,
      brake: clamp(-diff * 0.85, 0.1, 0.9),
    }
  }
  return { accelerator: clamp(gradeBoost + 0.04, 0, 0.4), brake: 0 }
}

function pursuitSteer(
  state: VehicleState,
  tx: number,
  tz: number,
  gear: 'D' | 'R',
  kP = 2.4,
): number {
  const dx = tx - state.x
  const dz = tz - state.z
  const desiredHeading = gear === 'D' ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz)
  const err = angleDiff(desiredHeading, state.heading)
  return clamp((gear === 'D' ? 1 : -1) * err * kP, -1, 1)
}

function headingHoldSteer(
  state: VehicleState,
  targetHeading: number,
  gear: 'D' | 'R',
  kP = 2.5,
): number {
  const err = angleDiff(targetHeading, state.heading)
  return clamp((gear === 'D' ? 1 : -1) * err * kP, -1, 1)
}

function turnRadiusFor(profile: VehicleProfile): number {
  const maxSteerRad = (profile.maxSteeringAngleDeg * Math.PI) / 180
  return profile.wheelbase / Math.tan(maxSteerRad)
}

function maxCornerAbsX(state: VehicleState, profile: VehicleProfile): { minX: number; maxX: number } {
  const corners = carCorners(state.x, state.z, state.heading, profile.length, profile.width)
  let minX = Infinity
  let maxX = -Infinity
  for (const c of corners) {
    if (c.x < minX) minX = c.x
    if (c.x > maxX) maxX = c.x
  }
  return { minX, maxX }
}

export function stepDemoDriver(
  demo: DemoState,
  state: VehicleState,
  ctx: DemoContext,
  dt: number,
): DemoDriveCommand {
  demo.timer += dt
  const { trafficSide, difficulty, profile, roadGrade } = ctx
  const sideSign = trafficSide === 'LEFT' ? -1 : 1
  const stopped = Math.abs(state.velocity) < 0.035
  const R = turnRadiusFor(profile)

  // 1. PARALLEL PARKING
  if (demo.drillId === 'parallel-parking') {
    const lengthPad = difficulty === 'HELL' ? 1.45 : difficulty === 'HARD' ? 1.65 : 1.85
    const widthPad = difficulty === 'HELL' ? 0.54 : difficulty === 'HARD' ? 0.66 : 0.78
    const bayLength = Math.max(5.0, profile.length + lengthPad)
    const bayWidth = Math.max(2.15, profile.width + widthPad)
    const curbInnerX = sideSign * (CURB_CENTER_X - CURB_WIDTH / 2)
    const bayCenterX = curbInnerX - sideSign * (bayWidth / 2)
    const laneStartX = -sideSign * 0.85
    const frontCarZ = -(bayLength / 2 + 4.25 / 2)
    const rearCarFrontZ = bayLength / 2
    const alignStopZ = frontCarZ - (profile.id === 'hatchback' ? 0.6 : 0.45)
    const toCurbSteer = -sideSign
    const targetYawDeg = 35
    const swingTargetX = bayCenterX - sideSign * (profile.id === 'hatchback' ? 0.08 : 0.0)

    if (demo.phase === 0) {
      if (state.z > alignStopZ + 0.08) {
        const steer = pursuitSteer(state, laneStartX, alignStopZ - 1.5, 'D', 2.2)
        const sp = speedControl(state, 'D', state.z - alignStopZ < 0.8 ? 0.7 : 1.5)
        return { gear: 'D', ...sp, steer, status: 'Pulling alongside front car', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Stopping at front car alignment point', done: false }
      demo.phase = 1
    }

    if (demo.phase === 1) {
      if (!isSteerReady(state, toCurbSteer, profile)) {
        return { gear: 'R', accelerator: 0, brake: 1, steer: toCurbSteer, status: 'Shifting to R & turning full lock toward curb', done: false }
      }
      demo.phase = 2
    }

    if (demo.phase === 2) {
      const revYawDeg = (sideSign * state.heading * 180) / Math.PI
      if (revYawDeg < targetYawDeg) {
        const sp = speedControl(state, 'R', revYawDeg > targetYawDeg - 6 ? 0.55 : 0.85)
        return { gear: 'R', ...sp, steer: toCurbSteer, status: 'Reversing toward curb until ~40° mirror cue', done: false }
      }
      if (!stopped) return { gear: 'R', accelerator: 0, brake: 1, steer: toCurbSteer, status: 'Holding at mirror reference angle', done: false }
      demo.phase = 3
    }

    if (demo.phase === 3) {
      if (!isSteerReady(state, 0, profile)) {
        return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Centering steering wheel', done: false }
      }
      demo.phase = 4
    }

    if (demo.phase === 4) {
      const arcLat = R * (1 - Math.cos(Math.abs(state.heading)))
      const counterX = swingTargetX - sideSign * arcLat
      const remainingLat = sideSign * (counterX - state.x)
      const corners = carCorners(state.x, state.z, state.heading, profile.length, profile.width)
      const curbGap = Math.min(...corners.map((c) => Math.abs(c.x - curbInnerX)))
      const minCurbSafe = profile.id === 'suv' ? 0.17 : 0.16
      const maxZ = Math.max(...corners.map((c) => c.z))
      if (remainingLat > 0.04 && curbGap > minCurbSafe && maxZ < rearCarFrontZ - 0.16) {
        const sp = speedControl(state, 'R', remainingLat < 0.45 ? 0.5 : 0.85)
        return { gear: 'R', ...sp, steer: 0, status: 'Reversing straight until outer rear wheel nears line', done: false }
      }
      if (!stopped) return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Stopping at counter-steer point', done: false }
      demo.phase = 5
    }

    if (demo.phase === 5) {
      if (!isSteerReady(state, -toCurbSteer, profile)) {
        return { gear: 'R', accelerator: 0, brake: 1, steer: -toCurbSteer, status: 'Turning full opposite lock', done: false }
      }
      demo.phase = 6
    }

    if (demo.phase === 6) {
      const remYaw = sideSign * state.heading
      const corners = carCorners(state.x, state.z, state.heading, profile.length, profile.width)
      const curbGap = Math.min(...corners.map((c) => Math.abs(c.x - curbInnerX)))
      const maxZ = Math.max(...corners.map((c) => c.z))
      if (remYaw > 0.03 && curbGap > 0.04 && maxZ < rearCarFrontZ - 0.1) {
        const sp = speedControl(state, 'R', remYaw < 0.15 ? 0.45 : 0.72)
        return { gear: 'R', ...sp, steer: -toCurbSteer, status: 'Swinging front into bay until parallel', done: false }
      }
      if (!stopped) return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Straightening inside bay', done: false }
      if (remYaw > 0.08) {
        demo.phase = 61
        return { gear: 'D', accelerator: 0, brake: 1, steer: toCurbSteer, status: 'Pulling forward slightly to finish straightening', done: false }
      }
      demo.phase = 7
    }

    if (demo.phase === 61) {
      if (!isSteerReady(state, toCurbSteer, profile)) {
        return { gear: 'D', accelerator: 0, brake: 1, steer: toCurbSteer, status: 'Turning toward curb to finish alignment', done: false }
      }
      demo.phase = 62
    }

    if (demo.phase === 62) {
      const remYaw = sideSign * state.heading
      const corners = carCorners(state.x, state.z, state.heading, profile.length, profile.width)
      const minZ = Math.min(...corners.map((c) => c.z))
      const frontCarRearZ = -bayLength / 2
      if (remYaw > 0.03 && minZ > frontCarRearZ + 0.1) {
        const sp = speedControl(state, 'D', 0.48)
        return { gear: 'D', ...sp, steer: toCurbSteer, status: 'Straightening smoothly in bay', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Straightening wheels', done: false }
      demo.phase = 7
    }

    if (demo.phase === 7) {
      if (!isSteerReady(state, 0, profile)) {
        return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Centering wheels', done: false }
      }
      demo.phase = 8
    }

    if (demo.phase === 8) {
      if (Math.abs(state.z) > 0.14) {
        const g: Gear = state.z > 0 ? 'D' : 'R'
        const sp = speedControl(state, g, Math.abs(state.z) < 0.35 ? 0.42 : 0.65)
        const steer = headingHoldSteer(state, 0, g, 1.8)
        return { gear: g, ...sp, steer, status: 'Centering front/rear gap in bay', done: false }
      }
      if (!stopped) return { gear: state.gear, accelerator: 0, brake: 1, steer: 0, status: 'Coming to a stop', done: false }
      return { gear: 'P', accelerator: 0, brake: 1, steer: 0, status: 'Parked cleanly in P', done: true }
    }
  }

  // 2. REVERSE BAY PARKING (90°)
  if (demo.drillId === 'reverse-bay-parking') {
    const bayX = sideSign * 2.45
    const bayYaw = sideSign * (Math.PI / 2)
    const swingX = -sideSign * Math.max(2.35, R - 0.1)
    const toBaySteer = -sideSign
    const turnStartZ = -R

    if (demo.phase === 0) {
      if (state.z > turnStartZ + 0.08) {
        const desiredHeading = clamp(-(swingX - state.x) * 0.25, -0.32, 0.32)
        const steer = headingHoldSteer(state, desiredHeading, 'D', 2.6)
        const sp = speedControl(state, 'D', state.z - turnStartZ < 1.2 ? 0.7 : 1.55)
        return { gear: 'D', ...sp, steer, status: 'Pulling past bay to alignment point', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Stopping at alignment point', done: false }
      demo.phase = 1
    }

    if (demo.phase === 1) {
      if (!isSteerReady(state, toBaySteer, profile)) {
        return { gear: 'R', accelerator: 0, brake: 1, steer: toBaySteer, status: 'Shifting to R & turning full lock into bay', done: false }
      }
      demo.phase = 2
    }

    if (demo.phase === 2) {
      const remYaw = Math.abs(angleDiff(state.heading, bayYaw))
      if (remYaw > 0.05) {
        const sp = speedControl(state, 'R', remYaw < 0.25 ? 0.52 : 0.9)
        return { gear: 'R', ...sp, steer: toBaySteer, status: 'Reversing into bay while checking mirrors', done: false }
      }
      if (!stopped) return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Unwinding wheel as car straightens', done: false }
      demo.phase = 3
    }

    if (demo.phase === 3) {
      if (!isSteerReady(state, 0, profile)) {
        return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Centering steering wheel', done: false }
      }
      demo.phase = 4
    }

    if (demo.phase === 4) {
      const remDist = sideSign * (bayX - state.x)
      if (remDist > 0.08) {
        const sp = speedControl(state, 'R', remDist < 0.6 ? 0.5 : 0.85)
        const steer = headingHoldSteer(state, bayYaw, 'R', 2.0)
        return { gear: 'R', ...sp, steer, status: 'Aligning depth inside the bay', done: false }
      }
      if (!stopped) return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Stopping inside bay lines', done: false }
      return { gear: 'P', accelerator: 0, brake: 1, steer: 0, status: 'Parked cleanly in P', done: true }
    }
  }

  // 3. FORWARD BAY PARKING (90°)
  if (demo.drillId === 'forward-bay-parking') {
    const bayX = sideSign * 2.45
    const bayYaw = -sideSign * (Math.PI / 2)
    const swingX = -sideSign * Math.max(2.9, R - 0.05)
    const toBaySteer = -sideSign
    const turnInZ = R + (profile.id === 'hatchback' ? 0.52 : 0.90)

    if (demo.phase === 0) {
      if (state.z > turnInZ + 0.08) {
        const desiredHeading = clamp(-(swingX - state.x) * 0.25, -0.32, 0.32)
        const steer = headingHoldSteer(state, desiredHeading, 'D', 2.6)
        const sp = speedControl(state, 'D', state.z - turnInZ < 1.0 ? 0.72 : 1.45)
        return { gear: 'D', ...sp, steer, status: 'Swinging wide along aisle to turn-in pin', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Preparing to turn into bay', done: false }
      demo.phase = 1
    }

    if (demo.phase === 1) {
      if (!isSteerReady(state, toBaySteer, profile)) {
        return { gear: 'D', accelerator: 0, brake: 1, steer: toBaySteer, status: 'Turning full lock into open bay', done: false }
      }
      demo.phase = 2
    }

    if (demo.phase === 2) {
      const remYaw = Math.abs(angleDiff(state.heading, bayYaw))
      if (remYaw > 0.05) {
        const sp = speedControl(state, 'D', remYaw < 0.28 ? 0.55 : 0.85)
        return { gear: 'D', ...sp, steer: toBaySteer, status: 'Clearing parked cars into bay', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Straightening between parked cars', done: false }
      demo.phase = 3
    }

    if (demo.phase === 3) {
      if (!isSteerReady(state, 0, profile)) {
        return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Centering steering wheel', done: false }
      }
      demo.phase = 4
    }

    if (demo.phase === 4) {
      const remDist = sideSign * (bayX - state.x)
      if (remDist > 0.08) {
        const sp = speedControl(state, 'D', remDist < 0.6 ? 0.48 : 0.75)
        const steer = headingHoldSteer(state, bayYaw, 'D', 2.0)
        return { gear: 'D', ...sp, steer, status: 'Creeping forward to bay center', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Stopping inside bay', done: false }
      return { gear: 'P', accelerator: 0, brake: 1, steer: 0, status: 'Parked cleanly in P', done: true }
    }
  }

  // 4. ANGLED BAY PARKING (45°)
  if (demo.drillId === 'angled-parking') {
    const bayYaw = -sideSign * (Math.PI / 4)
    const bayX = sideSign * 2.15
    const startX = -sideSign * 2.15
    const toBaySteer = -sideSign
    const turnInZ = 4.3 + R * 0.414

    if (demo.phase === 0) {
      if (state.z > turnInZ + 0.08) {
        const steer = pursuitSteer(state, startX, turnInZ - 1.5, 'D', 2.2)
        const sp = speedControl(state, 'D', 1.4)
        return { gear: 'D', ...sp, steer, status: 'Approaching 45° entry point', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Setting 45° turn-in point', done: false }
      demo.phase = 1
    }

    if (demo.phase === 1) {
      if (!isSteerReady(state, toBaySteer, profile)) {
        return { gear: 'D', accelerator: 0, brake: 1, steer: toBaySteer, status: 'Steering toward 45° bay centerline', done: false }
      }
      demo.phase = 2
    }

    if (demo.phase === 2) {
      const remYaw = Math.abs(angleDiff(state.heading, bayYaw))
      if (remYaw > 0.04) {
        const sp = speedControl(state, 'D', remYaw < 0.2 ? 0.55 : 0.85)
        return { gear: 'D', ...sp, steer: toBaySteer, status: 'Aligning with 45° bay lines', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Unwinding to center', done: false }
      demo.phase = 3
    }

    if (demo.phase === 3) {
      if (!isSteerReady(state, 0, profile)) {
        return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Centering steering wheel', done: false }
      }
      demo.phase = 4
    }

    if (demo.phase === 4) {
      const along = (bayX - state.x) * (-Math.sin(bayYaw)) + (0 - state.z) * (-Math.cos(bayYaw))
      if (along > 0.08) {
        const sp = speedControl(state, 'D', along < 0.7 ? 0.5 : 0.85)
        const steer = headingHoldSteer(state, bayYaw, 'D', 2.2)
        return { gear: 'D', ...sp, steer, status: 'Gliding straight into angled bay', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Stopping cleanly inside bay', done: false }
      return { gear: 'P', accelerator: 0, brake: 1, steer: 0, status: 'Parked cleanly in P', done: true }
    }
  }

  // 5. PULLING OUT OF A TIGHT SPOT
  if (demo.drillId === 'pulling-out-tight-spot') {
    const lenExtra = Math.max(0, (profile.length - 4.0) * 0.28)
    const rearGap = (difficulty === 'HELL' ? 0.82 : difficulty === 'HARD' ? 0.95 : 1.15) + lenExtra
    const frontGap = (difficulty === 'HELL' ? 0.72 : difficulty === 'HARD' ? 0.85 : 1.0) + lenExtra
    const reverseTargetZ = Math.min(1.1, rearGap - 0.1)
    const frontCarRearZ = -(profile.length / 2 + frontGap)
    const curbInnerX = sideSign * (CURB_CENTER_X - CURB_WIDTH / 2)
    const curbClearance = (difficulty === 'HELL' ? 0.68 : difficulty === 'HARD' ? 0.72 : 0.78) + lenExtra * 0.6
    const parkedX = curbInnerX - sideSign * (profile.width / 2 + curbClearance)
    const exitTargetX = -sideSign * 1.18
    const exitTargetZ = -6.8
    const outSteer = sideSign * 0.92

    if (demo.phase === 0) {
      const corners = carCorners(state.x, state.z, state.heading, profile.length, profile.width)
      const minCurbGap = Math.min(...corners.map((c) => Math.abs(c.x - curbInnerX)))
      if (state.z < reverseTargetZ && minCurbGap > 0.16) {
        const preSteer = minCurbGap > 0.35 ? -0.35 * sideSign : 0
        const sp = speedControl(state, 'R', 0.55)
        return { gear: 'R', ...sp, steer: preSteer, status: 'Reversing gently for front-bumper clearance', done: false }
      }
      if (!stopped) return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Stopping before rear car', done: false }
      demo.phase = 1
    }

    if (demo.phase === 1) {
      if (!isSteerReady(state, outSteer, profile)) {
        return { gear: 'D', accelerator: 0, brake: 1, steer: outSteer, status: 'Shifting to D & steering toward lane', done: false }
      }
      demo.phase = 2
    }

    if (demo.phase === 2) {
      const corners = carCorners(state.x, state.z, state.heading, profile.length, profile.width)
      const minZ = Math.min(...corners.map((c) => c.z))
      const minCurbGap = Math.min(...corners.map((c) => Math.abs(c.x - curbInnerX)))
      const frontLeftCorner = corners[sideSign < 0 ? 0 : 1]
      const clearedLaterally = sideSign * (parkedX - frontLeftCorner.x) > 0.89
      if (clearedLaterally) {
        demo.phase = 3
      } else if (minZ > frontCarRearZ + 0.14 && minCurbGap > 0.06) {
        const sp = speedControl(state, 'D', 0.6)
        return { gear: 'D', ...sp, steer: outSteer, status: 'Creeping out toward traffic lane', done: false }
      } else {
        if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Stopping before front car to adjust', done: false }
        demo.phase = 21
        return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Shifting to R to gain front clearance', done: false }
      }
    }

    if (demo.phase === 21) {
      if (!isSteerReady(state, 0, profile)) {
        return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Shifting to R & centering wheel', done: false }
      }
      demo.phase = 22
    }

    if (demo.phase === 22) {
      const corners = carCorners(state.x, state.z, state.heading, profile.length, profile.width)
      const minCurbGap = Math.min(...corners.map((c) => Math.abs(c.x - curbInnerX)))
      const maxZ = Math.max(...corners.map((c) => c.z))
      const rearCarFrontZ = profile.length / 2 + rearGap
      if (maxZ < rearCarFrontZ - 0.1 && minCurbGap > 0.04) {
        const steer = minCurbGap < 0.15 ? 0.55 * sideSign : 0
        const sp = speedControl(state, 'R', 0.52)
        return { gear: 'R', ...sp, steer, status: 'Backing up for front clearance', done: false }
      }
      if (!stopped) return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Stopping before rear car', done: false }
      demo.phase = 23
    }

    if (demo.phase === 23) {
      if (!isSteerReady(state, outSteer, profile)) {
        return { gear: 'D', accelerator: 0, brake: 1, steer: outSteer, status: 'Shifting to D & steering full lock out', done: false }
      }
      demo.phase = 24
    }

    if (demo.phase === 24) {
      const corners = carCorners(state.x, state.z, state.heading, profile.length, profile.width)
      const outerCorner = corners[sideSign < 0 ? 0 : 1]
      const minZ = Math.min(...corners.map((c) => c.z))
      const minCurbGap = Math.min(...corners.map((c) => Math.abs(c.x - curbInnerX)))
      const clearedCar = sideSign * (parkedX - outerCorner.x) > 0.89
      if (clearedCar) {
        demo.phase = 3
      } else if (minZ > frontCarRearZ + 0.12 && minCurbGap > 0.05) {
        const sp = speedControl(state, 'D', 0.6)
        return { gear: 'D', ...sp, steer: outSteer, status: 'Pulling clear of front parked car', done: false }
      } else {
        if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Stopping before front car to adjust', done: false }
        demo.phase = 21
        return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Re-centering in reverse', done: false }
      }
    }

    if (demo.phase === 3) {
      if (state.z > exitTargetZ + 0.12) {
        const sp = speedControl(state, 'D', state.z - exitTargetZ < 1.0 ? 0.65 : 1.35)
        const targetZ = state.z > exitTargetZ + 1.8 ? state.z - 2.0 : exitTargetZ - 2.0
        const steer = pursuitSteer(state, exitTargetX, targetZ, 'D', 2.4)
        return { gear: 'D', ...sp, steer, status: 'Straightening into traffic lane', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Stopping in finish zone', done: false }
      return { gear: 'P', accelerator: 0, brake: 1, steer: 0, status: 'Exited spot cleanly in P', done: true }
    }
  }

  // 6. REVERSE S-CURVE
  if (demo.drillId === 'reverse-s') {
    const sCurveX = (z: number) => {
      const t = clamp((z + 5.5) / 11, 0, 1)
      return -1.35 + 2.5 * (3 * t * t - 2 * t * t * t)
    }
    if (state.z < 7.88) {
      const lookZ = Math.min(10.5, state.z + 2.2)
      const tx = sCurveX(lookZ)
      const steer = pursuitSteer(state, tx, lookZ, 'R', 2.5)
      const sp = speedControl(state, 'R', state.z > 6.8 ? 0.55 : 0.95)
      const status =
        state.z < -4.8
          ? 'Reversing cleanly between entry walls'
          : state.z < 0
            ? 'Steering smoothly into first bend'
            : state.z < 4.8
              ? 'Transitioning through midpoint curve'
              : 'Straightening into exit box'
      return { gear: 'R', ...sp, steer, status, done: false }
    }
    if (!stopped) return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Stopping inside exit box', done: false }
    return { gear: 'P', accelerator: 0, brake: 1, steer: 0, status: 'Completed S-curve in P', done: true }
  }

  // 7. THREE-POINT TURN
  if (demo.drillId === 'three-point-turn') {
    const extraHalf = Math.max(0, (profile.turningRadius - 4.9) * 1.15)
    const roadHalf = (difficulty === 'HELL' ? 4.65 : difficulty === 'HARD' ? 4.85 : 5.1) + extraHalf
    const wallMargin = 0.18
    const maxAllowedX = roadHalf - 0.15 - wallMargin
    const minAllowedX = -roadHalf + 0.15 + wallMargin

    if (demo.phase === 0) {
      if (!isSteerReady(state, -1, profile)) {
        return { gear: 'D', accelerator: 0, brake: 1, steer: -1, status: 'Shifting to D & turning full right', done: false }
      }
      demo.phase = 1
    }

    if (demo.phase === 1) {
      const { maxX } = maxCornerAbsX(state, profile)
      if (maxX < maxAllowedX && Math.abs(state.heading) < 1.56) {
        const sp = speedControl(state, 'D', maxX > maxAllowedX - 0.6 ? 0.45 : 0.9)
        return { gear: 'D', ...sp, steer: -1, status: 'Crossing toward right curb edge', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: -1, status: 'Stopping before right wall', done: false }
      demo.phase = 2
    }

    if (demo.phase === 2) {
      if (!isSteerReady(state, 1, profile)) {
        return { gear: 'R', accelerator: 0, brake: 1, steer: 1, status: 'Shifting to R & turning full left', done: false }
      }
      demo.phase = 3
    }

    if (demo.phase === 3) {
      const { minX } = maxCornerAbsX(state, profile)
      const remToOpposite = Math.abs(angleDiff(state.heading, Math.PI))
      if (minX > minAllowedX && remToOpposite > 0.72) {
        const sp = speedControl(state, 'R', minX < minAllowedX + 0.6 ? 0.45 : 0.9)
        return { gear: 'R', ...sp, steer: 1, status: 'Reversing full left across road', done: false }
      }
      if (!stopped) return { gear: 'R', accelerator: 0, brake: 1, steer: 1, status: 'Stopping before left wall', done: false }
      demo.phase = 4
    }

    if (demo.phase === 4) {
      if (!isSteerReady(state, -1, profile)) {
        return { gear: 'D', accelerator: 0, brake: 1, steer: -1, status: 'Shifting to D & steering right into return lane', done: false }
      }
      demo.phase = 5
    }

    if (demo.phase === 5) {
      const remYaw = Math.abs(angleDiff(state.heading, Math.PI))
      if (remYaw > 0.16) {
        const sp = speedControl(state, 'D', remYaw < 0.35 ? 0.55 : 0.85)
        return { gear: 'D', ...sp, steer: -1, status: 'Turning into return lane', done: false }
      }
      demo.phase = 6
    }

    if (demo.phase === 6) {
      if (state.z < -1.1) {
        const steer = pursuitSteer(state, 1.2, state.z + 2.2, 'D', 2.4)
        const sp = speedControl(state, 'D', 0.85)
        return { gear: 'D', ...sp, steer, status: 'Straightening into finish box', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Stopping in finish box', done: false }
      return { gear: 'P', accelerator: 0, brake: 1, steer: 0, status: 'Three-point turn complete in P', done: true }
    }
  }

  // 8. U-TURN
  if (demo.drillId === 'u-turn') {
    const extraWidth = Math.max(0, (profile.turningRadius - 4.9) * 1.3)
    const roadHalf = (difficulty === 'HELL' ? 5.15 : difficulty === 'HARD' ? 5.35 : 5.7) + extraWidth
    const wideX = -roadHalf + profile.width / 2 + 0.38
    const targetX = 2.0 + extraWidth * 0.45

    if (demo.phase === 0) {
      if (state.z > 0.5) {
        const desiredHeading = state.z > 1.35 ? clamp(-(wideX - state.x) * 0.42, -0.38, 0.38) : 0
        const steer = headingHoldSteer(state, desiredHeading, 'D', 3.6)
        const sp = speedControl(state, 'D', 1.1)
        return { gear: 'D', ...sp, steer, status: 'Keeping wide left before U-turn arc', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Setting wide position', done: false }
      demo.phase = 1
    }

    if (demo.phase === 1) {
      const remYaw = Math.abs(angleDiff(state.heading, Math.PI))
      if (remYaw > 0.14) {
        const sp = speedControl(state, 'D', 0.9)
        return { gear: 'D', ...sp, steer: -1, status: 'Sweeping full right around the apex', done: false }
      }
      demo.phase = 2
    }

    if (demo.phase === 2) {
      if (state.z < 0.85) {
        const steer = headingHoldSteer(state, Math.PI, 'D', 2.4)
        const sp = speedControl(state, 'D', 0.75)
        return { gear: 'D', ...sp, steer, status: 'Unwinding into return lane finish box', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Stopping inside finish box', done: false }
      void targetX
      return { gear: 'P', accelerator: 0, brake: 1, steer: 0, status: 'U-turn complete in P', done: true }
    }
  }

  // 9. HILL START
  if (demo.drillId === 'hill-start') {
    if (demo.phase === 0) {
      if (demo.timer < 0.45) {
        return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Holding brake while shifting P → D', done: false }
      }
      demo.phase = 1
    }

    if (demo.phase === 1) {
      if (state.z > -2.85) {
        const targetSpeed = state.z < -1.8 ? 0.65 : 1.45
        const sp = speedControl(state, 'D', targetSpeed, roadGrade)
        const steer = headingHoldSteer(state, 0, 'D', 2.2)
        return { gear: 'D', ...sp, steer, status: 'Climbing 8% grade smoothly without rollback', done: false }
      }
      if (!stopped) {
        return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Braking inside upper finish box', done: false }
      }
      return { gear: 'P', accelerator: 0, brake: 1, steer: 0, status: 'Hill start complete in P', done: true }
    }
  }

  // 10. PULL OVER & CURB REVERSE
  if (demo.drillId === 'pull-over-reverse') {
    const curbInnerX = sideSign * (CURB_CENTER_X - CURB_WIDTH / 2)
    const targetX = curbInnerX - sideSign * (profile.width / 2 + 0.28)

    if (demo.phase === 0) {
      if (state.z > -6.6) {
        const desiredHeading = clamp(-(targetX - state.x) * 0.35, -0.4, 0.4)
        const steer = headingHoldSteer(state, desiredHeading, 'D', 3.4)
        const sp = speedControl(state, 'D', state.z < -5.2 ? 0.65 : 1.1)
        return { gear: 'D', ...sp, steer, status: 'Pulling cleanly beside the curb', done: false }
      }
      if (!stopped) return { gear: 'D', accelerator: 0, brake: 1, steer: 0, status: 'Stopping parallel to curb', done: false }
      demo.phase = 1
    }

    if (demo.phase === 1) {
      if (!isSteerReady(state, 0, profile)) {
        return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Shifting to R & centering wheel', done: false }
      }
      demo.phase = 2
    }

    if (demo.phase === 2) {
      if (state.z < -3.08) {
        const steer = pursuitSteer(state, targetX, 0, 'R', 2.2)
        const sp = speedControl(state, 'R', state.z > -3.5 ? 0.5 : 0.85)
        return { gear: 'R', ...sp, steer, status: 'Reversing straight along the curb', done: false }
      }
      if (!stopped) return { gear: 'R', accelerator: 0, brake: 1, steer: 0, status: 'Stopping within 50 cm of curb', done: false }
      return { gear: 'P', accelerator: 0, brake: 1, steer: 0, status: 'Pulled over & parked in P', done: true }
    }
  }

  return { gear: 'P', accelerator: 0, brake: 1, steer: 0, status: 'Demo complete', done: true }
}

export function getDemoContextFromSim(roadGrade: number, trafficSide: TrafficSide, difficulty: Difficulty, creep: CreepSetting): DemoContext {
  return {
    trafficSide,
    difficulty,
    profile: getActiveVehicleProfile(),
    creep,
    roadGrade,
  }
}

export function isDrillDemoSupported(drill: DrivingDrill): boolean {
  return drill.id !== 'free-drive'
}
