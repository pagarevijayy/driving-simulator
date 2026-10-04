// Parallel parking drill — the flagship Phase 2 manoeuvre.
//
// Layout (top-down, +Z is "behind" the car in three.js convention):
//
//   +Z (back)
//   ┌──────────────────────────────┐
//   │  [car A]  [space]  [car B]   │  ← parked cars along right curb
//   │         ← learner's start     │
//   │      [learner's target]       │
//   └──────────────────────────────┘
//   -Z (front of learner)
//
// Learner starts parked alongside a gap between two parked cars, then
// reverses into the gap.

import type { DrivingDrill, DrillMetrics } from './DrivingDrill'
import type { Obstacle } from '../sim/obstacles'
import { INDIA_CONFIG } from '../sim/config'
import { resetSim, sim } from '../sim/store'
import { INDIAN_HATCHBACK } from '../sim/vehicle'

// Layout constants (metres).
const LANE_WIDTH = 3.5
const PARKED_CAR_LENGTH = 4.0
const PARKED_CAR_WIDTH = 1.7
const PARKING_SPACE_LENGTH = 5.8   // roomy enough for the Altroz with clearance
const PARKING_SPACE_WIDTH = LANE_WIDTH - 0.4

// World positions.
const RIGHT_CURB_X = 3.3
const PARKED_X = RIGHT_CURB_X - PARKED_CAR_WIDTH / 2 - 0.15  // ~1.8
const START_X = -1.0           // in the driving lane, left of parked cars
const START_Z = -4.4           // a bit forward of the space
const CAR_A_Z = 5.6            // ahead of the gap (positive = forward of learner)
const CAR_B_Z = -1.4           // behind the gap
const SPACE_CENTER_Z = 2.1     // midpoint of the gap
const SPACE_MIN_Z = SPACE_CENTER_Z - PARKING_SPACE_LENGTH / 2
const SPACE_MAX_Z = SPACE_CENTER_Z + PARKING_SPACE_LENGTH / 2

function makeObstacles(): Obstacle[] {
  return [
    {
      id: 'parked-a',
      kind: 'parkedCar',
      x: PARKED_X,
      z: CAR_A_Z,
      hx: PARKED_CAR_WIDTH / 2,
      hz: PARKED_CAR_LENGTH / 2,
      yaw: 0,
    },
    {
      id: 'parked-b',
      kind: 'parkedCar',
      x: PARKED_X,
      z: CAR_B_Z,
      hx: PARKED_CAR_WIDTH / 2,
      hz: PARKED_CAR_LENGTH / 2,
      yaw: 0,
    },
    {
      id: 'right-curb',
      kind: 'curb',
      x: RIGHT_CURB_X,
      zMin: -60,
      zMax: 60,
      width: 0.5,
    },
    {
      id: 'left-curb',
      kind: 'curb',
      x: -RIGHT_CURB_X,
      zMin: -60,
      zMax: 60,
      width: 0.5,
    },
  ]
}

function startPose() {
  return {
    startPos: { x: START_X, z: START_Z },
    heading: 0,
    gear: 'R' as const,
    obstacles: makeObstacles(),
    drillId: 'parallel-parking',
  }
}

export const ParallelParkingDrill: DrivingDrill = {
  id: 'parallel-parking',
  name: 'Parallel Parking',
  description:
    'Reverse the car into a parking space between two parked vehicles on the right curb. Keep clear of the curb, both parked cars, and stay within the marked bays.',
  category: 'parking',
  icon: '🅿️',
  difficulty: 'medium',
  setup: () => resetSim(INDIA_CONFIG, startPose()),
  reset: () => resetSim(INDIA_CONFIG, startPose()),
  update: () => {},
  getCoaching(state) {
    // Phase 3 will teach reference points. Phase 2 gives coarse guidance.
    const speed = Math.abs(state.velocity)
    if (speed < 0.5 && sim.time > 1) {
      return {
        what: 'Press 2 for Reverse, then hold S to move backward slowly.',
        why: 'You need to be in gear R before the car will reverse.',
        when: 'now',
      }
    }
    if (state.velocity < -0.3 && Math.abs(state.steeringAngle) < 0.1) {
      return {
        what: 'Turning the wheel right now will swing the rear into the space.',
        why: 'Rear-wheel steering: turn right to bring the back of the car toward the curb.',
        when: 'soon',
      }
    }
    return null
  },
  evaluate(state) {
    // Completion: car is within the parking space bounds, roughly aligned,
    // and stopped. Heading of 0 or π both count as parallel.
    const nearParallel =
      Math.abs(state.heading) < 0.15 ||
      Math.abs(state.heading - Math.PI) < 0.15 ||
      Math.abs(state.heading + Math.PI) < 0.15
    const inSpaceZ =
      state.z > SPACE_MIN_Z - 0.5 && state.z < SPACE_MAX_Z + 0.5
    const inSpaceX =
      Math.abs(state.x - PARKED_X) < PARKING_SPACE_WIDTH / 2
    const stopped = Math.abs(state.velocity) < 0.2
    const done = nearParallel && inSpaceZ && inSpaceX && stopped

    const minCurb = sim.minCurbDist === Infinity ? 99 : sim.minCurbDist
    const metrics: DrillMetrics = {
      timeSeconds: sim.time,
      collisions: sim.collisionCount,
      corrections: sim.correctionCount,
      forwardMoves: sim.forwardMoves,
      reverseMoves: sim.reverseMoves,
      minCurbDistanceM: Math.min(minCurb, 99),
      finalPosition: { x: state.x, z: state.z },
      finalAngleDeg: (state.heading * 180) / Math.PI,
      distanceFromTargetM: Math.hypot(
        state.x - PARKED_X,
        state.z - SPACE_CENTER_Z,
      ),
    }
    return {
      completed: done,
      passed: done && sim.collisionCount === 0 && sim.correctionCount <= 2,
      message: done
        ? 'Parked! Check your clearance.'
        : 'Not parked yet. Keep going.',
      metrics,
    }
  },
}

// Exported so the 3D scene can render the parking space markings.
export const ParallelParkingLayout = {
  PARKED_X,
  CAR_A_Z,
  CAR_B_Z,
  SPACE_CENTER_Z,
  SPACE_MIN_Z,
  SPACE_MAX_Z,
  PARKING_SPACE_LENGTH,
  PARKING_SPACE_WIDTH,
  RIGHT_CURB_X,
  START_X,
  START_Z,
}

void INDIAN_HATCHBACK
