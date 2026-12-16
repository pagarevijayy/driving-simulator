// Renders modern 2026 parked cars, concrete safety barriers, and curbs from sim.obstacles.

import { RoundedBox } from '@react-three/drei'
import { sim, useUI } from '../sim/store'

const CAR_PALETTE = ['#cbd5e1', '#b89f82', '#94a3b8', '#e2e8f0', '#475569', '#3b526b']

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
      {/* Sculpted lower body */}
      <RoundedBox args={[w * 0.96, 0.42, l * 0.97]} radius={0.07} smoothness={3} position={[0, 0.43, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={color} metalness={0.42} roughness={0.28} />
      </RoundedBox>
      {/* Front & rear dark lower bumpers */}
      <RoundedBox args={[w * 0.96, 0.15, 0.14]} radius={0.04} smoothness={2} position={[0, 0.27, -l / 2 + 0.06]} castShadow>
        <meshStandardMaterial color="#1a1f26" roughness={0.78} />
      </RoundedBox>
      <RoundedBox args={[w * 0.96, 0.15, 0.14]} radius={0.04} smoothness={2} position={[0, 0.27, l / 2 - 0.06]} castShadow>
        <meshStandardMaterial color="#1a1f26" roughness={0.78} />
      </RoundedBox>
      {/* Tapered glass greenhouse */}
      <RoundedBox args={[w * 0.82, 0.40, l * 0.52]} radius={0.08} smoothness={3} position={[0, 0.83, 0.06]} castShadow>
        <meshStandardMaterial color="#142232" metalness={0.72} roughness={0.14} />
      </RoundedBox>
      {/* Body-colored roof cap + panoramic glass */}
      <RoundedBox args={[w * 0.78, 0.045, l * 0.42]} radius={0.02} smoothness={2} position={[0, 1.04, 0.08]} castShadow>
        <meshStandardMaterial color={color} metalness={0.42} roughness={0.3} />
      </RoundedBox>
      <mesh position={[0, 1.064, 0.08]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w * 0.56, l * 0.28]} />
        <meshStandardMaterial color="#0f1b28" metalness={0.85} roughness={0.1} />
      </mesh>
      {/* Side mirrors & flush door handles (key visual cues in side mirrors) */}
      {[-1, 1].map((side) => (
        <group key={`m-${side}`}>
          <RoundedBox args={[0.14, 0.08, 0.065]} radius={0.022} smoothness={3} position={[side * (w * 0.535), 0.76, -l * 0.16]} castShadow>
            <meshStandardMaterial color={color} metalness={0.42} roughness={0.28} />
          </RoundedBox>
          <RoundedBox args={[0.035, 0.03, 0.15]} radius={0.01} smoothness={2} position={[side * (w * 0.49), 0.62, -l * 0.05]}>
            <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.24} />
          </RoundedBox>
          <RoundedBox args={[0.035, 0.03, 0.15]} radius={0.01} smoothness={2} position={[side * (w * 0.49), 0.62, l * 0.17]}>
            <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.24} />
          </RoundedBox>
        </group>
      ))}
      {/* Front LED headlights (-Z) & connected rear LED tail light bar (+Z) */}
      {[-1, 1].map((side) => (
        <group key={`lights-${side}`}>
          <mesh position={[side * w * 0.34, 0.49, -l / 2 + 0.015]}>
            <boxGeometry args={[0.25, 0.085, 0.04]} />
            <meshStandardMaterial color="#f8fafc" emissive="#fef9c3" emissiveIntensity={0.45} />
          </mesh>
          <mesh position={[side * w * 0.34, 0.51, l / 2 - 0.015]}>
            <boxGeometry args={[0.28, 0.08, 0.04]} />
            <meshStandardMaterial color="#991b1b" emissive="#ef4444" emissiveIntensity={0.5} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.51, l / 2 - 0.012]}>
        <boxGeometry args={[w * 0.52, 0.02, 0.02]} />
        <meshStandardMaterial color="#7f1d1d" emissive="#ef4444" emissiveIntensity={0.35} />
      </mesh>
      {/* Wheels */}
      <Wheel x={-ob.hx + 0.05} z={-ob.hz * 0.64} />
      <Wheel x={ob.hx - 0.05} z={-ob.hz * 0.64} />
      <Wheel x={-ob.hx + 0.05} z={ob.hz * 0.64} />
      <Wheel x={ob.hx - 0.05} z={ob.hz * 0.64} />
    </group>
  )
}

function Wheel({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0.3, z]}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.3, 0.3, 0.2, 20]} />
        <meshStandardMaterial color="#121417" roughness={0.9} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.18, 0.18, 0.21, 16]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.22} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.06, 0.06, 0.22, 12]} />
        <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  )
}

function Wall({ ob }: { ob: { x: number; z: number; hx: number; hz: number; yaw: number } }) {
  return (
    <group position={[ob.x, 0, ob.z]} rotation={[0, ob.yaw, 0]}>
      <RoundedBox args={[ob.hx * 2, 0.78, ob.hz * 2]} radius={0.03} smoothness={2} position={[0, 0.39, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
      </RoundedBox>
      <mesh position={[0, 0.82, 0]}>
        <boxGeometry args={[ob.hx * 2 + 0.02, 0.09, ob.hz * 2 + 0.02]} />
        <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.22} roughness={0.55} />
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
