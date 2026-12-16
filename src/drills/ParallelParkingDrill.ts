// Parallel parking drill — adapts to TrafficSide (left-curb in RHD/India,
// right-curb in LHD) and Difficulty (Normal / Hard / Tight-Hell), with a
// monotonic 7-step instructor state machine and real visual mirror cues.

import type { DrivingDrill } from './DrivingDrill'
import type { Obstacle } from '../sim/obstacles'
import { resetSim, sim, useUI } from '../sim/store'
import { getActiveVehicleProfile } from '../sim/vehicle'
import { playStepAdvanceSound } from '../sim/audio'
import { scoreTargetArea } from './ManeuverDrills'
import { CURB_CENTER_X, CURB_WIDTH, ROAD_LENGTH } from '../sim/road'
import { computeDrillGuidancePath } from './guidancePath'

const PARKED_CAR_LENGTH = 4.25
const PARKED_CAR_WIDTH = 1.76
const SPACE_CENTER_Z = 0

function computeLayout() {
  const ui = useUI.getState()
  const profile = getActiveVehicleProfile()
  const curbSign = ui.trafficSide === 'LEFT' ? -1 : 1

  const lengthPad = ui.difficulty === 'HELL' ? 1.45 : ui.difficulty === 'HARD' ? 1.65 : 1.85
  const widthPad = ui.difficulty === 'HELL' ? 0.54 : ui.difficulty === 'HARD' ? 0.66 : 0.78

  const bayLength = Math.max(5.0, profile.length + lengthPad)
  const bayWidth = Math.max(2.15, profile.width + widthPad)

  const curbInnerX = curbSign * (CURB_CENTER_X - CURB_WIDTH / 2)
  const bayCenterX = curbInnerX - curbSign * (bayWidth / 2)
  const parkedCarX = curbInnerX - curbSign * (PARKED_CAR_WIDTH / 2 + 0.16)
  const laneStartX = -curbSign * 0.95
  const startZ = SPACE_CENTER_Z + bayLength / 2 + 3.8

  const rearCarZ = SPACE_CENTER_Z + bayLength / 2 + PARKED_CAR_LENGTH / 2
  const frontCarZ = SPACE_CENTER_Z - bayLength / 2 - PARKED_CAR_LENGTH / 2
  // Matches the exact pull-up stop point for the active vehicle's wheelbase.
  const alignStopZ = frontCarZ - (profile.id === 'hatchback' ? 0.6 : 0.45)

  return {
    curbSign,
    bayLength,
    bayWidth,
    bayCenterX,
    parkedCarX,
    laneStartX,
    startZ,
    rearCarZ,
    frontCarZ,
    alignStopZ,
    turnDirectionWord: curbSign < 0 ? 'Left' : 'Right',
    oppositeWord: curbSign < 0 ? 'Right' : 'Left',
    curbMirrorWord: curbSign < 0 ? 'left' : 'right',
    roadMirrorWord: curbSign < 0 ? 'right' : 'left',
  }
}

function makeSteps(layout: ReturnType<typeof computeLayout>): string[] {
  return [
    `Shift to D and follow the white path forward. Stop when your ${layout.curbMirrorWord} shoulder / B-pillar aligns with the yellow pin & stop bar.`,
    `Hold Brake, shift to R, and steer Full ${layout.turnDirectionWord} toward the curb.`,
    `Reverse slowly. Watch your ${layout.roadMirrorWord} mirror until the yellow corner pin comes into view (~35–45°).`,
    `Stop, Center the wheel, and reverse straight until your ${layout.roadMirrorWord} rear wheel nears the outer bay line.`,
    `Stop, steer Full ${layout.oppositeWord}, and reverse slowly to swing the front into the space.`,
    `Reverse until parallel with the curb, then Center the wheel and settle inside the bay.`,
    `Stop completely and shift to P (or click Finish / press Enter) to check your park.`,
  ]
}

function makeObstacles(layout: ReturnType<typeof computeLayout>): Obstacle[] {
  return [
    {
      id: 'parked-rear',
      kind: 'parkedCar',
      x: layout.parkedCarX,
      z: layout.rearCarZ,
      hx: PARKED_CAR_WIDTH / 2,
      hz: PARKED_CAR_LENGTH / 2,
      yaw: 0,
    },
    {
      id: 'parked-front',
      kind: 'parkedCar',
      x: layout.parkedCarX,
      z: layout.frontCarZ,
      hx: PARKED_CAR_WIDTH / 2,
      hz: PARKED_CAR_LENGTH / 2,
      yaw: 0,
    },
    {
      id: 'right-curb',
      kind: 'curb',
      x: CURB_CENTER_X,
      zMin: -ROAD_LENGTH / 2,
      zMax: ROAD_LENGTH / 2,
      width: CURB_WIDTH,
    },
    {
      id: 'left-curb',
      kind: 'curb',
      x: -CURB_CENTER_X,
      zMin: -ROAD_LENGTH / 2,
      zMax: ROAD_LENGTH / 2,
      width: CURB_WIDTH,
    },
  ]
}

function setupParallel() {
  const ui = useUI.getState()
  const profile = getActiveVehicleProfile()
  const layout = computeLayout()
  const obstacles = makeObstacles(layout)
  const guidance = computeDrillGuidancePath({
    drillId: 'parallel-parking',
    startPos: { x: layout.laneStartX, z: layout.startZ },
    heading: 0,
    obstacles,
    trafficSide: ui.trafficSide,
    difficulty: ui.difficulty,
    profile,
  })
  const stopPoint = guidance.phaseEnd[0] ?? { x: layout.laneStartX, z: layout.alignStopZ }

  const targetArea = {
    x: layout.bayCenterX,
    z: SPACE_CENTER_Z,
    width: layout.bayWidth,
    length: layout.bayLength,
    yaw: 0,
    kind: 'parking' as const,
  }
  // Visual reference pins along the maneuver
  const references = [
    {
      x: layout.parkedCarX - layout.curbSign * (PARKED_CAR_WIDTH / 2 + 0.35),
      z: stopPoint.z,
      label: 'Pull-up stop line',
      kind: 'stop' as const,
      cue: `Align your ${layout.curbMirrorWord} shoulder / B-pillar beside this yellow pin & ground bar`,
      alignmentBar: { x: stopPoint.x, z: stopPoint.z, yaw: 0, width: 2.3 },
    },
    {
      x: layout.bayCenterX,
      z: stopPoint.z,
      label: 'Shift to R & Full lock',
      pin: false,
    },
    {
      x: layout.bayCenterX - layout.curbSign * (layout.bayWidth / 2),
      z: SPACE_CENTER_Z + layout.bayLength / 2,
      label: 'Far outer bay corner',
      kind: 'mirror' as const,
      cue: `Mirror cue: Reverse until this yellow corner pin appears in your ${layout.roadMirrorWord} mirror`,
    },
    {
      x: layout.bayCenterX - layout.curbSign * (layout.bayWidth / 2),
      z: SPACE_CENTER_Z + 0.4,
      label: 'Outer bay line',
      pin: false,
    },
    {
      x: layout.bayCenterX,
      z: SPACE_CENTER_Z,
      label: 'Bay center',
      pin: false,
    },
    {
      x: layout.bayCenterX,
      z: SPACE_CENTER_Z,
      label: 'Parallel inside bay',
      pin: false,
    },
    {
      x: layout.bayCenterX,
      z: SPACE_CENTER_Z,
      label: 'Park & finish',
      pin: false,
    },
  ]

  resetSim(undefined, {
    startPos: { x: layout.laneStartX, z: layout.startZ },
    heading: 0,
    gear: 'P',
    brakeLatched: false,
    obstacles,
    drillId: 'parallel-parking',
    targetArea,
    targetTrajectory: guidance.trajectory,
    referencePoints: references,
  })
}

export const ParallelParkingDrill: DrivingDrill = {
  id: 'parallel-parking',
  name: 'Parallel Parking',
  description:
    'Pull alongside the front car, reverse at 45° into the curbside space, counter-steer to straighten, and park cleanly between both cars.',
  category: 'parking',
  icon: '🅿️',
  difficulty: 'medium',
  setup: setupParallel,
  reset: setupParallel,

  update(state) {
    const layout = computeLayout()
    const curbSign = layout.curbSign
    // Positive heading = turned LEFT. When reversing into a curb (-1 left, +1 right),
    // the nose swings away from the curb so (curbSign * state.heading) becomes positive.
    const reverseYawTowardCurbDeg = ((curbSign * state.heading) * 180) / Math.PI
    const steerTowardCurb = -curbSign * state.steeringAngle
    const lateralGapToParked = Math.abs(state.x - layout.parkedCarX) - PARKED_CAR_WIDTH / 2 - getActiveVehicleProfile().width / 2
    const stopped = Math.abs(state.velocity) < 0.08

    // Contextual safety warning
    sim.coachingWarning = null
    if (sim.stepIndex <= 2 && lateralGapToParked < 0.35 && state.z < layout.rearCarZ && state.z > layout.frontCarZ) {
      sim.coachingWarning = 'Too close to the bay line — give yourself slightly more room out in the lane.'
    } else if (sim.stepIndex === 1 && state.gear === 'R' && state.velocity < -0.15 && steerTowardCurb < 0.25) {
      sim.coachingWarning = `Turn Full ${layout.turnDirectionWord} before reversing so the rear swings into the bay.`
    }

    const advanceTo = (nextIdx: number) => {
      if (nextIdx > sim.stepIndex) {
        sim.stepIndex = nextIdx
        if (useUI.getState().soundEnabled && useUI.getState().mode === 'practice') {
          playStepAdvanceSound()
        }
      }
    }

    if (sim.stepIndex === 0 && state.z <= layout.alignStopZ + 0.6 && stopped) {
      advanceTo(1)
    } else if (sim.stepIndex === 1 && state.gear === 'R' && steerTowardCurb > 0.35) {
      advanceTo(2)
    } else if (sim.stepIndex === 2 && reverseYawTowardCurbDeg >= 30 && state.z > layout.alignStopZ + 0.4) {
      advanceTo(3)
    } else if (
      sim.stepIndex === 3 &&
      Math.abs(state.x - layout.bayCenterX) < layout.bayWidth * 0.65 &&
      state.z > SPACE_CENTER_Z - 1.2
    ) {
      advanceTo(4)
    } else if (sim.stepIndex === 4 && steerTowardCurb < -0.3) {
      advanceTo(5)
    } else if (
      sim.stepIndex === 5 &&
      Math.abs(state.x - layout.bayCenterX) < layout.bayWidth * 0.36 &&
      Math.abs(state.heading) < 0.14
    ) {
      advanceTo(6)
    }
  },

  getSteps() {
    return makeSteps(computeLayout())
  },

  getCoaching() {
    const layout = computeLayout()
    const steps = makeSteps(layout)
    const idx = Math.min(sim.stepIndex, steps.length - 1)
    return {
      what: sim.coachingWarning ?? steps[idx],
      why: sim.coachingWarning
        ? 'Side clearance prevents clipping the front car’s rear bumper when swinging in.'
        : `Step ${idx + 1} of ${steps.length} · Look at the mirrors & yellow pin`,
      when: 'now',
      warning: sim.coachingWarning ?? undefined,
    }
  },

  evaluate(state) {
    if (!sim.targetArea) {
      const layout = computeLayout()
      return scoreTargetArea(state, {
        x: layout.bayCenterX,
        z: SPACE_CENTER_Z,
        width: layout.bayWidth,
        length: layout.bayLength,
        yaw: 0,
        kind: 'parking',
      })
    }
    return scoreTargetArea(state, sim.targetArea)
  },
}
