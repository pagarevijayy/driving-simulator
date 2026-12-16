// Full "Parking Trainer" setup modal — Drill, Mode, Vehicle, Creep, Difficulty,
// Aids, Camera, Units, and Traffic Side (RHD Left-side vs LHD Right-side).

import { FreeDriveDrill } from '../drills/FreeDriveDrill'
import { ParallelParkingDrill } from '../drills/ParallelParkingDrill'
import { ManeuverDrills } from '../drills/ManeuverDrills'
import { setActiveDrill, startDrillDemo } from '../sim/SimulationLoop'
import { sim, useUI, type CameraId } from '../sim/store'
import { VEHICLE_PROFILES, type VehicleId } from '../sim/vehicle'
import type { AidsConfig, CreepSetting, Difficulty } from '../sim/config'

const ALL_DRILLS = [ParallelParkingDrill, ...ManeuverDrills, FreeDriveDrill]

const DIFFICULTY_DESC: Record<Difficulty, string> = {
  NORMAL: 'Roomier bays than test standard — ideal for learning angles & mirror cues.',
  HARD: 'Near driving-test bay dimensions with realistic spacing between cars.',
  HELL: 'Tight city spot (~20 cm clearance per side). One misjudged turn means adjusting.',
}

const AID_LABELS: { key: keyof AidsConfig; label: string }[] = [
  { key: 'guideLines', label: 'Guide lines & pins (H)' },
  { key: 'coachCalls', label: 'Coach calls' },
  { key: 'reverseCamera', label: 'Reverse camera (V)' },
  { key: 'parkingSensor', label: 'Parking sensor & beeps' },
  { key: 'topMinimap', label: '360° Top minimap' },
  { key: 'steeringPresets', label: 'Steering presets 1–7 (B)' },
]

export function SetupModal() {
  const open = useUI((s) => s.setupOpen)
  const setSetupOpen = useUI((s) => s.setSetupOpen)
  const mode = useUI((s) => s.mode)
  const setMode = useUI((s) => s.setMode)
  const vehicleId = useUI((s) => s.vehicleId)
  const setVehicleId = useUI((s) => s.setVehicleId)
  const difficulty = useUI((s) => s.difficulty)
  const setDifficulty = useUI((s) => s.setDifficulty)
  const creep = useUI((s) => s.creep)
  const setCreep = useUI((s) => s.setCreep)
  const units = useUI((s) => s.units)
  const setUnits = useUI((s) => s.setUnits)
  const trafficSide = useUI((s) => s.trafficSide)
  const setTrafficSide = useUI((s) => s.setTrafficSide)
  const camera = useUI((s) => s.camera)
  const setCamera = useUI((s) => s.setCamera)
  const aids = useUI((s) => s.aids)
  const toggleAid = useUI((s) => s.toggleAid)
  const sceneRevision = useUI((s) => s.sceneRevision)
  void sceneRevision

  if (!open) return null

  const activeDrillId = sim.drillId
  const activeProfile = VEHICLE_PROFILES[vehicleId]

  const applyAndStart = (drillId: string) => {
    setActiveDrill(drillId)
    setSetupOpen(false)
  }

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Parking trainer setup"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/15 bg-slate-900 p-5 text-white shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
              Parking Trainer · All Drills Unlocked
            </div>
            <h2 className="mt-1 text-xl font-bold sm:text-2xl">Choose Drill & Driving Setup</h2>
          </div>
          <button
            type="button"
            onClick={() => setSetupOpen(false)}
            className="rounded-lg border border-white/15 px-3 py-1.5 text-sm text-white/75 hover:bg-white/10"
            aria-label="Close setup"
          >
            ✕
          </button>
        </div>

        {/* Drills */}
        <section className="mt-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
            Manoeuvre / Drill
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ALL_DRILLS.map((d) => {
              const selected = d.id === activeDrillId
              return (
                <div
                  key={d.id}
                  className={`flex items-start gap-2 rounded-xl border p-3 transition ${
                    selected
                      ? 'border-emerald-400 bg-emerald-400/15'
                      : 'border-white/10 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveDrill(d.id)}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black/40 text-base">
                      {d.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold">{d.name}</span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-white/60">
                          {d.difficulty}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-white/60">{d.description}</p>
                    </div>
                  </button>
                  {d.id !== 'free-drive' && (
                    <button
                      type="button"
                      onClick={() => startDrillDemo(d.id)}
                      title={`Watch demo of ${d.name}`}
                      className="shrink-0 rounded-lg border border-sky-400/40 bg-sky-400/15 px-2 py-1 text-[11px] font-bold text-sky-300 transition hover:bg-sky-400 hover:text-slate-950"
                    >
                      ▶ Demo
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        {/* Hints Mode & View */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <section>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
              Hints Mode
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['practice', 'exam'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-lg border px-3 py-2 text-sm font-semibold capitalize ${
                    mode === m
                      ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                      : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-white/55">
              {mode === 'practice'
                ? 'Coach calls, reference pins, guide lines, 360° minimap & reverse camera.'
                : 'Exam lock: Driver cockpit + 3 mirrors only. No guides, minimap, or reverse cam.'}
            </p>
          </section>

          <section>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
              Primary Camera View (C)
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'driver', label: '1st Person' },
                { id: 'top', label: 'Top View' },
                { id: 'chase', label: '3rd Person' },
              ] as { id: CameraId; label: string }[]).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  disabled={mode === 'exam' && v.id !== 'driver'}
                  onClick={() => setCamera(v.id)}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                    camera === v.id
                      ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                      : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10 disabled:opacity-35'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Vehicle & Difficulty */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <section>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
              Vehicle
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['hatchback', 'sedan', 'suv'] as VehicleId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setVehicleId(id)
                    setActiveDrill(activeDrillId)
                  }}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                    vehicleId === id
                      ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                      : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                  }`}
                >
                  {VEHICLE_PROFILES[id].shortName}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-white/55">
              {activeProfile.name} · {activeProfile.length.toFixed(2)} m × {activeProfile.width.toFixed(2)} m · {activeProfile.wheelbase.toFixed(2)} m wheelbase
            </p>
          </section>

          <section>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
              Bay Tightness / Difficulty
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'NORMAL', label: 'Normal' },
                { id: 'HARD', label: 'Hard' },
                { id: 'HELL', label: 'Tight (Hell)' },
              ] as { id: Difficulty; label: string }[]).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setDifficulty(d.id)
                    setActiveDrill(activeDrillId)
                  }}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                    difficulty === d.id
                      ? 'border-amber-400 bg-amber-400 text-slate-950'
                      : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-white/55">{DIFFICULTY_DESC[difficulty]}</p>
          </section>
        </div>

        {/* Creep, Traffic Side, Units */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <section>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
              Auto Creep Speed
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(['OFF', 'SLOW', 'NORMAL', 'FAST'] as CreepSetting[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCreep(c)}
                  className={`rounded border px-1.5 py-1.5 text-[11px] font-semibold capitalize ${
                    creep === c
                      ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                      : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                  }`}
                >
                  {c.toLowerCase()}
                </button>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
              Road Side & Driver Seat
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setTrafficSide('LEFT')
                  setActiveDrill(activeDrillId)
                }}
                className={`rounded border px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap ${
                  trafficSide === 'LEFT'
                    ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                    : 'border-white/15 bg-white/5 text-white/80'
                }`}
              >
                Left (RHD)
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrafficSide('RIGHT')
                  setActiveDrill(activeDrillId)
                }}
                className={`rounded border px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap ${
                  trafficSide === 'RIGHT'
                    ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                    : 'border-white/15 bg-white/5 text-white/80'
                }`}
              >
                Right (LHD)
              </button>
            </div>
          </section>

          <section>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
              Units
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setUnits('METRIC')}
                className={`rounded border px-2 py-1.5 text-[11px] font-semibold ${
                  units === 'METRIC'
                    ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                    : 'border-white/15 bg-white/5 text-white/80'
                }`}
              >
                km/h · cm
              </button>
              <button
                type="button"
                onClick={() => setUnits('IMPERIAL')}
                className={`rounded border px-2 py-1.5 text-[11px] font-semibold ${
                  units === 'IMPERIAL'
                    ? 'border-emerald-400 bg-emerald-400 text-slate-950'
                    : 'border-white/15 bg-white/5 text-white/80'
                }`}
              >
                mph · cm
              </button>
            </div>
          </section>
        </div>

        {/* Aids */}
        <section className="mt-5">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
            Practice Aids
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {AID_LABELS.map(({ key, label }) => (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/85 hover:bg-white/10"
              >
                <input
                  type="checkbox"
                  checked={aids[key]}
                  onChange={() => toggleAid(key)}
                  className="h-4 w-4 accent-emerald-400"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </section>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
          {activeDrillId !== 'free-drive' && (
            <button
              type="button"
              onClick={() => startDrillDemo(activeDrillId)}
              className="rounded-xl border border-sky-400/50 bg-sky-400/15 px-4 py-2.5 text-sm font-bold text-sky-300 transition hover:bg-sky-400 hover:text-slate-950"
            >
              ▶ Watch Demo
            </button>
          )}
          <button
            type="button"
            onClick={() => applyAndStart(activeDrillId)}
            className="rounded-xl bg-emerald-400 px-6 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-400/20 hover:bg-emerald-300"
          >
            Start Driving →
          </button>
        </div>
      </div>
    </div>
  )
}
