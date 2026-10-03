// DrivingDrill interface — defined early so Phase 2 can drop in real drills
// without touching the vehicle engine (§19).

import type { VehicleState } from '../sim/vehicle'

export interface CoachingInstruction {
  what: string   // WHAT to do
  why?: string   // WHY (optional in Phase 1)
  when?: 'now' | 'soon' | 'later'
}

export interface DrillResult {
  completed: boolean
  message: string
}

export interface DrivingDrill {
  id: string
  name: string
  description: string
  setup(): void
  reset(): void
  update(state: VehicleState, delta: number): void
  getCoaching(state: VehicleState): CoachingInstruction | null
  evaluate(state: VehicleState): DrillResult
}

/** Placeholder drill for Phase 1 — free driving, no objectives. */
export const FreeDriveDrill: DrivingDrill = {
  id: 'free-drive',
  name: 'Free Drive',
  description:
    'Open-area practice. No manoeuvre yet — Phase 2 adds parallel parking and other drills.',
  setup: () => {},
  reset: () => {},
  update: () => {},
  getCoaching: () => null,
  evaluate: () => ({ completed: true, message: 'Free drive — no objective.' }),
}
