// Simulator UI: Canvas + HUD overlay + controls hint + reset/camera buttons.

import { useCallback, useEffect, useRef, useState } from 'react'
import { Scene } from '../three/Scene'
import { useKeyboardControls } from './useKeyboardControls'
import { input, requestGearChange, useUI, sim } from '../sim/store'
import { DrillSelector } from './DrillSelector'
import { OnboardingOverlay } from './OnboardingOverlay'
import type { CoachingInstruction } from '../drills/DrivingDrill'
import { getActiveDrill } from '../sim/SimulationLoop'
import { loadAttempts, saveAttempt, type AttemptRecord } from '../drills/attemptHistory'
import { INDIAN_HATCHBACK } from '../sim/vehicle'
import type { RoadLaneCount } from '../sim/road'

interface Props {
  onExit: () => void
}

export default function Simulator({ onExit }: Props) {
  useKeyboardControls()

  const speedKmh = useUI((s) => s.speedKmh)
  const steeringDeg = useUI((s) => s.steeringDeg)
  const gear = useUI((s) => s.gear)
  const brake = useUI((s) => s.brake)
  const reverse = useUI((s) => s.reverse)
  const camera = useUI((s) => s.camera)
  const mode = useUI((s) => s.mode)
  const result = useUI((s) => s.result)
  const collisionCount = useUI((s) => s.collisionCount)
  const correctionCount = useUI((s) => s.correctionCount)
  const curbDistM = useUI((s) => s.curbDistM)
  const timeSec = useUI((s) => s.timeSec)
  const sceneRevision = useUI((s) => s.sceneRevision)
  const cycleCamera = useUI((s) => s.cycleCamera)
  const requestReset = useUI((s) => s.requestReset)
  const setResult = useUI((s) => s.setResult)
  const roadLanes = useUI((s) => s.roadLanes)
  const setRoadLanes = useUI((s) => s.setRoadLanes)
  void sceneRevision

  const handleReset = useCallback(() => requestReset(), [requestReset])
  const handleCamera = useCallback(() => cycleCamera(), [cycleCamera])
  const reversing = gear === 'R' || reverse
  const handleFinish = useCallback(() => {
    const drill = getActiveDrill()
    if (drill.id === 'free-drive') return
    const attemptResult = drill.evaluate(sim.vehicle)
    sim.completion = attemptResult
    setResult(attemptResult)
    saveAttempt({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      drillId: drill.id,
      drillName: drill.name,
      mode: useUI.getState().mode,
      recordedAt: Date.now(),
      result: attemptResult,
    })
  }, [setResult])

  const gearColor: Record<string, string> = {
    P: 'bg-zinc-500',
    R: 'bg-rose-500',
    N: 'bg-zinc-400',
    D: 'bg-emerald-500',
  }

  return (
    <div
      className="fixed inset-0"
      data-testid="simulator-root"
      data-vehicle-x={sim.vehicle.x.toFixed(3)}
      data-vehicle-z={sim.vehicle.z.toFixed(3)}
      data-vehicle-gear={sim.vehicle.gear}
      data-vehicle-speed={sim.vehicle.velocity.toFixed(3)}
    >
      <div className="absolute inset-0">
        <Scene />
      </div>

      <OnboardingOverlay />

      <div className="pointer-events-none absolute top-0 left-0 right-0 flex flex-col gap-2 p-2 sm:flex-row sm:items-start sm:justify-between sm:p-4">
        <div className="pointer-events-auto flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            onClick={onExit}
            className="rounded-lg bg-black/60 px-2.5 py-2 text-sm font-medium text-white backdrop-blur hover:bg-black/80 sm:px-3"
            aria-label="Back to home"
          >
            <span aria-hidden="true">←</span><span className="hidden sm:inline"> Home</span>
          </button>
          <div className="hidden rounded-lg bg-black/60 px-3 py-2 text-sm text-white/90 backdrop-blur lg:block">
            <div className="font-semibold leading-tight">Practice Parking</div>
            <div className="text-[11px] text-white/60 leading-tight">
              India · RHD · Left-side traffic · Metric
            </div>
          </div>
          <DrillSelector />
          <label className="flex items-center gap-1 rounded-lg bg-black/60 px-2 py-1 text-[11px] text-white/80 backdrop-blur">
            <span className="hidden sm:inline">Road</span>
            <select
              aria-label="Road lanes"
              value={roadLanes}
              onChange={(event) => {
                const lanes = Number(event.target.value) as RoadLaneCount
                setRoadLanes(lanes)
                requestReset()
              }}
              className="bg-transparent font-semibold text-white outline-none"
            >
              <option value="1" className="bg-slate-900">1 lane</option>
              <option value="2" className="bg-slate-900">2 lanes</option>
              <option value="4" className="bg-slate-900">4 lanes</option>
              <option value="6" className="bg-slate-900">6 lanes</option>
            </select>
          </label>
        </div>

        <div className="pointer-events-auto flex justify-end gap-1 sm:gap-2">
          {sim.drillId !== 'free-drive' && (
            <button
              onClick={handleFinish}
              className="rounded-lg bg-emerald-400 px-2.5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300 sm:px-3"
              title="Submit this manoeuvre"
              aria-label="Finish manoeuvre"
            >
              <span className="sm:hidden" aria-hidden="true">✓</span><span className="hidden sm:inline">Finish</span>
            </button>
          )}
          <button
            onClick={handleCamera}
            disabled={mode === 'exam'}
            className="rounded-lg bg-black/60 px-2.5 py-2 text-sm text-white backdrop-blur hover:bg-black/80 sm:px-3"
            title={mode === 'exam' ? 'Driver view is fixed in Exam mode' : reversing ? 'Cycle Driver, Top, Chase and Reverse cameras (C)' : 'Cycle Driver, Top and Chase cameras (C)'}
            aria-label={`Camera: ${camera}`}
          >
            <span aria-hidden="true">📷</span><span className="hidden sm:inline"> {camera === 'driver' ? 'Driver' : camera === 'top' ? 'Top' : camera === 'chase' ? 'Chase' : 'Reverse'}</span>
          </button>
          <button
            onClick={handleReset}
            className="rounded-lg bg-rose-600/90 px-2.5 py-2 text-sm font-semibold text-white backdrop-blur hover:bg-rose-600 sm:px-3"
            title="Reset (T)"
            aria-label="Reset attempt"
          >
            ↺ <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-4 left-4 hidden items-end gap-3 sm:flex">
        <Gauge
          label="Speed"
          value={speedKmh.toFixed(0)}
          unit="km/h"
          big
        />
        <Gauge label="Steering" value={steeringDeg.toFixed(0) + '°'} unit="" />
        <GearIndicator gear={gear} className={gearColor[gear]} />
        {brake && (
          <div className="rounded-lg bg-rose-600/90 px-3 py-2 text-xs font-bold text-white">
            BRAKE
          </div>
        )}
        {reverse && (
          <div className="rounded-lg bg-sky-600/90 px-3 py-2 text-xs font-bold text-white">
            REVERSE
          </div>
        )}
      </div>

      <SteeringWheelControl />

      {mode === 'practice' && (
        <div className="pointer-events-none absolute bottom-44 left-3 right-3 flex flex-wrap gap-1.5 text-white sm:bottom-28 sm:left-4 sm:right-auto sm:gap-2">
          <Metric label="Contacts" value={String(collisionCount)} />
          <Metric label="Corrections" value={String(correctionCount)} />
          <Metric label="Curb" value={Number.isFinite(curbDistM) ? `${curbDistM.toFixed(2)} m` : '--'} />
          <Metric label="Angle" value={`${(Math.atan2(Math.sin(sim.vehicle.heading - (sim.targetArea?.yaw ?? 0)), Math.cos(sim.vehicle.heading - (sim.targetArea?.yaw ?? 0))) * 180 / Math.PI).toFixed(1)}°`} />
          <Metric label="Time" value={`${timeSec.toFixed(1)} s`} />
        </div>
      )}

      <div className="pointer-events-none absolute bottom-4 right-4 hidden rounded-xl bg-black/60 p-3 text-xs text-white/85 backdrop-blur sm:block">
        <div className="mb-2 font-semibold text-white">Controls</div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          <Hint k="W / ↑" v="Accelerate" />
          <Hint k="S / ↓" v="Brake" />
          <Hint k="A / ←" v="Steer left" />
          <Hint k="D / →" v="Steer right" />
          <Hint k="Space" v="Brake" />
          <Hint k="R" v="Toggle Drive / Reverse" />
          <Hint k="T" v="Reset" />
          <Hint k="C" v="Camera" />
          <Hint k="Gear selector" v="P / R / N / D" />
        </div>
      </div>

      <TouchControls />
      <CoachingBanner />
      <AttemptResult result={result} onFinish={handleFinish} />
    </div>
  )
}

function CoachingBanner() {
  const [instruction, setInstruction] = useState<CoachingInstruction | null>(null)
  const mode = useUI((state) => state.mode)
  const revision = useUI((state) => state.sceneRevision)
  useEffect(() => {
    const check = () => {
      setInstruction(getActiveDrill().getCoaching(sim.vehicle))
    }
    check()
    const interval = window.setInterval(check, 500)
    return () => clearInterval(interval)
  }, [revision])
  if (mode === 'exam' || !instruction) return null
  return (
    <div className="pointer-events-none absolute top-28 left-1/2 w-full max-w-2xl -translate-x-1/2 px-3 sm:top-16 sm:px-4">
      <div className="rounded-xl bg-black/70 px-4 py-3 text-sm text-white backdrop-blur">
        <div className="font-semibold text-emerald-300">
          {instruction.when && <span className="mr-2 text-[10px] uppercase tracking-wide text-emerald-200/60">{instruction.when}</span>}
          🧭 {instruction.what}
        </div>
        {instruction.why && (
          <div className="mt-1 text-xs text-white/60">{instruction.why}</div>
        )}
      </div>
    </div>
  )
}

function TouchControls() {
  const gear = useUI((state) => state.gear)
  const speed = useUI((state) => state.speedKmh)
  const steering = useUI((state) => state.steeringDeg)
  const gears: Array<'P' | 'R' | 'N' | 'D'> = ['P', 'R', 'N', 'D']

  const setAction = (action: 'left' | 'right' | 'accelerator' | 'brake', pressed: boolean) => {
    const value = pressed ? 1 : 0
    if (action === 'left') input.touch.steer = value
    if (action === 'right') input.touch.steer = -value
    if (action === 'accelerator') input.touch.accelerator = value
    if (action === 'brake') input.touch.brake = value
  }

  const holdProps = (action: 'left' | 'right' | 'accelerator' | 'brake') => ({
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
      event.preventDefault()
      event.currentTarget.setPointerCapture(event.pointerId)
      setAction(action, true)
    },
    onPointerUp: () => setAction(action, false),
    onPointerCancel: () => setAction(action, false),
    onLostPointerCapture: () => setAction(action, false),
  })

  const buttonClass = 'touch-none select-none rounded-lg border border-white/20 bg-black/65 font-semibold text-white shadow-lg backdrop-blur active:bg-emerald-400 active:text-slate-950'
  return (
    <>
      <div className="pointer-events-none fixed bottom-28 left-1/2 z-20 -translate-x-1/2 rounded-md bg-black/65 px-2 py-1 font-mono text-xs text-white sm:hidden">
        {speed.toFixed(0)} km/h · {steering.toFixed(0)}°
      </div>
      <div className="pointer-events-auto fixed bottom-4 right-4 z-20 flex gap-2 sm:hidden">
        <button aria-label="Accelerate" className={`${buttonClass} h-14 w-14 text-xs`} {...holdProps('accelerator')}>GO</button>
        <button aria-label="Brake" className={`${buttonClass} h-14 w-14 text-[10px]`} {...holdProps('brake')}>BRAKE</button>
        <button aria-label="Brake" className={`${buttonClass} h-14 w-14 text-[10px]`} {...holdProps('brake')}>STOP</button>
      </div>
      <div className="pointer-events-auto fixed bottom-[4.75rem] right-4 z-20 flex gap-1 rounded-lg bg-black/65 p-1 backdrop-blur sm:bottom-40" role="group" aria-label="Gear selector">
        {gears.map((value) => (
          <button
            key={value}
            type="button"
            aria-label={`Select gear ${value}`}
            aria-pressed={gear === value}
            onClick={() => {
              requestGearChange(value)
            }}
            className={`h-7 w-7 rounded text-xs font-bold sm:h-9 sm:w-9 sm:text-sm ${gear === value ? 'bg-emerald-300 text-slate-950' : 'text-white/70'}`}
          >
            {value}
          </button>
        ))}
      </div>
    </>
  )
}

function SteeringWheelControl() {
  const steeringDeg = useUI((state) => state.steeringDeg)
  const drag = useRef<{ startX: number; startSteer: number } | null>(null)
  const wheelRotation = (steeringDeg * Math.PI / 180) * INDIAN_HATCHBACK.steeringWheelRatio
  const steeringLimit = INDIAN_HATCHBACK.maxSteeringAngleDeg
  const steeringFraction = Math.max(-1, Math.min(1, steeringDeg / steeringLimit))
  const steeringLabel = Math.abs(steeringFraction) < 0.08 ? 'Center' : `${steeringFraction < 0 ? 'Left' : 'Right'} ${Math.round(Math.abs(steeringFraction) * 2) / 2}×`

  const updateFromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    // A longer, progressive drag makes the wheel calmer around centre while
    // still reaching full lock across the control surface.
    const raw = (event.clientX - drag.current.startX) / 150
    const deadZone = 0.045
    const shaped = Math.abs(raw) < deadZone ? 0 : Math.sign(raw) * ((Math.abs(raw) - deadZone) / (1 - deadZone))
    input.touch.steer = Math.max(-1, Math.min(1, drag.current.startSteer + shaped))
  }

  const endDrag = () => {
    drag.current = null
    input.touch.steer = 0
  }

  return (
    <div className="pointer-events-auto absolute bottom-24 left-4 z-20 flex flex-col items-center select-none sm:bottom-24">
      <div
        role="slider"
        aria-label="Steering wheel"
        aria-valuemin={-steeringLimit}
        aria-valuemax={steeringLimit}
        aria-valuenow={Math.round(steeringDeg)}
        aria-valuetext={`${steeringLabel}, ${Math.round(Math.abs(steeringFraction) * 100)}% lock`}
        tabIndex={0}
        onPointerDown={(event) => {
          event.preventDefault()
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { startX: event.clientX, startSteer: input.touch.steer }
        }}
        onPointerMove={updateFromPointer}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        className="relative h-[5.9rem] w-[5.9rem] touch-none rounded-full border-[0.5rem] border-slate-950/95 bg-gradient-to-br from-slate-700 to-slate-950 shadow-xl shadow-black/50 ring-1 ring-white/20 backdrop-blur"
        style={{ transform: `rotate(${wheelRotation}rad)` }}
      >
        <span className="pointer-events-none absolute inset-[-0.65rem] rounded-full border border-white/15" />
        <span className="pointer-events-none absolute left-1/2 top-[-0.72rem] h-2 w-1 -translate-x-1/2 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(253,224,71,0.8)]" />
        <span className="absolute left-1/2 top-1/2 h-1/2 w-1 -translate-x-1/2 -translate-y-full rounded-full bg-slate-300/80" />
        <span className="absolute left-1/2 top-1/2 h-1/2 w-1 -translate-x-1/2 -translate-y-full rotate-[120deg] rounded-full bg-slate-300/80" />
        <span className="absolute left-1/2 top-1/2 h-1/2 w-1 -translate-x-1/2 -translate-y-full -rotate-[120deg] rounded-full bg-slate-300/80" />
        <span className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-200/80 bg-slate-950" />
      </div>
      <div className="mt-1 flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white/85">
        <span>{steeringLabel}</span><span className="text-white/45">{Math.round(Math.abs(steeringFraction) * 100)}%</span>
      </div>
      <div className="mt-0.5 flex w-24 justify-between text-[8px] text-white/40"><span>Full L</span><span>½</span><span>Center</span><span>½</span><span>Full R</span></div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-black/65 px-2.5 py-1.5 backdrop-blur">
      <span className="mr-2 text-[10px] uppercase tracking-wide text-white/55">{label}</span>
      <span className="font-mono text-xs font-semibold">{value}</span>
    </div>
  )
}

function AttemptResult({ result, onFinish }: { result: ReturnType<typeof getActiveDrill>['evaluate'] extends (...args: never[]) => infer R ? R | null : null; onFinish: () => void }) {
  const [history, setHistory] = useState<AttemptRecord[]>([])
  const mode = useUI((state) => state.mode)
  const requestReset = useUI((state) => state.requestReset)
  const setResult = useUI((state) => state.setResult)

  useEffect(() => setHistory(loadAttempts()), [result])
  if (!result) return null

  const previous = history.filter((attempt) => attempt.drillId === sim.drillId).slice(1, 4)
  const closeResult = () => {
    sim.completion = null
    setResult(null)
  }

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <section className="w-full max-w-md rounded-xl border border-white/15 bg-slate-950/95 p-5 text-white shadow-2xl">
        <div className={`text-xs font-bold uppercase tracking-widest ${result.passed ? 'text-emerald-300' : 'text-amber-300'}`}>
          {mode === 'exam' ? 'Exam result' : 'Practice result'}
        </div>
        <h2 className="mt-2 text-2xl font-bold">{result.passed ? 'Manoeuvre passed' : 'Not passed'}</h2>
        <p className="mt-2 text-sm text-white/70">{result.message}</p>
        <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-3 border-y border-white/10 py-4">
          <ResultValue label="Time" value={`${result.metrics.timeSeconds.toFixed(1)} s`} />
          <ResultValue label="Contacts" value={String(result.metrics.collisions)} />
          <ResultValue label="Corrections" value={String(result.metrics.corrections)} />
          <ResultValue label="Moves F / R" value={`${result.metrics.forwardMoves} / ${result.metrics.reverseMoves}`} />
          <ResultValue label="Closest curb" value={`${result.metrics.minCurbDistanceM.toFixed(2)} m`} />
          <ResultValue label="Angle" value={`${result.metrics.finalAngleDeg.toFixed(1)}°`} />
          <ResultValue label="Target distance" value={`${result.metrics.distanceFromTargetM.toFixed(2)} m`} />
        </div>
        {previous.length > 0 && (
          <div className="mt-4">
            <div className="mb-2 text-xs font-semibold text-white/55">Previous attempts</div>
            <div className="space-y-1.5">
              {previous.map((attempt) => (
                <div key={attempt.id} className="flex justify-between text-xs text-white/70">
                  <span>{new Date(attempt.recordedAt).toLocaleDateString()} · {attempt.mode}</span>
                  <span>{attempt.result.passed ? 'Passed' : 'Not passed'} · {attempt.result.metrics.timeSeconds.toFixed(1)} s</span>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="mt-5 flex justify-end gap-2">
          {mode === 'practice' && (
            <button onClick={closeResult} className="rounded-lg border border-white/20 px-3 py-2 text-sm hover:bg-white/10">
              Adjust
            </button>
          )}
          <button onClick={requestReset} className="rounded-lg bg-emerald-300 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-200">
            Retry
          </button>
          {mode === 'practice' && <button onClick={onFinish} className="rounded-lg bg-white/10 px-3 py-2 text-sm hover:bg-white/15">Finish again</button>}
        </div>
      </section>
    </div>
  )
}

function ResultValue({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wide text-white/45">{label}</div>
      <div className="mt-0.5 font-mono text-sm">{value}</div>
    </div>
  )
}

function Gauge({
  label,
  value,
  unit,
  big = false,
}: {
  label: string
  value: string
  unit: string
  big?: boolean
}) {
  return (
    <div
      className={
        'rounded-xl bg-black/60 backdrop-blur ' +
        (big ? 'px-5 py-3' : 'px-3 py-2')
      }
    >
      <div className="text-[10px] uppercase tracking-wider text-white/60">
        {label}
      </div>
      <div
        className={
          'font-mono font-bold leading-none text-white ' +
          (big ? 'text-4xl' : 'text-2xl')
        }
      >
        {value}
        {unit && (
          <span className="ml-1 text-xs font-normal text-white/60">{unit}</span>
        )}
      </div>
    </div>
  )
}

function GearIndicator({
  gear,
  className,
}: {
  gear: string
  className: string
}) {
  return (
    <div className="flex flex-col items-center rounded-xl bg-black/60 px-4 py-2 backdrop-blur">
      <div className="text-[10px] uppercase tracking-wider text-white/60">Gear</div>
      <div
        className={
          'mt-1 flex h-10 w-10 items-center justify-center rounded-lg ' +
          className +
          ' text-xl font-bold text-white'
        }
      >
        {gear}
      </div>
    </div>
  )
}

function Hint({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center gap-2">
      <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white">
        {k}
      </kbd>
      <span className="text-white/70">{v}</span>
    </div>
  )
}
