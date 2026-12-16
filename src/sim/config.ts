// Traffic configuration & learner aids. India-first (RHD, left-side traffic)
// by default, with full support for LHD/right-side traffic as well.

export type TrafficSide = 'LEFT' | 'RIGHT'
export type SteeringSide = 'RIGHT' | 'LEFT'
export type UnitSystem = 'METRIC' | 'IMPERIAL'
export type Difficulty = 'NORMAL' | 'HARD' | 'HELL'
export type CreepSetting = 'OFF' | 'SLOW' | 'NORMAL' | 'FAST'

export interface AidsConfig {
  guideLines: boolean
  coachCalls: boolean
  reverseCamera: boolean
  parkingSensor: boolean
  topMinimap: boolean
  steeringPresets: boolean
}

export interface TrafficConfiguration {
  trafficSide: TrafficSide
  steeringSide: SteeringSide
  units: UnitSystem
  difficulty: Difficulty
}

/** India first-market defaults. */
export const INDIA_CONFIG: TrafficConfiguration = {
  trafficSide: 'LEFT',
  steeringSide: 'RIGHT',
  units: 'METRIC',
  difficulty: 'NORMAL',
}

export const RIGHT_TRAFFIC_CONFIG: TrafficConfiguration = {
  trafficSide: 'RIGHT',
  steeringSide: 'LEFT',
  units: 'METRIC',
  difficulty: 'NORMAL',
}

export const DEFAULT_AIDS: AidsConfig = {
  guideLines: true,
  coachCalls: true,
  reverseCamera: true,
  parkingSensor: true,
  topMinimap: true,
  steeringPresets: true,
}

export const CREEP_SPEED_MPS: Record<CreepSetting, number> = {
  OFF: 0,
  SLOW: 0.32,
  NORMAL: 0.5, // ~1.8 km/h (1.1 mph) matching real auto-transmission creep
  FAST: 0.78,
}

export const kmhToMs = (kmh: number): number => kmh / 3.6
export const msToKmh = (ms: number): number => ms * 3.6
export const msToMph = (ms: number): number => ms * 2.236936
export const formatSpeed = (kmh: number, units: UnitSystem): { value: string; unit: string } =>
  units === 'IMPERIAL'
    ? { value: (kmh * 0.621371).toFixed(1), unit: 'mph' }
    : { value: kmh.toFixed(1), unit: 'km/h' }
