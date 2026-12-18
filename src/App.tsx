import { useCallback, useEffect, useRef, useState } from 'react'
import LandingPage from './ui/LandingPage'
import Simulator from './ui/Simulator'
import { sim, useUI } from './sim/store'
import {
  trackDrillStarted,
  trackSimulatorEntered,
  trackSimulatorExited,
} from './analytics/posthog'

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

function getDrillFromSearch(search: string): string | null {
  const params = new URLSearchParams(search)
  const drill = params.get('drill')
  return drill && VALID_DRILL_IDS.has(drill) ? drill : null
}

function getInitialState(): boolean {
  if (typeof window === 'undefined') return false
  const initialDrill = getDrillFromSearch(window.location.search)
  if (initialDrill) {
    sim.drillId = initialDrill
    return true
  }
  return false
}

export default function App() {
  const [started, setStarted] = useState(getInitialState)
  const trackedInitialEntry = useRef(false)

  useEffect(() => {
    if (started && !trackedInitialEntry.current) {
      trackedInitialEntry.current = true
      const ui = useUI.getState()
      trackSimulatorEntered(sim.drillId, 'deep_link')
      trackDrillStarted({
        drillId: sim.drillId,
        mode: ui.mode,
        vehicleId: ui.vehicleId,
        difficulty: ui.difficulty,
        trafficSide: ui.trafficSide,
        trigger: 'entry',
      })
    }
  }, [])

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const state = event.state as { view?: string; drillId?: string } | null
      const urlDrill = getDrillFromSearch(window.location.search)
      if (state?.view === 'simulator' || urlDrill) {
        const nextDrill = state?.drillId ?? urlDrill
        if (nextDrill && VALID_DRILL_IDS.has(nextDrill)) {
          sim.drillId = nextDrill
        }
        setStarted(true)
      } else {
        setStarted(false)
      }
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const handleStart = useCallback((drillId?: string) => {
    const targetDrill = drillId && VALID_DRILL_IDS.has(drillId) ? drillId : sim.drillId
    sim.drillId = targetDrill
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.set('drill', targetDrill)
      window.history.pushState({ view: 'simulator', drillId: targetDrill }, '', `${url.pathname}${url.search}`)
    }
    const ui = useUI.getState()
    trackSimulatorEntered(targetDrill, 'landing')
    trackDrillStarted({
      drillId: targetDrill,
      mode: ui.mode,
      vehicleId: ui.vehicleId,
      difficulty: ui.difficulty,
      trafficSide: ui.trafficSide,
      trigger: 'entry',
    })
    setStarted(true)
  }, [])

  const handleExit = useCallback(() => {
    trackSimulatorExited(sim.drillId)
    if (typeof window !== 'undefined') {
      const state = window.history.state as { view?: string } | null
      if (state?.view === 'simulator') {
        window.history.back()
        return
      }
      const url = new URL(window.location.href)
      url.searchParams.delete('drill')
      window.history.pushState({ view: 'landing' }, '', `${url.pathname}${url.search}`)
    }
    setStarted(false)
  }, [])

  if (started) {
    return <Simulator onExit={handleExit} />
  }
  return <LandingPage onStart={handleStart} />
}
