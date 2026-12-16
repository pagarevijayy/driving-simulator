// Free Drive — open-area practice with no objectives. Kept so Phase 1's
// "just drive around" experience still works after adding the drill system.

import type { DrivingDrill } from './DrivingDrill'
import { resetSim, sim, useUI } from '../sim/store'
import { freeDriveObstaclesAt } from '../sim/obstacles'
import { getRoadLayout } from '../sim/road'

function freeDriveStartX(): number {
  const layout = getRoadLayout(sim.roadLanes)
  const isLeft = useUI.getState().trafficSide === 'LEFT'
  return isLeft ? layout.laneCenters[0] : layout.laneCenters[layout.laneCenters.length - 1]
}

export const FreeDriveDrill: DrivingDrill = {
  id: 'free-drive',
  name: 'Free Drive',
  description:
    'Open-road practice with 1–6 lanes. Get comfortable with steering, mirrors, lane positioning, and speed control.',
  category: 'manoeuvre',
  icon: '🚗',
  difficulty: 'easy',
  setup: () => {
    resetSim(undefined, {
      startPos: { x: freeDriveStartX(), z: 0 },
      heading: 0,
      gear: 'D',
      obstacles: freeDriveObstaclesAt(0, sim.roadLanes),
      drillId: 'free-drive',
    })
  },
  reset: () => {
    resetSim(undefined, {
      startPos: { x: freeDriveStartX(), z: 0 },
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
      finalPosition: { x: freeDriveStartX(), z: 0 },
      finalAngleDeg: 0,
      distanceFromTargetM: 0,
    },
  }),
}
