// Landing page: a concise, search-friendly promise before the simulator.

interface Props {
  onStart: () => void
}

export default function LandingPage({ onStart }: Props) {
  return (
    <div className="min-h-screen overflow-y-auto overflow-x-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
      {/* Header */}
      <header className="flex items-center justify-between gap-4 px-5 py-5 sm:px-6 md:px-10">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🚗</span>
          <span className="font-semibold tracking-tight">Practice Parking</span>
        </div>
        <a
          href="https://pagarevijayy.gumroad.com/l/driving"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-lg border border-rose-300/25 bg-rose-400/10 px-3 py-2 text-xs font-semibold text-rose-100 transition hover:bg-rose-400/20 sm:px-4 sm:text-sm"
        >
          ❤️ Support the Project
        </a>
      </header>

      {/* Hero */}
      <main className="px-5 pb-12 sm:px-6 md:px-10">
        <div className="mx-auto flex min-h-[calc(100vh-88px)] max-w-5xl flex-col items-start justify-center py-10 md:py-20">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/70">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            India-first · RHD · Left-side traffic
          </div>
          <h1 className="max-w-4xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl md:text-7xl">
            Build confidence before
            <span className="block bg-gradient-to-r from-emerald-300 via-cyan-300 to-sky-400 bg-clip-text text-transparent">
              you drive on the road.
            </span>
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg md:text-xl">
            Practice the moments that make new drivers nervous: parallel parking,
            reverse bays, hill starts, tight turns and lane changes. Every attempt
            uses an RHD hatchback, Indian road geometry, live guidance and real
            collision feedback.
          </p>
          <div className="mt-8 flex w-full flex-col items-stretch gap-3 sm:mt-10 sm:w-auto sm:flex-row sm:items-center sm:gap-4">
            <button
              onClick={onStart}
              className="rounded-xl bg-emerald-400 px-6 py-3.5 text-center text-base font-semibold text-slate-950 shadow-lg shadow-emerald-400/30 transition hover:bg-emerald-300"
            >
              Start a practice drive →
            </button>
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/75 sm:min-w-52">
              <div className="text-[10px] uppercase tracking-wide text-white/40">Vehicle</div>
              <div className="font-semibold text-white">RHD hatchback · metric</div>
            </div>
          </div>
          <p className="mt-4 max-w-xl text-xs leading-relaxed text-white/40">
            Start in Top View · switch to Driver, Chase or Reverse Camera · no account required
          </p>
          <div className="mt-10 grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
            <PromiseStat value="9" label="manoeuvres" />
            <PromiseStat value="4" label="road layouts" />
            <PromiseStat value="3" label="camera views" />
            <PromiseStat value="∞" label="practice runs" />
          </div>
        </div>
      </main>

      {/* Feature strip */}
      <section
        id="features"
        className="border-t border-white/10 px-6 py-8 md:px-10"
      >
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 md:gap-4">
          <Feature
            icon="🚗"
            title="RHD Hatchback"
            desc="Driver on the right. Left-side traffic. Metric."
          />
          <Feature
            icon="🎯"
            title="9 Manoeuvres"
            desc="Parking, reverse S, turns, hill starts and pull-overs."
          />
          <Feature
            icon="🧭"
            title="Virtual Instructor"
            desc="WHAT to do, WHEN, and WHY — like a real instructor."
          />
          <Feature
            icon="📊"
            title="Progress Tracking"
            desc="Attempts, passes and best times — stored locally."
          />
        </div>
      </section>
    </div>
  )
}

function Feature({
  icon,
  title,
  desc,
}: {
  icon: string
  title: string
  desc: string
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className="mb-2 text-2xl">{icon}</div>
      <div className="text-sm font-semibold text-white">{title}</div>
      <div className="mt-1 text-xs leading-relaxed text-white/60">{desc}</div>
    </div>
  )
}

function PromiseStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5">
      <div className="text-xl font-bold text-emerald-300">{value}</div>
      <div className="text-[11px] uppercase tracking-wide text-white/50">{label}</div>
    </div>
  )
}
