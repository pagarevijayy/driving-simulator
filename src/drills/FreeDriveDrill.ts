// Free Drive — open-area practice with no objectives. Kept so Phase 1's
// "just drive around" experience still works after adding the drill system.

import type { DrivingDrill } from './DrivingDrill'
import { INDIA_CONFIG } from '../sim/config'
import { resetSim, sim } from '../sim/store'
import { freeDriveObstaclesAt } from '../sim/obstacles'
import { leftTrafficLaneCenter } from '../sim/road'

export const FreeDriveDrill: DrivingDrill = {
  id: 'free-drive',
  name: 'Free Drive',
  description:
    'Open-area practice. No objective — just get comfortable with the car, the road, and the controls.',
  category: 'manoeuvre',
  icon: '🚗',
  difficulty: 'easy',
  setup: () => {
    // Indian left-side traffic. Car starts at the left-lane centre.
    // Start in Drive so the learner can accelerate immediately.
    resetSim(INDIA_CONFIG, {
      startPos: { x: leftTrafficLaneCenter(sim.roadLanes), z: 0 },
      heading: 0,
      gear: 'D',
      obstacles: freeDriveObstaclesAt(0, sim.roadLanes),
      drillId: 'free-drive',
    })
  },
  reset: () => {
    resetSim(INDIA_CONFIG, {
      startPos: { x: leftTrafficLaneCenter(sim.roadLanes), z: 0 },
      heading: 0,
      gear: 'D',
      obstacles: freeDriveObstaclesAt(0, sim.roadLanes),
      drillId: 'free-drive',
    })
  },
  update: () => {},
  getCoaching: () => null,
  evaluate: () => ({
    completed: true,
    passed: true,
    message: 'Free drive — no objective.',
    metrics: {
      timeSeconds: 0,
      collisions: 0,
      corrections: 0,
      forwardMoves: 0,
      reverseMoves: 0,
      minCurbDistanceM: 0,
      finalPosition: { x: leftTrafficLaneCenter(sim.roadLanes), z: 0 },
      finalAngleDeg: 0,
      distanceFromTargetM: 0,
    },
  }),
}
