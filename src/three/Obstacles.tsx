// Renders parked cars and curbs from the sim store's obstacle list.
// Each obstacle is re-rendered when the drill changes (obstacles array ref changes).

import { sim } from '../sim/store'
import { useUI } from '../sim/store'

export function Obstacles() {
  const revision = useUI((state) => state.sceneRevision)
  const obstacles = sim.obstacles
  void revision
  if (obstacles.length === 0) return null

  return (
    <group>
      {obstacles.map((ob) => {
        if (ob.renderedByEnvironment) return null
        if (ob.kind === 'parkedCar') return <ParkedCar key={ob.id} ob={ob} />
        if (ob.kind === 'wall') return <Wall key={ob.id} ob={ob} />
        if (ob.kind === 'curb') return <Curb key={ob.id} ob={ob} />
        return null
      })}
    </group>
  )
}

function ParkedCar({ ob }: { ob: { x: number; z: number; hx: number; hz: number; yaw: number } }) {
  return (
    <group position={[ob.x, 0, ob.z]} rotation={[0, ob.yaw, 0]}>
      {/* Body */}
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[ob.hx * 2, 0.5, ob.hz * 2]} />
        <meshStandardMaterial color="#4a90d9" metalness={0.3} roughness={0.5} />
      </mesh>
      {/* Cabin */}
      <mesh position={[0, 0.7, 0]} castShadow>
        <boxGeometry args={[ob.hx * 1.9, 0.3, ob.hz * 1.1]} />
        <meshStandardMaterial color="#0e1620" metalness={0.6} roughness={0.2} transparent opacity={0.85} />
      </mesh>
      {/* Roof */}
      <mesh position={[0, 0.88, 0]} castShadow>
        <boxGeometry args={[ob.hx * 1.85, 0.04, ob.hz * 1.05]} />
        <meshStandardMaterial color="#4a90d9" metalness={0.3} roughness={0.5} />
      </mesh>
      {/* Wheels */}
      <Wheel x={-ob.hx} z={ob.hz * 0.65} />
      <Wheel x={ob.hx} z={ob.hz * 0.65} />
      <Wheel x={-ob.hx} z={-ob.hz * 0.65} />
      <Wheel x={ob.hx} z={-ob.hz * 0.65} />
    </group>
  )
}

function Wheel({ x, z }: { x: number; z: number }) {
  return (
    <mesh position={[x, 0.3, z]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.3, 0.3, 0.2, 16]} />
      <meshStandardMaterial color="#141416" roughness={0.85} />
    </mesh>
  )
}

function Wall({ ob }: { ob: { x: number; z: number; hx: number; hz: number; yaw: number } }) {
  return (
    <mesh position={[ob.x, 1, ob.z]} rotation={[0, ob.yaw, 0]} castShadow receiveShadow>
      <boxGeometry args={[ob.hx * 2, 2, ob.hz * 2]} />
      <meshStandardMaterial color="#b8b0a0" roughness={0.9} />
    </mesh>
  )
}

function Curb({ ob }: { ob: { x: number; zMin: number; zMax: number; width: number } }) {
  const length = ob.zMax - ob.zMin
  const centerZ = (ob.zMin + ob.zMax) / 2
  return (
    <mesh position={[ob.x, 0.075, centerZ]} castShadow receiveShadow>
      <boxGeometry args={[ob.width, 0.15, length]} />
      <meshStandardMaterial color="#d9b94a" roughness={0.8} />
    </mesh>
  )
}
