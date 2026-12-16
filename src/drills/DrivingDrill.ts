// Drill contract shared by all parking and road manoeuvre scenarios.

import type { VehicleState } from '../sim/vehicle'

export interface CoachingInstruction {
  what: string
  why?: string
  when?: 'now' | 'soon' | 'later'
  warning?: string
  key?: string
  params?: Record<string, string | number>
}

export interface DrillMetrics {
  timeSeconds: number
  collisions: number
  corrections: number
  forwardMoves: number
  reverseMoves: number
  gearShifts?: number
  minCurbDistanceM: number
  finalPosition: { x: number; z: number }
  finalAngleDeg: number
  distanceFromTargetM: number
  leftClearanceM?: number
  rightClearanceM?: number
  frontClearanceM?: number
  rearClearanceM?: number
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
  getSteps?(): string[]
  evaluate(state: VehicleState): DrivingResult
  getTargetTrajectory?(): { x: number; z: number }[]
  getReferencePoints?(): {
    x: number
    z: number
    label: string
    trigger?: (state: VehicleState) => boolean
    instruction?: string
  }[]
}
