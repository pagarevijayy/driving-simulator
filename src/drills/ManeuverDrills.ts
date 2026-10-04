import type { DrivingDrill, DrivingResult, DrillMetrics } from './DrivingDrill'
import { INDIA_CONFIG } from '../sim/config'
import { carCorners, type Obstacle } from '../sim/obstacles'
import { resetSim, sim, type ReferencePoint, type TargetArea } from '../sim/store'
import { INDIAN_HATCHBACK, type Gear, type VehicleState } from '../sim/vehicle'
import { CURB_CENTER_X, CURB_WIDTH, ROAD_LENGTH } from '../sim/road'

interface Scenario {
  id: string
  name: string
  description: string
  icon: string
  difficulty: 'easy' | 'medium' | 'hard'
  start: { x: number; z: number; heading: number; gear: Gear }
  target: TargetArea
  obstacles: Obstacle[]
  references: Omit<ReferencePoint, 'trigger'>[]
  control?: { x: number; z: number }
  roadGrade?: number
  gradeOrigin?: { z: number; y: number }
}

const curbObstacles: Obstacle[] = [
  { id: 'practice-curb-right', kind: 'curb', x: CURB_CENTER_X, zMin: -ROAD_LENGTH / 2, zMax: ROAD_LENGTH / 2, width: CURB_WIDTH },
  { id: 'practice-curb-left', kind: 'curb', x: -CURB_CENTER_X, zMin: -ROAD_LENGTH / 2, zMax: ROAD_LENGTH / 2, width: CURB_WIDTH },
]

const scenarios: Scenario[] = [
  {
    id: 'reverse-bay-parking', name: 'Reverse Bay Parking', icon: '↙', difficulty: 'medium',
    description: 'Reverse into a marked 90-degree bay, using the rear axle pivot to straighten inside the lines.',
    start: { x: -1.8, z: -4, heading: 0, gear: 'R' },
    target: { x: 0, z: 2, width: 2.8, length: 5.4, yaw: 0, kind: 'parking' },
    obstacles: [
      { id: 'reverse-bay-left', kind: 'wall', x: -1.65, z: 2, hx: 0.08, hz: 2.8, yaw: 0 },
      { id: 'reverse-bay-right', kind: 'wall', x: 1.65, z: 2, hx: 0.08, hz: 2.8, yaw: 0 },
    ],
    references: [
      { x: -1.8, z: -1, label: 'Set-up point', instruction: 'Pause level with the near bay line, then reverse slowly.' },
      { x: -0.7, z: 0.5, label: 'Rear axle pivot', instruction: 'Watch the rear axle: it follows a tighter arc than the front.' },
      { x: 0, z: 2.5, label: 'Straighten point', instruction: 'Counter-steer as the rear axle reaches the bay centre.' },
    ],
    control: { x: -1.6, z: 1.2 },
  },
  {
    id: 'forward-bay-parking', name: 'Forward Bay Parking', icon: '↘', difficulty: 'easy',
    description: 'Approach a 90-degree bay, turn in at low speed, and finish straight within the markings.',
    start: { x: -3.4, z: 6, heading: 0, gear: 'D' },
    target: { x: 0, z: -1, width: 3, length: 5.5, yaw: 0, kind: 'parking' },
    obstacles: [
      { id: 'forward-bay-left', kind: 'wall', x: -1.65, z: -1, hx: 0.08, hz: 2.85, yaw: 0 },
      { id: 'forward-bay-right', kind: 'wall', x: 1.65, z: -1, hx: 0.08, hz: 2.85, yaw: 0 },
    ],
    references: [
      { x: -3.4, z: 3, label: 'Approach point', instruction: 'Approach slowly and begin the turn before the bay mouth.' },
      { x: -1.5, z: 0, label: 'Front corner', instruction: 'Keep the front corner clear of the far line.' },
      { x: 0, z: -1, label: 'Straighten point', instruction: 'Straighten the front wheels before the rear crosses the line.' },
    ],
    control: { x: -2.7, z: -1 },
  },
  {
    id: 'angled-parking', name: 'Angled Parking', icon: '◩', difficulty: 'easy',
    description: 'Enter a diagonal bay smoothly and finish centred, stopped, and aligned with the bay.',
    start: { x: -4, z: 4, heading: 0, gear: 'D' },
    target: { x: 0.4, z: -1, width: 3, length: 5.5, yaw: -Math.PI / 6, kind: 'parking' },
    obstacles: [],
    references: [
      { x: -3.5, z: 2, label: 'Entry point', instruction: 'Start the turn when the near bay line reaches your front axle.' },
      { x: -0.7, z: 0, label: 'Bay centreline', instruction: 'Follow the bay angle, then unwind the steering.' },
    ],
    control: { x: -2.8, z: -1 },
  },
  {
    id: 'reverse-s', name: 'Reverse S', icon: 'S', difficulty: 'hard',
    description: 'Reverse through a narrow S-shaped lane without touching either boundary.',
    start: { x: -2.1, z: 7, heading: 0, gear: 'R' },
    target: { x: 1.5, z: -7, width: 2.5, length: 5, yaw: 0, kind: 'finish' },
    obstacles: [
      { id: 's-wall-a', kind: 'wall', x: -3.1, z: 1, hx: 0.1, hz: 5.5, yaw: 0.15 },
      { id: 's-wall-b', kind: 'wall', x: 0.1, z: 0.4, hx: 0.1, hz: 5.5, yaw: 0.15 },
      { id: 's-wall-c', kind: 'wall', x: 3, z: -4.5, hx: 0.1, hz: 4.7, yaw: -0.15 },
    ],
    references: [
      { x: -2.1, z: 3, label: 'First turn', instruction: 'Use small steering inputs and watch the rear axle clear the first wall.' },
      { x: -0.5, z: -1, label: 'Change of arc', instruction: 'Unwind, then steer the opposite way as the rear passes the midpoint.' },
      { x: 1.4, z: -5, label: 'Exit line', instruction: 'Straighten before the front enters the exit corridor.' },
    ],
    control: { x: -0.2, z: 0 },
  },
  {
    id: 'three-point-turn', name: 'Three-Point Turn', icon: '⤺', difficulty: 'medium',
    description: 'Turn the car around in a confined road using a forward move and reverse correction.',
    start: { x: -1, z: 2, heading: 0, gear: 'D' },
    target: { x: 1, z: -1, width: 5.2, length: 5.5, yaw: Math.PI, kind: 'finish' },
    obstacles: [
      { id: 'turn-road-left', kind: 'wall', x: -4.5, z: 0, hx: 0.15, hz: 10, yaw: 0 },
      { id: 'turn-road-right', kind: 'wall', x: 4.5, z: 0, hx: 0.15, hz: 10, yaw: 0 },
    ],
    references: [
      { x: -2.5, z: -1, label: 'Full-lock point', instruction: 'Turn toward the road edge until the front is clear, then stop.' },
      { x: 1.5, z: 1, label: 'Reverse pivot', instruction: 'Reverse on opposite lock; pivot around the rear axle.' },
      { x: 1, z: -1, label: 'Finish heading', instruction: 'Select Drive and straighten into the new direction.' },
    ],
    control: { x: 3, z: 2 },
  },
  {
    id: 'u-turn', name: 'U-Turn', icon: '↶', difficulty: 'medium',
    description: 'Complete a controlled U-turn inside the marked turning area without crossing its boundaries.',
    start: { x: -2.2, z: 4, heading: 0, gear: 'D' },
    target: { x: 1.8, z: 0, width: 6.2, length: 6.2, yaw: Math.PI, kind: 'finish' },
    obstacles: [
      { id: 'uturn-left', kind: 'wall', x: -5.2, z: 0, hx: 0.15, hz: 9, yaw: 0 },
      { id: 'uturn-right', kind: 'wall', x: 5.2, z: 0, hx: 0.15, hz: 9, yaw: 0 },
    ],
    references: [
      { x: 0, z: 2, label: 'Turn-in point', instruction: 'Begin the turn at low speed and keep the front clear of the edge.' },
      { x: 3, z: 0, label: 'Rear axle pivot', instruction: 'The rear axle tracks inside the front; leave room for the rear corner.' },
      { x: 1.8, z: -2, label: 'Exit alignment', instruction: 'Unwind the steering as the car reaches the return lane.' },
    ],
    control: { x: 3.5, z: 2 },
  },
  {
    id: 'hill-start', name: 'Hill Start', icon: '↗', difficulty: 'medium',
    description: 'Hold the car, select Drive, and pull away smoothly inside the hill-start lane.',
    start: { x: 0, z: 5, heading: 0, gear: 'P' },
    target: { x: 0, z: -3, width: 3.2, length: 5.5, yaw: 0, kind: 'finish' },
    roadGrade: 0.08,
    gradeOrigin: { z: 1, y: 1.06 },
    obstacles: [
      { id: 'hill-left', kind: 'wall', x: -1.8, z: 0, hx: 0.1, hz: 9, yaw: 0 },
      { id: 'hill-right', kind: 'wall', x: 1.8, z: 0, hx: 0.1, hz: 9, yaw: 0 },
    ],
    references: [
      { x: 0, z: 5, label: 'Hold point', instruction: 'Keep the brake held while selecting Drive.' },
      { x: 0, z: 1, label: 'Moving off', instruction: 'Release the brake as you apply gentle accelerator.' },
      { x: 0, z: -3, label: 'Stable finish', instruction: 'Stop within the lane and settle the vehicle.' },
    ],
  },
  {
    id: 'pull-over-reverse', name: 'Pull Over / Reverse', icon: '⇄', difficulty: 'easy',
    description: 'Pull in close to the curb, stop straight, then reverse along the curb while maintaining clearance.',
    start: { x: 0, z: 4, heading: 0, gear: 'D' },
    target: { x: 2.35, z: -3, width: 2.3, length: 5.5, yaw: 0, kind: 'pull-over' },
    obstacles: curbObstacles,
    references: [
      { x: 0.8, z: 1, label: 'Signal and position', instruction: 'Move toward the curb gradually; leave a safe gap.' },
      { x: 2.35, z: -1, label: 'Curb check', instruction: 'Use the live curb-distance reading to settle 30–50 cm from the curb.' },
      { x: 2.35, z: -3, label: 'Reverse line', instruction: 'Reverse slowly and keep the vehicle parallel to the curb.' },
    ],
    control: { x: 1.5, z: -2 },
  },
]

function makeTrajectory(start: Scenario['start'], target: TargetArea, control?: Scenario['control']) {
  const controlPoint = control ?? { x: (start.x + target.x) / 2, z: (start.z + target.z) / 2 }
  return Array.from({ length: 25 }, (_, index) => {
    const t = index / 24
    const inverse = 1 - t
    return {
      x: inverse * inverse * start.x + 2 * inverse * t * controlPoint.x + t * t * target.x,
      z: inverse * inverse * start.z + 2 * inverse * t * controlPoint.z + t * t * target.z,
    }
  })
}

function makeReferences(points: Scenario['references']): ReferencePoint[] {
  return points.map((point) => ({
    ...point,
    trigger: (state) => Math.hypot(state.x - point.x, state.z - point.z) < 0.65,
  }))
}

function angleDifference(a: number, b: number): number {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b))
}

export function scoreTargetArea(state: VehicleState, target: TargetArea): DrivingResult {
  const corners = carCorners(
    state.x,
    state.z,
    state.heading,
    INDIAN_HATCHBACK.length,
    INDIAN_HATCHBACK.width,
  )
  const c = Math.cos(target.yaw)
  const s = Math.sin(target.yaw)
  const margin = 0.04
  const inside = corners.every((point) => {
    const dx = point.x - target.x
    const dz = point.z - target.z
    const localX = dx * c - dz * s
    const localZ = dx * s + dz * c
    return Math.abs(localX) <= target.width / 2 - margin && Math.abs(localZ) <= target.length / 2 - margin
  })
  const angleLimit = target.kind === 'pull-over' ? 8 : 10
  const angleDeg = Math.abs(angleDifference(state.heading, target.yaw)) * 180 / Math.PI
  const stopped = Math.abs(state.velocity) < 0.12
  const curbOkay = target.kind !== 'pull-over' || (sim.curbDist <= 0.5 && sim.curbDist >= 0)
  const positioned = inside && angleDeg <= angleLimit && curbOkay
  const passed = positioned && stopped && sim.collisionCount === 0 && sim.correctionCount <= 2
  const minCurb = Math.min(sim.minCurbDist, sim.curbDist, 99)
  const metrics: DrillMetrics = {
    timeSeconds: sim.time,
    collisions: sim.collisionCount,
    corrections: sim.correctionCount,
    forwardMoves: sim.forwardMoves,
    reverseMoves: sim.reverseMoves,
    minCurbDistanceM: Number.isFinite(minCurb) ? minCurb : 99,
    finalPosition: { x: state.x, z: state.z },
    finalAngleDeg: angleDifference(state.heading, target.yaw) * 180 / Math.PI,
    distanceFromTargetM: Math.hypot(state.x - target.x, state.z - target.z),
  }
  const message = passed
    ? 'Manoeuvre complete. Clean finish.'
    : !stopped
      ? 'Stop the vehicle before submitting the manoeuvre.'
      : !inside
        ? 'The full vehicle footprint is not inside the marked area.'
        : angleDeg > angleLimit
          ? `Straighten the vehicle to within ${angleLimit} degrees.`
          : target.kind === 'pull-over' && !curbOkay
            ? 'Finish between 0 and 0.5 metres from the curb.'
            : sim.collisionCount > 0
              ? 'The manoeuvre has a contact recorded. Reset to make another attempt.'
              : 'Too many direction changes. Reset and try a cleaner approach.'
  return { completed: true, passed, message, metrics }
}

function createScenarioDrill(scenario: Scenario): DrivingDrill {
  const setup = () => resetSim(INDIA_CONFIG, {
    startPos: { x: scenario.start.x, z: scenario.start.z },
    heading: scenario.start.heading,
    gear: scenario.start.gear,
    obstacles: scenario.obstacles,
    drillId: scenario.id,
    targetArea: scenario.target,
    targetTrajectory: makeTrajectory(scenario.start, scenario.target, scenario.control),
    referencePoints: makeReferences(scenario.references),
    roadGrade: scenario.roadGrade,
    gradeOrigin: scenario.gradeOrigin,
  })
  return {
    id: scenario.id,
    name: scenario.name,
    description: scenario.description,
    category: scenario.id === 'reverse-s' || scenario.id.includes('turn') || scenario.id === 'hill-start'
      ? 'manoeuvre'
      : 'parking',
    icon: scenario.icon,
    difficulty: scenario.difficulty,
    setup,
    reset: setup,
    update: () => {},
    getCoaching(state) {
      if (Math.abs(state.velocity) > 2.3) {
        return { what: 'Slow down before making the next steering correction.', why: 'Low speed gives you time to track the rear axle and clear the boundaries.' }
      }
      const next = sim.referencePoints.find((point) => !point.trigger?.(state))
      if (next?.instruction) return { what: next.instruction, why: `Reference point: ${next.label}.`, when: 'now' }
      const delta = angleDifference(state.heading, scenario.target.yaw)
      if (Math.abs(delta) > 0.18) {
        return { what: 'Counter-steer gently to align with the marked finish area.', why: 'Compare the vehicle centreline with the target-area angle.' }
      }
      return { what: 'Settle the vehicle fully inside the marked area, then use Finish to check the result.', when: 'now' }
    },
    evaluate: (state) => scoreTargetArea(state, scenario.target),
    getTargetTrajectory: () => makeTrajectory(scenario.start, scenario.target, scenario.control),
    getReferencePoints: () => makeReferences(scenario.references),
  }
}

export const ManeuverDrills = scenarios.map(createScenarioDrill)