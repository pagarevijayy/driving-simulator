// Onboarding overlay — shown on first entry into the simulator.

import { useState } from 'react'

export function OnboardingOverlay() {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem('pp_onboarding_dismissed') === '1'
    } catch {
      return false
    }
  })

  if (dismissed) return null

  const dismiss = () => {
    try {
      localStorage.setItem('pp_onboarding_dismissed', '1')
    } catch {}
    setDismissed(true)
  }

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-slate-900/95 p-6 text-white shadow-2xl">
        <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
          Cockpit & Mirror Training
        </div>
        <h2 className="mt-1 mb-2 text-xl font-bold">How to Practice Spatial Awareness</h2>
        <p className="mb-4 text-sm text-white/70">
          Use all three live mirrors (your car&apos;s side flank is in the inner quarter of each mirror), the 360° top minimap, and the Reverse Camera.
        </p>

        <div className="mb-4 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs text-amber-100/90">
          <span className="font-bold text-amber-300">Reading the guides: </span>
          Follow the <b className="text-white">white dashed line</b> in <b>D</b> and <b className="text-sky-300">blue-white line</b> in <b>R</b> (arrows show direction). The <b className="text-yellow-300">yellow pin &amp; ground bar</b> mark where to align or what to spot in your mirror.
        </div>

        <ol className="mb-5 space-y-2.5 text-sm text-white/90">
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400 font-bold text-slate-950">1</span>
            <span>Press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">W</kbd> or <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">↑</kbd> to start in <b>D (Drive)</b>, or press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">R</kbd> for <b>Reverse</b> (below 1 km/h).</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400 font-bold text-slate-950">2</span>
            <span>Hold <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">W</kbd> / <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">↑</kbd> for throttle, <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">S</kbd> / <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">↓</kbd> or <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">Space</kbd> to brake.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400 font-bold text-slate-950">3</span>
            <span>Steer with <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">A</kbd>/<kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">D</kbd> (press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">F</kbd> to hold wheel angle on release), step exact <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">0.1</kbd> turns with <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">,</kbd>/<kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">.</kbd> or <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">Shift+A/D</kbd>, drag the wheel, or tap <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">1</kbd>–<kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">7</kbd>.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400 font-bold text-slate-950">4</span>
            <span>Drag any mirror, camera, or coaching banner to place it anywhere (or press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">G</kbd> / <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">✕</kbd> to hide the banner). Press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">P</kbd> or <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">Enter</kbd> when parked.</span>
          </li>
        </ol>

        <button
          onClick={dismiss}
          className="w-full rounded-xl bg-emerald-400 py-2.5 font-semibold text-slate-950 transition hover:bg-emerald-300"
        >
          Got it — let&apos;s drive
        </button>
      </div>
    </div>
  )
}
