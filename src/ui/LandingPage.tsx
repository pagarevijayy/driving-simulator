// Landing page: hero + CTA, following §16 headline/subhead/CTA but light.
// Full multi-section marketing comes later.

interface Props {
  onStart: () => void
}

export default function LandingPage({ onStart }: Props) {
  return (
    <div className="fixed inset-0 flex flex-col bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-5 md:px-10">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🚗</span>
          <span className="font-semibold tracking-tight">Driving Simulator</span>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 px-6 md:px-10">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-center pt-10 md:pt-20">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/70">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            India-first · RHD · Left-side traffic
          </div>
          <h1 className="text-5xl font-extrabold leading-tight tracking-tight md:text-7xl">
            Learn to Drive.
            <span className="block bg-gradient-to-r from-emerald-300 via-cyan-300 to-sky-400 bg-clip-text text-transparent">
              Practice Before You Drive.
            </span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-white/70 md:text-xl">
            Master Indian parking and driving-test manoeuvres in an interactive
            3D simulator. RHD hatchback, Indian road markings, km/h, metres,
            and a virtual instructor built for your licence test.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <button
              onClick={onStart}
              className="rounded-xl bg-emerald-400 px-6 py-3.5 text-base font-semibold text-slate-950 shadow-lg shadow-emerald-400/30 transition hover:bg-emerald-300"
            >
              Start Practicing →
            </button>
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/75">
              <div className="text-[10px] uppercase tracking-wide text-white/40">Vehicle</div>
              <div className="font-semibold text-white">Compact RHD hatchback</div>
            </div>
          </div>
          <p className="mt-4 text-xs text-white/40">
            Practice and exam modes · WASD / Arrows · R reverse · T reset · C views
          </p>
        </div>
      </main>

      {/* Feature strip */}
      <section
        id="features"
        className="border-t border-white/10 px-6 py-8 md:px-10"
      >
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-4 md:grid-cols-4">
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
