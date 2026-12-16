// Main Three.js scene: sky + environment + car + cameras + in-car PiP suite + sim loop.

import { useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { Sky } from '@react-three/drei'
import { Environment } from './Environment'
import { Hatchback } from './Hatchback'
import { FollowCamera } from './FollowCamera'
import { Obstacles } from './Obstacles'
import { CollisionOverlays, ParkingSpaceOverlay } from './CollisionOverlays'
import { InCarCameras } from './InCarCameras'
import { SimulationLoop } from '../sim/SimulationLoop'
import { sim, useUI } from '../sim/store'

export function Scene() {
  const dragRef = useRef<{ startX: number; startY: number; baseYaw: number; basePitch: number } | null>(null)

  return (
    <div
      className="h-full w-full"
      onPointerDown={(e) => {
        if (useUI.getState().camera !== 'driver') return
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        sim.headLookActive = true
        dragRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          baseYaw: sim.headLookYaw,
          basePitch: sim.headLookPitch,
        }
      }}
      onPointerMove={(e) => {
        const d = dragRef.current
        if (!d) return
        const dx = e.clientX - d.startX
        const dy = e.clientY - d.startY
        // Dragging right looks right (negative yaw in our +heading=left convention).
        sim.headLookYaw = Math.max(-1.45, Math.min(1.45, d.baseYaw - dx * 0.0045))
        sim.headLookPitch = Math.max(-0.35, Math.min(0.45, d.basePitch - dy * 0.003))
      }}
      onPointerUp={() => {
        dragRef.current = null
        sim.headLookActive = false
      }}
      onPointerCancel={() => {
        dragRef.current = null
        sim.headLookActive = false
      }}
      onLostPointerCapture={() => {
        dragRef.current = null
        sim.headLookActive = false
      }}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: [0, 5, 8],
          fov: 55,
          near: 0.1,
          far: 320,
        }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#c8d4e2']} />
        <Sky
          distance={450000}
          sunPosition={[80, 50, 25]}
          turbidity={5}
          rayleigh={1.1}
          mieCoefficient={0.005}
          mieDirectionalG={0.8}
        />
        <Environment />
        <Obstacles />
        <ParkingSpaceOverlay />
        <Hatchback />
        <CollisionOverlays />
        <FollowCamera />
        <InCarCameras />
        <SimulationLoop />
      </Canvas>
    </div>
  )
}
