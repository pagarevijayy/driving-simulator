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

import type { DrivingDrill } from './DrivingDrill'
import type { Obstacle } from '../sim/obstacles'
import { INDIA_CONFIG } from '../sim/config'
import { resetSim, sim } from '../sim/store'
import { INDIAN_HATCHBACK } from '../sim/vehicle'
import { scoreTargetArea } from './ManeuverDrills'
import { CURB_CENTER_X, CURB_INNER_EDGE_X, CURB_WIDTH, LANE_WIDTH, ROAD_LENGTH } from '../sim/road'

// Layout constants (metres).
const PARKED_CAR_LENGTH = 4.0
const PARKED_CAR_WIDTH = 1.7
const PARKING_SPACE_LENGTH = 5.8   // roomy enough for the Altroz with clearance
const PARKING_SPACE_WIDTH = LANE_WIDTH - 0.4

// World positions.
const RIGHT_CURB_X = CURB_CENTER_X
const PARKED_X = RIGHT_CURB_X - CURB_WIDTH / 2 - PARKED_CAR_WIDTH / 2 - 0.2
const START_X = -1.4
const START_Z = -4.8
const SPACE_CENTER_Z = 2.1
const SPACE_MIN_Z = SPACE_CENTER_Z - PARKING_SPACE_LENGTH / 2
const SPACE_MAX_Z = SPACE_CENTER_Z + PARKING_SPACE_LENGTH / 2
const CAR_A_Z = SPACE_CENTER_Z + PARKING_SPACE_LENGTH / 2 + PARKED_CAR_LENGTH / 2
const CAR_B_Z = SPACE_CENTER_Z - PARKING_SPACE_LENGTH / 2 - PARKED_CAR_LENGTH / 2
const TARGET_AREA = {
  x: CURB_INNER_EDGE_X - PARKING_SPACE_WIDTH / 2,
  z: SPACE_CENTER_Z,
  width: PARKING_SPACE_WIDTH,
  length: PARKING_SPACE_LENGTH,
  yaw: 0,
  kind: 'parking' as const,
}

function trajectory() {
  const control = { x: PARKED_X - 0.5, z: SPACE_CENTER_Z - 2.3 }
  return Array.from({ length: 25 }, (_, index) => {
    const t = index / 24
    const inverse = 1 - t
    return {
      x: inverse * inverse * START_X + 2 * inverse * t * control.x + t * t * PARKED_X,
      z: inverse * inverse * START_Z + 2 * inverse * t * control.z + t * t * SPACE_CENTER_Z,
    }
  })
}

const REFERENCE_POINTS = [
  {
    x: START_X,
    z: START_Z + 1.5,
    label: 'Line up with the car ahead',
    trigger: (state: { x: number; z: number }) => Math.hypot(state.x - START_X, state.z - (START_Z + 1.5)) < 0.65,
    instruction: 'Pause when your rear axle is level with the other car’s rear bumper.',
  },
  {
    x: PARKED_X - 0.2,
    z: SPACE_CENTER_Z - 1.1,
    label: 'Rear-axle pivot',
    trigger: (state: { x: number; z: number }) => Math.hypot(state.x - (PARKED_X - 0.2), state.z - (SPACE_CENTER_Z - 1.1)) < 0.65,
    instruction: 'Turn toward the curb; the rear axle is the pivot, not the front bumper.',
  },
  {
    x: PARKED_X,
    z: SPACE_CENTER_Z,
    label: 'Straighten in the space',
    trigger: (state: { x: number; z: number }) => Math.hypot(state.x - PARKED_X, state.z - SPACE_CENTER_Z) < 0.65,
    instruction: 'Counter-steer to bring the front parallel before stopping.',
  },
]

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
      zMin: -ROAD_LENGTH / 2,
      zMax: ROAD_LENGTH / 2,
      width: CURB_WIDTH,
    },
    {
      id: 'left-curb',
      kind: 'curb',
      x: -RIGHT_CURB_X,
      zMin: -ROAD_LENGTH / 2,
      zMax: ROAD_LENGTH / 2,
      width: CURB_WIDTH,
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
    targetArea: TARGET_AREA,
    targetTrajectory: trajectory(),
    referencePoints: REFERENCE_POINTS,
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
    const speed = Math.abs(state.velocity)
    const nextReference = sim.referencePoints.find((point) => !point.trigger?.(state))
    if (nextReference?.instruction) {
      return { what: nextReference.instruction, why: nextReference.label, when: 'now' }
    }
    if (speed < 0.5 && sim.time > 1) {
      return { what: 'Select Reverse and ease back at walking pace.', why: 'Slow movement gives time to read the rear-axle pivot.' }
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
    return scoreTargetArea(state, TARGET_AREA)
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
  TARGET_AREA,
}

void INDIAN_HATCHBACK
