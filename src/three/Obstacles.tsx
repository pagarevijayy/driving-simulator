// Renders stylized parked cars, training barriers, and curbs from sim.obstacles.

import { RoundedBox } from '@react-three/drei'
import { sim, useUI } from '../sim/store'

const CAR_PALETTE = ['#cbd5e1', '#c2a57d', '#94a3b8', '#e2e8f0', '#475569']

function hashId(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i += 1) {
    h = (h * 31 + id.charCodeAt(i)) | 0
  }
  return Math.abs(h)
}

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

function ParkedCar({
  ob,
}: {
  ob: { id: string; x: number; z: number; hx: number; hz: number; yaw: number }
}) {
  const color = CAR_PALETTE[hashId(ob.id) % CAR_PALETTE.length]
  const w = ob.hx * 2
  const l = ob.hz * 2

  return (
    <group position={[ob.x, 0, ob.z]} rotation={[0, ob.yaw, 0]}>
      {/* Lower body */}
      <RoundedBox args={[w * 0.96, 0.44, l * 0.97]} radius={0.07} smoothness={3} position={[0, 0.44, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={color} metalness={0.35} roughness={0.38} />
      </RoundedBox>
      {/* Bumpers */}
      <RoundedBox args={[w * 0.96, 0.16, 0.14]} radius={0.04} smoothness={2} position={[0, 0.28, -l / 2 + 0.06]} castShadow>
        <meshStandardMaterial color="#1f242b" roughness={0.82} />
      </RoundedBox>
      <RoundedBox args={[w * 0.96, 0.16, 0.14]} radius={0.04} smoothness={2} position={[0, 0.28, l / 2 - 0.06]} castShadow>
        <meshStandardMaterial color="#1f242b" roughness={0.82} />
      </RoundedBox>
      {/* Greenhouse / cabin */}
      <RoundedBox args={[w * 0.84, 0.42, l * 0.50]} radius={0.06} smoothness={3} position={[0, 0.86, 0.06]} castShadow>
        <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.22} />
      </RoundedBox>
      {/* Roof cap */}
      <RoundedBox args={[w * 0.80, 0.04, l * 0.42]} radius={0.02} smoothness={2} position={[0, 1.08, 0.08]} castShadow>
        <meshStandardMaterial color={color} metalness={0.35} roughness={0.38} />
      </RoundedBox>
      {/* Side mirrors */}
      {[-1, 1].map((side) => (
        <group key={`m-${side}`}>
          <RoundedBox args={[0.14, 0.09, 0.07]} radius={0.02} smoothness={2} position={[side * (w * 0.54), 0.78, -l * 0.16]} castShadow>
            <meshStandardMaterial color={color} metalness={0.35} roughness={0.35} />
          </RoundedBox>
          {/* Door handles (visible reference markers for parallel parking!) */}
          <mesh position={[side * (w * 0.49), 0.64, -l * 0.05]}>
            <boxGeometry args={[0.03, 0.03, 0.14]} />
            <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[side * (w * 0.49), 0.64, l * 0.17]}>
            <boxGeometry args={[0.03, 0.03, 0.14]} />
            <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      ))}
      {/* Front headlights (-Z) & rear taillights (+Z) */}
      {[-1, 1].map((side) => (
        <group key={`lights-${side}`}>
          <mesh position={[side * w * 0.34, 0.50, -l / 2 + 0.015]}>
            <boxGeometry args={[0.24, 0.10, 0.04]} />
            <meshStandardMaterial color="#fef9c3" emissive="#fef08a" emissiveIntensity={0.4} />
          </mesh>
          <mesh position={[side * w * 0.34, 0.52, l / 2 - 0.015]}>
            <boxGeometry args={[0.28, 0.10, 0.04]} />
            <meshStandardMaterial color="#991b1b" emissive="#ef4444" emissiveIntensity={0.45} />
          </mesh>
        </group>
      ))}
      {/* Wheels */}
      <Wheel x={-ob.hx + 0.04} z={-ob.hz * 0.64} />
      <Wheel x={ob.hx - 0.04} z={-ob.hz * 0.64} />
      <Wheel x={-ob.hx + 0.04} z={ob.hz * 0.64} />
      <Wheel x={ob.hx - 0.04} z={ob.hz * 0.64} />
    </group>
  )
}

function Wheel({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0.3, z]}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.3, 0.3, 0.2, 18]} />
        <meshStandardMaterial color="#141416" roughness={0.88} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.17, 0.17, 0.21, 14]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.28} />
      </mesh>
    </group>
  )
}

function Wall({ ob }: { ob: { x: number; z: number; hx: number; hz: number; yaw: number } }) {
  return (
    <group position={[ob.x, 0, ob.z]} rotation={[0, ob.yaw, 0]}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[ob.hx * 2, 0.9, ob.hz * 2]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.92, 0]}>
        <boxGeometry args={[ob.hx * 2 + 0.02, 0.08, ob.hz * 2 + 0.02]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.65} />
      </mesh>
    </group>
  )
}

function Curb({ ob }: { ob: { x: number; zMin: number; zMax: number; width: number } }) {
  const length = ob.zMax - ob.zMin
  const centerZ = (ob.zMin + ob.zMax) / 2
  return (
    <mesh position={[ob.x, 0.075, centerZ]} castShadow receiveShadow>
      <boxGeometry args={[ob.width, 0.15, length]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.82} />
    </mesh>
  )
}
