// Shared simulation store.
//
// Critical design point (§18): the simulation loop runs at 60fps in
// useFrame. React must NOT re-render on every tick. So we keep two layers:
//
//   1. `sim` — a mutable ref-like object updated every frame. The 3D scene
//      reads it directly via getState() inside useFrame.
//   2. `ui` — a Zustand store that updates ~10Hz for the HUD, plus flags
//      that change rarely (gear, camera, reset counter).

import { create } from 'zustand'
import { createInitialVehicleState, type Gear } from '../sim/vehicle'
import type { TrafficConfiguration } from '../sim/config'
import { INDIA_CONFIG } from '../sim/config'
import type { Obstacle } from './obstacles'
import type { DrivingResult } from '../drills/DrivingDrill'
import type { VehicleState } from '../sim/vehicle'
import type { RoadLaneCount } from './road'

// Mutable, non-reactive sim state.
export const sim = {
  vehicle: createInitialVehicleState(),
  traffic: INDIA_CONFIG,
  time: 0,        // sim seconds since reset
  roadGrade: 0,
  gradeOriginZ: 0,
  gradeOriginY: 0,
  // Live collision results for this frame, filled by updateCollision().
  collisionContacts: [] as { x: number; z: number; obstacleId: string }[],
  curbDist: Infinity,
  // Accumulated across a drill run.
  collisionCount: 0,
  hasContacted: false,
  contactSet: new Set<string>(),
  minCurbDist: Infinity,
  correctionCount: 0,       // steering reversals during a drill
  forwardMoves: 0,          // times the learner shifted from R→D (or N→D)
  reverseMoves: 0,          // times the learner shifted from D→R (or N→R)
  lastGear: 'P' as Gear,
  lastSteerDir: 0,         // sign of last non-zero steeringAngle
  // Obstacles for the current drill. Set by drill setup/reset.
  obstacles: [] as Obstacle[],
  // Drill runtime metadata.
  drillId: 'free-drive',
  startedAt: 0,
  isTestMode: false,
  // Completion state, set by drill.evaluate().
  completion: null as DrivingResult | null,
  // Curved target trajectory for the active drill (for practice-mode overlay).
  targetTrajectory: [] as { x: number; z: number }[],
  targetArea: null as TargetArea | null,
  // Reference-point markers (for practice-mode overlay).
  referencePoints: [] as ReferencePoint[],
  lastMoveDirection: 0 as -1 | 0 | 1,
  roadLanes: 2 as RoadLaneCount,
}

// Transmission is owned by the vehicle state. Every input path must request a
// shift here so keyboard, touch, selector, physics, and HUD cannot diverge.
export const SAFE_GEAR_CHANGE_SPEED_MPS = 1 / 3.6

export function requestGearChange(gear: Gear): boolean {
  if (Math.abs(sim.vehicle.velocity) > SAFE_GEAR_CHANGE_SPEED_MPS) return false
  sim.vehicle.gear = gear
  useUI.getState().setGear(gear)
  return true
}

export function toggleDriveReverse(): boolean {
  const gear = sim.vehicle.gear
  if (gear !== 'D' && gear !== 'R') return false
  return requestGearChange(gear === 'D' ? 'R' : 'D')
}

export type CameraId = 'driver' | 'top' | 'chase' | 'reverse'

export interface TargetArea {
  x: number
  z: number
  width: number
  length: number
  yaw: number
  kind: 'parking' | 'finish' | 'pull-over'
}

export interface ReferencePoint {
  x: number
  z: number
  label: string
  trigger?: (state: VehicleState) => boolean
  instruction?: string
}

interface UIState {
  speedKmh: number
  steeringDeg: number
  gear: Gear
  brake: boolean
  reverse: boolean
  camera: CameraId
  resetCount: number
  started: boolean
  mode: 'practice' | 'exam'
  collisionCount: number
  correctionCount: number
  curbDistM: number
  timeSec: number
  completed: boolean
  completionMessage: string
  completionVisible: boolean
  result: DrivingResult | null
  sceneRevision: number
  setSpeed: (v: number) => void
  setSteering: (v: number) => void
  setGear: (g: Gear) => void
  setBrake: (b: boolean) => void
  setReverse: (b: boolean) => void
  cycleCamera: () => void
  setCamera: (c: CameraId) => void
  requestReset: () => void
  markStarted: () => void
  setMode: (m: 'practice' | 'exam') => void
  setCounters: (c: number, co: number, cd: number, t: number) => void
  setCompletion: (done: boolean, msg: string, visible: boolean) => void
  setResult: (result: DrivingResult | null) => void
  refreshScene: () => void
  roadLanes: RoadLaneCount
  setRoadLanes: (lanes: RoadLaneCount) => void
}

export const useUI = create<UIState>((set) => ({
  speedKmh: 0,
  steeringDeg: 0,
  gear: 'P',
  brake: false,
  reverse: false,
  camera: 'driver',
  roadLanes: 2,
  resetCount: 0,
  started: false,
  mode: 'practice',
  collisionCount: 0,
  correctionCount: 0,
  curbDistM: 0,
  timeSec: 0,
  completed: false,
  completionMessage: '',
  completionVisible: false,
  result: null,
  sceneRevision: 0,
  setSpeed: (v) => set({ speedKmh: v }),
  setSteering: (v) => set({ steeringDeg: v }),
  setGear: (g) => set({ gear: g }),
  setBrake: (b) => set({ brake: b }),
  setReverse: (b) => set({ reverse: b }),
  cycleCamera: () =>
    set((s) => {
      const reversing = sim.vehicle.gear === 'R' || sim.vehicle.velocity < -0.01
      const order: CameraId[] = reversing
        ? ['driver', 'top', 'chase', 'reverse']
        : ['driver', 'top', 'chase']
      const i = order.indexOf(s.camera)
      return { camera: order[(i + 1) % order.length] }
    }),
  setCamera: (c) => set({ camera: c }),
  requestReset: () => set((s) => ({
    resetCount: s.resetCount + 1,
    completionVisible: false,
    completed: false,
    result: null,
  })),
  markStarted: () => set({ started: true }),
  setMode: (m) => set({ mode: m }),
  setCounters: (c, co, cd, t) => set({
    collisionCount: c, correctionCount: co, curbDistM: cd, timeSec: t,
  }),
  setCompletion: (done, msg, visible) => set({
    completed: done, completionMessage: msg, completionVisible: visible,
  }),
  setResult: (result) => set({
    result,
    completed: result?.passed ?? false,
    completionMessage: result?.message ?? '',
    completionVisible: result !== null,
  }),
  refreshScene: () => set((state) => ({ sceneRevision: state.sceneRevision + 1 })),
  setRoadLanes: (lanes) => {
    sim.roadLanes = lanes
    set((state) => ({ roadLanes: lanes, sceneRevision: state.sceneRevision + 1 }))
  },
}))

// Keyboard input layer — updated by event listeners, read by sim loop.
export const input = {
  accelerator: 0,
  brake: 0,
  steer: 0,
  touch: { accelerator: 0, brake: 0, steer: 0 },
  keys: new Set<string>(),
}

export function resetSim(
  traffic: TrafficConfiguration = INDIA_CONFIG,
  opts: {
    gear?: Gear
    startPos?: { x: number; z: number }
    heading?: number
    obstacles?: Obstacle[]
    drillId?: string
    isTestMode?: boolean
    targetArea?: TargetArea | null
    targetTrajectory?: { x: number; z: number }[]
    referencePoints?: ReferencePoint[]
    roadGrade?: number
    gradeOrigin?: { z: number; y: number }
  } = {},
): void {
  const v = createInitialVehicleState()
  if (opts.startPos) {
    v.x = opts.startPos.x
    v.z = opts.startPos.z
  }
  if (opts.heading !== undefined) v.heading = opts.heading
  if (opts.gear) v.gear = opts.gear
  sim.vehicle = v
  sim.traffic = traffic
  sim.time = 0
  sim.roadGrade = opts.roadGrade ?? 0
  sim.gradeOriginZ = opts.gradeOrigin?.z ?? 0
  sim.gradeOriginY = opts.gradeOrigin?.y ?? 0
  sim.startedAt = 0
  sim.collisionContacts = []
  sim.curbDist = Infinity
  sim.collisionCount = 0
  sim.hasContacted = false
  sim.contactSet = new Set()
  sim.minCurbDist = Infinity
  sim.correctionCount = 0
  sim.forwardMoves = 0
  sim.reverseMoves = 0
  sim.lastGear = 'P'
  sim.lastSteerDir = 0
  sim.obstacles = opts.obstacles ?? []
  sim.drillId = opts.drillId ?? 'free-drive'
  sim.isTestMode = opts.isTestMode ?? useUI.getState().mode === 'exam'
  sim.completion = null
  sim.targetArea = opts.targetArea ?? null
  sim.targetTrajectory = opts.targetTrajectory ?? []
  sim.referencePoints = opts.referencePoints ?? []
  sim.lastMoveDirection = 0
  // Reset input state so keys held before reset don't leak in.
  input.keys.clear()
  input.accelerator = 0
  input.brake = 0
  input.steer = 0
  input.touch.accelerator = 0
  input.touch.brake = 0
  input.touch.steer = 0
  useUI.getState().setGear(v.gear)
  useUI.getState().setResult(null)
  useUI.getState().refreshScene()
}
