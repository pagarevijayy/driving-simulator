import { useState } from 'react'
import LandingPage from './ui/LandingPage'
import Simulator from './ui/Simulator'
import { sim } from './sim/store'

const VALID_DRILL_IDS = new Set([
  'parallel-parking',
  'reverse-bay-parking',
  'forward-bay-parking',
  'angled-parking',
  'pulling-out-tight-spot',
  'reverse-s',
  'three-point-turn',
  'u-turn',
  'hill-start',
  'pull-over-reverse',
  'free-drive',
])

function getInitialDrillFromUrl(): string | null {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.search)
  const drill = params.get('drill')
  if (drill && VALID_DRILL_IDS.has(drill)) return drill
  return null
}

export default function App() {
  const [started, setStarted] = useState(() => {
    const initialDrill = getInitialDrillFromUrl()
    if (initialDrill) {
      sim.drillId = initialDrill
      return true
    }
    return false
  })

  const handleStart = (drillId?: string) => {
    if (drillId && VALID_DRILL_IDS.has(drillId)) {
      sim.drillId = drillId
    }
    setStarted(true)
  }

  if (started) {
    return <Simulator onExit={() => setStarted(false)} />
  }
  return <LandingPage onStart={handleStart} />
}
