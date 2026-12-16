# Architecture & Tech-Stack Rationale (Q&A)

> **Purpose:** Engineering rationale behind `practice-parking` (`driving-simulator`)—covering why each layer was chosen over alternatives, concrete tradeoffs, and the workflow used to diagnose, fix, and verify bugs in this codebase.

---

## System Overview at a Glance

```
  Keyboard / Touch / Demo Driver
                │
                ▼
     ┌─────────────────────┐        ~20 Hz snapshot        ┌────────────────────┐
     │  Mutable `sim` &    │ ─────────────────────────────▶ │  Zustand (`useUI`) │
     │  `input` (60 fps)   │                                │  React HUD / Modal │
     └──────────┬──────────┘                                └─────────┬──────────┘
                │                                                     │
        useFrame (R3F)                                      User settings / mode
                │                                                     │
                ▼                                                     ▼
     ┌─────────────────────┐      Direct Three.js refs      ┌────────────────────┐
     │ `SimulationLoop.tsx`│ ─────────────────────────────▶ │ `src/three/*`      │
     │ Physics + OBB SAT   │   (Hatchback, Cameras, PiP,    │ Single WebGLCanvas │
     │ + Drill Evaluation  │    StreamingRoadWorld)         │ + Offscreen RTs    │
     └─────────────────────┘                                └────────────────────┘
```

---

## 1. Build, Language & UI Foundation

### Q1: Why Vite + React 18 + TypeScript + Tailwind instead of Next.js or a traditional game engine (Unity WebGL / Godot)?

**The short answer:** This is a zero-backend, client-only 3D web simulation where instant cold start, small bundle size, and crisp DOM HUD accessibility matter more than SSR or a heavy multi-megabyte WASM engine binary.

| Choice | Alternative(s) Considered | Why This | Tradeoffs / Limitations |
| :--- | :--- | :--- | :--- |
- **Why Vite 5 + React 18:** Zero-config ESM dev server, sub-second HMR, and static bundle output (`dist/`) that deploys trivially to Vercel without SSR overhead. Landing-page SEO and AI-crawler discovery are handled via semantic pre-hydration HTML + JSON-LD (`WebApplication` + `FAQPage`) in `index.html`, plus `public/robots.txt`, `public/sitemap.xml`, and `public/llms.txt` with `?drill=<id>` deep-links and `history.pushState`/`popstate` navigation in [App.tsx](file:///Users/pagarevijayy/Projects/driving-simulator/src/App.tsx). | No built-in SSR/API layer. If user accounts, cloud leaderboards, or server-side exam proctoring are added later, we'd need a separate API or framework migration. |
| **React 18 + Tailwind CSS** | Canvas-drawn UI / ImGui / Unity UI | Driving drills rely heavily on responsive HUD overlays, accessible `<select>`/`button` controls, modals (`SetupModal.tsx`), SVG steering wheels, and mobile touch ergonomics. HTML/CSS handles layout, `aria-label`s, and viewport breakpoints (`390×844` mobile vs desktop) far better than WebGL UI. | Two rendering worlds (DOM + WebGL) must stay in sync without fighting over pointer events or keyboard focus (e.g., `<select>` must blur on change so `W/A/S/D` driving keys don't scroll the dropdown). |
| **TypeScript `strict: true`** (`tsconfig.json`) | Plain JS / loose TS | Strict checking (`noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`) catches coordinate/unit mismatches and drill-state regressions at compile time via `npm run typecheck`. | Build-time only (`vite.config.ts` doesn't run `tsc` in dev; `npm run build` runs `tsc -p tsconfig.json && vite build`). |

**Where to inspect:** [package.json](file:///Users/pagarevijayy/Projects/driving-simulator/package.json), [tsconfig.json](file:///Users/pagarevijayy/Projects/driving-simulator/tsconfig.json), [vite.config.ts](file:///Users/pagarevijayy/Projects/driving-simulator/vite.config.ts), [App.tsx](file:///Users/pagarevijayy/Projects/driving-simulator/src/App.tsx).

---

## 2. 3D Rendering & WebGL Architecture (`src/three/`)

### Q2: Why React Three Fiber (`@react-three/fiber`) + Three.js instead of raw imperative Three.js or Babylon.js?

- **Why R3F over raw Three.js:** R3F gives declarative scene composition (`<Canvas>`, `<Environment />`, `<Hatchback />`, `<FollowCamera />`, `<SimulationLoop />`) tied cleanly to React mount/unmount lifecycles (`useEffect` cleanup for `WebGLRenderTarget`, `BufferGeometry`, and `ShaderMaterial` disposal). At the same time, inside `useFrame`, we drop straight down to imperative Three.js ref mutations (`root.current.position`, `steerFL.current.rotation.y`), getting zero-React-overhead 60 fps animation.
- **Why Three.js (`0.160.1`) over Babylon.js / PlayCanvas:** Smaller ecosystem friction with React, lighter bundle footprint, and `@react-three/drei` gives ready-made primitives like `<Sky>` and `<RoundedBox>` without maintaining custom shader boilerplate.
- **Tradeoff:** Mixing declarative React state with an imperative `useFrame` loop creates a sharp discipline boundary—anyone putting React `setState` inside `useFrame` will tank frame times, and a single Three.js bundle produces a ~1.03 MB minified chunk (`vite build` currently emits a >500 kB chunk warning since there is no manual `rollupOptions.output.manualChunks` split yet).

### Q3: Why procedural Three.js geometry and `CanvasTexture` instead of `.glb`/`.gltf` 3D assets?

- **Why procedural:**
  1. **Zero network/loading waterfalls:** The entire car ([Hatchback.tsx](file:///Users/pagarevijayy/Projects/driving-simulator/src/three/Hatchback.tsx)), road tiles ([StreamingRoadWorld.tsx](file:///Users/pagarevijayy/Projects/driving-simulator/src/three/StreamingRoadWorld.tsx)), and surface textures ([proceduralTextures.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/three/proceduralTextures.ts)) are generated in-memory—no Draco decoder, no multi-MB asset downloads, no texture-fetch failures.
  2. **Parametric multi-vehicle scaling:** Three vehicle profiles (`hatchback`, `sedan`, `suv` in [vehicle.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/vehicle.ts)) dynamically drive wheelbases, overhangs, track widths, seat eye-points, and body shell geometry from one `VehicleProfile` struct.
  3. **Guaranteed alignment:** Road markings, curbs, and shoulders share exact coordinates from [road.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/road.ts), eliminating asset-authoring drift between visuals and colliders.
- **Tradeoff:** Visual realism is deliberately stylized/low-poly compared to photogrammetry or sculpted `.glb` cars. Also, note the coordinate convention in [Hatchback.tsx](file:///Users/pagarevijayy/Projects/driving-simulator/src/three/Hatchback.tsx#L55-L60): body primitives are authored nose-first along local `+Z`, then rotated `Math.PI` around `Y` under `root` so the vehicle faces physics `-Z`. That inversion maps local `-X` to physics `+X` (right-hand drive side), which is easy to trip over if unstudied.

### Q4: How do the 5 live in-car cameras (ORVMs, IRVM, Top Minimap, Reverse Camera) work without blowing up WebGL context limits or FPS?

**Why not 5 separate `<Canvas>` components?** Browsers cap active WebGL contexts (typically 8–16; mobile Safari is stricter), and multiple canvases duplicate GPU buffers, geometries, and textures.

Instead, [InCarCameras.tsx](file:///Users/pagarevijayy/Projects/driving-simulator/src/three/InCarCameras.tsx) uses a **single WebGL context** with a **priority-`1` `useFrame` render pipeline**:
1. Five offscreen `THREE.WebGLRenderTarget` buffers (`HalfFloatType`, modest resolutions like `320×180` for ORVMs, `360×140` for center IRVM, `320×200` for minimap/reverse).
2. Each active PiP rect from [pipLayout.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/pipLayout.ts) (including user-dragged `hudLayout` offsets clamped to viewport bounds) renders the main `scene` into its `WebGLRenderTarget`, temporarily toggling visibility of `player-roof` / `player-glass` / `player-vehicle` so the player's own roof doesn't occlude the center mirror or minimap. Both WebGL quads (`InCarCameras.tsx`) and DOM bezels (`Simulator.tsx`) share `computePipLayout` so dragged mirrors stay synchronized at 60 fps.
3. After rendering the main camera (`gl.render(scene, camera)`), it runs a second orthographic HUD pass (`gl.autoClear = false; gl.clearDepth(); gl.render(hudScene, hudCam)`) drawing rounded-bezel quads with a custom GLSL `ShaderMaterial` (`roundedBoxSDF`, horizontal UV flip `uMirrorX` for true mirror behavior, plus `#include <tonemapping_fragment>` and `#include <colorspace_fragment>` so ACES Filmic tone mapping matches the main viewport).
- **Tradeoff:** Priority-`1` `useFrame` takes manual ownership of `gl.render(scene, camera)` away from R3F's default render loop, and rendering multiple extra passes per frame adds GPU fragment/draw cost on low-end mobile GPUs.

### Q5: How does Free Drive render an infinite road without leaking memory or stalling frames?

[StreamingRoadWorld.tsx](file:///Users/pagarevijayy/Projects/driving-simulator/src/three/StreamingRoadWorld.tsx) and [roadWorld.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/roadWorld.ts) maintain a sliding window of **`TILE_COUNT = 9`** tiles (`ROAD_TILE_RADIUS = 4`, each `ROAD_TILE_LENGTH = 96` m):
- **Instanced & Batched Geometry:** Curbs, curb stripes, tree trunks/crowns, buildings, roofs, and lamp posts use `THREE.InstancedMesh`; lane dashes are packed into two batched `BufferGeometry` meshes (`laneWhiteGeometry`, `laneYellowGeometry`).
- **Tile-Boundary Refresh Only:** Matrices and deterministic scenery (`roadsideScenery(tileId)` seeded by world integer `tileId`) only recompute when `tileIdAt(v.z)` changes (`lastCenterTile !== centerTile`). Zero meshes are allocated or garbage-collected while driving.
- **Tradeoff:** Static fixed drills ([Environment.tsx](file:///Users/pagarevijayy/Projects/driving-simulator/src/three/Environment.tsx)) and Free Drive use separate world components; changes to shared road cross-sections must flow through [road.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/road.ts) so both stay consistent.

---

## 3. State Management & 60 FPS Simulation Loop (`src/sim/`)

### Q6: Why a two-layer state architecture (`sim` mutable object + Zustand `useUI`) instead of pure React Context, Redux, or putting everything in Zustand?

- **Why not React Context / Redux / Zustand for 60 fps vehicle state:**
  - `vehicle.x`, `vehicle.z`, `vehicle.heading`, `vehicle.velocity`, `steeringAngle`, and `sensors` mutate 60 times a second inside `useFrame`.
  - Pushing 60 updates/sec through React state or subscribed Zustand selectors would trigger 60 React reconciliations/sec across the HUD, causing GC pressure and frame stutter.
- **Why Zustand (`useUI`) at 20 Hz (`UI_UPDATE_INTERVAL = 0.05`s) instead of Redux:**
  - Zustand lets `SimulationLoop.tsx` call `useUI.getState()` synchronously inside `useFrame` without hook rules, and lets HUD components subscribe narrowly (`useUI((s) => s.gear)`).
  - Decoupling `sim` (60 Hz mutable truth) from `useUI` (20 Hz HUD snapshot + discrete settings) keeps physics deterministic and UI silky.
- **Tradeoff:** Engineers must know which state is authoritative where. Reading `useUI.getState()` for sub-frame vehicle position will lag up to 50 ms; conversely, mutating `sim` directly from a React click handler without updating `useUI` (or bumping `sceneRevision`) leaves the HUD or R3F meshes stale.

---

## 4. Physics & Collision Engineering (`src/sim/physics.ts`, `src/sim/collision.ts`)

### Q7: Why a custom 2D bicycle model + 2D OBB SAT instead of a full 3D rigid-body physics engine like Rapier (`@react-three/rapier`) or Cannon.js?

| Dimension | Custom Bicycle + 2D OBB SAT | Full 3D Engine (Rapier / Cannon-es) |
| :--- | :--- | :--- |
| **Bundle & Runtime** | ~400 lines of pure TypeScript (`physics.ts` + `collision.ts`), zero WASM, zero async init. | +300 KB–2 MB WASM binary, async initialization, worker/memory marshaling overhead. |
| **Parking Precision** | Exact Ackermann-like kinematic turning radius (`wheelbase / tan(steeringAngle)`), deterministic steering-rate limits (`STEERING_CONFIG`), speed-aware progressive keyboard shaping + inverse response-curve `0.1`-turn holding (`steeringInputForTurns` + `steerHoldMode`), predictable auto-creep, and clean `roadGrade` gravity term for Hill Start. | Rigid-body tire friction/suspension solvers often introduce slip, jitter at zero speed, or tunneling/bouncing against low curbs—requiring heavy tuning just to feel like a clean parking trainer. |
| **Collision Response** | Exact 2D XZ Oriented Bounding Box Separating Axis Theorem (`obbIntersect`), 6-step binary-search impact clamp (`SimulationLoop.tsx`), exact point-to-OBB distance (`pointToObbDistance`) for curb clearance and 6 ultrasonic zones. | General 3D contact manifolds make exact "distance to curb in cm" and non-bouncy parking stops harder to guarantee cleanly. |

**Tradeoffs & Known Gaps (honest engineering assessment):**
1. **No tire slip, weight transfer, or 3D vertical collision:** `stepVehicle` is a low-speed kinematic/arcade longitudinal model, and SAT operates purely in XZ—an overhang or curb height isn't tested in Y. That is ideal for low-speed parking drills, unsuitable for high-speed racing or drifting.
2. **Double collision pass quirk & contact precision:** As documented in [HANDOFF.md](file:///Users/pagarevijayy/Projects/driving-simulator/HANDOFF.md#L76-L85), `SimulationLoop.tsx` still has cleanup opportunities (e.g., curb distance using rotated bounding corners vs exact edge-to-segment distance, and zero unit tests yet for SAT/scoring thresholds outside browser smoke tests).

---

## 5. Drills, Scoring & Persistence (`src/drills/`)

### Q8: Why a `DrivingDrill` interface + hand-authored scenarios + `localStorage` instead of a backend database?

- **Architecture:** [DrivingDrill.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/drills/DrivingDrill.ts) defines a uniform contract (`setup`, `update`, `evaluate`, `reset`) shared by [ParallelParkingDrill.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/drills/ParallelParkingDrill.ts), 9 scenarios in [ManeuverDrills.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/drills/ManeuverDrills.ts), and [FreeDriveDrill.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/drills/FreeDriveDrill.ts). [demoDriver.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/drills/demoDriver.ts) reuses the exact same `advancePhysicsFrame` pipeline as a human driver—meaning demos cannot "cheat" physics.
- **Persistence:** [attemptHistory.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/drills/attemptHistory.ts) stores up to 100 attempts in `localStorage` so there is zero login friction, zero PII/GDPR surface, and instant offline-capable practice.
- **Tradeoffs:**
  - Paths are currently hand-authored quadratic Beziers rather than physics-solved collision-free planners.
  - Coaching in some drills is stateless (driving past a reference point can re-trigger an earlier prompt if not tracked monotonically).
  - History is device-local only; cross-device sync would require adding auth + backend storage later.

---

## 6. Verification & Debugging Strategy (`smoke.mjs`)

### Q9: Why Puppeteer Core + SwiftShader WebGL smoke tests (`smoke.mjs`), and why aren't there Vitest unit tests yet?

- **Why `smoke.mjs` with SwiftShader (`--use-gl=swiftshader`):**
  - Most regressions in a 3D driving simulator happen at the **integration seam** between React HUD, WebGL `<Canvas>`, keyboard/touch controls, camera switching, and physics (e.g., `<select>` stealing `W/A/S/D` focus, `Cmd+R` being hijacked, a drill spawning inside a curb, or mobile buttons clipping at `390×844`).
  - Unit tests alone cannot prove WebGL renders without shader/context errors. By exposing deterministic DOM telemetry attributes on `[data-testid="simulator-root"]` (`data-vehicle-x`, `data-vehicle-z`, `data-vehicle-gear`, `data-vehicle-speed` in [Simulator.tsx](file:///Users/pagarevijayy/Projects/driving-simulator/src/ui/Simulator.tsx#L162-L166)), [smoke.mjs](file:///Users/pagarevijayy/Projects/driving-simulator/smoke.mjs) drives the real app headlessly across all 10 fixed drills, Free Drive curb impacts, Hill Start rollback, Exam mode lock, camera cycles, and mobile viewport bounds—while capturing PNG screenshots to `.smoke/` for visual review.
- **Tradeoff:**
  - `smoke.mjs` defaults to a local macOS Brave binary (`/Applications/Brave Browser.app/...`) unless `BROWSER_EXECUTABLE` is overridden, and running headless WebGL takes several seconds—too slow for sub-second TDD on pure math functions like `stepVehicle` or `obbIntersect`.
  - **What I'd add next:** A fast `vitest` suite targeting pure modules (`src/sim/physics.ts`, `src/sim/collision.ts`, `src/sim/road.ts`, `scoreTargetArea` in `ManeuverDrills.ts`) to complement `smoke.mjs`.

---

## 7. Technical Playbook: How I Fix a Reported Mistake in This Stack

When a user or QA report points out a mistake (e.g., *"Pressing W from Park doesn't move"*, *"The curb marker is offset"*, *"Top camera rotates the wrong way"*, or *"Mobile pedals clip on iPhone"*), here is the exact technical process I follow:

### Step 1: Triage & Locate the Authoritative Source
- Search `src/` (`grep -rn`) for the affected UI label, drill ID, telemetry key, or symbol rather than assuming where behavior lives.
- Trace ownership across the four boundaries:
  1. **Constants / Coordinates:** [road.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/road.ts), [vehicle.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/vehicle.ts), [config.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/config.ts)
  2. **Simulation / Physics / SAT:** [physics.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/physics.ts), [collision.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/collision.ts), [SimulationLoop.tsx](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/SimulationLoop.tsx)
  3. **3D Scene / Cameras / PiP:** `src/three/*.tsx`
  4. **HUD / Input / State Sync:** `src/ui/*.tsx`, [store.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/store.ts)

### Step 2: Check Coordinate & Lifecycle Invariants Before Editing
In this codebase, most subtle bugs come from violating one of four invariants:
- **Coordinate sign convention:** Forward is `-Z`, right is `+X`, `+heading` / `+steeringAngle` turn **left**, and [Hatchback.tsx](file:///Users/pagarevijayy/Projects/driving-simulator/src/three/Hatchback.tsx) rotates its child model by `π` around `Y`.
- **Single source of truth:** Never hardcode road widths or curb offsets inside a drill or 3D mesh; derive them from [road.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/road.ts) and [vehicle.ts](file:///Users/pagarevijayy/Projects/driving-simulator/src/sim/vehicle.ts).
- **Hot-loop allocation & React discipline:** No `new THREE.Vector3()` / `setState` spam inside `useFrame`—mutate preallocated refs or `sim`, and let `SimulationLoop` handle the 20 Hz `useUI` sync.
- **Reset & Exam invariants:** Switching drills/settings must bump `sceneRevision` so R3F consumers (`Obstacles`, `ParkingSpaceOverlay`) remount/refresh; Exam mode must keep camera locked to `driver`, hide coaching aids, and freeze simulation after submission.

### Step 3: Implement a Minimal, Type-Safe Patch
- Update the exact owning module, keeping shared geometry/math helpers unified rather than adding one-off special cases for a single drill.

### Step 4: Static Verification (`tsc` + `vite build`)
Run both commands and require zero errors:
```sh
npm run typecheck   # tsc -p tsconfig.json --noEmit (strict mode)
npm run build       # typecheck + production Vite bundle
```

### Step 5: Runtime, Telemetry & Visual Verification
1. Start the Vite dev server (`npm run dev`).
2. Run the headless Puppeteer WebGL suite:
   ```sh
   APP_URL=http://127.0.0.1:5173/ node smoke.mjs
   ```
   This verifies zero `console.error` / `pageerror` events, validates `data-vehicle-*` physics telemetry across all 10 drills, Hill Start rollback, Free Drive curb collision, Exam freeze, and `390×844` mobile layout bounds.
3. **For visual, camera, mirror, or UI layout fixes:** Inspect the generated screenshots in `.smoke/` (or drive the live page in a browser) to visually confirm alignment, contrast, and framing—`tsc` passing does not guarantee a Three.js mirror isn't clipped or inverted.
4. **Regression protection:** If the bug exposed an untested edge case (e.g. a specific gear transition or drill spawn), add an assertion to [smoke.mjs](file:///Users/pagarevijayy/Projects/driving-simulator/smoke.mjs).
