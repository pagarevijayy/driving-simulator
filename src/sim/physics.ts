// Simple bicycle-model kinematics. Not physics-accurate, but geometrically
// correct: steering angle + speed produce an actual turning radius, and the
// car can make mistakes. This is intentional per §21 — the learner must be
// able to fail.

import type { VehicleProfile, VehicleState, Gear } from './vehicle'

const MAX_STEERING_RATE = 3.2        // rad/s, how fast the steering can move
const MAX_ACCEL = 6.5                // m/s^2, forward
const MAX_BRAKE_DECEL = 10.0         // m/s^2, braking (strong, for realism)
const MAX_REVERSE_ACCEL = 3.0        // m/s^2, reverse
const ROLL_RESISTANCE = 0.4          // m/s^2 natural decel when no input
const ENGINE_BRAKE = 2.0             // m/s^2 when coasting in gear

export interface DriveInput {
  accelerator: number   // 0..1
  brake: number         // 0..1
  reverse: number       // 0..1
  steer: number         // -1..1, +1 = left (matches steeringAngle sign)
  gear: Gear            // P/R/N/D
}

export function stepVehicle(
  state: VehicleState,
  input: DriveInput,
  profile: VehicleProfile,
  dt: number,
): VehicleState {
  if (dt <= 0) return state

  // --- Steering interpolation toward target ---
  const maxSteer = (profile.maxSteeringAngleDeg * Math.PI) / 180
  const steerTarget = clamp(input.steer, -1, 1) * maxSteer
  const steerDelta = steerTarget - state.steeringAngle
  const steerMaxStep = MAX_STEERING_RATE * dt
  const steeringAngle =
    Math.abs(steerDelta) <= steerMaxStep
      ? steerTarget
      : state.steeringAngle + Math.sign(steerDelta) * steerMaxStep

  // --- Longitudinal dynamics ---
  const maxForward = profile.maxSpeedKmh / 3.6
  const maxReverse = profile.maxReverseKmh / 3.6

  let velocity = state.velocity
  let brakeApplied = false

  const allowForward = input.gear === 'D'
  const allowReverse = input.gear === 'R'
  const inNeutral = input.gear === 'N'
  const parked = input.gear === 'P'

  // Braking applies in any gear that has power (D or R).
  if (input.brake > 0 && !parked) {
    brakeApplied = true
    if (velocity > 0) {
      velocity = Math.max(0, velocity - input.brake * MAX_BRAKE_DECEL * dt)
    } else if (velocity < 0) {
      velocity = Math.min(0, velocity + input.brake * MAX_BRAKE_DECEL * dt)
    }
  }

  // Forward drive
  if (allowForward && !brakeApplied) {
    velocity += input.accelerator * MAX_ACCEL * dt
    if (velocity > maxForward) velocity = maxForward
  }
  // Reverse drive
  if (allowReverse && !brakeApplied) {
    velocity -= input.reverse * MAX_REVERSE_ACCEL * dt
    if (velocity < -maxReverse) velocity = -maxReverse
  }
  // Parked: locked.
  if (parked) {
    velocity = 0
  }
  // Neutral: no drive force, only rolling/engine resistance.
  if (inNeutral && !brakeApplied) {
    velocity = applyRolling(velocity, ROLL_RESISTANCE, dt)
  }
  // In D/R, if coasting (no accel, no brake, no reverse), apply engine brake.
  if ((allowForward || allowReverse) && !brakeApplied && velocity !== 0) {
    const wantsMotion =
      (allowForward && velocity > 0 && input.accelerator > 0) ||
      (allowReverse && velocity < 0 && input.reverse > 0)
    if (!wantsMotion) {
      velocity = applyRolling(velocity, ENGINE_BRAKE, dt)
    }
  }

  // --- Kinematics (bicycle model) ---
  const wheelbase = profile.wheelbase
  // Turning radius: R = wheelbase / tan(steer). Positive steer (left)
  // turns the car left.
  let x = state.x
  let z = state.z
  let heading = state.heading
  let wheelSpin = state.wheelSpin

  if (Math.abs(velocity) > 1e-4 && Math.abs(steeringAngle) > 1e-4) {
    const turnRadius = wheelbase / Math.tan(steeringAngle)
    const yawRate = velocity / turnRadius
    heading += yawRate * dt
    // Integrate position along heading. Positive heading (clockwise from +Y)
    // means forward vector rotates from -Z toward -X in three.js convention.
    // We define heading=0 as facing -Z; increasing heading rotates toward -X
    // (i.e. turn right in world view looking down +Y). Since positive steer
    // is "left" (counterclockwise around -Y when viewed from above... in
    // three.js with +Y up and -Z forward, positive steer turns the car
    // toward +X direction of motion — the standard "left" from the driver's
    // viewpoint seated on the right of an RHD car facing -Z).
    //
    // To keep signs clean: forward = (-sin(heading), -cos(heading)).
    // When heading increases, forward rotates toward -X — a LEFT turn.
    // So positive steeringAngle produces positive yawRate => LEFT turn. ✓
    x += -Math.sin(heading) * velocity * dt
    z += -Math.cos(heading) * velocity * dt
  } else if (Math.abs(velocity) > 1e-4) {
    // Straight line
    x += -Math.sin(heading) * velocity * dt
    z += -Math.cos(heading) * velocity * dt
  }

  // Front wheels rotate with velocity; rear wheels same rate (arcade simplification).
  const wheelRadius = 0.3
  wheelSpin = state.wheelSpin + (velocity / wheelRadius) * dt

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
    reverseApplied: velocity < -1e-4 && input.gear === 'R',
    accelerator: input.accelerator,
  }
}

function applyRolling(v: number, decel: number, dt: number): number {
  if (v > 0) return Math.max(0, v - decel * dt)
  if (v < 0) return Math.min(0, v + decel * dt)
  return v
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}
