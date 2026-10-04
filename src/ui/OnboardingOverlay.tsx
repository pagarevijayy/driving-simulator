// Onboarding overlay — shown when the user first enters the simulator.
// Addresses the "I couldn't run the car" UX gap: clearly explains that
// the car starts in Park and how to switch to Drive.

import { useState } from 'react'

export function OnboardingOverlay() {
  const [dismissed, setDismissed] = useState(false)

  // LocalStorage persistence so it doesn't nag every session.
  if (dismissed) return null

  const dismiss = () => {
    try { localStorage.setItem('pp_onboarding_dismissed', '1') } catch {}
    setDismissed(true)
  }

  // Check localStorage on mount.
  if (!dismissed) {
    try {
      if (localStorage.getItem('pp_onboarding_dismissed') === '1') {
        setDismissed(true)
        return null
      }
    } catch {}
  }

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="mx-4 max-w-lg rounded-2xl border border-white/10 bg-slate-900/95 p-6 shadow-2xl">
        <h2 className="mb-1 text-xl font-bold text-white">Welcome!</h2>
        <p className="mb-4 text-sm text-white/70">
          Here's how to get moving. The car starts in <span className="font-semibold text-amber-300">P (Park)</span>.
        </p>

        <ol className="mb-5 space-y-2.5 text-sm text-white/90">
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400 font-bold text-slate-950">1</span>
            <span>Press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">4</kbd> to shift into <b>D (Drive)</b></span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400 font-bold text-slate-950">2</span>
            <span>Hold <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">W</kbd> to accelerate</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400 font-bold text-slate-950">3</span>
            <span>Use <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">A</kbd>/<kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">D</kbd> to steer, <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">Space</kbd> to brake</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400 font-bold text-slate-950">4</span>
            <span>Press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">R</kbd> (or <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">2</kbd>) for Reverse, then <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">S</kbd> to back up</span>
          </li>
        </ol>

        <p className="mb-4 text-xs text-white/50">
          Tip: press <kbd className="rounded bg-white/10 px-1 py-0.5 font-mono">C</kbd> to switch views, and <kbd className="rounded bg-white/10 px-1 py-0.5 font-mono">T</kbd> to reset.
        </p>

        <button
          onClick={dismiss}
          className="w-full rounded-xl bg-emerald-400 py-2.5 font-semibold text-slate-950 transition hover:bg-emerald-300"
        >
          Got it — let's drive
        </button>
      </div>
    </div>
  )
}
