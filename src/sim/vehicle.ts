// Vehicle profile affects the simulation, not just the visuals (per §3).
// Dimensions in metres. RHD hatchback default.

export interface VehicleProfile {
  id: string
  name: string
  length: number     // m, along vehicle forward axis
  width: number      // m, lateral
  height: number     // m
  wheelbase: number  // m, front axle to rear axle
  frontTrack: number // m, wheel spacing front
  rearTrack: number  // m, wheel spacing rear
  mass: number       // kg
  maxSpeedKmh: number
  maxReverseKmh: number
  maxSteeringAngleDeg: number
}

/** Generic Indian compact hatchback — approx dimensions from spec §3. */
export const INDIAN_HATCHBACK: VehicleProfile = {
  id: 'hatchback-india',
  name: 'Compact Hatchback (RHD)',
  length: 4.0,
  width: 1.7,
  height: 1.5,
  wheelbase: 2.5,
  frontTrack: 1.45,
  rearTrack: 1.45,
  mass: 1100,
  maxSpeedKmh: 80,
  maxReverseKmh: 25,
  maxSteeringAngleDeg: 38,
}

export type Gear = 'P' | 'R' | 'N' | 'D'

export interface VehicleState {
  // Position in world space (metres). y is up.
  x: number
  y: number
  z: number
  // Heading in radians. 0 = facing -Z (three.js convention).
  // Positive = clockwise when viewed from above (+Y up).
  heading: number
  // Linear velocity along vehicle forward axis, in m/s.
  // Negative when reversing.
  velocity: number
  // Current steering angle in radians (positive = left).
  steeringAngle: number
  // Target steering the input layer is asking for (radians).
  steeringTarget: number
  // Smoothed values used by the render loop.
  wheelSpin: number
  gear: Gear
  brakeApplied: boolean
  reverseApplied: boolean
  accelerator: number // 0..1
}

export function createInitialVehicleState(): VehicleState {
  return {
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    velocity: 0,
    steeringAngle: 0,
    steeringTarget: 0,
    wheelSpin: 0,
    gear: 'P',
    brakeApplied: false,
    reverseApplied: false,
    accelerator: 0,
  }
}
