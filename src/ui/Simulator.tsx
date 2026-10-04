// Simulator UI: Canvas + HUD overlay + controls hint + reset/camera buttons.

import { useCallback, useEffect, useState } from 'react'
import { Scene } from '../three/Scene'
import { useKeyboardControls } from './useKeyboardControls'
import { useUI, sim } from '../sim/store'
import { DrillSelector } from './DrillSelector'
import { OnboardingOverlay } from './OnboardingOverlay'
import { ParallelParkingDrill } from '../drills/ParallelParkingDrill'
import { FreeDriveDrill } from '../drills/FreeDriveDrill'
import type { CoachingInstruction } from '../drills/DrivingDrill'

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
  const cycleCamera = useUI((s) => s.cycleCamera)
  const requestReset = useUI((s) => s.requestReset)

  const handleReset = useCallback(() => requestReset(), [requestReset])
  const handleCamera = useCallback(() => cycleCamera(), [cycleCamera])

  const gearColor: Record<string, string> = {
    P: 'bg-zinc-500',
    R: 'bg-rose-500',
    N: 'bg-zinc-400',
    D: 'bg-emerald-500',
  }

  return (
    <div className="fixed inset-0">
      <div className="absolute inset-0">
        <Scene />
      </div>

      <OnboardingOverlay />

      <div className="pointer-events-none absolute top-0 left-0 right-0 flex items-start justify-between p-4">
        <div className="pointer-events-auto flex items-center gap-3">
          <button
            onClick={onExit}
            className="rounded-lg bg-black/60 px-3 py-2 text-sm font-medium text-white backdrop-blur hover:bg-black/80"
            aria-label="Back to home"
          >
            ← Home
          </button>
          <div className="rounded-lg bg-black/60 px-3 py-2 text-sm text-white/90 backdrop-blur">
            <div className="font-semibold leading-tight">Practice Parking</div>
            <div className="text-[11px] text-white/60 leading-tight">
              India · RHD · Left-side traffic · Metric
            </div>
          </div>
          <DrillSelector />
        </div>

        <div className="pointer-events-auto flex gap-2">
          <button
            onClick={handleCamera}
            className="rounded-lg bg-black/60 px-3 py-2 text-sm text-white backdrop-blur hover:bg-black/80"
            title="Cycle camera (C)"
          >
            📷 {camera === 'chase' ? 'Chase' : 'Top'}
          </button>
          <button
            onClick={handleReset}
            className="rounded-lg bg-rose-600/90 px-3 py-2 text-sm font-semibold text-white backdrop-blur hover:bg-rose-600"
            title="Reset (R)"
          >
            ↺ Reset
          </button>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-4 left-4 flex items-end gap-3">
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

      <div className="pointer-events-none absolute bottom-4 right-4 rounded-xl bg-black/60 p-3 text-xs text-white/85 backdrop-blur">
        <div className="mb-2 font-semibold text-white">Controls</div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          <Hint k="W / ↑" v="Accelerate" />
          <Hint k="S / ↓" v="Brake / Reverse" />
          <Hint k="A / ←" v="Steer left" />
          <Hint k="D / →" v="Steer right" />
          <Hint k="Space" v="Brake" />
          <Hint k="R" v="Reset" />
          <Hint k="C" v="Camera" />
          <Hint k="1 / 2 / 3 / 4" v="P / R / N / D" />
        </div>
      </div>

      <CoachingBanner />
    </div>
  )
}

function CoachingBanner() {
  const [instruction, setInstruction] = useState<CoachingInstruction | null>(null)
  useEffect(() => {
    const check = () => {
      const v = sim.vehicle
      const activeDrill =
        sim.drillId === 'parallel-parking' ? ParallelParkingDrill : FreeDriveDrill
      setInstruction(activeDrill.getCoaching(v))
    }
    check()
    const interval = window.setInterval(check, 500)
    return () => clearInterval(interval)
  }, [])
  if (!instruction) return null
  return (
    <div className="pointer-events-none absolute top-16 left-1/2 w-full max-w-2xl -translate-x-1/2 px-4">
      <div className="rounded-xl bg-black/70 px-4 py-3 text-sm text-white backdrop-blur">
        <div className="font-semibold text-emerald-300">
          🧭 {instruction.what}
        </div>
        {instruction.why && (
          <div className="mt-1 text-xs text-white/60">{instruction.why}</div>
        )}
      </div>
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
