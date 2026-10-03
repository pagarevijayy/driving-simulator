// Shared simulation store.
//
// Critical design point (§18): the simulation loop runs at 60fps in
// useFrame. React must NOT re-render on every tick. So we keep two layers:
//
//   1. `sim` — a mutable ref-like object updated every frame. The 3D scene
//      reads it directly via getState() inside useFrame.
//   2. `ui` — a Zustand store that updates ~10Hz for the HUD, plus flags
//      that change rarely (gear, camera, reset counter).
//
// This keeps rendering smooth while still letting the DOM update.

import { create } from 'zustand'
import { createInitialVehicleState, type Gear } from '../sim/vehicle'
import type { TrafficConfiguration } from '../sim/config'
import { INDIA_CONFIG } from '../sim/config'

// Mutable, non-reactive sim state.
export const sim = {
  vehicle: createInitialVehicleState(),
  traffic: INDIA_CONFIG,
  time: 0, // sim seconds since reset
}

export type CameraId = 'chase' | 'top'

interface UIState {
  speedKmh: number
  steeringDeg: number
  gear: Gear
  brake: boolean
  reverse: boolean
  camera: CameraId
  resetCount: number
  started: boolean
  setSpeed: (v: number) => void
  setSteering: (v: number) => void
  setGear: (g: Gear) => void
  setBrake: (b: boolean) => void
  setReverse: (b: boolean) => void
  cycleCamera: () => void
  requestReset: () => void
  markStarted: () => void
}

export const useUI = create<UIState>((set) => ({
  speedKmh: 0,
  steeringDeg: 0,
  gear: 'P',
  brake: false,
  reverse: false,
  camera: 'chase',
  resetCount: 0,
  started: false,
  setSpeed: (v) => set({ speedKmh: v }),
  setSteering: (v) => set({ steeringDeg: v }),
  setGear: (g) => set({ gear: g }),
  setBrake: (b) => set({ brake: b }),
  setReverse: (b) => set({ reverse: b }),
  cycleCamera: () =>
    set((s) => ({ camera: s.camera === 'chase' ? 'top' : 'chase' })),
  requestReset: () => set((s) => ({ resetCount: s.resetCount + 1 })),
  markStarted: () => set({ started: true }),
}))

// Keyboard input layer — updated by event listeners, read by sim loop.
export const input = {
  accelerator: 0,
  brake: 0,
  reverse: 0,
  steer: 0,
  gear: 'P' as Gear,
  keys: new Set<string>(),
}

export function resetSim(traffic: TrafficConfiguration = INDIA_CONFIG): void {
  sim.vehicle = createInitialVehicleState()
  sim.traffic = traffic
  sim.time = 0
  // Reset input state so keys held before reset don't leak in.
  input.keys.clear()
  input.accelerator = 0
  input.brake = 0
  input.reverse = 0
  input.steer = 0
  input.gear = 'P'
}
