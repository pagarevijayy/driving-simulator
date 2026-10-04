// Main Three.js scene: sky + environment + car + cameras + sim loop.

import { Canvas } from '@react-three/fiber'
import { Sky } from '@react-three/drei'
import { Environment } from './Environment'
import { Hatchback } from './Hatchback'
import { FollowCamera } from './FollowCamera'
import { Obstacles } from './Obstacles'
import { CollisionOverlays, ParkingSpaceOverlay } from './CollisionOverlays'
import { SimulationLoop } from '../sim/SimulationLoop'

export function Scene() {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{
        position: [0, 5, 8],
        fov: 55,
        near: 0.1,
        far: 300,
      }}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#c8d4e2']} />
      <Sky
        distance={450000}
        sunPosition={[80, 40, 20]}
        turbidity={6}
        rayleigh={1.2}
        mieCoefficient={0.005}
        mieDirectionalG={0.8}
      />
      <Environment />
      <Obstacles />
      <ParkingSpaceOverlay />
      <Hatchback />
      <CollisionOverlays />
      <FollowCamera />
      <SimulationLoop />
    </Canvas>
  )
}
