// Vehicle dynamics. Pure function: takes state + input, returns new state.
// Kinematics use this sim's convention: +heading is LEFT. Steering input is
// signed with +1 = LEFT and -1 = RIGHT.

import type { VehicleProfile, VehicleState, Gear } from './vehicle'

export const STEERING_CONFIG = {
  maxRateRadPerSecond: 0.78,
  returnRateRadPerSecond: 0.93,
  responseCurve: 1.12,
} as const

const MAX_ACCEL = 4.5                // m/s^2 (realistic smooth urban accel)
const MAX_BRAKE_DECEL = 9.0          // m/s^2
const MAX_REVERSE_ACCEL = 2.6        // m/s^2
const ROLL_RESISTANCE = 0.4          // m/s^2
const ENGINE_BRAKE = 1.8             // m/s^2
const CREEP_ACCEL = 0.55             // m/s^2 (less than 0.08*g so hill rollback works)

export interface DriveInput {
  accelerator: number   // 0..1
  brake: number         // 0..1
  steer: number         // -1..1, +1 = left (pressing A), -1 = right (pressing D)
  gear: Gear
  creepSpeedMps?: number
}

export function stepVehicle(
  state: VehicleState,
  input: DriveInput,
  profile: VehicleProfile,
  dt: number,
  roadGrade = 0,
): VehicleState {
  if (dt <= 0) return state

  // --- Steering interpolation toward target ---
  const maxSteer = (profile.maxSteeringAngleDeg * Math.PI) / 180
  const steerInput = clamp(input.steer, -1, 1)
  const shapedInput = Math.sign(steerInput) * Math.pow(Math.abs(steerInput), STEERING_CONFIG.responseCurve)
  const steerTarget = shapedInput * maxSteer
  const steerDelta = steerTarget - state.steeringAngle
  const returningToCenter = Math.abs(steerTarget) < 1e-4 && Math.abs(state.steeringAngle) > 1e-4
  const steerRate = returningToCenter
    ? STEERING_CONFIG.returnRateRadPerSecond
    : STEERING_CONFIG.maxRateRadPerSecond
  const steerMaxStep = steerRate * dt
  const steeringAngle =
    Math.abs(steerDelta) <= steerMaxStep
      ? steerTarget
      : state.steeringAngle + Math.sign(steerDelta) * steerMaxStep

  // --- Longitudinal dynamics ---
  const maxForward = profile.maxSpeedKmh / 3.6
  const maxReverse = profile.maxReverseKmh / 3.6
  const creepMps = input.creepSpeedMps ?? 0

  let velocity = state.velocity
  let brakeApplied = false

  const allowForward = input.gear === 'D'
  const allowReverse = input.gear === 'R'
  const parked = input.gear === 'P'

  if (input.brake > 0 && !parked) {
    brakeApplied = true
    if (velocity > 0) {
      velocity = Math.max(0, velocity - input.brake * MAX_BRAKE_DECEL * dt)
    } else if (velocity < 0) {
      velocity = Math.min(0, velocity + input.brake * MAX_BRAKE_DECEL * dt)
    }
  }

  if (!brakeApplied && !parked && roadGrade !== 0) {
    velocity -= roadGrade * 9.81 * dt
  }

  if (allowForward && !brakeApplied) {
    if (input.accelerator > 0) {
      velocity += input.accelerator * MAX_ACCEL * dt
    } else if (creepMps > 0 && velocity < creepMps && roadGrade === 0) {
      velocity = Math.min(creepMps, velocity + CREEP_ACCEL * dt)
    }
    if (velocity > maxForward) velocity = maxForward
  }
  if (allowReverse && !brakeApplied) {
    if (input.accelerator > 0) {
      velocity -= input.accelerator * MAX_REVERSE_ACCEL * dt
    } else if (creepMps > 0 && velocity > -creepMps && roadGrade === 0) {
      velocity = Math.max(-creepMps, velocity - CREEP_ACCEL * dt)
    }
    if (velocity < -maxReverse) velocity = -maxReverse
  }
  if (parked) velocity = 0
  if ((allowForward || allowReverse) && !brakeApplied && velocity !== 0) {
    const wantsForward = allowForward && (input.accelerator > 0 || (creepMps > 0 && velocity <= creepMps + 0.02 && roadGrade === 0))
    const wantsReverse = allowReverse && (input.accelerator > 0 || (creepMps > 0 && velocity >= -creepMps - 0.02 && roadGrade === 0))
    const wantsMotion =
      (allowForward && velocity > 0 && wantsForward) ||
      (allowReverse && velocity < 0 && wantsReverse)
    if (!wantsMotion) {
      const coastDeceleration = roadGrade === 0 ? ENGINE_BRAKE : ROLL_RESISTANCE
      velocity = applyRolling(velocity, coastDeceleration, dt)
    }
  }

  // --- Kinematics (bicycle model) ---
  const wheelbase = profile.wheelbase
  let x = state.x
  let z = state.z
  let heading = state.heading
  let wheelSpin = state.wheelSpin

  if (Math.abs(velocity) > 1e-4 && Math.abs(steeringAngle) > 1e-4) {
    const turnRadius = wheelbase / Math.tan(steeringAngle)
    const yawRate = velocity / turnRadius
    heading += yawRate * dt
    x += -Math.sin(heading) * velocity * dt
    z += -Math.cos(heading) * velocity * dt
  } else if (Math.abs(velocity) > 1e-4) {
    x += -Math.sin(heading) * velocity * dt
    z += -Math.cos(heading) * velocity * dt
  }

  wheelSpin += (velocity / profile.wheelRadius) * dt

  return {
    x,
    y: state.y,
    z,
    heading,
    velocity,
    steeringAngle,
    steeringTarget: steerTarget,
    wheelSpin,
    gear: input.gear,
    brakeApplied,
    reverseApplied: input.gear === 'R',
    accelerator: input.accelerator,
  }
}

function applyRolling(v: number, decel: number, dt: number): number {
  if (v > 0) return Math.max(0, v - decel * dt)
  if (v < 0) return Math.min(0, v + decel * dt)
  return v
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

/**
 * Convert a desired steering wheel turn count (e.g. 0.2 turns = 72 deg)
 * into the normalized input (-1..1) required after responseCurve shaping.
 */
export function steeringInputForTurns(turns: number, profile: VehicleProfile): number {
  const maxWheelDeg = profile.maxSteeringAngleDeg * profile.steeringWheelRatio
  if (maxWheelDeg <= 0) return 0
  const fraction = clamp((turns * 360) / maxWheelDeg, -1, 1)
  if (Math.abs(fraction) < 1e-4) return 0
  return Math.sign(fraction) * Math.pow(Math.abs(fraction), 1 / STEERING_CONFIG.responseCurve)
}

/** Convert current road-wheel angle in degrees to steering-wheel turns. */
export function steeringTurnsFromDeg(steeringDeg: number, profile: VehicleProfile): number {
  return (steeringDeg * profile.steeringWheelRatio) / 360
}

export interface KeyboardSteerState {
  steer: number
  holdSec: number
  dir: -1 | 0 | 1
}

/**
 * Progressive, speed-aware keyboard steering shaper.
 * Gives fine micro-adjustments on short taps and at slow parking speeds while
 * still reaching full steering lock smoothly when held.
 */
export function stepKeyboardSteer(
  prev: KeyboardSteerState,
  rawDir: -1 | 0 | 1,
  speedMps: number,
  precision: boolean,
  dt: number,
): KeyboardSteerState {
  if (dt <= 0) return prev
  const absSpeed = Math.abs(speedMps)
  const slowBlend = clamp((6.0 - absSpeed) / 3.8, 0, 1)

  if (rawDir === 0) {
    const returnRate = 1.25 + (1 - slowBlend) * 0.9
    const maxStep = returnRate * dt
    const nextSteer = Math.abs(prev.steer) <= maxStep ? 0 : prev.steer - Math.sign(prev.steer) * maxStep
    return { steer: nextSteer, holdSec: 0, dir: 0 }
  }

  const holdSec = rawDir === prev.dir ? prev.holdSec + dt : dt
  let rate: number
  let maxCap = 1

  if (precision) {
    rate = 0.35
    maxCap = 0.35
  } else {
    const slowRate =
      holdSec < 0.25
        ? 0.55
        : holdSec < 0.65
          ? 0.55 + ((holdSec - 0.25) / 0.4) * 0.55
          : 1.35
    const cruiseRate = holdSec < 0.18 ? 0.78 : 1.55
    rate = cruiseRate + (slowRate - cruiseRate) * slowBlend
  }

  // Counter-steering back across zero should feel crisp rather than sluggish.
  if (prev.steer !== 0 && Math.sign(prev.steer) !== rawDir) {
    rate = Math.max(rate, 1.55)
  }

  const target = rawDir * maxCap
  const delta = target - prev.steer
  const maxStep = rate * dt
  const nextSteer = Math.abs(delta) <= maxStep ? target : prev.steer + Math.sign(delta) * maxStep
  return { steer: nextSteer, holdSec, dir: rawDir }
}
