// Simulator UI: 3D Scene + In-Car PiP labels + Control Panel + Steps drawer +
// Coaching banner + Ultrasonic radar + Steering Wheel (angle-holding & 1-7 presets) +
// Pedals + PRD Shifter + SetupModal + How You Parked result modal.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Scene } from '../three/Scene'
import { useKeyboardControls } from './useKeyboardControls'
import { input, requestGearChange, sim, useUI } from '../sim/store'
import { getActiveDrill, setActiveDrill, startDrillDemo, stopDrillDemo } from '../sim/SimulationLoop'
import { FreeDriveDrill } from '../drills/FreeDriveDrill'
import { ParallelParkingDrill } from '../drills/ParallelParkingDrill'
import { ManeuverDrills } from '../drills/ManeuverDrills'
import { loadAttempts, saveAttempt, type AttemptRecord } from '../drills/attemptHistory'
import { getActiveVehicleProfile, type Gear } from '../sim/vehicle'
import { formatSpeed } from '../sim/config'
import { clampOffsetToViewport, computePipLayout, type PipRect } from '../sim/pipLayout'
import { steeringInputForTurns, steeringTurnsFromDeg } from '../sim/physics'
import { playPassSound } from '../sim/audio'
import type { CoachingInstruction } from '../drills/DrivingDrill'
import type { RoadLaneCount } from '../sim/road'
import { OnboardingOverlay } from './OnboardingOverlay'
import { SetupModal } from './SetupModal'
import { trackDrillCompleted } from '../analytics/posthog'

const ALL_DRILLS = [ParallelParkingDrill, ...ManeuverDrills, FreeDriveDrill]

const STEER_PRESETS: { label: string; keyHint: string; value: number; title: string }[] = [
  { label: 'Full', keyHint: '1', value: 1, title: 'Full left (1)' },
  { label: '1', keyHint: '2', value: 0.67, title: 'Left 1 turn (2)' },
  { label: '½', keyHint: '3', value: 0.33, title: 'Left 1/2 turn (3)' },
  { label: 'Center', keyHint: '4', value: 0, title: 'Center wheel (4)' },
  { label: '½', keyHint: '5', value: -0.33, title: 'Right 1/2 turn (5)' },
  { label: '1', keyHint: '6', value: -0.67, title: 'Right 1 turn (6)' },
  { label: 'Full', keyHint: '7', value: -1, title: 'Full right (7)' },
]

interface Props {
  onExit: () => void
}

export default function Simulator({ onExit }: Props) {
  const speedKmh = useUI((s) => s.speedKmh)
  const steeringDeg = useUI((s) => s.steeringDeg)
  const gear = useUI((s) => s.gear)
  const brake = useUI((s) => s.brake)
  const brakeLatched = useUI((s) => s.brakeLatched)
  const reverse = useUI((s) => s.reverse)
  const camera = useUI((s) => s.camera)
  const mode = useUI((s) => s.mode)
  const units = useUI((s) => s.units)
  const aids = useUI((s) => s.aids)
  const hudLayout = useUI((s) => s.hudLayout)
  const setHudPanelOffset = useUI((s) => s.setHudPanelOffset)
  const resetHudLayout = useUI((s) => s.resetHudLayout)
  const soundEnabled = useUI((s) => s.soundEnabled)
  const result = useUI((s) => s.result)
  const collisionCount = useUI((s) => s.collisionCount)
  const correctionCount = useUI((s) => s.correctionCount)
  const gearShifts = useUI((s) => s.gearShifts)
  const curbDistM = useUI((s) => s.curbDistM)
  const minSensorM = useUI((s) => s.minSensorM)
  const sensors = useUI((s) => s.sensors)
  const timeSec = useUI((s) => s.timeSec)
  const stepIndex = useUI((s) => s.stepIndex)
  const sceneRevision = useUI((s) => s.sceneRevision)
  const roadLanes = useUI((s) => s.roadLanes)
  const controlPanelOpen = useUI((s) => s.controlPanelOpen)
  const stepsOpen = useUI((s) => s.stepsOpen)
  const toast = useUI((s) => s.toast)
  const showToast = useUI((s) => s.showToast)
  const demoActive = useUI((s) => s.demoActive)
  const demoPaused = useUI((s) => s.demoPaused)
  const demoSpeed = useUI((s) => s.demoSpeed)
  const demoStatus = useUI((s) => s.demoStatus)
  const setDemoState = useUI((s) => s.setDemoState)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => showToast(null), 1900)
    return () => window.clearTimeout(timer)
  }, [toast, showToast])

  const cycleCamera = useUI((s) => s.cycleCamera)
  const setCamera = useUI((s) => s.setCamera)
  const requestReset = useUI((s) => s.requestReset)
  const setResult = useUI((s) => s.setResult)
  const setRoadLanes = useUI((s) => s.setRoadLanes)
  const setMode = useUI((s) => s.setMode)
  const setSetupOpen = useUI((s) => s.setSetupOpen)
  const setControlPanelOpen = useUI((s) => s.setControlPanelOpen)
  const setStepsOpen = useUI((s) => s.setStepsOpen)
  const toggleAid = useUI((s) => s.toggleAid)
  const toggleSound = useUI((s) => s.toggleSound)
  void sceneRevision

  const handleReset = useCallback(() => requestReset(), [requestReset])
  const handleCamera = useCallback(() => cycleCamera(), [cycleCamera])

  const handleFinish = useCallback(() => {
    const drill = getActiveDrill()
    if (drill.id === 'free-drive') return
    const attemptResult = drill.evaluate(sim.vehicle)
    sim.completion = attemptResult
    setResult(attemptResult)
    const ui = useUI.getState()
    trackDrillCompleted({
      drillId: drill.id,
      drillName: drill.name,
      mode: ui.mode,
      vehicleId: ui.vehicleId,
      difficulty: ui.difficulty,
      trafficSide: ui.trafficSide,
      result: attemptResult,
      isDemo: false,
    })
    if (attemptResult.passed && ui.soundEnabled) {
      playPassSound()
    }
    saveAttempt({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      drillId: drill.id,
      drillName: drill.name,
      mode: ui.mode,
      recordedAt: Date.now(),
      result: attemptResult,
    })
  }, [setResult])

  useKeyboardControls(handleFinish)

  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }))
  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const defaultPipRects = useMemo(
    () =>
      computePipLayout({
        width: viewport.w,
        height: viewport.h,
        camera,
        gear,
        mode,
        aids,
      }),
    [viewport.w, viewport.h, camera, gear, mode, aids],
  )

  const pipRects = useMemo(
    () =>
      computePipLayout({
        width: viewport.w,
        height: viewport.h,
        camera,
        gear,
        mode,
        aids,
        offsets: hudLayout,
      }),
    [viewport.w, viewport.h, camera, gear, mode, aids, hudLayout],
  )

  const hasCustomLayout = Object.keys(hudLayout).length > 0
  const isMobile = viewport.w < 768
  const isDriver = camera === 'driver'
  const leftPip = defaultPipRects.find((r) => r.id === 'leftMirror')
  const rightPip = defaultPipRects.find((r) => r.id === 'rightMirror')
  const topCornerY = isDriver
    ? (isMobile ? (leftPip ? leftPip.y + leftPip.h + 6 : 74) : (leftPip ? leftPip.y + leftPip.h + 10 : 166))
    : 12
  const topRightY = isDriver
    ? (isMobile ? (rightPip ? rightPip.y + rightPip.h + 6 : 74) : (rightPip ? rightPip.y + rightPip.h + 10 : 166))
    : 12

  const bannerTopY = isMobile
    ? topCornerY + 42
    : isDriver
      ? 154
      : 58

  const pipDrag = useRef<{
    id: PipRect['id']
    startX: number
    startY: number
    baseDx: number
    baseDy: number
    defaultX: number
    defaultY: number
    w: number
    h: number
    moved: boolean
  } | null>(null)

  const stepsPanelRef = useRef<HTMLDivElement | null>(null)
  const stepsDrag = useRef<{
    startX: number
    startY: number
    baseDx: number
    baseDy: number
    defaultX: number
    defaultY: number
    w: number
    h: number
  } | null>(null)

  const reversing = gear === 'R' || reverse
  const speedDisplay = formatSpeed(speedKmh, units)
  const activeDrill = getActiveDrill()
  const steps = activeDrill.getSteps?.() ?? []

  return (
    <div
      className="fixed inset-0 select-none overflow-hidden bg-slate-950"
      data-testid="simulator-root"
      data-vehicle-x={sim.vehicle.x.toFixed(3)}
      data-vehicle-z={sim.vehicle.z.toFixed(3)}
      data-vehicle-gear={sim.vehicle.gear}
      data-vehicle-speed={sim.vehicle.velocity.toFixed(3)}
    >
      {/* 3D Viewport */}
      <div className="absolute inset-0">
        <Scene />
      </div>

      {/* Draggable PiP Frame Bezels & Labels synced with WebGL render targets */}
      <div className="pointer-events-none absolute inset-0 z-10">
        {pipRects.map((rect) => {
          const def = defaultPipRects.find((d) => d.id === rect.id) ?? rect
          const isMoved = Boolean(hudLayout[rect.id])
          return (
            <div
              key={rect.id}
              data-pip-id={rect.id}
              role="region"
              aria-label={`${rect.label} view — drag to reposition`}
              title="Drag to move · Double-click to reset"
              style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
              onPointerDown={(e) => {
                if (e.button !== 0) return
                e.preventDefault()
                e.stopPropagation()
                e.currentTarget.setPointerCapture(e.pointerId)
                pipDrag.current = {
                  id: rect.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  baseDx: rect.x - def.x,
                  baseDy: rect.y - def.y,
                  defaultX: def.x,
                  defaultY: def.y,
                  w: rect.w,
                  h: rect.h,
                  moved: false,
                }
              }}
              onPointerMove={(e) => {
                const d = pipDrag.current
                if (!d || d.id !== rect.id) return
                const dx = d.baseDx + (e.clientX - d.startX)
                const dy = d.baseDy + (e.clientY - d.startY)
                if (Math.abs(e.clientX - d.startX) > 2 || Math.abs(e.clientY - d.startY) > 2) {
                  d.moved = true
                }
                const clamped = clampOffsetToViewport(
                  d.defaultX,
                  d.defaultY,
                  d.w,
                  d.h,
                  { dx, dy },
                  viewport.w,
                  viewport.h,
                  isMobile ? 4 : 8,
                )
                setHudPanelOffset(rect.id, clamped)
              }}
              onPointerUp={() => { pipDrag.current = null }}
              onPointerCancel={() => { pipDrag.current = null }}
              onLostPointerCapture={() => { pipDrag.current = null }}
              onDoubleClick={(e) => {
                e.stopPropagation()
                setHudPanelOffset(rect.id, null)
                showToast(`${rect.label} position reset`)
              }}
              className={`group pointer-events-auto absolute cursor-grab touch-none rounded-[10px] transition-shadow active:cursor-grabbing ${
                isMoved
                  ? 'ring-1 ring-emerald-400/55 hover:ring-2 hover:ring-emerald-400'
                  : 'hover:ring-2 hover:ring-white/50'
              }`}
            >
              <span className="pointer-events-none absolute bottom-1.5 left-2 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white/90 backdrop-blur-sm">
                {rect.label}
              </span>
              <span className="pointer-events-none absolute right-1.5 top-1.5 rounded bg-black/55 px-1 py-0.5 text-[9px] font-bold leading-none text-white/60 opacity-45 backdrop-blur-sm transition group-hover:text-emerald-300 group-hover:opacity-100">
                ⋮⋮
              </span>
            </div>
          )
        })}
      </div>

      {/* Top-Left Control Panel Pill + Quick Selectors */}
      <div
        style={{ top: topCornerY, left: isMobile ? 8 : 16 }}
        className="pointer-events-auto absolute z-30 flex flex-col items-start gap-2"
      >
        <div className="flex max-w-[calc(100vw-16px)] flex-wrap items-center gap-1 rounded-xl border border-white/15 bg-slate-950/95 p-1 text-white shadow-xl backdrop-blur-md sm:gap-1.5">
          <button
            type="button"
            onClick={() => setControlPanelOpen(!controlPanelOpen)}
            aria-expanded={controlPanelOpen}
            className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition sm:px-2.5 sm:text-xs ${
              controlPanelOpen ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            {controlPanelOpen ? '▾ Panel' : '▸ Panel'}
          </button>

          <select
            aria-label="Choose driving drill"
            value={sim.drillId}
            onChange={(e) => {
              setActiveDrill(e.target.value)
              e.currentTarget.blur()
            }}
            className="max-w-28 truncate rounded-lg bg-white/10 px-1.5 py-1.5 text-[11px] font-semibold text-white outline-none hover:bg-white/15 sm:max-w-44 sm:px-2 sm:text-xs"
          >
            {ALL_DRILLS.map((drill) => (
              <option key={drill.id} value={drill.id} className="bg-slate-900">
                {drill.name}
              </option>
            ))}
          </select>

          <div className="hidden rounded-lg bg-white/10 p-0.5 sm:flex" role="group" aria-label="Driving mode">
            {(['practice', 'exam'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                aria-pressed={mode === opt}
                onClick={() => setMode(opt)}
                className={`rounded-md px-2 py-1 text-[11px] font-semibold capitalize transition ${
                  mode === opt ? 'bg-emerald-400 text-slate-950' : 'text-white/75 hover:text-white'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          {sim.drillId !== 'free-drive' && (
            <button
              type="button"
              onClick={() => (demoActive ? stopDrillDemo() : startDrillDemo())}
              aria-label={demoActive ? 'Stop demo' : 'Watch drill demo'}
              title={demoActive ? 'Stop demo & take control' : 'Watch an automated step-by-step demo of this drill'}
              className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition sm:px-2.5 sm:text-xs ${
                demoActive
                  ? 'bg-rose-500 text-white hover:bg-rose-400'
                  : 'bg-sky-400 text-slate-950 hover:bg-sky-300'
              }`}
            >
              {demoActive ? '■ Stop' : '▶ Demo'}
            </button>
          )}

          {sim.drillId === 'free-drive' && (
            <select
              aria-label="Road lanes"
              value={roadLanes}
              onChange={(e) => {
                setRoadLanes(Number(e.target.value) as RoadLaneCount)
                requestReset()
                e.currentTarget.blur()
              }}
              className="rounded-lg bg-white/10 px-1.5 py-1.5 text-[11px] font-semibold text-white outline-none"
            >
              <option value="1" className="bg-slate-900">1 lane</option>
              <option value="2" className="bg-slate-900">2 lanes</option>
              <option value="4" className="bg-slate-900">4 lanes</option>
              <option value="6" className="bg-slate-900">6 lanes</option>
            </select>
          )}
        </div>

        {/* Expandable Control Panel Drawer */}
        {controlPanelOpen && (
          <div className="w-72 rounded-xl border border-white/20 bg-slate-950/95 p-3 text-xs text-white shadow-2xl backdrop-blur-md sm:w-80">
            <div className="grid grid-cols-3 gap-2 border-b border-white/10 pb-2.5">
              <StatChip label="Time" value={`${timeSec.toFixed(1)}s`} />
              <StatChip label="Hits" value={String(collisionCount)} alert={collisionCount > 0} />
              <StatChip label="Shifts" value={String(gearShifts)} />
              <StatChip label="Corrections" value={String(correctionCount)} />
              <StatChip label="Curb" value={Number.isFinite(curbDistM) && curbDistM < 90 ? `${(curbDistM * 100).toFixed(0)}cm` : '--'} />
              <StatChip label="Closest" value={minSensorM < 2.4 ? `${(minSensorM * 100).toFixed(0)}cm` : 'Clear'} />
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setControlPanelOpen(false)
                  setSetupOpen(true)
                }}
                className="rounded-lg bg-emerald-400/20 px-2.5 py-2 font-semibold text-emerald-300 ring-1 ring-emerald-400/30 hover:bg-emerald-400/30"
              >
                ⚙ Drills &amp; Settings
              </button>
              <button
                type="button"
                onClick={toggleSound}
                className="rounded-lg bg-white/10 px-2.5 py-2 font-semibold hover:bg-white/15"
              >
                {soundEnabled ? '🔊 Sound On' : '🔇 Sound Off'}
              </button>
              <button
                type="button"
                onClick={() => setMode(mode === 'practice' ? 'exam' : 'practice')}
                className="rounded-lg bg-white/10 px-2.5 py-2 font-semibold capitalize hover:bg-white/15"
              >
                Mode: {mode}
              </button>
              <button
                type="button"
                onClick={() => toggleAid('coachCalls')}
                disabled={mode === 'exam'}
                className="rounded-lg bg-white/10 px-2.5 py-2 font-semibold hover:bg-white/15 disabled:opacity-40"
              >
                {aids.coachCalls ? '💬 Guide: On' : '💬 Guide: Off'}
              </button>
              <button
                type="button"
                onClick={onExit}
                aria-label="Back to home"
                className="col-span-2 rounded-lg bg-white/10 px-2.5 py-2 font-semibold hover:bg-white/15"
              >
                ← Back to Home
              </button>
            </div>

            <div className="mt-2.5 border-t border-white/10 pt-2 text-[11px] text-white/65">
              <div className="mb-1 font-semibold text-white/85">Shortcuts</div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
                <span><kbd className="font-mono text-white">W/↑</kbd> Drive &amp; Throttle</span>
                <span><kbd className="font-mono text-white">S/Space</kbd> Brake</span>
                <span><kbd className="font-mono text-white">A/D</kbd> Steer (<kbd className="font-mono text-white">F</kbd> hold)</span>
                <span><kbd className="font-mono text-white">, / .</kbd> ±0.1 turn hold</span>
                <span><kbd className="font-mono text-white">1–7</kbd> Steering presets</span>
                <span><kbd className="font-mono text-white">G / R</kbd> Guide / Reverse</span>
                <span><kbd className="font-mono text-white">C / T</kbd> Camera / Reset</span>
                <span><kbd className="font-mono text-white">Drag</kbd> Look / Move mirrors</span>
              </div>
              {hasCustomLayout && (
                <button
                  type="button"
                  onClick={() => {
                    resetHudLayout()
                    showToast('Mirrors & panel layout reset')
                  }}
                  className="mt-2 w-full rounded-lg border border-emerald-400/35 bg-emerald-400/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-400/25"
                >
                  ↺ Reset Mirrors &amp; Panel Layout
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Top-Right Steps Checklist Toggle */}
      <div
        style={{ top: topRightY, right: isMobile ? 8 : 16 }}
        className="pointer-events-auto absolute z-30 flex flex-col items-end gap-2"
      >
        <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-slate-950/95 p-1 shadow-xl backdrop-blur-md sm:gap-1.5">
          {hasCustomLayout && (
            <button
              type="button"
              onClick={() => {
                resetHudLayout()
                showToast('Mirrors & panel layout reset')
              }}
              title="Restore default mirror & instruction positions"
              className="rounded-lg border border-emerald-400/35 bg-emerald-400/15 px-2 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-400/25 sm:text-xs"
            >
              ↺ <span className="hidden sm:inline">Layout</span>
            </button>
          )}
          {!controlPanelOpen && (
            <button
              type="button"
              onClick={onExit}
              aria-label="Back to home"
              title="Return to home page"
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1.5 text-[11px] font-semibold text-white/90 hover:bg-white/20 sm:px-2.5 sm:text-xs"
            >
              <span>←</span>
              <span className="hidden sm:inline">Home</span>
            </button>
          )}
          {mode === 'practice' && (
            <button
              type="button"
              onClick={() => toggleAid('coachCalls')}
              aria-pressed={aids.coachCalls}
              title={aids.coachCalls ? 'Hide center coaching banner (G)' : 'Show center coaching banner (G)'}
              className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition sm:px-2.5 sm:text-xs ${
                aids.coachCalls
                  ? 'bg-white/10 text-white hover:bg-white/20'
                  : 'border border-amber-400/40 bg-amber-400/15 text-amber-300 hover:bg-amber-400/25'
              }`}
            >
              {aids.coachCalls ? '💬 Guide' : '💬 Guide Off'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setSetupOpen(true)}
            className="rounded-lg bg-white/10 px-2 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-white/20 sm:px-2.5 sm:text-xs"
          >
            ⚙ <span className="hidden sm:inline">Setup</span>
          </button>
          {steps.length > 0 && mode === 'practice' && (
            <button
              type="button"
              onClick={() => setStepsOpen(!stepsOpen)}
              aria-expanded={stepsOpen}
              className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition sm:px-2.5 sm:text-xs ${
                stepsOpen ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {stepsOpen ? '▾ Steps' : `▸ Steps (${Math.min(stepIndex + 1, steps.length)}/${steps.length})`}
            </button>
          )}
        </div>

        {stepsOpen && steps.length > 0 && mode === 'practice' && (
          <div
            ref={stepsPanelRef}
            style={{
              transform: `translate(${hudLayout.stepsPanel?.dx ?? 0}px, ${hudLayout.stepsPanel?.dy ?? 0}px)`,
            }}
            className="w-72 rounded-xl border border-white/20 bg-slate-950/95 p-3 text-xs text-white shadow-2xl backdrop-blur-md sm:w-80"
          >
            <div
              onPointerDown={(e) => {
                if (e.button !== 0 || !stepsPanelRef.current) return
                e.preventDefault()
                e.stopPropagation()
                e.currentTarget.setPointerCapture(e.pointerId)
                const box = stepsPanelRef.current.getBoundingClientRect()
                const curDx = hudLayout.stepsPanel?.dx ?? 0
                const curDy = hudLayout.stepsPanel?.dy ?? 0
                stepsDrag.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  baseDx: curDx,
                  baseDy: curDy,
                  defaultX: box.left - curDx,
                  defaultY: box.top - curDy,
                  w: box.width,
                  h: box.height,
                }
              }}
              onPointerMove={(e) => {
                const d = stepsDrag.current
                if (!d) return
                const clamped = clampOffsetToViewport(
                  d.defaultX,
                  d.defaultY,
                  d.w,
                  d.h,
                  {
                    dx: d.baseDx + (e.clientX - d.startX),
                    dy: d.baseDy + (e.clientY - d.startY),
                  },
                  viewport.w,
                  viewport.h,
                )
                setHudPanelOffset('stepsPanel', clamped)
              }}
              onPointerUp={() => { stepsDrag.current = null }}
              onPointerCancel={() => { stepsDrag.current = null }}
              onDoubleClick={() => setHudPanelOffset('stepsPanel', null)}
              title="Drag to move steps · Double-click to reset"
              className="mb-2 flex cursor-grab touch-none items-center justify-between border-b border-white/10 pb-1.5 text-[11px] font-semibold text-white/70 active:cursor-grabbing"
            >
              <span>⋮⋮ Drill Steps</span>
              {hudLayout.stepsPanel && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setHudPanelOffset('stepsPanel', null)}
                  className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-emerald-300 hover:bg-white/20"
                >
                  Reset
                </button>
              )}
            </div>
            <ol className="space-y-1.5">
              {steps.map((text, idx) => {
                const active = idx === stepIndex
                const done = idx < stepIndex
                return (
                  <li
                    key={idx}
                    className={`rounded-lg px-2.5 py-1.5 leading-snug ${
                      active
                        ? 'bg-amber-400 font-semibold text-slate-950'
                        : done
                          ? 'bg-emerald-500/20 text-emerald-200 line-through'
                          : 'bg-white/10 text-white/90'
                    }`}
                  >
                    {idx + 1}. {text}
                  </li>
                )
              })}
            </ol>
          </div>
        )}
      </div>

      {/* Right-Edge Floating Camera, Top-View Toggle, Finish & Reset Buttons */}
      {!stepsOpen && (
      <div className="pointer-events-auto absolute right-2 top-[44%] z-20 flex -translate-y-1/2 flex-col items-end gap-2 sm:right-4">
        <button
          type="button"
          disabled={mode === 'exam'}
          onClick={() => setCamera(camera === 'top' ? 'driver' : 'top')}
          className={`flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur transition disabled:opacity-40 ${
            camera === 'top' ? 'bg-emerald-400 text-slate-950' : 'bg-slate-950/85 text-white hover:bg-slate-900'
          }`}
          title="Quick toggle Top View / Cockpit"
        >
          <span>🗺</span>
          <span className="hidden sm:inline">{camera === 'top' ? 'Cockpit' : 'Top View'}</span>
        </button>

        <button
          type="button"
          onClick={handleCamera}
          disabled={mode === 'exam'}
          aria-label={`Camera: ${camera}`}
          title={mode === 'exam' ? 'Driver view locked in Exam mode' : reversing ? 'Cycle Driver, Top, Chase & Reverse (C)' : 'Cycle Driver, Top & Chase (C)'}
          className="flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/85 px-3 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur hover:bg-slate-900 disabled:opacity-40"
        >
          <span>📷</span>
          <span className="hidden sm:inline capitalize">{camera === 'driver' ? '1st Person' : camera}</span>
        </button>

        {sim.drillId !== 'free-drive' && (
          <button
            type="button"
            onClick={handleFinish}
            aria-label="Finish manoeuvre"
            title="Check how you parked (Enter or P)"
            className="flex items-center gap-1.5 rounded-full bg-emerald-400 px-3 py-2 text-xs font-bold text-slate-950 shadow-lg hover:bg-emerald-300"
          >
            <span>✓</span>
            <span className="hidden sm:inline">Finish</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset attempt"
          title="Reset drill (T)"
          className="flex items-center gap-1.5 rounded-full bg-rose-600/95 px-3 py-2 text-xs font-semibold text-white shadow-lg hover:bg-rose-500"
        >
          <span>↺</span>
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>
      )}

      {/* Top-Center Draggable Instruction / Coaching Banner */}
      <CoachingBanner topY={bannerTopY} viewport={viewport} />

      {/* Bottom-Left Speed & Ultrasonic Proximity Radar */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-20 hidden items-end gap-2.5 sm:flex sm:bottom-4 sm:left-4">
        <div className="rounded-xl border border-white/15 bg-slate-950/95 px-3.5 py-2.5 text-white shadow-xl backdrop-blur">
          <div className="font-mono text-2xl font-bold leading-none">{speedDisplay.value}</div>
          <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/55">
            {speedDisplay.unit}
          </div>
        </div>

        {mode === 'practice' && aids.parkingSensor && (
          <UltrasonicRadar sensors={sensors} minSensorM={minSensorM} />
        )}
      </div>

      {/* Mobile Speed Pill — sits above bottom console on left, never behind wheel */}
      <div className="pointer-events-none fixed bottom-[8.25rem] left-2 z-20 rounded-lg border border-white/15 bg-slate-950/95 px-2 py-1 font-mono text-[11px] text-white sm:hidden">
        {speedDisplay.value} {speedDisplay.unit} · {steeringDeg.toFixed(0)}°
      </div>

      {/* Toast, Demo Playback Bar & Park-Start Pill */}
      {toast && (
        <div className="pointer-events-none fixed bottom-[10.5rem] left-1/2 z-30 -translate-x-1/2 rounded-full border border-emerald-400/40 bg-slate-950/90 px-3.5 py-1 text-xs font-semibold text-emerald-300 shadow-lg backdrop-blur sm:bottom-52">
          {toast}
        </div>
      )}
      {demoActive && (
        <div
          className="pointer-events-auto fixed bottom-[10.5rem] left-1/2 z-30 flex max-w-[calc(100vw-16px)] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-sky-400/45 bg-slate-950/95 px-3 py-1.5 text-xs text-white shadow-2xl backdrop-blur-md sm:bottom-52 sm:gap-2"
          role="region"
          aria-label="Demo playback controls"
        >
          <span className="rounded-full bg-sky-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
            Demo
          </span>
          {demoStatus && (
            <span className="max-w-44 truncate text-[11px] font-medium text-sky-100 sm:max-w-64 sm:text-xs">
              {demoStatus}
            </span>
          )}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDemoState({ demoPaused: !demoPaused })}
              className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-semibold hover:bg-white/20"
            >
              {demoPaused ? '▶ Resume' : '⏸ Pause'}
            </button>
            <button
              type="button"
              onClick={() => setDemoState({ demoSpeed: demoSpeed === 1 ? 2 : 1 })}
              title="Toggle 1x / 2x playback speed"
              className={`rounded-lg px-2 py-1 font-mono text-[11px] font-bold ${
                demoSpeed === 2 ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {demoSpeed}×
            </button>
            <button
              type="button"
              onClick={() => startDrillDemo()}
              className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-semibold hover:bg-white/20"
            >
              ↺ Replay
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg bg-rose-500/85 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-500"
            >
              Try It
            </button>
          </div>
        </div>
      )}
      {!toast && !demoActive && gear === 'P' && !result && (
        <div className="pointer-events-auto fixed bottom-[10.5rem] left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-400/35 bg-slate-950/90 px-3 py-1 text-[11px] text-white/90 shadow-lg backdrop-blur sm:bottom-52 sm:text-xs">
          <span className="font-semibold text-amber-300">Parked (P)</span>
          <span className="hidden text-white/70 sm:inline">· Press <kbd className="rounded bg-white/10 px-1 font-mono text-white">W</kbd>/<kbd className="rounded bg-white/10 px-1 font-mono text-white">↑</kbd> to drive or <kbd className="rounded bg-white/10 px-1 font-mono text-white">R</kbd> for reverse</span>
          <button
            type="button"
            onClick={() => {
              if (requestGearChange('D')) showToast('Drive (D) engaged')
            }}
            className="rounded-full bg-emerald-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-950 transition hover:bg-emerald-300"
          >
            Shift to D
          </button>
        </div>
      )}

      {/* Bottom-Center Driver Console: Wheel + 1-7 Presets + Throttle/Brake + PRD */}
      <div className="pointer-events-none fixed bottom-2 left-1/2 z-20 flex max-w-[calc(100vw-8px)] -translate-x-1/2 items-end gap-1.5 sm:bottom-3 sm:gap-4">
        <SteeringWheelControl showPresets={aids.steeringPresets} />
        <PedalsAndShifter
          gear={gear}
          brake={brake}
          brakeLatched={brakeLatched}
          onFinish={handleFinish}
        />
      </div>

      <OnboardingOverlay />
      <SetupModal />
      <AttemptResult result={result} onFinish={handleFinish} />
    </div>
  )
}

function StatChip({ label, value, alert = false }: { label: string; value: string; alert?: boolean }) {
  return (
    <div className="rounded-lg bg-white/5 px-2 py-1.5">
      <div className="text-[9px] uppercase tracking-wider text-white/50">{label}</div>
      <div className={`font-mono text-xs font-bold ${alert ? 'text-rose-400' : 'text-white'}`}>{value}</div>
    </div>
  )
}

function UltrasonicRadar({
  sensors,
  minSensorM,
}: {
  sensors: ReturnType<typeof useUI.getState>['sensors']
  minSensorM: number
}) {
  const zoneColor = (d: number) =>
    d < 0.35 ? '#ef4444' : d < 0.85 ? '#facc15' : d < 1.5 ? '#22c55e' : '#334155'

  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/95 px-2.5 py-2 text-white shadow-xl backdrop-blur">
      <svg width="36" height="54" viewBox="0 0 36 54" aria-label="Parking sensors">
        {/* Front arcs */}
        <path d="M5 9 Q10 4 14 4" fill="none" stroke={zoneColor(sensors.frontLeft)} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M15 3.5 L21 3.5" fill="none" stroke={zoneColor(sensors.frontCenter)} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M22 4 Q26 4 31 9" fill="none" stroke={zoneColor(sensors.frontRight)} strokeWidth="2.5" strokeLinecap="round" />
        {/* Car silhouette */}
        <rect x="9" y="10" width="18" height="34" rx="4" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
        {/* Rear arcs */}
        <path d="M5 45 Q10 50 14 50" fill="none" stroke={zoneColor(sensors.rearLeft)} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M15 50.5 L21 50.5" fill="none" stroke={zoneColor(sensors.rearCenter)} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M22 50 Q26 50 31 45" fill="none" stroke={zoneColor(sensors.rearRight)} strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <div>
        <div className="text-[9px] uppercase tracking-wider text-white/50">Sensor</div>
        <div className={`font-mono text-xs font-bold ${minSensorM < 0.4 ? 'text-rose-400' : minSensorM < 1.0 ? 'text-amber-300' : 'text-emerald-300'}`}>
          {minSensorM < 2.4 ? `${(minSensorM * 100).toFixed(0)} cm` : 'Clear'}
        </div>
      </div>
    </div>
  )
}

function CoachingBanner({ topY, viewport }: { topY: number; viewport: { w: number; h: number } }) {
  const [instruction, setInstruction] = useState<CoachingInstruction | null>(null)
  const mode = useUI((s) => s.mode)
  const coachCalls = useUI((s) => s.aids.coachCalls)
  const guideLines = useUI((s) => s.aids.guideLines)
  const stepIndex = useUI((s) => s.stepIndex)
  const revision = useUI((s) => s.sceneRevision)
  const offset = useUI((s) => s.hudLayout.instructionPanel)
  const setHudPanelOffset = useUI((s) => s.setHudPanelOffset)
  const showToast = useUI((s) => s.showToast)
  const bannerRef = useRef<HTMLDivElement | null>(null)
  const drag = useRef<{
    startX: number
    startY: number
    baseDx: number
    baseDy: number
    defaultX: number
    defaultY: number
    w: number
    h: number
  } | null>(null)

  useEffect(() => {
    const check = () => setInstruction(getActiveDrill().getCoaching(sim.vehicle))
    check()
    const interval = window.setInterval(check, 250)
    return () => clearInterval(interval)
  }, [revision])

  if (mode === 'exam' || !coachCalls || !instruction) return null
  const isWarning = Boolean(instruction.warning)
  const activePin = sim.referencePoints[Math.min(stepIndex, Math.max(0, sim.referencePoints.length - 1))]
  const pinCue = !isWarning && guideLines && activePin && activePin.pin !== false ? activePin.cue : undefined
  const dx = offset?.dx ?? 0
  const dy = offset?.dy ?? 0

  return (
    <div
      ref={bannerRef}
      data-testid="instruction-panel"
      title="Drag to move instruction panel · Double-click to reset"
      style={{
        top: topY,
        transform: `translate(calc(-50% + ${dx}px), ${dy}px)`,
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 || !bannerRef.current) return
        e.preventDefault()
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        const box = bannerRef.current.getBoundingClientRect()
        drag.current = {
          startX: e.clientX,
          startY: e.clientY,
          baseDx: dx,
          baseDy: dy,
          defaultX: box.left - dx,
          defaultY: box.top - dy,
          w: box.width,
          h: box.height,
        }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) return
        const clamped = clampOffsetToViewport(
          d.defaultX,
          d.defaultY,
          d.w,
          d.h,
          {
            dx: d.baseDx + (e.clientX - d.startX),
            dy: d.baseDy + (e.clientY - d.startY),
          },
          viewport.w,
          viewport.h,
        )
        setHudPanelOffset('instructionPanel', clamped)
      }}
      onPointerUp={() => { drag.current = null }}
      onPointerCancel={() => { drag.current = null }}
      onLostPointerCapture={() => { drag.current = null }}
      onDoubleClick={(e) => {
        e.stopPropagation()
        setHudPanelOffset('instructionPanel', null)
        showToast('Instruction panel position reset')
      }}
      className="group pointer-events-auto absolute left-1/2 z-20 w-[calc(100%-1rem)] max-w-lg cursor-grab touch-none px-1 active:cursor-grabbing"
    >
      <div
        className={`relative rounded-xl px-4 py-2.5 text-center shadow-xl ${
          isWarning
            ? 'border border-rose-300/60 bg-rose-500 text-white'
            : 'bg-amber-400 text-slate-950'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute left-2 top-1.5 text-[10px] font-bold leading-none opacity-45 transition group-hover:opacity-95 ${
            isWarning ? 'text-white' : 'text-slate-900'
          }`}
        >
          ⋮⋮
        </span>
        <button
          type="button"
          aria-label="Hide instruction banner"
          title="Hide coaching banner (G)"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            useUI.getState().toggleAid('coachCalls')
            showToast('Coaching banner hidden — press G or click Guide to show')
          }}
          className={`absolute right-1.5 top-1.5 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none opacity-60 transition hover:opacity-100 ${
            isWarning ? 'text-white hover:bg-white/20' : 'text-slate-900 hover:bg-black/10'
          }`}
        >
          ✕
        </button>
        <div className="px-5 text-xs font-bold leading-snug sm:text-sm">{instruction.what}</div>
        {pinCue && (
          <div className="mx-auto mt-1 inline-flex max-w-full items-center gap-1.5 rounded-full bg-slate-950/90 px-2.5 py-0.5 text-[10px] font-semibold text-amber-300 sm:text-[11px]">
            <span className="h-2 w-2 shrink-0 rounded-full bg-yellow-400" />
            <span className="truncate sm:whitespace-normal">{pinCue}</span>
          </div>
        )}
        {instruction.why && (
          <div className={`mt-0.5 text-[11px] font-medium ${isWarning ? 'text-rose-100' : 'text-slate-800/80'}`}>
            {instruction.why}
          </div>
        )}
      </div>
    </div>
  )
}

function SteeringWheelControl({ showPresets }: { showPresets: boolean }) {
  const steeringDeg = useUI((s) => s.steeringDeg)
  const heldPreset = useUI((s) => s.heldSteerPreset)
  const steerHoldMode = useUI((s) => s.steerHoldMode)
  const toggleSteerHoldMode = useUI((s) => s.toggleSteerHoldMode)
  const setHeldSteer = useUI((s) => s.setHeldSteer)
  const drag = useRef<{ startX: number; startSteer: number } | null>(null)
  const profile = getActiveVehicleProfile()
  const steeringLimit = profile.maxSteeringAngleDeg
  const steeringFraction = Math.max(-1, Math.min(1, steeringDeg / steeringLimit))
  const wheelRotationDeg = steeringDeg * profile.steeringWheelRatio
  const turns = Math.abs(wheelRotationDeg) / 360

  const steeringLabel =
    turns < 0.03
      ? 'Center'
      : `${steeringFraction > 0 ? 'L' : 'R'} ${turns.toFixed(1)} turns`

  const updateFromPointer = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!drag.current) return
    // Dragging right steers right (negative steering angle), dragging left steers left (+).
    const dragSpan = event.shiftKey ? 230 : 175
    const delta = -(event.clientX - drag.current.startX) / dragSpan
    const next = Math.max(-1, Math.min(1, drag.current.startSteer + delta))
    setHeldSteer(Math.abs(next) < 0.015 ? null : next, false)
  }

  const stepTurns = (deltaTurns: number) => {
    const currentTurns = Math.round(steeringTurnsFromDeg(steeringDeg, profile) * 10) / 10
    const maxTurns = (profile.maxSteeringAngleDeg * profile.steeringWheelRatio) / 360
    const nextTurns = Math.max(-maxTurns, Math.min(maxTurns, Math.round((currentTurns + deltaTurns) * 10) / 10))
    const nextInput = Math.abs(nextTurns) < 0.05 ? null : steeringInputForTurns(nextTurns, profile)
    setHeldSteer(nextInput)
  }

  const endDrag = () => {
    drag.current = null
    // Note: intentionally holds the wheel lock angle when released, matching parkingpractice.com!
  }

  return (
    <div className="pointer-events-auto flex flex-col items-center">
      {showPresets && (
        <div className="mb-1 flex items-center gap-0.5 rounded-full border border-white/15 bg-slate-950/95 px-1 py-0.5 shadow-lg backdrop-blur sm:gap-1 sm:px-1.5 sm:py-1">
          {STEER_PRESETS.map((preset) => {
            const closestPreset = STEER_PRESETS.reduce((best, candidate) =>
              Math.abs(steeringFraction - candidate.value) < Math.abs(steeringFraction - best.value)
                ? candidate
                : best,
            )
            const active = preset.keyHint === closestPreset.keyHint
            const targeted =
              heldPreset !== null &&
              Math.abs(heldPreset - preset.value) < 0.08 &&
              !active
            return (
              <button
                key={preset.keyHint}
                type="button"
                title={preset.title}
                onClick={() => setHeldSteer(preset.value === 0 ? null : preset.value)}
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold transition sm:px-2.5 sm:text-[11px] ${
                  active
                    ? 'bg-amber-400 text-slate-950'
                    : targeted
                      ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/70'
                      : 'bg-white/5 text-white/80 hover:bg-white/15'
                }`}
              >
                {preset.label}
              </button>
            )
          })}
        </div>
      )}

      <div className="flex flex-col items-center rounded-2xl border border-white/15 bg-slate-950/95 px-2 py-1 backdrop-blur-md sm:px-3 sm:py-1.5">
        <svg
          viewBox="0 0 180 176"
          role="slider"
          aria-label="Steering wheel"
          aria-valuemin={-steeringLimit}
          aria-valuemax={steeringLimit}
          aria-valuenow={Math.round(steeringDeg)}
          aria-valuetext={`${steeringLabel}`}
          tabIndex={0}
          onPointerDown={(event) => {
            event.preventDefault()
            event.currentTarget.setPointerCapture(event.pointerId)
            drag.current = {
              startX: event.clientX,
              startSteer: input.heldSteer ?? steeringFraction,
            }
          }}
          onPointerMove={updateFromPointer}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
          className="h-16 w-16 cursor-grab touch-none overflow-visible active:cursor-grabbing sm:h-28 sm:w-28"
        >
          <defs>
            <linearGradient id="wheel-rim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#64748b" />
              <stop offset="0.3" stopColor="#0f172a" />
              <stop offset="0.7" stopColor="#1e293b" />
              <stop offset="1" stopColor="#020617" />
            </linearGradient>
          </defs>
          <g transform={`rotate(${-wheelRotationDeg} 90 88)`}>
            <circle cx="90" cy="88" r="62" fill="none" stroke="#020617" strokeWidth="20" />
            <circle cx="90" cy="88" r="62" fill="none" stroke="url(#wheel-rim)" strokeWidth="14" />
            <path
              d="M90 82 L90 144 M82 88 L36 74 M98 88 L144 74"
              fill="none"
              stroke="#94a3b8"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <circle cx="90" cy="88" r="21" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
            <path d="M90 22 L90 34" stroke="#facc15" strokeWidth="4.5" strokeLinecap="round" />
          </g>
        </svg>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Step steer left 0.1 turns"
            title="Steer left +0.1 turns & hold (,)"
            onClick={() => stepTurns(0.1)}
            className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-white/85 hover:bg-white/20 hover:text-white"
          >
            ‹0.1
          </button>
          <button
            type="button"
            onClick={() => setHeldSteer(null)}
            title="Click to center steering wheel (4)"
            className="min-w-[4.7rem] text-center text-[11px] font-bold text-amber-300 hover:underline"
          >
            {steeringLabel}
          </button>
          <button
            type="button"
            aria-label="Step steer right 0.1 turns"
            title="Steer right +0.1 turns & hold (.)"
            onClick={() => stepTurns(-0.1)}
            className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-white/85 hover:bg-white/20 hover:text-white"
          >
            0.1›
          </button>
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 text-[9px] text-white/55">
          <button
            type="button"
            onClick={toggleSteerHoldMode}
            aria-pressed={steerHoldMode}
            title="When Hold is ON, A/D or Arrow keys keep the steering angle when released (F)"
            className={`rounded px-1.5 py-0.5 font-semibold transition ${
              steerHoldMode
                ? 'bg-emerald-400 text-slate-950'
                : 'bg-white/10 text-white/75 hover:bg-white/20'
            }`}
          >
            {steerHoldMode ? '🔒 Hold ON' : 'Hold Off (F)'}
          </button>
          <span className="hidden sm:inline">· Drag or , / .</span>
        </div>
      </div>
    </div>
  )
}

function PedalsAndShifter({
  gear,
  brake,
  brakeLatched,
  onFinish,
}: {
  gear: Gear
  brake: boolean
  brakeLatched: boolean
  onFinish: () => void
}) {
  const setBrakeLatched = useUI((s) => s.setBrakeLatched)
  const brakeDrag = useRef<{ startY: number; moved: boolean } | null>(null)
  const gears: Gear[] = ['P', 'R', 'D']

  const gearStyles: Record<Gear, string> = {
    P: 'bg-amber-400 text-slate-950',
    R: 'bg-rose-500 text-white',
    D: 'bg-emerald-400 text-slate-950',
  }

  return (
    <div className="pointer-events-auto flex items-end gap-1 rounded-2xl border border-white/15 bg-slate-950/95 p-1.5 shadow-xl backdrop-blur-md sm:gap-2 sm:p-2">
      {/* Brake Pedal (Left — matches real car layout; hold OR push-up/click to latch) */}
      <button
        type="button"
        aria-label={brakeLatched ? 'Brake: Applied. Pull down or click to release' : 'Brake: Released. Push up or hold to brake'}
        aria-pressed={brakeLatched || brake}
        onPointerDown={(e) => {
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)
          input.touch.brake = 1
          brakeDrag.current = { startY: e.clientY, moved: false }
        }}
        onPointerMove={(e) => {
          if (!brakeDrag.current) return
          const dy = e.clientY - brakeDrag.current.startY
          if (dy < -18) {
            brakeDrag.current.moved = true
            setBrakeLatched(true)
          } else if (dy > 18) {
            brakeDrag.current.moved = true
            setBrakeLatched(false)
          }
        }}
        onPointerUp={() => {
          input.touch.brake = 0
          if (brakeDrag.current && !brakeDrag.current.moved) {
            setBrakeLatched(!input.brakeLatched)
          }
          brakeDrag.current = null
        }}
        onPointerCancel={() => {
          input.touch.brake = 0
          brakeDrag.current = null
        }}
        className={`flex h-16 w-10 touch-none flex-col items-center justify-between rounded-xl border px-1 py-1.5 transition sm:h-24 sm:w-14 sm:py-2 ${
          brakeLatched || brake
            ? 'border-rose-400 bg-rose-500/25 text-rose-200'
            : 'border-white/20 bg-slate-900 text-white hover:bg-slate-800'
        }`}
      >
        <span className="text-[9px] font-mono opacity-60">{brakeLatched ? '▼' : '▲'}</span>
        <span className={`h-4 w-6 rounded ring-1 sm:h-5 sm:w-8 ${brakeLatched || brake ? 'bg-rose-500 ring-rose-300' : 'bg-slate-600 ring-white/20'}`} />
        <span className="text-[9px] font-semibold sm:text-[10px]">{brakeLatched ? 'Held' : 'Brake'}</span>
      </button>

      {/* Throttle Pedal (Right — matches real car layout) */}
      <button
        type="button"
        aria-label="Accelerate"
        onPointerDown={(e) => {
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)
          if (sim.vehicle.gear === 'P' && !useUI.getState().result) {
            if (requestGearChange('D')) useUI.getState().showToast('Drive (D) engaged')
          }
          if (input.brakeLatched) setBrakeLatched(false)
          input.touch.accelerator = 1
        }}
        onPointerUp={() => { input.touch.accelerator = 0 }}
        onPointerCancel={() => { input.touch.accelerator = 0 }}
        onLostPointerCapture={() => { input.touch.accelerator = 0 }}
        className="flex h-16 w-10 touch-none flex-col items-center justify-between rounded-xl border border-white/20 bg-slate-900 px-1 py-1.5 text-white transition active:scale-95 active:border-emerald-400 active:bg-emerald-400/20 sm:h-24 sm:w-14 sm:py-2"
      >
        <span className="text-[9px] font-mono text-white/50">W</span>
        <span className="h-5 w-4 rounded bg-gradient-to-b from-slate-500 to-slate-700 ring-1 ring-white/20 sm:h-7 sm:w-5" />
        <span className="text-[9px] font-semibold sm:text-[10px]">Throttle</span>
      </button>

      {/* PRD Console Shifter */}
      <div className="flex flex-col gap-0.5 rounded-xl border border-white/15 bg-black/60 p-1 sm:gap-1" role="group" aria-label="Gear selector">
        {gears.map((g) => (
          <button
            key={g}
            type="button"
            aria-label={`Select gear ${g}`}
            aria-pressed={gear === g}
            onClick={() => {
              const ok = requestGearChange(g)
              if (ok && g === 'P' && sim.drillId !== 'free-drive' && sim.time > 1.5 && !useUI.getState().result) {
                onFinish()
              }
            }}
            className={`flex h-5 w-7 items-center justify-center rounded-md text-[11px] font-bold transition sm:h-7 sm:w-9 sm:text-xs ${
              gear === g ? gearStyles[g] : 'text-white/65 hover:bg-white/10 hover:text-white'
            }`}
          >
            {g}
          </button>
        ))}
      </div>
    </div>
  )
}

function AttemptResult({
  result,
  onFinish,
}: {
  result: ReturnType<typeof getActiveDrill>['evaluate'] extends (...args: never[]) => infer R ? R | null : null
  onFinish: () => void
}) {
  const [history, setHistory] = useState<AttemptRecord[]>([])
  const mode = useUI((state) => state.mode)
  const isDemoResult = useUI((state) => state.isDemoResult)
  const requestReset = useUI((state) => state.requestReset)
  const setResult = useUI((state) => state.setResult)

  useEffect(() => setHistory(loadAttempts()), [result])
  if (!result) return null

  const previous = history.filter((attempt) => attempt.drillId === sim.drillId).slice(1, 4)
  const closeResult = () => {
    sim.completion = null
    setResult(null)
  }

  const fmtCm = (m?: number) => (m === undefined || !Number.isFinite(m) ? '--' : `${(m * 100).toFixed(0)} cm`)
  const m = result.metrics
  const currentIdx = ALL_DRILLS.findIndex((d) => d.id === sim.drillId)
  const nextDrill = ALL_DRILLS[(currentIdx + 1) % ALL_DRILLS.length]
  const currentDrill = ALL_DRILLS[currentIdx]

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <section className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-950/95 p-5 text-white shadow-2xl">
        <div
          className={`text-xs font-bold uppercase tracking-widest ${
            isDemoResult ? 'text-sky-300' : result.passed ? 'text-emerald-300' : 'text-amber-300'
          }`}
        >
          {isDemoResult ? 'Demo completed' : mode === 'exam' ? 'Exam result' : 'How you parked'}
        </div>
        <h2 className="mt-1.5 text-2xl font-bold">
          {isDemoResult
            ? `${currentDrill?.name ?? 'Drill'} demo`
            : result.passed
              ? 'Manoeuvre passed'
              : 'Not parked cleanly yet'}
        </h2>
        <p className="mt-1.5 text-sm text-white/75">{result.message}</p>

        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 border-y border-white/10 py-3.5">
          <ResultValue label="Time" value={`${m.timeSeconds.toFixed(1)} s`} />
          <ResultValue label="Contacts" value={String(m.collisions)} />
          <ResultValue label="Angle" value={`${Math.abs(m.finalAngleDeg).toFixed(1)}°`} />
          <ResultValue label="Corrections / Shifts" value={`${m.corrections} / ${m.gearShifts ?? 0}`} />
          <ResultValue label="Left / Right gap" value={`${fmtCm(m.leftClearanceM)} / ${fmtCm(m.rightClearanceM)}`} />
          <ResultValue label="Front / Rear gap" value={`${fmtCm(m.frontClearanceM)} / ${fmtCm(m.rearClearanceM)}`} />
        </div>

        {!isDemoResult && previous.length > 0 && (
          <div className="mt-3">
            <div className="mb-1.5 text-xs font-semibold text-white/55">Recent attempts</div>
            <div className="space-y-1">
              {previous.map((attempt) => (
                <div key={attempt.id} className="flex justify-between text-xs text-white/70">
                  <span>{new Date(attempt.recordedAt).toLocaleDateString()} · {attempt.mode}</span>
                  <span className={attempt.result.passed ? 'text-emerald-300' : 'text-white/60'}>
                    {attempt.result.passed ? 'Passed' : 'Not passed'} · {attempt.result.metrics.timeSeconds.toFixed(1)} s
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {!isDemoResult && mode === 'practice' && (
            <button onClick={closeResult} className="rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold hover:bg-white/10 sm:text-sm">
              Keep adjusting
            </button>
          )}
          {sim.drillId !== 'free-drive' && (isDemoResult || !result.passed) && (
            <button
              onClick={() => startDrillDemo()}
              className="rounded-lg border border-sky-400/50 bg-sky-400/15 px-3 py-2 text-xs font-bold text-sky-300 hover:bg-sky-400 hover:text-slate-950 sm:text-sm"
            >
              {isDemoResult ? '↺ Replay Demo' : '▶ Watch Demo'}
            </button>
          )}
          <button
            onClick={requestReset}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold sm:text-sm ${
              isDemoResult ? 'bg-emerald-400 font-bold text-slate-950 hover:bg-emerald-300' : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            {isDemoResult ? 'Try it yourself' : 'Try again'}
          </button>
          {result.passed && nextDrill && (
            <button
              onClick={() => setActiveDrill(nextDrill.id)}
              className="rounded-lg bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300 sm:text-sm"
            >
              Next: {nextDrill.name} →
            </button>
          )}
          {!isDemoResult && !result.passed && mode === 'practice' && (
            <button onClick={onFinish} className="rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300 sm:text-sm">
              Re-check
            </button>
          )}
        </div>
      </section>
    </div>
  )
}

function ResultValue({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wide text-white/45">{label}</div>
      <div className="mt-0.5 font-mono text-xs font-semibold sm:text-sm">{value}</div>
    </div>
  )
}
