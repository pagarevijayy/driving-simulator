# Practice Parking

India-first 3D driving and parking practice simulator.

Free Drive (1–6 lanes) plus **10 parking and manoeuvre drills** with 3 selectable vehicles (Hatchback, Sedan, SUV), RHD/LHD traffic orientation, Metric/Imperial units, Normal/Hard/Tight (Hell) bay difficulty, Practice/Exam modes, and keyboard or touch input.

## Live App & Hosting

- **Live Web App:** https://driving.technologypro.in
- **Vercel URL:** https://driving-simulator-ivory.vercel.app
- **Source Repository:** https://github.com/pagarevijayy/driving-simulator
- **Hosting:** Deployed on **Vercel** (`vite` framework, auto-deployed from `main`).

## Stack

- React 18 + TypeScript
- Vite 5
- Three.js 0.160 + React Three Fiber 8 + Drei 9
- Zustand 4
- TailwindCSS 3

## Features

- **10 Precision Drills + Free Drive:** Parallel Parking, Reverse Bay Parking (90°), Forward Bay Parking (90°), Angled Bay Parking (45°), Pulling Out of a Tight Spot, Reverse S-Curve, Three-Point Turn, U-Turn, Hill Start, Pull Over & Curb Reverse, and 1–6 lane Free Drive.
- **3 Vehicle Profiles:** Tata Altroz Hatchback (default, 3.99 m), Midsize Sedan (4.50 m), and SUV (4.75 m) with Ackermann front-wheel geometry and matching turning radii.
- **2026 Cockpit & Live Mirror Suite:** Wraparound dashboard with dual live digital displays (instrument cluster + Park Assist), ambient LED trim, continuous A-pillars & frameless IRVM, sculpted aerodynamic ORVMs, and GPU-rendered horizontally mirrored Left/Right/Center mirrors, 360° Top Minimap, and auto-activating Reverse Camera with dynamic steering-projected guidelines.
- **Procedural 3D Environment:** Cached CanvasTextures for asphalt aggregate, interlocking sidewalk pavers, grass terrain, foliage canopies, and modern architectural building facades, plus a distant rolling-hills/skyline horizon and ACESFilmic lighting.
- **Coaching & Scoring:** Monotonic step checklists, 3D reference pins, ultrasonic proximity radar & beeps, Practice vs. Exam lock mode, and `localStorage` attempt history.

## Controls

| Input | Action |
| --- | --- |
| `W` / `↑` (or Throttle) | Start & Accelerate (auto-shifts `P → D` when parked) |
| `S` / `↓` / `Space` | Brake (on-screen Brake also supports click/push-up latch) |
| `A` / `←`, `D` / `→` | Steer left / right |
| `1`–`7` | Steering lock presets (`1` Full Left .. `4` Center .. `7` Full Right; holds lock) |
| `R` | Shift to Reverse / toggle `D ↔ R` (below ~1.25 km/h; `Cmd/Ctrl+R` left for browser) |
| `P` | Shift to Park (and Finish/evaluate drill after 1.5 s) |
| `Enter` | Finish/evaluate current drill (or Retry on result modal) |
| `T` / `Backspace` | Reset current drill |
| `C` | Cycle camera (`1st-Person Cockpit` → `Top View` → `Chase`; `Reverse` appears in `R`) |
| `E` | Toggle Practice / Exam mode |
| `H` / `V` / `B` / `M` | Toggle Guide lines, Reverse camera, Steering presets, Sound |
| Drag windshield (1P) | Look left / right / up / down |
| Drag wheel HUD | Progressive steering (holds lock on release) |
| Gear selector | Select `P` / `R` / `D` (safe low speed only) |

New sessions open in **1st-Person Cockpit** view with live Left, Center, Right mirrors and the 360° Top Minimap. Parking drills start in **P** — press `W` / `↑` (or click `Shift to D`) to start driving forward, or press `R` to shift into Reverse. Free Drive starts in **D**.

## Architecture

```
src/
  sim/           Traffic config, vehicle profiles, physics, shared road geometry, store, audio, PiP layout
  three/         R3F scene, procedural textures, 2026 vehicle cockpit, environment, cameras, obstacles
  drills/        Shared drill contract, scoring, 10 manoeuvre scenarios, Free Drive, attempt history
  ui/            Landing page, Simulator shell, SetupModal, OnboardingOverlay, keyboard controls
```

- `src/sim/road.ts` is the shared source for road width, lane centers, divider, edge lines, curbs, and shoulders; the divider is paint and has no collision mesh.
- Free Drive recycles a bounded ring of 96 m tiles with deterministic trees, streetlamps, and buildings; parking drills keep their world geometry fixed.
- The simulation loop runs inside `useFrame`, owns vehicle and collision updates, and mutates a shared `sim` object. The HUD subscribes to Zustand updates at ~20 Hz.

## Run

```bash
npm install
npm run dev          # http://localhost:5173
npm run typecheck    # tsc -p tsconfig.json --noEmit
npm run build        # typecheck + production Vite build
```

### Smoke test

A headless browser test (`smoke.mjs`) verifies landing page & simulator load, all 10 fixed-drill spawn poses, Free Drive 1–6 lane selection, forward/reverse driving, `R` gear-shift speed interlock, `T` reset, `1–7` steering presets, `C` camera cycling, Finish result modal, Exam lock/retry, Hill Start rollback, and mobile touch layout bounds.

```bash
npm run dev          # start dev server in one terminal
node smoke.mjs       # run smoke test in another (or pass APP_URL=...)
```

Uses `puppeteer-core` against the installed Brave/Chrome browser. Set `APP_URL`, `BROWSER_EXECUTABLE`, and `OUT_DIR` env vars to override defaults. Screenshots land in `.smoke/` by default.

## Notes

- Vehicle and environment visuals are procedural Three.js geometry paired with cached CanvasTextures (no external `.glb` or texture network requests).
- Physics is a bicycle model with arcade-style constants tuned for accurate turning radii, wheelbase geometry, low-speed creep, and SAT collision bounds.
- Traffic configuration (`TrafficConfiguration` in `src/sim/config.ts`) supports both RHD/left-side and LHD/right-side driving dynamically.
