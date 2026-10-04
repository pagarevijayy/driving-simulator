// Drill interface — defined early so Phase 2+ drills drop in cleanly.

import type { VehicleState } from '../sim/vehicle'

export interface CoachingInstruction {
  what: string
  why?: string
  when?: 'now' | 'soon' | 'later'
  // Machine-readable key for i18n. When present, the UI looks up the
  // translated string; otherwise it uses `what` verbatim.
  key?: string
  params?: Record<string, string | number>
}

export interface DrillMetrics {
  timeSeconds: number
  collisions: number
  corrections: number
  forwardMoves: number
  reverseMoves: number
  minCurbDistanceM: number
  finalPosition: { x: number; z: number }
  finalAngleDeg: number
  distanceFromTargetM: number
}

export interface DrivingResult {
  completed: boolean
  passed: boolean
  message: string
  metrics: DrillMetrics
}

export interface DrivingDrill {
  id: string
  name: string
  description: string
  category: 'parking' | 'manoeuvre'
  icon: string
  difficulty: 'easy' | 'medium' | 'hard'
  setup(): void
  reset(): void
  update(state: VehicleState, delta: number): void
  getCoaching(state: VehicleState): CoachingInstruction | null
  evaluate(state: VehicleState): DrivingResult
  // Optional: provide a target trajectory for practice-mode overlay.
  getTargetTrajectory?(): { x: number; z: number }[]
  // Optional: reference points for coaching.
  getReferencePoints?(): {
    x: number
    z: number
    label: string
    trigger?: (state: VehicleState) => boolean
    instruction?: string
  }[]
}
