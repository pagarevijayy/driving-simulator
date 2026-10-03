import { useState } from 'react'
import LandingPage from './ui/LandingPage'
import Simulator from './ui/Simulator'

export default function App() {
  const [started, setStarted] = useState(false)

  if (started) {
    return <Simulator onExit={() => setStarted(false)} />
  }
  return <LandingPage onStart={() => setStarted(true)} />
}
