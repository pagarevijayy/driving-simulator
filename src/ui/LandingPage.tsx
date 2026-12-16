// Landing page: high-converting, SEO & AI-discovery-friendly overview with
// interactive drill launcher, cockpit visual preview, learning workflow, and FAQ.

import { FreeDriveDrill } from '../drills/FreeDriveDrill'
import { ManeuverDrills } from '../drills/ManeuverDrills'
import { ParallelParkingDrill } from '../drills/ParallelParkingDrill'

interface Props {
  onStart: (drillId?: string) => void
}

const DRILLS = [ParallelParkingDrill, ...ManeuverDrills, FreeDriveDrill]

const DRILL_TAGS: Record<string, string> = {
  'parallel-parking': 'RTO & Street Classic',
  'reverse-bay-parking': 'Mall & Basement Bay',
  'forward-bay-parking': 'Beginner Friendly',
  'angled-parking': '45° Diagonal Bay',
  'pulling-out-tight-spot': 'Tight Edge Control',
  'reverse-s': 'RTO H / S-Track',
  'three-point-turn': 'Narrow Street 180°',
  'u-turn': 'Single-Arc Turn',
  'hill-start': '8% Slope Rollback',
  'pull-over-reverse': 'Curb Mirror Alignment',
  'free-drive': '1–6 Lane Open Road',
}

const FAQS: { q: string; a: string }[] = [
  {
    q: 'Is Practice Parking free to play without signing up?',
    a: 'Yes. Practice Parking runs 100% in your browser with all 10 structured parking and driving drills plus Free Drive unlocked immediately — no account, download, or time limit.',
  },
  {
    q: 'Does it support both Right-Hand Drive (India, UK, Australia) and Left-Hand Drive (US, Europe)?',
    a: 'Yes. It opens with India-first RHD (left-side traffic, metric units) by default and lets you switch to LHD (right-side traffic) and mph inside Setup with one click. Every bay, mirror, and reference pin flips automatically.',
  },
  {
    q: 'How do the side mirrors, rearview mirror, and 360° camera work?',
    a: 'In 1st-Person Cockpit view, three live WebGL mirrors render simultaneously: horizontally mirrored left and right side mirrors (showing your own car’s rear flank for curb alignment), a center rearview mirror, a 360° overhead minimap, and an auto-activating Reverse Camera with dynamic steering guide lines.',
  },
  {
    q: 'Can I move the mirrors and instruction panel to suit my screen?',
    a: 'Yes. You can drag and drop any mirror (Left, Rearview, Right), the 360° Top Minimap, the Reverse Camera, and the yellow coaching instruction banner anywhere on your screen. Double-click any item or click Reset Layout to restore defaults.',
  },
  {
    q: 'How do I steer smoothly in tight spots at slow speeds?',
    a: 'Keyboard steering (A/D or Left/Right) uses progressive slow-speed shaping so short taps nudge the wheel gently instead of snapping to full lock. Hold Shift while steering for ultra-fine edge control, use presets 1–7, or drag the on-screen steering wheel.',
  },
  {
    q: 'How can I prepare for an Indian RTO or road driving test?',
    a: 'Use Watch Demo to learn the mirror checkpoints first, practice with yellow 3D reference pins and ultrasonic sensors, then switch to Exam Mode — which locks you into the driver cockpit with only the 3 mirrors and scores your final angle, collisions, and curb gap in centimeters.',
  },
]

export default function LandingPage({ onStart }: Props) {
  return (
    <div className="min-h-screen overflow-y-auto overflow-x-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/15 text-xl ring-1 ring-emerald-400/30">
              🚗
            </span>
            <div>
              <span className="font-bold tracking-tight">Practice Parking</span>
              <span className="ml-2 hidden rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 sm:inline">
                Free 3D Simulator
              </span>
            </div>
          </div>

          <nav aria-label="Landing page navigation" className="hidden items-center gap-6 text-xs font-medium text-white/75 md:flex">
            <a href="#drills" className="transition hover:text-emerald-300">10 Drills</a>
            <a href="#cockpit" className="transition hover:text-emerald-300">Mirrors &amp; Cockpit</a>
            <a href="#how-it-works" className="transition hover:text-emerald-300">How It Works</a>
            <a href="#faq" className="transition hover:text-emerald-300">FAQ</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onStart()}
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
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-5 pb-14 pt-12 sm:px-8 sm:pb-20 sm:pt-16 lg:pt-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-7">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs text-white/80">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Browser 3D Driving &amp; Parking Simulator · RHD &amp; LHD · No Sign-up
              </div>
              <h1 className="text-4xl font-extrabold leading-[1.16] tracking-tight sm:text-5xl sm:leading-[1.15] md:text-6xl md:leading-[1.14]">
                Master tight spots
                <span className="mt-2 block bg-gradient-to-r from-emerald-300 via-cyan-300 to-sky-400 bg-clip-text text-transparent">
                  in one smooth go.
                </span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-white/75 sm:text-lg sm:leading-8">
                Build real mirror judgement and spatial awareness before you drive on the road.
                Practice parallel parking, 90° reverse bays, S-curves, hill starts, and tight-spot
                exits with live side &amp; rearview mirrors, a 360° minimap, and precision steering.
              </p>
              <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4">
                <button
                  type="button"
                  onClick={() => onStart()}
                  className="rounded-xl bg-emerald-400 px-6 py-3.5 text-center text-base font-bold text-slate-950 shadow-lg shadow-emerald-400/25 transition hover:bg-emerald-300"
                >
                  Start a practice drive →
                </button>
                <a
                  href="#drills"
                  className="rounded-xl border border-white/15 bg-white/5 px-5 py-3.5 text-center text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Browse 10 drills
                </a>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-white/55">
                Hatchback · Sedan · SUV · Normal / Hard / Tight (~20 cm) bays · Desktop keyboard or mobile touch
              </p>
              <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <PromiseStat value="10" label="drills + free" />
                <PromiseStat value="3" label="live mirrors" />
                <PromiseStat value="4" label="camera views" />
                <PromiseStat value="∞" label="free practice" />
              </div>
            </div>

            {/* Interactive-style Cockpit Feature Preview Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/15 bg-slate-900/90 p-4 shadow-2xl">
                <div className="mb-3 flex items-center justify-between text-xs text-white/65">
                  <span className="font-semibold text-emerald-300">Live Mirror &amp; Camera Suite</span>
                  <span>Draggable HUD · RHD / LHD</span>
                </div>

                {/* Live Mirrors Strip */}
                <div className="grid grid-cols-3 gap-2">
                  <MiniTile title="Left Mirror" badge="Car flank + curb" color="border-slate-600" />
                  <MiniTile title="360° Top" badge="Overhead path" color="border-emerald-500/60" />
                  <MiniTile title="Right Mirror" badge="Bay edge line" color="border-slate-600" />
                </div>

                {/* SVG Spatial Bay Illustration */}
                <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-slate-950 p-3">
                  <svg viewBox="0 0 360 150" className="h-auto w-full" role="img" aria-label="Parallel parking trajectory and mirror sightline preview">
                    <rect x="0" y="0" width="360" height="150" rx="8" fill="#0f172a" />
                    {/* Curb */}
                    <rect x="0" y="122" width="360" height="28" fill="#1e293b" />
                    <line x1="0" y1="122" x2="360" y2="122" stroke="#94a3b8" strokeWidth="2" />
                    {/* Dashed road center */}
                    <line x1="0" y1="44" x2="360" y2="44" stroke="#facc15" strokeWidth="2" strokeDasharray="10 8" opacity="0.7" />
                    {/* Target bay */}
                    <rect x="115" y="84" width="120" height="36" rx="4" fill="#10b981" fillOpacity="0.14" stroke="#34d399" strokeWidth="1.5" strokeDasharray="5 4" />
                    {/* Parked cars */}
                    <rect x="28" y="87" width="76" height="31" rx="6" fill="#334155" stroke="#64748b" />
                    <rect x="246" y="87" width="76" height="31" rx="6" fill="#334155" stroke="#64748b" />
                    {/* Curved reverse guidance path */}
                    <path d="M 278 58 C 242 58, 224 102, 175 102" fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="5 4" />
                    {/* Player car */}
                    <g transform="translate(242 41)">
                      <rect x="0" y="0" width="68" height="30" rx="7" fill="#2563eb" stroke="#93c5fd" strokeWidth="1.5" />
                      <rect x="12" y="4" width="34" height="22" rx="4" fill="#0f172a" opacity="0.75" />
                      <circle cx="8" cy="6" r="2" fill="#fde047" />
                      <circle cx="8" cy="24" r="2" fill="#fde047" />
                    </g>
                    {/* Yellow reference pin */}
                    <circle cx="246" cy="84" r="5" fill="#facc15" />
                    <circle cx="246" cy="84" r="10" fill="none" stroke="#facc15" strokeOpacity="0.45" />
                    <text x="175" y="106" textAnchor="middle" fill="#6ee7b7" fontSize="9" fontWeight="700">
                      TARGET BAY
                    </text>
                  </svg>
                </div>

                <div className="mt-3 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-2.5 text-xs text-amber-100">
                  <span className="font-bold text-amber-300">Coach Call · </span>
                  Align with the yellow pin, steer full lock toward the curb, and feather tight edges with fine steering.
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-sky-400/30 bg-sky-400/10 p-3">
                    <div className="font-semibold text-sky-300">Reverse Camera + Beep</div>
                    <div className="mt-1 text-[11px] text-white/70">Auto-activates in R with dynamic wheel paths &amp; cm sensors.</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="font-semibold text-white">Watch Auto-Demo</div>
                    <div className="mt-1 text-[11px] text-white/70">Play a 1×/2× closed-loop demonstration on any of the 10 drills.</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Feature Highlights */}
        <section id="cockpit" className="border-t border-white/10 bg-white/[0.02] px-5 py-12 sm:px-8">
          <div className="mx-auto max-w-6xl">
            <div className="max-w-2xl">
              <div className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                Built Like a Real Cockpit
              </div>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
                Everything you use in a real car — calibrated for browser practice
              </h2>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Feature
                icon="🪞"
                title="Real Side & Rear Mirrors"
                desc="Horizontally mirrored ORVMs show your car's rear quarter panel against curb and bay lines for true depth judgement."
              />
              <Feature
                icon="🎯"
                title="Fine Slow-Speed Steering"
                desc="Progressive keyboard steering nudges tight edges cleanly at crawl speed, plus Shift precision lock, wheel drag, and 1–7 presets."
              />
              <Feature
                icon="🧩"
                title="Draggable HUD Layout"
                desc="Drag and place the left/right/center mirrors, 360° minimap, reverse camera, and instruction banner anywhere on screen."
              />
              <Feature
                icon="📡"
                title="360° + Ultrasonic Radar"
                desc="Live overhead minimap, auto-activating Reverse Camera guidelines, and 6-zone proximity radar in centimeters."
              />
            </div>
          </div>
        </section>

        {/* All 10 Drills + Free Drive Showcase */}
        <section id="drills" className="border-t border-white/10 px-5 py-12 sm:px-8">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                  10 Structured Manoeuvres + Free Drive
                </div>
                <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
                  Pick a scenario and start driving immediately
                </h2>
              </div>
              <p className="max-w-md text-xs text-white/65 sm:text-sm">
                Every drill adapts to Hatchback, Sedan, or SUV dimensions and Normal, Hard, or Tight (~20 cm clearance) bays.
              </p>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {DRILLS.map((drill) => (
                <article
                  key={drill.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition hover:border-emerald-400/45 hover:bg-white/[0.07]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/40 text-xl ring-1 ring-white/10">
                        {drill.icon}
                      </span>
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                        {DRILL_TAGS[drill.id] ?? drill.difficulty}
                      </span>
                    </div>
                    <h3 className="mt-3.5 text-base font-bold text-white">{drill.name}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-white/70">{drill.description}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                    <span className="text-[11px] font-medium uppercase tracking-wide text-white/45">
                      Level: {drill.difficulty}
                    </span>
                    <button
                      type="button"
                      onClick={() => onStart(drill.id)}
                      className="rounded-lg bg-emerald-400/15 px-3 py-1.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/35 transition hover:bg-emerald-400 hover:text-slate-950"
                    >
                      Practice now →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-white/10 bg-white/[0.02] px-5 py-12 sm:px-8">
          <div className="mx-auto max-w-6xl">
            <div className="max-w-2xl">
              <div className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                3-Step Progression
              </div>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
                From first-time learner to confident solo parking
              </h2>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
              <StepCard
                step="01"
                title="Watch the Automated Demo"
                desc="Click ▶ Demo inside any drill to watch a smooth, zero-collision demonstration at 1× or 2× speed. See exact mirror checkpoints and wheel angles."
              />
              <StepCard
                step="02"
                title="Practice with Visual Guides"
                desc="Follow yellow 3D stop pins, dynamic wheel trajectories, and cm-accurate gap feedback. Drag mirrors or coaching panels wherever they feel natural."
              />
              <StepCard
                step="03"
                title="Pass Exam Mode"
                desc="Toggle Exam Mode to hide all guides, 360° minimaps, and reverse cams — leaving only your 1st-person cockpit and 3 mirrors to score your clean park."
              />
            </div>

            {/* Regional / Use-case strip */}
            <div className="mt-8 grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-slate-900/70 p-5 md:grid-cols-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300">Indian RTO &amp; RHD Ready</div>
                <p className="mt-1 text-xs leading-relaxed text-white/70">
                  Defaults to Right-Hand Drive, left-side traffic, Tata Altroz hatchback dimensions, H-track / Reverse S, parallel curb parking, and metric cm readouts.
                </p>
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-sky-300">Global LHD &amp; RHD Support</div>
                <p className="mt-1 text-xs leading-relaxed text-white/70">
                  Switch between Left-Side Traffic (India, UK, Australia, Japan) and Right-Side Traffic (US, Canada, Europe, UAE) plus mph or km/h anytime.
                </p>
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">Tight Basement &amp; SUV Prep</div>
                <p className="mt-1 text-xs leading-relaxed text-white/70">
                  Step up from a 3.99 m Hatchback to a 4.50 m Sedan or 4.75 m SUV and test Tight (Hell) bays with ~20 cm side clearance.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Section for Users, Search Engines & AI Chat Apps */}
        <section id="faq" className="border-t border-white/10 px-5 py-12 sm:px-8">
          <div className="mx-auto max-w-4xl">
            <div className="text-center">
              <div className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                Frequently Asked Questions
              </div>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
                Common questions about Practice Parking
              </h2>
            </div>

            <div className="mt-8 space-y-3">
              {FAQS.map((item) => (
                <details
                  key={item.q}
                  open
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4"
                >
                  <summary className="cursor-pointer list-none text-sm font-bold text-white sm:text-base">
                    {item.q}
                  </summary>
                  <p className="mt-2 text-xs leading-relaxed text-white/75 sm:text-sm">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final Call To Action */}
        <section className="border-t border-white/10 bg-gradient-to-r from-emerald-500/15 via-cyan-500/10 to-sky-500/15 px-5 py-12 text-center sm:px-8">
          <div className="mx-auto max-w-2xl">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Ready to nail your next park without stress?
            </h2>
            <p className="mt-2.5 text-sm text-white/75">
              Launch the 3D cockpit in seconds — free, unlimited, and works right in your browser.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onStart()}
                className="rounded-xl bg-emerald-400 px-7 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-400/25 transition hover:bg-emerald-300 sm:text-base"
              >
                Launch Driving Simulator →
              </button>
              <button
                type="button"
                onClick={() => onStart('parallel-parking')}
                className="rounded-xl border border-white/20 bg-white/5 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Jump to Parallel Parking
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 px-5 py-6 text-xs text-white/50 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 sm:flex-row">
          <div>Practice Parking · Free 3D Browser Driving &amp; Parking Simulator (RHD &amp; LHD)</div>
          <div className="flex items-center gap-4">
            <a href="#drills" className="hover:text-white">Drills</a>
            <a href="#faq" className="hover:text-white">FAQ</a>
            <a href="/llms.txt" className="hover:text-white">llms.txt</a>
            <a
              href="https://pagarevijayy.gumroad.com/l/driving"
              target="_blank"
              rel="noopener noreferrer"
              className="text-rose-200 hover:text-rose-100"
            >
              Support ❤️
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}

function MiniTile({ title, badge, color }: { title: string; badge: string; color: string }) {
  return (
    <div className={`rounded-lg border ${color} bg-slate-950/80 p-2.5 text-center`}>
      <div className="text-[11px] font-semibold text-white">{title}</div>
      <div className="mt-0.5 text-[10px] text-white/60">{badge}</div>
    </div>
  )
}

function Feature({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <div className="mb-2.5 text-2xl">{icon}</div>
      <h3 className="text-sm font-bold text-white">{title}</h3>
      <p className="mt-1.5 text-xs leading-relaxed text-white/65">{desc}</p>
    </div>
  )
}

function StepCard({ step, title, desc }: { step: string; title: string; desc: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
      <div className="font-mono text-xs font-bold text-emerald-300">STEP {step}</div>
      <h3 className="mt-2 text-base font-bold text-white">{title}</h3>
      <p className="mt-1.5 text-xs leading-relaxed text-white/70">{desc}</p>
    </div>
  )
}

function PromiseStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5">
      <div className="text-xl font-bold text-emerald-300">{value}</div>
      <div className="text-[11px] uppercase tracking-wide text-white/55">{label}</div>
    </div>
  )
}
