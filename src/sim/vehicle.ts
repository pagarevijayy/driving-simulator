// Vehicle profiles affect physics, collision bounds, cockpit eye point, and
// trajectory geometry. Supports Hatchback (Tata Altroz), Midsize Sedan, and SUV.

export interface VehicleProfile {
  id: string
  name: string
  shortName: string
  length: number     // m, along vehicle forward axis
  width: number      // m, lateral
  height: number     // m
  wheelbase: number  // m, front axle to rear axle
  frontOverhang: number
  rearOverhang: number
  frontTrack: number // m, wheel spacing front
  rearTrack: number  // m, wheel spacing rear
  trackWidth: number
  wheelRadius: number // m
  wheelWidth: number  // m
  mass: number       // kg
  maxSpeedKmh: number
  maxReverseKmh: number
  maxSteeringAngleDeg: number
  steeringWheelRatio: number // steering-wheel rotation / road-wheel rotation (15 => ~1.5 turns)
  turningRadius: number
  driverSeatPosition: { x: number; y: number; z: number }
  steeringWheelPosition: { x: number; y: number; z: number }
  color: string      // primary body colour
  accentColor: string
}

/** Tata Altroz Creative S — RHD sub-4m hatchback. */
export const TATA_ALTROZ: VehicleProfile = {
  id: 'hatchback',
  name: 'Tata Altroz Hatchback',
  shortName: 'Hatchback',
  length: 3.993,
  width: 1.74,
  height: 1.553,
  wheelbase: 2.45,
  frontOverhang: 0.78,
  rearOverhang: 0.763,
  frontTrack: 1.50,
  rearTrack: 1.50,
  trackWidth: 1.50,
  wheelRadius: 0.30,
  wheelWidth: 0.22,
  mass: 1045,
  maxSpeedKmh: 45,
  maxReverseKmh: 16,
  maxSteeringAngleDeg: 35,
  steeringWheelRatio: 15,
  turningRadius: 4.9,
  driverSeatPosition: { x: 0.36, y: 1.18, z: 0.28 },
  steeringWheelPosition: { x: 0.36, y: 1.02, z: -0.22 },
  color: '#2b6cb0',
  accentColor: '#1a2028',
}

/** Midsize Sedan — 4.50 m × 1.80 m · 2.70 m wheelbase (matches parkingpractice.com Sedan). */
export const MIDSIZE_SEDAN: VehicleProfile = {
  id: 'sedan',
  name: 'Midsize Sedan (4.50 m)',
  shortName: 'Sedan',
  length: 4.50,
  width: 1.80,
  height: 1.48,
  wheelbase: 2.70,
  frontOverhang: 0.90,
  rearOverhang: 0.90,
  frontTrack: 1.56,
  rearTrack: 1.56,
  trackWidth: 1.56,
  wheelRadius: 0.31,
  wheelWidth: 0.22,
  mass: 1320,
  maxSpeedKmh: 45,
  maxReverseKmh: 16,
  maxSteeringAngleDeg: 35,
  steeringWheelRatio: 15,
  turningRadius: 5.4,
  driverSeatPosition: { x: 0.38, y: 1.15, z: 0.26 },
  steeringWheelPosition: { x: 0.38, y: 0.99, z: -0.24 },
  color: '#2563eb',
  accentColor: '#171d26',
}

/** Compact / Midsize SUV — 4.75 m × 1.90 m · 2.85 m wheelbase (higher seating, wider turn). */
export const COMPACT_SUV: VehicleProfile = {
  id: 'suv',
  name: 'SUV (4.75 m)',
  shortName: 'SUV',
  length: 4.75,
  width: 1.90,
  height: 1.72,
  wheelbase: 2.85,
  frontOverhang: 0.95,
  rearOverhang: 0.95,
  frontTrack: 1.64,
  rearTrack: 1.64,
  trackWidth: 1.64,
  wheelRadius: 0.35,
  wheelWidth: 0.24,
  mass: 1680,
  maxSpeedKmh: 45,
  maxReverseKmh: 16,
  maxSteeringAngleDeg: 33,
  steeringWheelRatio: 15,
  turningRadius: 5.9,
  driverSeatPosition: { x: 0.40, y: 1.36, z: 0.24 },
  steeringWheelPosition: { x: 0.40, y: 1.16, z: -0.26 },
  color: '#0f766e',
  accentColor: '#161b22',
}

export const VEHICLE_PROFILES = {
  hatchback: TATA_ALTROZ,
  sedan: MIDSIZE_SEDAN,
  suv: COMPACT_SUV,
} as const

export type VehicleId = keyof typeof VEHICLE_PROFILES
export const DEFAULT_VEHICLE_ID: VehicleId = 'hatchback'

let activeVehicleId: VehicleId = DEFAULT_VEHICLE_ID

export function setActiveVehicleId(id: VehicleId): void {
  activeVehicleId = id
}

export function getActiveVehicleId(): VehicleId {
  return activeVehicleId
}

export function getVehicleProfile(id: VehicleId = activeVehicleId): VehicleProfile {
  return VEHICLE_PROFILES[id] ?? TATA_ALTROZ
}

export function getActiveVehicleProfile(): VehicleProfile {
  return VEHICLE_PROFILES[activeVehicleId] ?? TATA_ALTROZ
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
