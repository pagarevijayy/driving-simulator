import { useEffect, useState } from 'react'
import { FreeDriveDrill } from '../drills/FreeDriveDrill'
import { ParallelParkingDrill } from '../drills/ParallelParkingDrill'
import { ManeuverDrills } from '../drills/ManeuverDrills'
import { loadAttempts, type AttemptRecord } from '../drills/attemptHistory'
import { sim, useUI } from '../sim/store'
import { setActiveDrill } from '../sim/SimulationLoop'

const DRILLS = [FreeDriveDrill, ParallelParkingDrill, ...ManeuverDrills]

export function DrillSelector() {
  const [activeId, setActiveId] = useState(sim.drillId)
  const [attempts, setAttempts] = useState<AttemptRecord[]>(loadAttempts)
  const result = useUI((state) => state.result)
  const sceneRevision = useUI((state) => state.sceneRevision)
  const mode = useUI((state) => state.mode)
  const setMode = useUI((state) => state.setMode)

  useEffect(() => setAttempts(loadAttempts()), [result, sceneRevision])

  const selected = DRILLS.find((drill) => drill.id === activeId) ?? FreeDriveDrill
  const drillAttempts = attempts.filter((attempt) => attempt.drillId === activeId)
  const passCount = drillAttempts.filter((attempt) => attempt.result.passed).length
  const bestTime = drillAttempts
    .filter((attempt) => attempt.result.passed)
    .reduce((best, attempt) => Math.min(best, attempt.result.metrics.timeSeconds), Infinity)

  const chooseDrill = (id: string) => {
    setActiveDrill(id)
    setActiveId(id)
  }

  const chooseMode = (nextMode: 'practice' | 'exam') => {
    if (nextMode === mode) return
    setActiveDrill(activeId)
    setMode(nextMode)
    sim.isTestMode = nextMode === 'exam'
    useUI.getState().setCamera('driver')
  }

  return (
    <div className="flex items-center gap-2 rounded-lg bg-black/60 p-1.5 text-white backdrop-blur">
      <select
        aria-label="Choose driving drill"
        value={activeId}
        onChange={(event) => {
          chooseDrill(event.target.value)
          event.currentTarget.blur()
        }}
        className="max-w-36 bg-transparent px-2 py-1.5 text-sm font-medium outline-none sm:max-w-52"
      >
        {DRILLS.map((drill) => (
          <option key={drill.id} value={drill.id} className="bg-slate-900">
            {drill.name}
          </option>
        ))}
      </select>
      <div className="flex rounded-md bg-white/10 p-0.5" role="group" aria-label="Driving mode">
        {(['practice', 'exam'] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={mode === option}
            onClick={() => chooseMode(option)}
            className={`rounded px-2 py-1 text-xs font-semibold capitalize ${mode === option ? 'bg-emerald-300 text-slate-950' : 'text-white/70 hover:text-white'}`}
          >
            {option}
          </button>
        ))}
      </div>
      {activeId !== 'free-drive' && (
        <span className="hidden border-l border-white/15 pl-2 text-[11px] text-white/70 xl:inline" aria-live="polite">
          {selected.icon} {drillAttempts.length} attempts · {passCount} passed · best {Number.isFinite(bestTime) ? `${bestTime.toFixed(1)}s` : '--'}
        </span>
      )}
    </div>
  )
}
