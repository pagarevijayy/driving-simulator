# Practice Parking — 3D Browser Driving & Parking Simulator

**Live App:** [driving.technologypro.in](https://driving.technologypro.in) · **Direct Drill:** [Parallel Parking](https://driving.technologypro.in/?drill=parallel-parking) · **Architecture Deep-Dive:** [docs/ARCHITECTURE_QA.md](docs/ARCHITECTURE_QA.md)

Zero-backend, real-time 3D driving and parking simulator built in the browser with **React 18**, **TypeScript (`strict`)**, **Three.js / React Three Fiber**, **Zustand**, and **Tailwind CSS**. Designed to teach mirror judgement and low-speed spatial awareness across **10 structured manoeuvres + infinite Free Drive**, supporting both **Right-Hand Drive (India/UK/AU)** and **Left-Hand Drive (US/EU)**, **3 vehicle profiles** (Hatchback, Sedan, SUV), **automated closed-loop 1×/2× demos**, and **Exam Mode**.

---

## Engineering Highlights

- **Single-Context 5-Camera WebGL PiP Pipeline (`src/three/InCarCameras.tsx`, `src/sim/pipLayout.ts`):** Renders 3 live horizontally mirrored mirrors (Left/Right ORVMs showing the player's own rear flank + Center IRVM), a 360° overhead minimap, and an auto-activating Reverse Camera into offscreen `THREE.WebGLRenderTarget` buffers within a single WebGL context—composited via an orthographic pass with a custom GLSL `roundedBoxSDF` bezel shader and ACES Filmic tone matching. All 5 WebGL viewports and coaching panels can be dragged anywhere on screen and stay synced at 60 fps.
- **Decoupled 60 FPS Simulation & 20 Hz UI Store (`src/sim/SimulationLoop.tsx`, `src/sim/store.ts`):** Physics, OBB collision, ultrasonic ray/box clearance, and Three.js ref transforms mutate a non-reactive `sim` object at 60 fps inside `useFrame`, while Zustand (`useUI`) receives throttled ~20 Hz HUD snapshots—avoiding React re-renders and GC pressure in the hot loop.
- **Ackermann Bicycle Dynamics & 2D OBB SAT (`src/sim/physics.ts`, `src/sim/collision.ts`):** Pure TypeScript bicycle model with speed-aware progressive keyboard steering, exact `0.1`-turn holding via inverse response-curve mapping (`steeringInputForTurns`), optional `Hold` latching (`F`), road-grade gravity for Hill Start rollback, Oriented Bounding Box Separating Axis Theorem (`obbIntersect`), 9-iteration binary-search impact clamping, and 6-zone centimeter proximity sensing.
- **Closed-Loop Autopilot Demo (`src/drills/demoDriver.ts`, `src/drills/guidancePath.ts`):** Drives all 10 drills through the exact same `DriveInput` physics path as a human player (gear shifts, steering rate limits, speed control)—no scripted rails.
- **Zero-Allocation Streaming World (`src/three/StreamingRoadWorld.tsx`):** Free Drive streams a 9-tile (`96 m` each) sliding ring of `THREE.InstancedMesh` props and batched lane-marking geometry, recycling deterministically by world tile ID with zero per-frame allocations.
- **Headless WebGL E2E Telemetry Suite (`smoke.mjs`):** Puppeteer + SwiftShader WebGL verification asserting `console.error === 0`, `pageerror === 0`, all 10 fixed-drill spawn poses, Hill Start rollback, Exam freeze, `0.2`-turn steering hold while moving, draggable mirrors/panels, browser `History` Back navigation, and `390×844` mobile layout bounds.

---

## Stack

| Layer | Choice | Details |
| :--- | :--- | :--- |
| **UI & App Shell** | React 18 + TypeScript (`strict`) + Tailwind CSS | Accessible DOM HUD, responsive mobile/desktop controls, deep-link routing (`?drill=<id>`) |
| **3D & Shaders** | Three.js `0.160` + React Three Fiber 8 + Drei 9 | Single-context `<Canvas>`, procedural `CanvasTexture` surfaces, custom GLSL PiP shader |
| **State** | Mutable `sim` (60 Hz) + Zustand 4 (20 Hz) | Strict separation between frame-rate physics and reactive HUD state; `localStorage` persistence |
| **Build & Test** | Vite 5 + Puppeteer Core (`smoke.mjs`) | Fast static bundle on Vercel + automated headless WebGL E2E checks |

---

## Product Features

- **10 Structured Drills + Free Drive:** Parallel Parking, Reverse Bay Parking (90°), Forward Bay Parking (90°), Angled Bay Parking (45°), Pulling Out of a Tight Spot, Reverse S-Curve, Three-Point Turn, U-Turn, Hill Start (8% grade), Pull Over & Curb Reverse, plus 1–6 lane Free Drive.
- **3 Parametric Vehicle Profiles:** Tata Altroz Hatchback (`3.99 m`, default), Midsize Sedan (`4.50 m`), and SUV (`4.75 m`) scaling wheelbases, overhangs, track widths, seat eye-points, and turning radii.
- **Global Orientation & Bay Tightness:** Switch dynamically between **Left-side / RHD** and **Right-side / LHD**, **Metric (`km/h · cm`)** and **Imperial (`mph · cm`)**, and **Normal / Hard / Tight (~20 cm)** bay clearances.
- **Practice vs. Exam Mode:** Practice mode includes Watch Demo (`1×`/`2×`), yellow 3D reference pins, dynamic trajectories, 360° minimap, Reverse Camera, and toggleable coaching banner (`G` / `✕`). Exam mode locks the view to 1st-person cockpit + 3 mirrors only and freezes on submission with centimeter clearance scoring.
- **Customizable Cockpit HUD:** Drag and reposition Left/Right/Center mirrors, 360° Top Minimap, Reverse Camera, coaching banner, and step checklist anywhere on screen (persisted locally; double-click or `↺ Layout` to reset).

---

## Controls

| Input | Action |
| :--- | :--- |
| `W` / `↑` (or right Throttle pedal) | Start & Accelerate (auto-shifts `P → D` when parked) |
| `S` / `↓` / `Space` (or left Brake pedal) | Brake (on-screen Brake also supports click/push-up latch) |
| `A` / `←`, `D` / `→` | Progressive fine steer left / right |
| `F` (or `Hold` button) | Toggle Steering Hold mode (keeps wheel angle on key release) |
| `,` / `.` or `Shift+A/D` (or `‹0.1` / `0.1›`) | Step & hold steering wheel in exact `0.1`-turn increments (e.g. `0.2 turns`) |
| `1`–`7` | Steering lock presets (`1` Full Left .. `4` Center .. `7` Full Right; holds lock) |
| `R` | Shift to Reverse / toggle `D ↔ R` (below ~1.25 km/h; `Cmd/Ctrl+R` preserved for browser) |
| `P` | Shift to Park (and evaluate drill after 1.5 s) |
| `Enter` | Finish/evaluate current drill (or Retry on result modal) |
| `T` / `Backspace` | Reset current drill |
| `C` | Cycle camera (`1st-Person Cockpit` → `Top View` → `Chase`; `Reverse` appears in `R`) |
| `E` / `G` | Toggle Practice / Exam mode (`E`) or Hide/Show center coaching banner (`G`) |
| `H` / `V` / `B` / `M` | Toggle Guide lines, Reverse camera, Steering presets, Sound |
| Drag windshield (1P) | Head-look left / right / up / down |
| Drag wheel HUD | Continuous steering (holds angle on release; click readout to Center) |
| Drag mirrors / instruction panels | Reposition any PiP mirror, 360° minimap, reverse cam, or banner (double-click to reset) |

---

## Repository Layout

```text
src/
  sim/           Vehicle profiles, bicycle physics + steering hold, OBB SAT collision, road geometry, PiP layout, Zustand store, audio
  three/         R3F scene, procedural CanvasTextures, 2026 vehicle cockpit, 5-camera WebGL PiP compositor, streamed Free Drive world
  drills/        DrivingDrill contract, 10 manoeuvre drills, closed-loop autopilot demo driver, guidance path solver, attempt history
  ui/            Landing page, Simulator HUD, draggable PiP bezels, SetupModal, OnboardingOverlay, keyboard controls
public/
  robots.txt     Search & AI crawler directives
  sitemap.xml    Root + ?drill=<id> deep-links
  llms.txt       Structured capability summary for AI assistants
docs/
  ARCHITECTURE_QA.md   Engineering rationale, tradeoffs & debugging playbook
```

---

## Local Development & Verification

```sh
npm install
npm run typecheck    # tsc -p tsconfig.json --noEmit (strict mode)
npm run build        # typecheck + production Vite bundle
npm run dev          # Vite dev server (http://localhost:5173)
```

### Headless WebGL Smoke Suite

```sh
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort &
APP_URL=http://127.0.0.1:4173/ node smoke.mjs
```

Uses `puppeteer-core` with SwiftShader WebGL against local Brave/Chrome (`BROWSER_EXECUTABLE` and `OUT_DIR` env vars override defaults; screenshots write to `.smoke/`).

---

## Documentation

- [Architecture & Tech-Stack Rationale (Q&A)](docs/ARCHITECTURE_QA.md) — deep dive into why each architectural choice was made, known tradeoffs, and the debugging/verification workflow.
- [Engineering Handoff Notes](HANDOFF.md) — coordinate invariants, completed milestones, and open engineering backlog.
