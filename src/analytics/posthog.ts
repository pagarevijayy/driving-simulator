// Lightweight PostHog analytics wrapper tuned for a 60 fps WebGL SPA.
// Autocapture and session replay are disabled so nothing competes with the
// WebGL render loop or records noisy pedal/steering pointer events.

import posthog from 'posthog-js'
import type { DrivingResult } from '../drills/DrivingDrill'
import type { Difficulty, TrafficSide, UnitSystem, CreepSetting } from '../sim/config'
import type { VehicleId } from '../sim/vehicle'

let initialized = false

function isAutomatedBrowser(): boolean {
  return typeof navigator !== 'undefined' && navigator.webdriver === true
}

export function initAnalytics(): void {
  if (initialized || typeof window === 'undefined' || isAutomatedBrowser()) return
  const key = import.meta.env.VITE_POSTHOG_KEY?.trim()
  if (!key) return

  const host = import.meta.env.VITE_POSTHOG_HOST?.trim() || 'https://us.i.posthog.com'
  posthog.init(key, {
    api_host: host,
    capture_pageview: 'history_change',
    capture_pageleave: true,
    autocapture: false,
    disable_session_recording: true,
    persistence: 'localStorage',
    person_profiles: 'identified_only',
  })
  initialized = true
}

function capture(event: string, properties?: Record<string, unknown>): void {
  if (!initialized) return
  posthog.capture(event, properties)
}

export interface DrillContextProps {
  drillId: string
  drillName?: string
  mode: 'practice' | 'exam'
  vehicleId: VehicleId
  difficulty: Difficulty
  trafficSide: TrafficSide
}

export function trackSimulatorEntered(drillId: string, source: 'landing' | 'deep_link'): void {
  capture('simulator_entered', {
    drill_id: drillId,
    source,
  })
}

export function trackSimulatorExited(drillId: string): void {
  capture('simulator_exited', {
    drill_id: drillId,
  })
}

export function trackDrillStarted(
  ctx: DrillContextProps & { trigger: 'entry' | 'select' | 'reset' },
): void {
  capture('drill_started', {
    drill_id: ctx.drillId,
    drill_name: ctx.drillName,
    mode: ctx.mode,
    vehicle_id: ctx.vehicleId,
    difficulty: ctx.difficulty,
    traffic_side: ctx.trafficSide,
    trigger: ctx.trigger,
  })
}

export function trackDrillCompleted(
  ctx: DrillContextProps & { result: DrivingResult; isDemo: boolean },
): void {
  const { result } = ctx
  capture('drill_completed', {
    drill_id: ctx.drillId,
    drill_name: ctx.drillName,
    mode: ctx.mode,
    vehicle_id: ctx.vehicleId,
    difficulty: ctx.difficulty,
    traffic_side: ctx.trafficSide,
    passed: result.passed,
    completed: result.completed,
    is_demo: ctx.isDemo,
    time_sec: Number(result.metrics.timeSeconds.toFixed(2)),
    collisions: result.metrics.collisions,
    corrections: result.metrics.corrections,
    gear_shifts: result.metrics.gearShifts ?? 0,
    distance_from_target_m: Number(result.metrics.distanceFromTargetM.toFixed(3)),
  })
}

export function trackDrillAbandoned(params: {
  drillId: string
  drillName: string
  mode: 'practice' | 'exam'
  timeSec: number
  collisions: number
}): void {
  capture('drill_abandoned', {
    drill_id: params.drillId,
    drill_name: params.drillName,
    mode: params.mode,
    time_sec: Number(params.timeSec.toFixed(2)),
    collisions: params.collisions,
  })
}

export function trackDemoStarted(drillId: string, speed: 1 | 2): void {
  capture('demo_started', {
    drill_id: drillId,
    speed,
  })
}

export function trackModeChanged(mode: 'practice' | 'exam', drillId: string): void {
  capture('mode_changed', {
    mode,
    drill_id: drillId,
  })
}

export function trackSettingChanged(
  setting: 'vehicle' | 'difficulty' | 'traffic_side' | 'units' | 'creep',
  value: VehicleId | Difficulty | TrafficSide | UnitSystem | CreepSetting,
): void {
  capture('setting_changed', {
    setting,
    value,
  })
}
