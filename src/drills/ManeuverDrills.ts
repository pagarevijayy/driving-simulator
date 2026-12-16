// Scenario-driven driving & parking drills with difficulty scaling,
// traffic-side symmetry, real parked-car bays, monotonic step checklists,
// and detailed clearance-based evaluation.

import type { DrivingDrill, DrivingResult, DrillMetrics } from './DrivingDrill'
import { carCorners, type Obstacle } from '../sim/obstacles'
import { resetSim, sim, useUI, type ReferencePoint, type TargetArea, type TrajectoryStepPoint } from '../sim/store'
import { getActiveVehicleProfile, type Gear, type VehicleProfile, type VehicleState } from '../sim/vehicle'
import { playStepAdvanceSound } from '../sim/audio'
import { CURB_CENTER_X, CURB_WIDTH, ROAD_LENGTH } from '../sim/road'
import { computeDrillGuidancePath } from './guidancePath'

interface ScenarioContext {
  sideSign: number // -1 = left (India/RHD), +1 = right (LHD)
  carLen: number
  carWid: number
  diff: 'NORMAL' | 'HARD' | 'HELL'
  profile: VehicleProfile
  turnRadius: number
}

interface ScenarioConfig {
  id: string
  name: string
  description: string
  icon: string
  difficulty: 'easy' | 'medium' | 'hard'
  category: 'parking' | 'manoeuvre'
  start: { x: number; z: number; heading: number; gear: Gear }
  target: TargetArea
  obstacles: Obstacle[]
  steps: string[]
  references: Omit<ReferencePoint, 'trigger'>[]
  trajectory?: TrajectoryStepPoint[]
  roadGrade?: number
  gradeOrigin?: { z: number; y: number }
  evaluateStep?: (state: VehicleState, currentStep: number) => { nextStep: number; warning?: string | null }
}

function getContext(): ScenarioContext {
  const ui = useUI.getState()
  const profile = getActiveVehicleProfile()
  const maxSteerRad = (profile.maxSteeringAngleDeg * Math.PI) / 180
  return {
    sideSign: ui.trafficSide === 'LEFT' ? -1 : 1,
    carLen: profile.length,
    carWid: profile.width,
    diff: ui.difficulty,
    profile,
    turnRadius: profile.wheelbase / Math.tan(maxSteerRad),
  }
}

const curbObstacles: Obstacle[] = [
  { id: 'practice-curb-right', kind: 'curb', x: CURB_CENTER_X, zMin: -ROAD_LENGTH / 2, zMax: ROAD_LENGTH / 2, width: CURB_WIDTH },
  { id: 'practice-curb-left', kind: 'curb', x: -CURB_CENTER_X, zMin: -ROAD_LENGTH / 2, zMax: ROAD_LENGTH / 2, width: CURB_WIDTH },
]

function buildScenario(id: string): ScenarioConfig {
  const ctx = getContext()
  const { sideSign, carLen, carWid, diff, profile, turnRadius } = ctx
  const bayWidthPad = diff === 'HELL' ? 0.42 : diff === 'HARD' ? 0.62 : 0.92
  const bayLengthPad = diff === 'HELL' ? 0.65 : diff === 'HARD' ? 0.95 : 1.35
  const dirWord = sideSign < 0 ? 'Left' : 'Right'
  const oppWord = sideSign < 0 ? 'Right' : 'Left'
  const mirrorWord = sideSign < 0 ? 'left' : 'right'

  if (id === 'reverse-bay-parking') {
    const bayW = Math.max(2.35, carWid + bayWidthPad)
    const bayL = Math.max(5.0, carLen + bayLengthPad)
    const bayX = sideSign * 2.45
    const bayYaw = sideSign * (Math.PI / 2) // vehicle backs in facing the aisle (-sideSign * X)
    const startX = -sideSign * 2.25
    const startZ = 7.2
    const swingX = -sideSign * Math.max(2.35, turnRadius - 0.1)
    const pullPastZ = -turnRadius
    const bayCenter = { x: bayX, z: 0 }

    return {
      id: 'reverse-bay-parking',
      name: 'Reverse Bay Parking (90°)',
      icon: '↙',
      difficulty: 'medium',
      category: 'parking',
      description: 'Pull past a 90° bay between two parked cars, angle out or turn full lock, and reverse cleanly inside the lines.',
      start: { x: startX, z: startZ, heading: 0, gear: 'P' },
      target: { x: bayX, z: 0, width: bayW, length: bayL, yaw: bayYaw, kind: 'parking' },
      obstacles: [
        { id: 'rbay-car-1', kind: 'parkedCar', x: bayX, z: -(bayW / 2 + 1.05), hx: 0.88, hz: 2.15, yaw: bayYaw },
        { id: 'rbay-car-2', kind: 'parkedCar', x: bayX, z: +(bayW / 2 + 1.05), hx: 0.88, hz: 2.15, yaw: bayYaw },
        { id: 'rbay-back-wall', kind: 'wall', x: sideSign * 5.2, z: 0, hx: 0.15, hz: 14, yaw: 0 },
      ],
      steps: [
        `Shift to D and follow the white path past the bay. Stop when your car center reaches the yellow pin & stop bar.`,
        `Stop completely, shift to R, and steer Full ${dirWord} into the bay.`,
        `Reverse slowly toward the yellow bay pin while checking both side mirrors to keep clear of both parked cars.`,
        `As the car straightens inside the bay, Center the wheel and use the Reverse Camera to align depth.`,
        `Stop fully inside the bay lines and shift to P (or click Finish).`,
      ],
      references: [
        {
          x: swingX,
          z: pullPastZ,
          label: 'Pull-past stop line',
          kind: 'stop',
          cue: 'Stop when your car center / shoulder reaches this yellow pin & ground bar',
          alignmentBar: { x: swingX, z: pullPastZ, yaw: 0, width: 2.4 },
        },
        { x: bayCenter.x, z: 0, label: 'Shift to R & Full lock', pin: false },
        {
          x: bayCenter.x,
          z: 0,
          label: 'Bay center',
          kind: 'follow',
          cue: 'Guide your rear smoothly between the cars toward this yellow bay-center pin',
        },
        { x: bayCenter.x, z: 0, label: 'Depth check', pin: false },
        { x: bayCenter.x, z: 0, label: 'Park', pin: false },
      ],
      trajectory: [
        { x: startX, z: startZ, gear: 'D' },
        { x: swingX, z: pullPastZ, gear: 'D' },
        { x: bayX, z: 0, gear: 'R' },
      ],
      evaluateStep(state, step) {
        const stopped = Math.abs(state.velocity) < 0.1
        const alignedYaw = Math.abs(angleDifference(state.heading, bayYaw)) < 0.25
        if (step === 0 && state.z <= pullPastZ + 0.8 && stopped) return { nextStep: 1 }
        if (step === 1 && state.gear === 'R' && (-sideSign * state.steeringAngle) > 0.3) return { nextStep: 2 }
        if (step === 2 && Math.abs(state.x - bayX) < 1.6 && Math.abs(angleDifference(state.heading, bayYaw)) < 0.45) return { nextStep: 3 }
        if (step === 3 && alignedYaw && Math.abs(state.x - bayX) < 0.7) return { nextStep: 4 }
        return { nextStep: step }
      },
    }
  }

  if (id === 'forward-bay-parking') {
    const bayW = Math.max(2.4, carWid + bayWidthPad)
    const bayL = Math.max(5.0, carLen + bayLengthPad)
    const bayX = sideSign * 2.45
    const bayYaw = -sideSign * (Math.PI / 2) // nose-in facing curb
    const startX = -sideSign * 2.45
    const startZ = 7.4
    const swingX = -sideSign * Math.max(2.9, turnRadius - 0.05)
    const turnInZ = turnRadius + (profile.id === 'hatchback' ? 0.52 : 0.9)

    return {
      id: 'forward-bay-parking',
      name: 'Forward Bay Parking (90°)',
      icon: '↘',
      difficulty: 'easy',
      category: 'parking',
      description: 'Swing wide from the aisle, turn in smoothly before the bay mouth, and straighten cleanly between both parked cars.',
      start: { x: startX, z: startZ, heading: 0, gear: 'P' },
      target: { x: bayX, z: 0, width: bayW, length: bayL, yaw: bayYaw, kind: 'parking' },
      obstacles: [
        { id: 'fbay-car-1', kind: 'parkedCar', x: bayX, z: -(bayW / 2 + 1.05), hx: 0.88, hz: 2.15, yaw: bayYaw },
        { id: 'fbay-car-2', kind: 'parkedCar', x: bayX, z: +(bayW / 2 + 1.05), hx: 0.88, hz: 2.15, yaw: bayYaw },
        { id: 'fbay-back-wall', kind: 'wall', x: sideSign * 5.2, z: 0, hx: 0.15, hz: 14, yaw: 0 },
      ],
      steps: [
        `Shift to D and swing wide along the white path until your car center reaches the yellow turn-in pin & bar.`,
        `Steer Full ${dirWord} smoothly toward the yellow bay-center pin between the two cars.`,
        `Watch your ${mirrorWord} mirror so your rear side clears the near car, then Center the wheel as you straighten.`,
        `Creep forward until fully inside the bay, stop cleanly, and shift to P.`,
      ],
      references: [
        {
          x: startX,
          z: turnInZ,
          label: 'Turn-in point',
          kind: 'stop',
          cue: `Begin Full ${dirWord} turn when your car center / shoulder reaches this yellow pin & bar`,
          alignmentBar: { x: startX, z: turnInZ, yaw: 0, width: 2.4 },
        },
        {
          x: bayX,
          z: 0,
          label: 'Bay center',
          kind: 'follow',
          cue: 'Aim your hood smoothly toward this yellow bay-center pin',
        },
        { x: bayX, z: 0, label: 'Center inside bay', pin: false },
        { x: bayX, z: 0, label: 'Park', pin: false },
      ],
      trajectory: [
        { x: startX, z: startZ, gear: 'D' },
        { x: swingX, z: turnInZ, gear: 'D' },
        { x: bayX, z: 0, gear: 'D' },
      ],
      evaluateStep(state, step) {
        if (step === 0 && state.z <= turnInZ + 0.6) return { nextStep: 1 }
        if (step === 1 && (-sideSign * state.steeringAngle) > 0.3 && state.z <= turnInZ) return { nextStep: 2 }
        if (step === 2 && Math.abs(angleDifference(state.heading, bayYaw)) < 0.25) return { nextStep: 3 }
        return { nextStep: step }
      },
    }
  }

  if (id === 'angled-parking') {
    const bayW = Math.max(2.45, carWid + bayWidthPad)
    const bayL = Math.max(5.1, carLen + bayLengthPad)
    const bayYaw = -sideSign * (Math.PI / 4) // 45 deg diagonal nose-in
    const bayX = sideSign * 2.15
    const startX = -sideSign * 2.15
    const startZ = 7.0
    const turnInZ = 4.3 + turnRadius * 0.414

    return {
      id: 'angled-parking',
      name: 'Angled Bay Parking (45°)',
      icon: '◩',
      difficulty: 'easy',
      category: 'parking',
      description: 'Approach a 45° diagonal bay, turn smoothly as your front axle passes the near line, and center between the parked cars.',
      start: { x: startX, z: startZ, heading: 0, gear: 'P' },
      target: { x: bayX, z: 0, width: bayW, length: bayL, yaw: bayYaw, kind: 'parking' },
      obstacles: [
        { id: 'ang-car-1', kind: 'parkedCar', x: bayX, z: -(bayW * 1.25), hx: 0.88, hz: 2.15, yaw: bayYaw },
        { id: 'ang-car-2', kind: 'parkedCar', x: bayX, z: +(bayW * 1.25), hx: 0.88, hz: 2.15, yaw: bayYaw },
        { id: 'ang-wall', kind: 'wall', x: sideSign * 5.2, z: 0, hx: 0.15, hz: 14, yaw: 0 },
      ],
      steps: [
        `Shift to D and drive along the white path until your car center reaches the yellow 45° turn-in pin.`,
        `Steer Full ${dirWord} toward the yellow bay pin to align with the 45° bay markings.`,
        `Unwind to Center once aligned between the lines and glide fully into the space.`,
        `Stop cleanly before the curb/wall and shift to P.`,
      ],
      references: [
        {
          x: startX,
          z: turnInZ,
          label: '45° turn-in point',
          kind: 'stop',
          cue: `Start steering ${dirWord} when your car center / shoulder reaches this yellow pin & bar`,
          alignmentBar: { x: startX, z: turnInZ, yaw: 0, width: 2.3 },
        },
        {
          x: bayX,
          z: 0,
          label: 'Bay center',
          kind: 'follow',
          cue: 'Aim your hood between the 45° bay lines toward this yellow pin',
        },
        { x: bayX, z: 0, label: 'Straighten', pin: false },
        { x: bayX, z: 0, label: 'Park', pin: false },
      ],
      trajectory: [
        { x: startX, z: startZ, gear: 'D' },
        { x: startX, z: turnInZ, gear: 'D' },
        { x: bayX, z: 0, gear: 'D' },
      ],
      evaluateStep(state, step) {
        if (step === 0 && state.z <= turnInZ + 0.6) return { nextStep: 1 }
        if (step === 1 && Math.abs(angleDifference(state.heading, bayYaw)) < 0.28) return { nextStep: 2 }
        if (step === 2 && Math.hypot(state.x - bayX, state.z) < 1.1) return { nextStep: 3 }
        return { nextStep: step }
      },
    }
  }

  if (id === 'pulling-out-tight-spot') {
    const curbInnerX = sideSign * (CURB_CENTER_X - CURB_WIDTH / 2)
    const lenExtra = Math.max(0, (carLen - 4.0) * 0.28)
    const curbClearance = (diff === 'HELL' ? 0.68 : diff === 'HARD' ? 0.72 : 0.78) + lenExtra * 0.6
    const parkedX = curbInnerX - sideSign * (carWid / 2 + curbClearance)
    const frontGap = (diff === 'HELL' ? 0.72 : diff === 'HARD' ? 0.85 : 1.0) + lenExtra
    const rearGap = (diff === 'HELL' ? 0.82 : diff === 'HARD' ? 0.95 : 1.15) + lenExtra
    const carHalf = carLen / 2
    const parkedCarHalf = 2.1
    const frontCarZ = -(carHalf + frontGap + parkedCarHalf)
    const rearCarZ = +(carHalf + rearGap + parkedCarHalf)
    const exitTargetX = -sideSign * 1.45
    const exitTargetZ = -6.8

    return {
      id: 'pulling-out-tight-spot',
      name: 'Pulling Out of a Tight Spot',
      icon: '↱',
      difficulty: 'hard',
      category: 'manoeuvre',
      description: 'Boxed in between two parked cars! Reverse gently first for front-corner clearance, then steer out smoothly into the lane.',
      start: { x: parkedX, z: 0, heading: 0, gear: 'P' },
      target: { x: exitTargetX, z: exitTargetZ, width: 2.6, length: 5.5, yaw: 0, kind: 'finish' },
      obstacles: [
        { id: 'tight-front', kind: 'parkedCar', x: parkedX, z: frontCarZ, hx: 0.88, hz: parkedCarHalf, yaw: 0 },
        { id: 'tight-rear', kind: 'parkedCar', x: parkedX, z: rearCarZ, hx: 0.88, hz: parkedCarHalf, yaw: 0 },
        ...curbObstacles,
      ],
      steps: [
        `Shift to R and reverse 30–50 cm (watch the Reverse Camera!) to create front bumper clearance.`,
        `Stop before the rear car, shift to D, and steer Full ${oppWord} toward the lane.`,
        `Creep forward slowly; check your ${mirrorWord} mirror/front corner to clear the front car's rear bumper.`,
        `Once your front clears, steer ${dirWord} to straighten into the lane and stop inside the finish zone.`,
      ],
      references: [
        { x: parkedX, z: 0.45, label: 'Reverse clearance', pin: false },
        {
          x: exitTargetX,
          z: -3.5,
          label: 'Lane merge point',
          kind: 'follow',
          cue: 'Steer toward this yellow lane pin once your front corner clears the parked car',
        },
        {
          x: exitTargetX,
          z: -3.5,
          label: 'Clear front car',
          kind: 'follow',
          cue: 'Guide your car center onto this yellow lane pin as you clear the parked car',
        },
        {
          x: exitTargetX,
          z: exitTargetZ,
          label: 'Lane finish',
          kind: 'stop',
          cue: 'Stop with your car center on the yellow finish pin',
          alignmentBar: { x: exitTargetX, z: exitTargetZ, yaw: 0, width: 2.2 },
        },
      ],
      trajectory: [
        { x: parkedX, z: 0, gear: 'R' },
        { x: parkedX, z: 0.45, gear: 'R' },
        { x: parkedX - sideSign * 1.1, z: -2.2, gear: 'D' },
        { x: exitTargetX, z: exitTargetZ, gear: 'D' },
      ],
      evaluateStep(state, step) {
        if (step === 0 && state.z >= 0.28) return { nextStep: 1 }
        if (step === 1 && state.gear === 'D' && (sideSign * state.steeringAngle) > 0.3) return { nextStep: 2 }
        if (step === 2 && Math.abs(state.x - exitTargetX) < 0.9 && state.z < -3.0) return { nextStep: 3 }
        return { nextStep: step }
      },
    }
  }

  if (id === 'reverse-s') {
    const sideMargin = diff === 'HELL' ? 0.52 : diff === 'HARD' ? 0.72 : 0.96
    const halfW = carWid / 2 + sideMargin
    const sCurveX = (z: number) => {
      const t = Math.max(0, Math.min(1, (z + 5.5) / 11))
      return -1.35 + 2.5 * (3 * t * t - 2 * t * t * t)
    }
    const sCurveSlope = (z: number) => {
      if (z <= -5.5 || z >= 5.5) return 0
      const t = (z + 5.5) / 11
      return (2.5 * 6 * t * (1 - t)) / 11
    }
    const segCenters = [-7.2, -4.4, -1.6, 1.2, 4.0, 6.8]
    const sWalls: Obstacle[] = segCenters.flatMap((cz, i) => {
      const cx = sCurveX(cz)
      const yaw = Math.atan(sCurveSlope(cz))
      const nx = Math.cos(yaw)
      const nz = -Math.sin(yaw)
      return [
        {
          id: `s-left-${i}`,
          kind: 'wall',
          x: cx - halfW * nx,
          z: cz - halfW * nz,
          hx: 0.1,
          hz: 1.48,
          yaw,
        },
        {
          id: `s-right-${i}`,
          kind: 'wall',
          x: cx + halfW * nx,
          z: cz + halfW * nz,
          hx: 0.1,
          hz: 1.48,
          yaw,
        },
      ]
    })

    return {
      id: 'reverse-s',
      name: 'Reverse S-Curve',
      icon: 'S',
      difficulty: 'hard',
      category: 'manoeuvre',
      description: 'Reverse smoothly through a narrow S-shaped corridor using small steering inputs without brushing either boundary.',
      start: { x: -1.35, z: -8, heading: 0, gear: 'P' },
      target: { x: 1.15, z: 8, width: 2.6, length: 5.2, yaw: 0, kind: 'finish' },
      obstacles: sWalls,
      steps: [
        `Shift to R and reverse slowly; keep your car center along the path between the first two walls.`,
        `Steer gently Right around the first bend, guiding your car center over the yellow pin.`,
        `Unwind at the midpoint yellow pin, then steer Left into the second curve.`,
        `Straighten into the exit box, stop on the yellow finish pin, and shift to P.`,
      ],
      references: [
        {
          x: sCurveX(-4.0),
          z: -4.0,
          label: 'First bend',
          kind: 'follow',
          cue: 'Guide the center of your car over this yellow pin along the S-curve',
        },
        {
          x: sCurveX(0),
          z: 0,
          label: 'Midpoint transition',
          kind: 'follow',
          cue: 'Straighten the wheel briefly as your car center crosses this yellow midpoint pin',
        },
        {
          x: sCurveX(4.5),
          z: 4.5,
          label: 'Exit alignment',
          kind: 'follow',
          cue: 'Steer Left to align your car center over this yellow exit pin',
        },
        {
          x: 1.15,
          z: 8.0,
          label: 'Finish box',
          kind: 'stop',
          cue: 'Stop inside the exit box with your car center on this yellow pin',
          alignmentBar: { x: 1.15, z: 8.0, yaw: 0, width: 2.2 },
        },
      ],
      trajectory: Array.from({ length: 17 }, (_, i) => {
        const z = -8 + i
        return { x: sCurveX(z), z, gear: 'R' as const }
      }),
      evaluateStep(state, step) {
        if (step === 0 && state.z >= -4.8) return { nextStep: 1 }
        if (step === 1 && state.z >= 0) return { nextStep: 2 }
        if (step === 2 && state.z >= 4.8) return { nextStep: 3 }
        return { nextStep: step }
      },
    }
  }

  if (id === 'three-point-turn') {
    const profile = getActiveVehicleProfile()
    const extraHalf = Math.max(0, (profile.turningRadius - 4.9) * 1.15)
    const roadHalf = (diff === 'HELL' ? 4.65 : diff === 'HARD' ? 4.85 : 5.1) + extraHalf
    return {
      id: 'three-point-turn',
      name: 'Three-Point Turn',
      icon: '⤺',
      difficulty: 'medium',
      category: 'manoeuvre',
      description: 'Turn 180° inside a confined road width using Forward -> Reverse -> Forward without hitting the curb walls.',
      start: { x: -1.2, z: 2.5, heading: 0, gear: 'P' },
      target: { x: 1.2, z: -1.0, width: 4.8, length: 5.6, yaw: Math.PI, kind: 'finish' },
      obstacles: [
        { id: 'turn-road-left', kind: 'wall', x: -roadHalf, z: 0, hx: 0.15, hz: 12, yaw: 0 },
        { id: 'turn-road-right', kind: 'wall', x: roadHalf, z: 0, hx: 0.15, hz: 12, yaw: 0 },
      ],
      steps: [
        `Shift to D, steer Full Right, and drive slowly across toward the right edge; stop before the wall.`,
        `Shift to R, steer Full Left, and reverse across until facing nearly opposite.`,
        `Stop, shift to D, steer Right to straighten into the return lane, and finish inside the box.`,
      ],
      references: [
        {
          x: 2.4,
          z: -0.5,
          label: 'Forward lock stop',
          kind: 'stop',
          cue: 'Steer Full Right along the white path and stop before the wall at this yellow pin',
        },
        {
          x: -2.0,
          z: 0.5,
          label: 'Reverse lock stop',
          kind: 'stop',
          cue: 'Reverse Full Left along the path and stop before the left wall at this yellow pin',
        },
        {
          x: 1.2,
          z: -1.0,
          label: 'Finish heading',
          kind: 'stop',
          cue: 'Straighten into the return lane and stop on this yellow finish pin',
          alignmentBar: { x: 1.2, z: -1.0, yaw: 0, width: 2.4 },
        },
      ],
      trajectory: [
        { x: -1.2, z: 2.5, gear: 'D' },
        { x: 2.6, z: -0.5, gear: 'D' },
        { x: -1.8, z: 1.0, gear: 'R' },
        { x: 1.2, z: -1.0, gear: 'D' },
      ],
      evaluateStep(state, step) {
        if (step === 0 && state.x >= 1.4 && Math.abs(state.velocity) < 0.15) return { nextStep: 1 }
        if (step === 1 && state.gear === 'R' && Math.abs(angleDifference(state.heading, Math.PI)) < 1.1 && state.x < 0) return { nextStep: 2 }
        return { nextStep: step }
      },
    }
  }

  if (id === 'u-turn') {
    const profile = getActiveVehicleProfile()
    const extraWidth = Math.max(0, (profile.turningRadius - 4.9) * 1.3)
    const roadHalf = (diff === 'HELL' ? 5.15 : diff === 'HARD' ? 5.35 : 5.7) + extraWidth
    const startX = -2.3 - extraWidth * 0.65
    const targetX = 2.0 + extraWidth * 0.45
    return {
      id: 'u-turn',
      name: 'U-Turn',
      icon: '↶',
      difficulty: 'medium',
      category: 'manoeuvre',
      description: 'Execute a smooth single-arc U-turn inside the marked width without mounting either boundary.',
      start: { x: startX, z: 4.5, heading: 0, gear: 'P' },
      target: { x: targetX, z: 1.0, width: 5.5 + extraWidth * 1.1, length: 6.0, yaw: Math.PI, kind: 'finish' },
      obstacles: [
        { id: 'uturn-left', kind: 'wall', x: -roadHalf, z: 0, hx: 0.15, hz: 10, yaw: 0 },
        { id: 'uturn-right', kind: 'wall', x: roadHalf, z: 0, hx: 0.15, hz: 10, yaw: 0 },
      ],
      steps: [
        `Shift to D, keep wide left along the white path, and start Full Right at the yellow turn-in pin.`,
        `Hold Full Right at low speed around the yellow apex pin while watching your outer front corner.`,
        `Unwind to Center into the return lane, stop on the yellow finish pin, and shift to P.`,
      ],
      references: [
        {
          x: startX,
          z: 0.5,
          label: 'Wide turn-in point',
          kind: 'stop',
          cue: 'Stay wide left until your car center reaches this yellow pin, then steer Full Right',
          alignmentBar: { x: startX, z: 0.5, yaw: 0, width: 2.0 },
        },
        {
          x: 0,
          z: -2.2,
          label: 'Apex sweep',
          kind: 'follow',
          cue: 'Hold Full Right around the turn past this yellow apex pin',
        },
        {
          x: targetX,
          z: 1.0,
          label: 'Finish box',
          kind: 'stop',
          cue: 'Unwind to Center and stop on this yellow finish pin',
          alignmentBar: { x: targetX, z: 1.0, yaw: 0, width: 2.2 },
        },
      ],
      trajectory: [
        { x: startX, z: 4.5, gear: 'D' },
        { x: startX, z: 0.5, gear: 'D' },
        { x: 0.2, z: -2.2, gear: 'D' },
        { x: targetX, z: 1.0, gear: 'D' },
      ],
      evaluateStep(state, step) {
        if (step === 0 && Math.abs(state.heading) > 0.9) return { nextStep: 1 }
        if (step === 1 && Math.abs(angleDifference(state.heading, Math.PI)) < 0.4) return { nextStep: 2 }
        return { nextStep: step }
      },
    }
  }

  if (id === 'hill-start') {
    return {
      id: 'hill-start',
      name: 'Hill Start',
      icon: '↗',
      difficulty: 'medium',
      category: 'manoeuvre',
      description: 'Hold position on an 8% incline, shift cleanly to D, apply gentle throttle without rolling back, and stop in the top bay.',
      start: { x: 0, z: 5, heading: 0, gear: 'P' },
      target: { x: 0, z: -3, width: 3.2, length: 5.5, yaw: 0, kind: 'finish' },
      roadGrade: 0.08,
      gradeOrigin: { z: 1, y: 1.06 },
      obstacles: [
        { id: 'hill-left', kind: 'wall', x: -1.85, z: 0, hx: 0.1, hz: 9, yaw: 0 },
        { id: 'hill-right', kind: 'wall', x: 1.85, z: 0, hx: 0.1, hz: 9, yaw: 0 },
      ],
      steps: [
        `Hold Brake (S/Space) while shifting from P to D so the car does not roll backward.`,
        `Apply gentle Throttle (W) as you release Brake to climb smoothly up the ramp.`,
        `Stop inside the upper finish box and shift to P.`,
      ],
      references: [
        {
          x: 0,
          z: 2.0,
          label: 'Climb guide',
          kind: 'follow',
          cue: 'Drive straight over this yellow centerline pin without rolling back',
        },
        {
          x: 0,
          z: 2.0,
          label: 'Climb guide',
          kind: 'follow',
          cue: 'Keep straight over the yellow pin toward the upper finish box',
        },
        {
          x: 0,
          z: -3,
          label: 'Finish box',
          kind: 'stop',
          cue: 'Stop with your car center on this yellow finish pin, then shift to P',
          alignmentBar: { x: 0, z: -3, yaw: 0, width: 2.4 },
        },
      ],
      trajectory: [
        { x: 0, z: 5, gear: 'D' },
        { x: 0, z: 1, gear: 'D' },
        { x: 0, z: -3, gear: 'D' },
      ],
      evaluateStep(state, step) {
        if (step === 0 && state.gear === 'D' && state.velocity > 0.2) return { nextStep: 1 }
        if (step === 1 && state.z <= 0) return { nextStep: 2 }
        return { nextStep: step }
      },
    }
  }

  // Default: pull-over-reverse
  const curbInnerX = sideSign * (CURB_CENTER_X - CURB_WIDTH / 2)
  const targetX = curbInnerX - sideSign * (carWid / 2 + 0.28)
  const startX = -sideSign * 1.1
  return {
    id: 'pull-over-reverse',
    name: 'Pull Over & Curb Reverse',
    icon: '⇄',
    difficulty: 'easy',
    category: 'manoeuvre',
    description: 'Pull cleanly beside the curb within 50 cm using your side mirror, then reverse straight along the curb.',
    start: { x: startX, z: 5, heading: 0, gear: 'P' },
    target: { x: targetX, z: -3, width: 2.35, length: 5.4, yaw: 0, kind: 'pull-over' },
    obstacles: curbObstacles,
    steps: [
      `Shift to D, follow the white path beside the ${mirrorWord} curb (20–40 cm gap), and stop at the yellow pin.`,
      `Shift to R, keep wheels centered, and reverse straight along the curb into the bay (stop on the yellow pin).`,
      `Verify you are within 50 cm of the curb inside the bay and shift to P.`,
    ],
    references: [
      {
        x: targetX,
        z: -6.6,
        label: 'Curb pull-past stop',
        kind: 'stop',
        cue: 'Pull parallel to the curb along the white path and stop at this yellow pin',
        alignmentBar: { x: targetX, z: -6.6, yaw: 0, width: 2.0 },
      },
      {
        x: targetX,
        z: -3,
        label: 'Bay reverse stop',
        kind: 'stop',
        cue: 'Reverse straight along the curb and stop with your car center on this yellow bay pin',
        alignmentBar: { x: targetX, z: -3, yaw: 0, width: 2.0 },
      },
      { x: targetX, z: -3, label: 'Curb finish', pin: false },
    ],
    trajectory: [
      { x: startX, z: 5, gear: 'D' },
      { x: targetX, z: -6.6, gear: 'D' },
      { x: targetX, z: -3, gear: 'R' },
    ],
    evaluateStep(state, step) {
      if (step === 0 && state.z <= -5.8 && Math.abs(state.x - targetX) < 0.7 && Math.abs(state.velocity) < 0.15) return { nextStep: 1 }
      if (step === 1 && state.gear === 'R' && state.z >= -3.6 && Math.abs(state.x - targetX) < 0.65 && Math.abs(state.heading) < 0.14) return { nextStep: 2 }
      return { nextStep: step }
    },
  }
}

function angleDifference(a: number, b: number): number {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b))
}

export function scoreTargetArea(state: VehicleState, target: TargetArea): DrivingResult {
  const profile = getActiveVehicleProfile()
  const corners = carCorners(
    state.x,
    state.z,
    state.heading,
    profile.length,
    profile.width,
  )
  const c = Math.cos(target.yaw)
  const s = Math.sin(target.yaw)
  const margin = 0.02

  let minLocalX = Infinity
  let maxLocalX = -Infinity
  let minLocalZ = Infinity
  let maxLocalZ = -Infinity

  for (const point of corners) {
    const dx = point.x - target.x
    const dz = point.z - target.z
    const localX = dx * c - dz * s
    const localZ = dx * s + dz * c
    if (localX < minLocalX) minLocalX = localX
    if (localX > maxLocalX) maxLocalX = localX
    if (localZ < minLocalZ) minLocalZ = localZ
    if (localZ > maxLocalZ) maxLocalZ = localZ
  }

  const leftClearanceM = target.width / 2 + minLocalX
  const rightClearanceM = target.width / 2 - maxLocalX
  const frontClearanceM = target.length / 2 + minLocalZ
  const rearClearanceM = target.length / 2 - maxLocalZ

  const inside =
    leftClearanceM >= -margin &&
    rightClearanceM >= -margin &&
    frontClearanceM >= -margin &&
    rearClearanceM >= -margin

  const angleLimit = target.kind === 'pull-over' ? 7 : 9
  const angleDeg = Math.abs(angleDifference(state.heading, target.yaw)) * 180 / Math.PI
  const stopped = Math.abs(state.velocity) < 0.12
  const curbOkay = target.kind !== 'pull-over' || (sim.curbDist <= 0.5 && sim.curbDist >= 0.02)
  const positioned = inside && angleDeg <= angleLimit && curbOkay
  const passed = positioned && stopped && sim.collisionCount === 0 && sim.correctionCount <= 3
  const minCurb = Math.min(sim.minCurbDist, sim.curbDist, 99)

  const metrics: DrillMetrics = {
    timeSeconds: sim.time,
    collisions: sim.collisionCount,
    corrections: sim.correctionCount,
    forwardMoves: sim.forwardMoves,
    reverseMoves: sim.reverseMoves,
    gearShifts: sim.gearShifts,
    minCurbDistanceM: Number.isFinite(minCurb) ? minCurb : 99,
    finalPosition: { x: state.x, z: state.z },
    finalAngleDeg: angleDifference(state.heading, target.yaw) * 180 / Math.PI,
    distanceFromTargetM: Math.hypot(state.x - target.x, state.z - target.z),
    leftClearanceM,
    rightClearanceM,
    frontClearanceM,
    rearClearanceM,
  }

  let message: string
  if (passed) {
    message = `Clean park! Angle ${Math.abs(metrics.finalAngleDeg).toFixed(1)}°, ${sim.correctionCount} corrections.`
  } else if (!stopped) {
    message = 'Bring the vehicle to a complete stop before finishing.'
  } else if (sim.collisionCount > 0) {
    message = `${sim.collisionCount} contact${sim.collisionCount > 1 ? 's' : ''} recorded during this attempt.`
  } else if (!inside) {
    const outSides: string[] = []
    if (leftClearanceM < 0) outSides.push(`left side (${Math.abs(leftClearanceM * 100).toFixed(0)} cm over)`)
    if (rightClearanceM < 0) outSides.push(`right side (${Math.abs(rightClearanceM * 100).toFixed(0)} cm over)`)
    if (frontClearanceM < 0) outSides.push(`front (${Math.abs(frontClearanceM * 100).toFixed(0)} cm over)`)
    if (rearClearanceM < 0) outSides.push(`rear (${Math.abs(rearClearanceM * 100).toFixed(0)} cm over)`)
    message = `Not fully inside the bay yet: ${outSides.join(', ')}.`
  } else if (angleDeg > angleLimit) {
    message = `Vehicle is angled ${angleDeg.toFixed(1)}° — straighten to within ${angleLimit}°.`
  } else if (target.kind === 'pull-over' && !curbOkay) {
    message = 'Finish between 2 cm and 50 cm from the curb.'
  } else {
    message = 'Too many forward/reverse corrections — reset and try a smoother single-line entry.'
  }

  return { completed: true, passed, message, metrics }
}

const SCENARIO_IDS = [
  'reverse-bay-parking',
  'forward-bay-parking',
  'angled-parking',
  'pulling-out-tight-spot',
  'reverse-s',
  'three-point-turn',
  'u-turn',
  'hill-start',
  'pull-over-reverse',
] as const

function syncReferencesWithGuidance(
  id: string,
  references: Omit<ReferencePoint, 'trigger'>[],
  phaseEnd: Record<number, { x: number; z: number; heading: number }>,
  phaseMid: Record<number, { x: number; z: number; heading: number }>,
): Omit<ReferencePoint, 'trigger'>[] {
  const refs = references.map((r) => ({ ...r }))
  const applyStop = (idx: number, pt?: { x: number; z: number }) => {
    if (!pt || !refs[idx]) return
    refs[idx].x = pt.x
    refs[idx].z = pt.z
    if (refs[idx].alignmentBar) {
      refs[idx].alignmentBar = { ...refs[idx].alignmentBar, x: pt.x, z: pt.z }
    }
  }

  if (id === 'reverse-bay-parking' || id === 'forward-bay-parking' || id === 'angled-parking') {
    applyStop(0, phaseEnd[0])
  } else if (id === 'three-point-turn') {
    applyStop(0, phaseEnd[1])
    applyStop(1, phaseEnd[3])
  } else if (id === 'u-turn') {
    applyStop(0, phaseEnd[0])
    if (phaseMid[1] && refs[1]) {
      refs[1].x = phaseMid[1].x
      refs[1].z = phaseMid[1].z
    }
  } else if (id === 'pull-over-reverse') {
    applyStop(0, phaseEnd[0])
  }
  return refs
}

function createDynamicScenarioDrill(id: string): DrivingDrill {
  const initial = buildScenario(id)
  const setup = () => {
    const ui = useUI.getState()
    const ctx = getContext()
    const scenario = buildScenario(id)
    const guidance = computeDrillGuidancePath({
      drillId: scenario.id,
      startPos: { x: scenario.start.x, z: scenario.start.z },
      heading: scenario.start.heading,
      obstacles: scenario.obstacles,
      roadGrade: scenario.roadGrade,
      trafficSide: ui.trafficSide,
      difficulty: ui.difficulty,
      profile: ctx.profile,
    })
    const trajectory = guidance.trajectory.length >= 2 ? guidance.trajectory : (scenario.trajectory ?? [])
    const references = syncReferencesWithGuidance(id, scenario.references, guidance.phaseEnd, guidance.phaseMid)

    resetSim(undefined, {
      startPos: { x: scenario.start.x, z: scenario.start.z },
      heading: scenario.start.heading,
      gear: scenario.start.gear,
      brakeLatched: false,
      obstacles: scenario.obstacles,
      drillId: scenario.id,
      targetArea: scenario.target,
      targetTrajectory: trajectory,
      referencePoints: references,
      roadGrade: scenario.roadGrade,
      gradeOrigin: scenario.gradeOrigin,
    })
  }

  return {
    id: initial.id,
    name: initial.name,
    description: initial.description,
    category: initial.category,
    icon: initial.icon,
    difficulty: initial.difficulty,
    setup,
    reset: setup,
    update(state) {
      const scenario = buildScenario(id)
      if (!scenario.evaluateStep) return
      const evalRes = scenario.evaluateStep(state, sim.stepIndex)
      sim.coachingWarning = evalRes.warning ?? null
      if (evalRes.nextStep > sim.stepIndex) {
        sim.stepIndex = evalRes.nextStep
        if (useUI.getState().soundEnabled && useUI.getState().mode === 'practice') {
          playStepAdvanceSound()
        }
      }
    },
    getSteps() {
      return buildScenario(id).steps
    },
    getCoaching(state) {
      const scenario = buildScenario(id)
      if (Math.abs(state.velocity) > 2.4) {
        return {
          what: 'Slow down before turning — creep pace gives you precise mirror alignment.',
          why: 'High speed leaves less time to unwind the wheel.',
          when: 'now',
        }
      }
      const idx = Math.min(sim.stepIndex, scenario.steps.length - 1)
      return {
        what: sim.coachingWarning ?? scenario.steps[idx],
        why: `Step ${idx + 1} of ${scenario.steps.length}`,
        when: 'now',
        warning: sim.coachingWarning ?? undefined,
      }
    },
    evaluate: (state) => {
      const scenario = buildScenario(id)
      return scoreTargetArea(state, sim.targetArea ?? scenario.target)
    },
  }
}

export const ManeuverDrills: DrivingDrill[] = SCENARIO_IDS.map(createDynamicScenarioDrill)
