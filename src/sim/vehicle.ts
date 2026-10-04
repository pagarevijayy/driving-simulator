// Vehicle profile affects the simulation, not just the visuals (per §3).
// Dimensions in metres. RHD Tata Altroz Creative S by default.

export interface VehicleProfile {
  id: string
  name: string
  length: number     // m, along vehicle forward axis
  width: number      // m, lateral
  height: number     // m
  wheelbase: number  // m, front axle to rear axle
  frontTrack: number // m, wheel spacing front
  rearTrack: number  // m, wheel spacing rear
  wheelRadius: number // m
  wheelWidth: number  // m
  mass: number       // kg
  maxSpeedKmh: number
  maxReverseKmh: number
  maxSteeringAngleDeg: number
  steeringWheelRatio: number // steering-wheel rotation / road-wheel rotation
  color: string      // primary body colour
  accentColor: string
}

/** Tata Altroz Creative S — RHD sub-4m hatchback. */
export const TATA_ALTROZ: VehicleProfile = {
  id: 'altroz-creative-s',
  name: 'Tata Altroz Creative S (RHD)',
  length: 3.993,
  width: 1.74,
  height: 1.553,
  wheelbase: 2.45,
  frontTrack: 1.50,
  rearTrack: 1.50,
  wheelRadius: 0.30,
  wheelWidth: 0.22,
  mass: 1045,
  maxSpeedKmh: 140,
  maxReverseKmh: 25,
  maxSteeringAngleDeg: 35,
  steeringWheelRatio: 10,
  color: '#e8452f',
  accentColor: '#1a2028',
}

// Kept for backward compat / fallback.
export const INDIAN_HATCHBACK: VehicleProfile = TATA_ALTROZ

export type Gear = 'P' | 'R' | 'N' | 'D'

export interface VehicleState {
  x: number
  y: number
  z: number
  heading: number
  velocity: number
  steeringAngle: number
  steeringTarget: number
  wheelSpin: number
  gear: Gear
  brakeApplied: boolean
  reverseApplied: boolean
  accelerator: number
}

export function createInitialVehicleState(): VehicleState {
  return {
    x: 0, y: 0, z: 0, heading: 0, velocity: 0,
    steeringAngle: 0, steeringTarget: 0, wheelSpin: 0,
    gear: 'P', brakeApplied: false, reverseApplied: false, accelerator: 0,
  }
}
