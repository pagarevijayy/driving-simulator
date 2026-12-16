// Landing page: concise, accurate value proposition + cockpit feature preview.

interface Props {
  onStart: () => void
}

export default function LandingPage({ onStart }: Props) {
  return (
    <div className="min-h-screen overflow-y-auto overflow-x-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/15 text-xl ring-1 ring-emerald-400/30">🚗</span>
          <div>
            <span className="font-bold tracking-tight">Practice Parking</span>
            <span className="ml-2 hidden rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 sm:inline">
              Free &amp; Unlimited
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={onStart}
            className="rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-300 sm:text-sm"
          >
            Open Simulator
          </button>
          <a
            href="https://pagarevijayy.gumroad.com/l/driving"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden shrink-0 rounded-lg border border-rose-300/25 bg-rose-400/10 px-3 py-2 text-xs font-semibold text-rose-100 transition hover:bg-rose-400/20 sm:inline-flex sm:text-sm"
          >
            ❤️ Support
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-12 pt-4 sm:px-8 sm:pt-10">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/75">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              3D Parking &amp; Mirror Simulator · RHD &amp; LHD
            </div>
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl md:text-6xl">
              Master tight spots
              <span className="block bg-gradient-to-r from-emerald-300 via-cyan-300 to-sky-400 bg-clip-text text-transparent">
                in one smooth go.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">
              Build real spatial awareness before you get on the road. Practice parallel
              parking, 90° reverse bays, angled bays, and pulling out of tight spots using
              live side &amp; rearview mirrors, a 360° top minimap, and a backup camera.
            </p>
            <div className="mt-7 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4">
              <button
                onClick={onStart}
                className="rounded-xl bg-emerald-400 px-6 py-3.5 text-center text-base font-bold text-slate-950 shadow-lg shadow-emerald-400/25 transition hover:bg-emerald-300"
              >
                Start a practice drive →
              </button>
              <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs text-white/75">
                <div className="text-[10px] uppercase tracking-wide text-white/40">Vehicles &amp; Traffic</div>
                <div className="font-semibold text-white">Hatchback · Sedan · SUV · RHD / LHD</div>
              </div>
            </div>
            <p className="mt-3 text-xs text-white/45">
              4 camera views (1st-Person Cockpit, Top View, 3rd-Person, Reverse) · No time limits · Keyboard or touch
            </p>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <PromiseStat value="10" label="drills" />
              <PromiseStat value="3" label="live mirrors" />
              <PromiseStat value="4" label="camera views" />
              <PromiseStat value="∞" label="free practice" />
            </div>
          </div>

          {/* Interactive-style Cockpit Feature Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-white/15 bg-slate-900/90 p-4 shadow-2xl">
              <div className="mb-3 flex items-center justify-between text-xs text-white/60">
                <span className="font-semibold text-emerald-300">Live Mirror &amp; Camera Suite</span>
                <span>RHD · Left-side traffic</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <MiniTile title="Left Mirror" badge="Shows car flank" color="border-slate-600" />
                <MiniTile title="360° Top" badge="Overhead path" color="border-emerald-500/60" />
                <MiniTile title="Right Mirror" badge="Curb &amp; bay line" color="border-slate-600" />
              </div>
              <div className="mt-3 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-2.5 text-xs text-amber-100">
                <span className="font-bold text-amber-300">Step 1 · </span>
                Align your shoulder/B-pillar with the yellow pin &amp; stop bar, then steer Full lock toward the curb.
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-sky-400/30 bg-sky-400/10 p-3">
                  <div className="font-semibold text-sky-300">Reverse Camera</div>
                  <div className="mt-1 text-[11px] text-white/65">Auto-activates in R with dynamic steering guide lines &amp; ultrasonic beeps.</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="font-semibold text-white">Tight Spot Mode</div>
                  <div className="mt-1 text-[11px] text-white/65">Normal, Hard, and Tight (~20 cm margin) bays + 1–7 steering lock presets.</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <section id="features" className="border-t border-white/10 px-5 py-8 sm:px-8">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 md:gap-4">
          <Feature
            icon="🪞"
            title="Real Side & Rear Mirrors"
            desc="Horizontally mirrored ORVMs showing your own car's rear flank against bay lines."
          />
          <Feature
            icon="🎯"
            title="10 Precision Drills"
            desc="Parallel, 90° reverse/forward bay, 45° angled, tight-spot exit, S-curve, hill start."
          />
          <Feature
            icon="🧭"
            title="Step-by-Step Coach"
            desc="Yellow 3D reference pins, steering lock presets (1–7), and contextual warnings."
          />
          <Feature
            icon="📡"
            title="360° + Parking Sensors"
            desc="Overhead minimap, Reverse Camera distance zones, and ultrasonic proximity radar."
          />
        </div>
      </section>
    </div>
  )
}

function MiniTile({ title, badge, color }: { title: string; badge: string; color: string }) {
  return (
    <div className={`rounded-lg border ${color} bg-slate-950/80 p-2.5 text-center`}>
      <div className="text-[11px] font-semibold text-white">{title}</div>
      <div className="mt-0.5 text-[10px] text-white/55">{badge}</div>
    </div>
  )
}

function Feature({ icon, title, desc }: { icon: string; title: string; desc: string }) {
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
