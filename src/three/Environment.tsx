// Ground plane + a wide two-lane road aligned so the car starts driving
// along -Z, staying on the LEFT side (India). Road centre is offset so
// that at x=0 the car is on the left half of the carriageway.

import { useMemo } from 'react'
import * as THREE from 'three'

const ROAD_WIDTH = 7.0 // total carriageway, ~3.5m each direction
const LANE_WIDTH = ROAD_WIDTH / 2
const CURB_HEIGHT = 0.15
const ROAD_LENGTH = 200

export function Environment() {
  const laneDashes = useMemo(() => {
    // Dashed centre line running along Z, offset so the car at x=0 sits
    // in the left lane (from the driver's RHD perspective on -Z travel).
    const dashes: { z: number }[] = []
    for (let z = -100; z <= 100; z += 3) {
      dashes.push({ z: z + 1 })
    }
    return dashes
  }, [])

  return (
    <group>
      {/* Sky via fog + big background handled by <Sky/> in Scene */}

      <ambientLight intensity={0.55} color="#ffffff" />
      <directionalLight
        position={[20, 30, 10]}
        intensity={1.25}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={80}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
        color="#fff5e0"
      />
      <hemisphereLight
        args={['#b3d9ff', '#3a2e1f', 0.4]}
      />

      <fog attach="fog" args={['#c9d5e0', 40, 120]} />

      {/* Ground (grass/shoulder) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.01, 0]}
        receiveShadow
      >
        <planeGeometry args={[200, 400]} />
        <meshStandardMaterial color="#7a8a4d" />
      </mesh>

      {/* Road surface — asphalt */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[ROAD_WIDTH, ROAD_LENGTH]} />
        <meshStandardMaterial color="#2b2d31" roughness={0.95} />
      </mesh>

      {/* Centre dashed line (in the MIDDLE of the road, at x=0).
          Because traffic is LEFT, our learner car at x=0 sits in the
          LEFT lane when travelling in -Z. So the centre line should be
          at x = +LANE_WIDTH/2 relative to our lane's centre, i.e. at
          world x = +LANE_WIDTH/2 from our car's x=0 position. */}
      <group position={[LANE_WIDTH / 2, 0.005, 0]}>
        {laneDashes.map((d, i) => (
          <mesh
            key={i}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0, d.z]}
          >
            <planeGeometry args={[0.15, 1.6]} />
            <meshBasicMaterial color="#f5f0a0" />
          </mesh>
        ))}
      </group>

      {/* Solid white edge lines */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-ROAD_WIDTH / 2 + 0.15, 0.005, 0]}
      >
        <planeGeometry args={[0.15, ROAD_LENGTH]} />
        <meshBasicMaterial color="#f0f0f0" />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[ROAD_WIDTH / 2 - 0.15, 0.005, 0]}
      >
        <planeGeometry args={[0.15, ROAD_LENGTH]} />
        <meshBasicMaterial color="#f0f0f0" />
      </mesh>

      {/* Curbs on both sides (yellow-black is common in India) */}
      <Curb x={-ROAD_WIDTH / 2 - 0.25} color="#d9b94a" />
      <Curb x={ROAD_WIDTH / 2 + 0.25} color="#d9b94a" />
    </group>
  )
}

function Curb({ x, color }: { x: number; color: string }) {
  return (
    <mesh position={[x, CURB_HEIGHT / 2, 0]} receiveShadow castShadow>
      <boxGeometry args={[0.5, CURB_HEIGHT, ROAD_LENGTH]} />
      <meshStandardMaterial color={color} roughness={0.8} />
    </mesh>
  )
}

// Not used in Phase 1 but reserved for Phase 2+ obstacles.
void THREE
