// Shared simulation store.
//
// Two-layer architecture:
//   1. `sim` — mutable state read/written at 60 fps inside useFrame.
//   2. `useUI` — Zustand store updated ~10 Hz for HUD & rare mode/settings changes.

import { create } from 'zustand'
import {
  createInitialVehicleState,
  getActiveVehicleId,
  setActiveVehicleId,
  type Gear,
  type VehicleId,
  type VehicleState,
} from './vehicle'
import {
  DEFAULT_AIDS,
  INDIA_CONFIG,
  RIGHT_TRAFFIC_CONFIG,
  type AidsConfig,
  type CreepSetting,
  type Difficulty,
  type TrafficConfiguration,
  type TrafficSide,
  type UnitSystem,
} from './config'
import type { Obstacle } from './obstacles'
import type { UltrasonicZones } from './collision'
import type { DrivingResult } from '../drills/DrivingDrill'
import type { RoadLaneCount } from './road'
import type { HudLayoutOffsets, MovablePanelId, PanelOffset } from './pipLayout'
import { playGearShiftSound, playSteerPresetSound } from './audio'
import {
  trackDrillStarted,
  trackModeChanged,
  trackSettingChanged,
} from '../analytics/posthog'

const DEFAULT_SENSORS: UltrasonicZones = {
  frontLeft: 2.5,
  frontCenter: 2.5,
  frontRight: 2.5,
  rearLeft: 2.5,
  rearCenter: 2.5,
  rearRight: 2.5,
  minAll: 2.5,
}

// Mutable, non-reactive sim state.
export const sim = {
  vehicle: createInitialVehicleState(),
  traffic: { ...INDIA_CONFIG } as TrafficConfiguration,
  time: 0,
  roadGrade: 0,
  gradeOriginZ: 0,
  gradeOriginY: 0,
  collisionContacts: [] as { x: number; z: number; obstacleId: string }[],
  curbDist: Infinity,
  sensors: { ...DEFAULT_SENSORS } as UltrasonicZones,
  collisionCount: 0,
  hasContacted: false,
  contactSet: new Set<string>(),
  minCurbDist: Infinity,
  correctionCount: 0,
  forwardMoves: 0,
  reverseMoves: 0,
  gearShifts: 0,
  lastGear: 'P' as Gear,
  lastSteerDir: 0,
  obstacles: [] as Obstacle[],
  drillId: 'parallel-parking',
  startedAt: 0,
  isTestMode: false,
  completion: null as DrivingResult | null,
  targetTrajectory: [] as TrajectoryStepPoint[],
  targetArea: null as TargetArea | null,
  referencePoints: [] as ReferencePoint[],
  /** Monotonic index into the current drill's step list (0-based). */
  stepIndex: 0,
  /** Optional contextual warning (e.g. "Too close to the bay line"). */
  coachingWarning: null as string | null,
  /** Highlighted bay edge cues (e.g. pivot corner). */
  highlightTargetCorner: false,
  lastMoveDirection: 0 as -1 | 0 | 1,
  roadLanes: 2 as RoadLaneCount,
  /** Cockpit look-around offsets (radians), decays to 0 when drag ends. */
  headLookYaw: 0,
  headLookPitch: 0,
  headLookActive: false,
  /** Automated drill demonstration playback state. */
  demoActive: false,
  demoPaused: false,
  demoSpeed: 1 as 1 | 2,
  demoStatus: null as string | null,
}

export const SAFE_GEAR_CHANGE_SPEED_MPS = 0.35 // ~1.25 km/h

export function requestGearChange(gear: Gear, opts?: { force?: boolean }): boolean {
  const current = sim.vehicle.gear
  if (current === gear) return true
  if (!opts?.force && Math.abs(sim.vehicle.velocity) > SAFE_GEAR_CHANGE_SPEED_MPS) {
    useUI.getState().showToast('Brake below 1 km/h to shift gear')
    return false
  }
  sim.vehicle.gear = gear
  if (gear !== current) {
    sim.gearShifts += 1
    if (useUI.getState().soundEnabled) playGearShiftSound()
  }
  useUI.getState().setGear(gear)
  return true
}

export function toggleDriveReverse(): boolean {
  const gear = sim.vehicle.gear
  if (gear === 'P') {
    return requestGearChange('R')
  }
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

export interface TrajectoryStepPoint {
  x: number
  z: number
  gear?: 'D' | 'R'
}

export interface ReferencePoint {
  x: number
  z: number
  label: string
  trigger?: (state: VehicleState) => boolean
  instruction?: string
  pin?: boolean
  /** Beginner clarity metadata for how to use this yellow pin. */
  kind?: 'stop' | 'mirror' | 'follow'
  /** Plain-English alignment cue shown in the coaching banner. */
  cue?: string
  /** Optional ground alignment bar across the lane/aisle at the stop point. */
  alignmentBar?: { x: number; z: number; yaw?: number; width?: number }
}

function loadSavedAids(): AidsConfig {
  try {
    const raw = localStorage.getItem('pp_aids_v1')
    if (!raw) return { ...DEFAULT_AIDS }
    return { ...DEFAULT_AIDS, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_AIDS }
  }
}

function saveAids(aids: AidsConfig): void {
  try {
    localStorage.setItem('pp_aids_v1', JSON.stringify(aids))
  } catch {}
}

function loadSavedHudLayout(): HudLayoutOffsets {
  try {
    const raw = localStorage.getItem('pp_hud_layout_v1')
    if (!raw) return {}
    return JSON.parse(raw) as HudLayoutOffsets
  } catch {
    return {}
  }
}

function saveHudLayout(layout: HudLayoutOffsets): void {
  try {
    localStorage.setItem('pp_hud_layout_v1', JSON.stringify(layout))
  } catch {}
}

interface UIState {
  speedKmh: number
  steeringDeg: number
  gear: Gear
  brake: boolean
  brakeLatched: boolean
  reverse: boolean
  camera: CameraId
  resetCount: number
  started: boolean
  mode: 'practice' | 'exam'
  vehicleId: VehicleId
  difficulty: Difficulty
  creep: CreepSetting
  units: UnitSystem
  trafficSide: TrafficSide
  aids: AidsConfig
  hudLayout: HudLayoutOffsets
  soundEnabled: boolean
  setupOpen: boolean
  stepsOpen: boolean
  controlPanelOpen: boolean
  steerHoldMode: boolean
  heldSteerPreset: number | null
  collisionCount: number
  correctionCount: number
  gearShifts: number
  curbDistM: number
  minSensorM: number
  sensors: UltrasonicZones
  timeSec: number
  stepIndex: number
  completed: boolean
  completionMessage: string
  completionVisible: boolean
  result: DrivingResult | null
  sceneRevision: number
  roadLanes: RoadLaneCount
  toast: string | null
  demoActive: boolean
  demoPaused: boolean
  demoSpeed: 1 | 2
  demoStatus: string | null
  isDemoResult: boolean

  setSpeed: (v: number) => void
  setSteering: (v: number) => void
  setGear: (g: Gear) => void
  setBrake: (b: boolean) => void
  setBrakeLatched: (latched: boolean) => void
  setReverse: (b: boolean) => void
  cycleCamera: () => void
  setCamera: (c: CameraId) => void
  requestReset: () => void
  markStarted: () => void
  setMode: (m: 'practice' | 'exam') => void
  setVehicleId: (id: VehicleId) => void
  setDifficulty: (d: Difficulty) => void
  setCreep: (c: CreepSetting) => void
  setUnits: (u: UnitSystem) => void
  setTrafficSide: (side: TrafficSide) => void
  toggleAid: (key: keyof AidsConfig) => void
  setHudPanelOffset: (id: MovablePanelId, offset: PanelOffset | null) => void
  resetHudLayout: () => void
  toggleSound: () => void
  setSetupOpen: (open: boolean) => void
  setStepsOpen: (open: boolean) => void
  setControlPanelOpen: (open: boolean) => void
  toggleSteerHoldMode: () => void
  setHeldSteer: (value: number | null, playAudio?: boolean) => void
  setCounters: (c: number, co: number, shifts: number, cd: number, minSensor: number, sensors: UltrasonicZones, t: number, stepIndex: number) => void
  setCompletion: (done: boolean, msg: string, visible: boolean) => void
  setResult: (result: DrivingResult | null) => void
  refreshScene: () => void
  setRoadLanes: (lanes: RoadLaneCount) => void
  showToast: (msg: string | null) => void
  setDemoState: (patch: {
    demoActive?: boolean
    demoPaused?: boolean
    demoSpeed?: 1 | 2
    demoStatus?: string | null
    isDemoResult?: boolean
  }) => void
}

export const useUI = create<UIState>((set, get) => ({
  speedKmh: 0,
  steeringDeg: 0,
  gear: 'P',
  brake: false,
  brakeLatched: false,
  reverse: false,
  camera: 'driver',
  roadLanes: 2,
  resetCount: 0,
  started: false,
  mode: 'practice',
  vehicleId: getActiveVehicleId(),
  difficulty: 'NORMAL',
  creep: 'OFF',
  units: 'METRIC',
  trafficSide: 'LEFT',
  aids: loadSavedAids(),
  hudLayout: loadSavedHudLayout(),
  soundEnabled: true,
  setupOpen: false,
  stepsOpen: false,
  controlPanelOpen: false,
  steerHoldMode: false,
  heldSteerPreset: null,
  collisionCount: 0,
  correctionCount: 0,
  gearShifts: 0,
  curbDistM: 0,
  minSensorM: 2.5,
  sensors: { ...DEFAULT_SENSORS },
  timeSec: 0,
  stepIndex: 0,
  completed: false,
  completionMessage: '',
  completionVisible: false,
  result: null,
  sceneRevision: 0,
  toast: null,
  demoActive: false,
  demoPaused: false,
  demoSpeed: 1,
  demoStatus: null,
  isDemoResult: false,

  setSpeed: (v) => set({ speedKmh: v }),
  setSteering: (v) => set({ steeringDeg: v }),
  setGear: (g) => set({ gear: g }),
  setBrake: (b) => set({ brake: b }),
  setBrakeLatched: (latched) => {
    input.brakeLatched = latched
    set({ brakeLatched: latched })
  },
  setReverse: (b) => set({ reverse: b }),
  cycleCamera: () =>
    set((s) => {
      if (s.mode === 'exam') return {}
      const reversing = sim.vehicle.gear === 'R' || sim.vehicle.velocity < -0.01
      const order: CameraId[] = reversing
        ? ['driver', 'top', 'chase', 'reverse']
        : ['driver', 'top', 'chase']
      const i = order.indexOf(s.camera)
      return { camera: order[(i + 1) % order.length] }
    }),
  setCamera: (c) => set({ camera: c }),
  requestReset: () => {
    sim.demoActive = false
    sim.demoPaused = false
    sim.demoStatus = null
    const ui = get()
    trackDrillStarted({
      drillId: sim.drillId,
      mode: ui.mode,
      vehicleId: ui.vehicleId,
      difficulty: ui.difficulty,
      trafficSide: ui.trafficSide,
      trigger: 'reset',
    })
    set((s) => ({
      resetCount: s.resetCount + 1,
      completionVisible: false,
      completed: false,
      result: null,
      heldSteerPreset: null,
      demoActive: false,
      demoPaused: false,
      demoStatus: null,
      isDemoResult: false,
    }))
  },
  markStarted: () => set({ started: true }),
  setMode: (m) => {
    if (get().mode !== m) {
      trackModeChanged(m, sim.drillId)
    }
    sim.isTestMode = m === 'exam'
    set((s) => ({
      mode: m,
      camera: m === 'exam' ? 'driver' : s.camera,
      sceneRevision: s.sceneRevision + 1,
    }))
  },
  setVehicleId: (id) => {
    if (get().vehicleId !== id) {
      trackSettingChanged('vehicle', id)
    }
    setActiveVehicleId(id)
    set({ vehicleId: id })
  },
  setDifficulty: (d) => {
    if (get().difficulty !== d) {
      trackSettingChanged('difficulty', d)
    }
    sim.traffic = { ...sim.traffic, difficulty: d }
    set({ difficulty: d })
  },
  setCreep: (c) => {
    if (get().creep !== c) {
      trackSettingChanged('creep', c)
    }
    set({ creep: c })
  },
  setUnits: (u) => {
    if (get().units !== u) {
      trackSettingChanged('units', u)
    }
    sim.traffic = { ...sim.traffic, units: u }
    set({ units: u })
  },
  setTrafficSide: (side) => {
    if (get().trafficSide !== side) {
      trackSettingChanged('traffic_side', side)
    }
    const base = side === 'LEFT' ? INDIA_CONFIG : RIGHT_TRAFFIC_CONFIG
    sim.traffic = {
      ...base,
      units: get().units,
      difficulty: get().difficulty,
    }
    set({ trafficSide: side })
  },
  toggleAid: (key) =>
    set((s) => {
      const next = { ...s.aids, [key]: !s.aids[key] }
      saveAids(next)
      return { aids: next }
    }),
  setHudPanelOffset: (id, offset) =>
    set((s) => {
      const next: HudLayoutOffsets = { ...s.hudLayout }
      if (offset === null) {
        delete next[id]
      } else {
        next[id] = offset
      }
      saveHudLayout(next)
      return { hudLayout: next }
    }),
  resetHudLayout: () => {
    saveHudLayout({})
    set({ hudLayout: {} })
  },
  toggleSound: () => set((s) => ({ soundEnabled: !s.soundEnabled })),
  setSetupOpen: (open) => set({ setupOpen: open }),
  setStepsOpen: (open) => set({ stepsOpen: open }),
  setControlPanelOpen: (open) => set({ controlPanelOpen: open }),
  toggleSteerHoldMode: () =>
    set((s) => {
      const next = !s.steerHoldMode
      return { steerHoldMode: next }
    }),
  setHeldSteer: (value, playAudio = true) => {
    input.heldSteer = value
    if (playAudio && get().soundEnabled) playSteerPresetSound()
    set({ heldSteerPreset: value })
  },
  setCounters: (c, co, shifts, cd, minSensor, sensors, t, stepIndex) => set({
    collisionCount: c,
    correctionCount: co,
    gearShifts: shifts,
    curbDistM: cd,
    minSensorM: minSensor,
    sensors,
    timeSec: t,
    stepIndex,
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
  showToast: (msg) => {
    set({ toast: msg })
  },
  setDemoState: (patch) => {
    if (patch.demoActive !== undefined) sim.demoActive = patch.demoActive
    if (patch.demoPaused !== undefined) sim.demoPaused = patch.demoPaused
    if (patch.demoSpeed !== undefined) sim.demoSpeed = patch.demoSpeed
    if (patch.demoStatus !== undefined) sim.demoStatus = patch.demoStatus
    set(patch)
  },
}))

// Input layer — updated by keyboard/pointer/touch listeners, read by sim loop.
export const input = {
  accelerator: 0,
  brake: 0,
  brakeLatched: false,
  steer: 0,
  precisionSteer: false,
  keyboardSteer: 0,
  keyboardSteerHoldSec: 0,
  keyboardSteerDir: 0 as -1 | 0 | 1,
  heldSteer: null as number | null,
  touch: { accelerator: 0, brake: 0, steer: 0 },
  keys: new Set<string>(),
}

export function resetSim(
  traffic?: TrafficConfiguration,
  opts: {
    gear?: Gear
    startPos?: { x: number; z: number }
    heading?: number
    obstacles?: Obstacle[]
    drillId?: string
    isTestMode?: boolean
    targetArea?: TargetArea | null
    targetTrajectory?: TrajectoryStepPoint[]
    referencePoints?: ReferencePoint[]
    roadGrade?: number
    gradeOrigin?: { z: number; y: number }
    brakeLatched?: boolean
  } = {},
): void {
  const ui = useUI.getState()
  const activeTraffic: TrafficConfiguration = traffic
    ? { ...traffic, difficulty: ui.difficulty, units: ui.units, trafficSide: ui.trafficSide, steeringSide: ui.trafficSide === 'LEFT' ? 'RIGHT' : 'LEFT' }
    : {
        trafficSide: ui.trafficSide,
        steeringSide: ui.trafficSide === 'LEFT' ? 'RIGHT' : 'LEFT',
        units: ui.units,
        difficulty: ui.difficulty,
      }

  const v = createInitialVehicleState()
  if (opts.startPos) {
    v.x = opts.startPos.x
    v.z = opts.startPos.z
  }
  if (opts.heading !== undefined) v.heading = opts.heading
  if (opts.gear) v.gear = opts.gear
  sim.vehicle = v
  sim.traffic = activeTraffic
  sim.time = 0
  sim.roadGrade = opts.roadGrade ?? 0
  sim.gradeOriginZ = opts.gradeOrigin?.z ?? 0
  sim.gradeOriginY = opts.gradeOrigin?.y ?? 0
  sim.startedAt = 0
  sim.collisionContacts = []
  sim.curbDist = Infinity
  sim.sensors = { ...DEFAULT_SENSORS }
  sim.collisionCount = 0
  sim.hasContacted = false
  sim.contactSet = new Set()
  sim.minCurbDist = Infinity
  sim.correctionCount = 0
  sim.forwardMoves = 0
  sim.reverseMoves = 0
  sim.gearShifts = 0
  sim.lastGear = v.gear
  sim.lastSteerDir = 0
  sim.obstacles = opts.obstacles ?? []
  sim.drillId = opts.drillId ?? 'free-drive'
  sim.isTestMode = opts.isTestMode ?? ui.mode === 'exam'
  sim.completion = null
  sim.targetArea = opts.targetArea ?? null
  sim.targetTrajectory = opts.targetTrajectory ?? []
  sim.referencePoints = opts.referencePoints ?? []
  sim.stepIndex = 0
  sim.coachingWarning = null
  sim.highlightTargetCorner = false
  sim.lastMoveDirection = 0
  sim.headLookYaw = 0
  sim.headLookPitch = 0
  sim.headLookActive = false

  input.keys.clear()
  input.accelerator = 0
  input.brake = 0
  input.brakeLatched = opts.brakeLatched ?? false
  input.steer = 0
  input.precisionSteer = false
  input.keyboardSteer = 0
  input.keyboardSteerHoldSec = 0
  input.keyboardSteerDir = 0
  input.heldSteer = null
  input.touch.accelerator = 0
  input.touch.brake = 0
  input.touch.steer = 0

  ui.setGear(v.gear)
  ui.setBrakeLatched(input.brakeLatched)
  ui.setHeldSteer(null, false)
  ui.setResult(null)
  ui.refreshScene()
}
