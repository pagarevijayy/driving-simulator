// Traffic configuration is core to the simulator. India-first by default.
// Do NOT hard-code US/European assumptions anywhere else in the codebase.

export type TrafficSide = 'LEFT' | 'RIGHT'
export type SteeringSide = 'RIGHT' | 'LEFT'
export type UnitSystem = 'METRIC' | 'IMPERIAL'

export interface TrafficConfiguration {
  trafficSide: TrafficSide
  steeringSide: SteeringSide
  units: UnitSystem
}

/** India first-market defaults. */
export const INDIA_CONFIG: TrafficConfiguration = {
  trafficSide: 'LEFT',
  steeringSide: 'RIGHT',
  units: 'METRIC',
}

/** Convert km/h to m/s (metric only in Phase 1). */
export const kmhToMs = (kmh: number): number => kmh / 3.6
/** Convert m/s to km/h. */
export const msToKmh = (ms: number): number => ms * 3.6
