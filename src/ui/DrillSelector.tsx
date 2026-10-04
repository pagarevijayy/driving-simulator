// Drill selector — a horizontal bar above the simulator HUD.
// Clicking a drill calls its setup() and switches the active drill.

import { useState } from 'react'
import { FreeDriveDrill } from '../drills/FreeDriveDrill'
import { ParallelParkingDrill } from '../drills/ParallelParkingDrill'
import { useUI } from '../sim/store'

const DRILLS = [FreeDriveDrill, ParallelParkingDrill]

export function DrillSelector() {
  const [activeId, setActiveId] = useState(DRILLS[0].id)
  const requestReset = useUI((s) => s.requestReset)

  const switchDrill = (id: string) => {
    const drill = DRILLS.find((d) => d.id === id)
    if (!drill) return
    drill.setup()
    setActiveId(id)
    // Bump resetCount so the sim loop notices.
    requestReset()
  }

  return (
    <div className="flex gap-2">
      {DRILLS.map((d) => (
        <button
          key={d.id}
          onClick={() => switchDrill(d.id)}
          className={`rounded-lg px-3 py-2 text-sm font-medium backdrop-blur transition ${
            activeId === d.id
              ? 'bg-emerald-400 text-slate-950'
              : 'bg-black/60 text-white/80 hover:bg-black/80'
          }`}
        >
          {d.name}
        </button>
      ))}
    </div>
  )
}
