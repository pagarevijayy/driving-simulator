// RHD Indian hatchback built from primitives. All four wheels rotate from
// the sim's wheelSpin; steering angle is applied to front wheels.
// Driver seat + steering wheel are on the RIGHT side (per §3, RHD).

import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { sim } from '../sim/store'
import type { VehicleProfile } from '../sim/vehicle'
import { INDIAN_HATCHBACK } from '../sim/vehicle'

interface HatchbackProps {
  profile?: VehicleProfile
}

export function Hatchback({ profile = INDIAN_HATCHBACK }: HatchbackProps) {
  const root = useRef<THREE.Group>(null!)
  const wheelFL = useRef<THREE.Group>(null!)
  const wheelFR = useRef<THREE.Group>(null!)
  const wheelRL = useRef<THREE.Group>(null!)
  const wheelRR = useRef<THREE.Group>(null!)
  const steerFL = useRef<THREE.Group>(null!)
  const steerFR = useRef<THREE.Group>(null!)
  const steerWheel = useRef<THREE.Mesh>(null!)

  const bodyLen = profile.length
  const bodyWid = profile.width
  const wb = profile.wheelbase
  const ft = profile.frontTrack
  const rt = profile.rearTrack

  // Wheel geometry positions
  const frontZ = wb / 2   // front axle ahead of centre
  const rearZ = -wb / 2
  const wheelRadius = 0.3
  const wheelWidth = 0.22

  useFrame(() => {
    const v = sim.vehicle
    if (root.current) {
      root.current.position.set(v.x, 0, v.z)
      root.current.rotation.y = v.heading
    }
    if (steerFL.current) steerFL.current.rotation.y = v.steeringAngle
    if (steerFR.current) steerFR.current.rotation.y = v.steeringAngle
    // All wheels spin together (arcade simplification). Set absolute
    // rotation on the spin GROUP (not the tire mesh, which has a
    // base rotation.x = π/2 to orient the cylinder along Z).
    const spin = v.wheelSpin
    const setSpin = (g: THREE.Group | null) => {
      if (g) g.rotation.x = spin
    }
    setSpin(wheelFL.current)
    setSpin(wheelFR.current)
    setSpin(wheelRL.current)
    setSpin(wheelRR.current)
    // Steering wheel rotates with the steering angle (visual only).
    if (steerWheel.current) {
      steerWheel.current.rotation.z = -v.steeringAngle * 4
    }
  })

  return (
    <group ref={root} position={[0, 0, 0]}>
      {/* Lower body / chassis */}
      <mesh position={[0, wheelRadius + 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[bodyWid, 0.5, bodyLen]} />
        <meshStandardMaterial color="#e8452f" metalness={0.35} roughness={0.45} />
      </mesh>

      {/* Main body / cabin lower half */}
      <mesh position={[0, wheelRadius + 0.7, 0]} castShadow receiveShadow>
        <boxGeometry args={[bodyWid * 0.95, 0.35, bodyLen * 0.98]} />
        <meshStandardMaterial color="#ef573c" metalness={0.35} roughness={0.4} />
      </mesh>

      {/* Greenhouse (glass + roof). Slightly smaller footprint, set back from front. */}
      <mesh position={[0, wheelRadius + 1.05, -bodyLen * 0.05]} castShadow>
        <boxGeometry args={[bodyWid * 0.9, 0.35, bodyLen * 0.55]} />
        <meshStandardMaterial
          color="#1a2028"
          metalness={0.6}
          roughness={0.15}
          transparent
          opacity={0.85}
        />
      </mesh>

      {/* Windshield (front) — angled */}
      <mesh
        position={[0, wheelRadius + 1.0, bodyLen * 0.22]}
        rotation={[Math.PI / 3, 0, 0]}
      >
        <planeGeometry args={[bodyWid * 0.85, 0.55]} />
        <meshStandardMaterial
          color="#0e1620"
          metalness={0.7}
          roughness={0.1}
          transparent
          opacity={0.8}
        />
      </mesh>

      {/* Rear window */}
      <mesh
        position={[0, wheelRadius + 1.0, -bodyLen * 0.32]}
        rotation={[-Math.PI / 3, 0, 0]}
      >
        <planeGeometry args={[bodyWid * 0.85, 0.5]} />
        <meshStandardMaterial
          color="#0e1620"
          metalness={0.7}
          roughness={0.1}
          transparent
          opacity={0.8}
        />
      </mesh>

      {/* Roof */}
      <mesh
        position={[0, wheelRadius + 1.25, -bodyLen * 0.05]}
        castShadow
      >
        <boxGeometry args={[bodyWid * 0.88, 0.05, bodyLen * 0.5]} />
        <meshStandardMaterial color="#ef573c" metalness={0.35} roughness={0.4} />
      </mesh>

      {/* Hood (front top) */}
      <mesh
        position={[0, wheelRadius + 0.88, bodyLen * 0.3]}
        castShadow
      >
        <boxGeometry args={[bodyWid * 0.9, 0.05, bodyLen * 0.28]} />
        <meshStandardMaterial color="#ef573c" metalness={0.35} roughness={0.4} />
      </mesh>

      {/* Front bumper */}
      <mesh position={[0, wheelRadius + 0.25, bodyLen / 2 + 0.05]} castShadow>
        <boxGeometry args={[bodyWid * 0.95, 0.2, 0.15]} />
        <meshStandardMaterial color="#2a2a2e" roughness={0.9} />
      </mesh>

      {/* Rear bumper */}
      <mesh position={[0, wheelRadius + 0.25, -bodyLen / 2 - 0.05]} castShadow>
        <boxGeometry args={[bodyWid * 0.95, 0.2, 0.15]} />
        <meshStandardMaterial color="#2a2a2e" roughness={0.9} />
      </mesh>

      {/* Headlights — front left and right */}
      <mesh position={[-bodyWid * 0.32, wheelRadius + 0.75, bodyLen / 2 - 0.02]}>
        <boxGeometry args={[0.25, 0.15, 0.05]} />
        <meshStandardMaterial
          color="#fff8d0"
          emissive="#fff2a0"
          emissiveIntensity={0.8}
        />
      </mesh>
      <mesh position={[bodyWid * 0.32, wheelRadius + 0.75, bodyLen / 2 - 0.02]}>
        <boxGeometry args={[0.25, 0.15, 0.05]} />
        <meshStandardMaterial
          color="#fff8d0"
          emissive="#fff2a0"
          emissiveIntensity={0.8}
        />
      </mesh>

      {/* Brake lights (rear) — glow red when brake applied */}
      <BrakeLight x={-bodyWid * 0.35} z={-bodyLen / 2 + 0.02} />
      <BrakeLight x={bodyWid * 0.35} z={-bodyLen / 2 + 0.02} />

      {/* Reverse light (centre rear) — glow white when reversing */}
      <ReverseLight z={-bodyLen / 2 + 0.02} />

      {/* Indicators — front corners */}
      <Indicator x={-bodyWid * 0.44} z={bodyLen / 2 - 0.08} color="#f0a800" />
      <Indicator x={bodyWid * 0.44} z={bodyLen / 2 - 0.08} color="#f0a800" />

      {/* Driver seat — on the RIGHT (positive X) side, RHD */}
      <DriverSeat x={bodyWid * 0.22} />
      {/* Passenger seat — LEFT */}
      <DriverSeat x={-bodyWid * 0.22} isPassenger />

      {/* Steering wheel — RIGHT side (RHD). */}
      <mesh
        ref={steerWheel}
        position={[bodyWid * 0.22, wheelRadius + 0.82, bodyLen * 0.22]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <torusGeometry args={[0.22, 0.035, 10, 24]} />
        <meshStandardMaterial color="#1a1a1e" roughness={0.6} />
      </mesh>

      {/* Front wheels (left/right) */}
      <Wheel
        groupRef={wheelFL}
        steerRef={steerFL}
        x={-ft / 2}
        z={frontZ}
        wheelRadius={wheelRadius}
        wheelWidth={wheelWidth}
      />
      <Wheel
        groupRef={wheelFR}
        steerRef={steerFR}
        x={ft / 2}
        z={frontZ}
        wheelRadius={wheelRadius}
        wheelWidth={wheelWidth}
      />

      {/* Rear wheels (left/right) */}
      <Wheel
        groupRef={wheelRL}
        x={-rt / 2}
        z={rearZ}
        wheelRadius={wheelRadius}
        wheelWidth={wheelWidth}
      />
      <Wheel
        groupRef={wheelRR}
        x={rt / 2}
        z={rearZ}
        wheelRadius={wheelRadius}
        wheelWidth={wheelWidth}
      />
    </group>
  )
}

function DriverSeat({ x, isPassenger = false }: { x: number; isPassenger?: boolean }) {
  const isRight = x > 0
  return (
    <group position={[x, 0.75, 0.05]}>
      {/* Seat base */}
      <mesh castShadow>
        <boxGeometry args={[0.4, 0.08, 0.5]} />
        <meshStandardMaterial color="#1a1a1e" roughness={0.85} />
      </mesh>
      {/* Seat back */}
      <mesh position={[0, 0.3, -0.22]} castShadow>
        <boxGeometry args={[0.4, 0.55, 0.08]} />
        <meshStandardMaterial color="#2a2a30" roughness={0.85} />
      </mesh>
      {/* Visual marker: RHD seat is subtly highlighted */}
      {isRight && !isPassenger && (
        <mesh position={[0, 0.65, 0]}>
          <sphereGeometry args={[0.02, 8, 8]} />
          <meshBasicMaterial color="#ffd400" />
        </mesh>
      )}
    </group>
  )
}

function BrakeLight({ x, z }: { x: number; z: number }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  useFrame(() => {
    const braking = sim.vehicle.brakeApplied
    if (mat.current) {
      mat.current.emissiveIntensity = braking ? 1.4 : 0.15
    }
  })
  return (
    <mesh position={[x, 1.0, z]}>
      <boxGeometry args={[0.28, 0.15, 0.04]} />
      <meshStandardMaterial
        ref={mat}
        color="#3a0000"
        emissive="#ff2a1a"
        emissiveIntensity={0.15}
      />
    </mesh>
  )
}

function ReverseLight({ z }: { z: number }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  useFrame(() => {
    const reverse = sim.vehicle.reverseApplied
    if (mat.current) {
      mat.current.emissiveIntensity = reverse ? 1.5 : 0.05
    }
  })
  return (
    <mesh position={[0, 0.85, z]}>
      <boxGeometry args={[0.18, 0.12, 0.04]} />
      <meshStandardMaterial
        ref={mat}
        color="#1a1a1a"
        emissive="#ffffff"
        emissiveIntensity={0.05}
      />
    </mesh>
  )
}

function Indicator({ x, z, color }: { x: number; z: number; color: string }) {
  return (
    <mesh position={[x, 1.0, z]}>
      <boxGeometry args={[0.08, 0.08, 0.04]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={0.3}
      />
    </mesh>
  )
}

interface WheelProps {
  groupRef: React.RefObject<THREE.Group>
  steerRef?: React.RefObject<THREE.Group>
  x: number
  z: number
  wheelRadius: number
  wheelWidth: number
}

function Wheel({
  groupRef,
  steerRef,
  x,
  z,
  wheelRadius,
  wheelWidth,
}: WheelProps) {
  // Tire (visual wheel) rotates. Hub + brake disc static.
  return (
    <group position={[x, wheelRadius, z]}>
      <group ref={steerRef}>
        <group ref={groupRef}>
          {/* Tire — rotated 90° around X so it rolls forward (-Z). */}
          <mesh
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
          >
            <cylinderGeometry args={[wheelRadius, wheelRadius, wheelWidth, 20]} />
            <meshStandardMaterial color="#141416" roughness={0.85} />
          </mesh>
          {/* Hub */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry
              args={[wheelRadius * 0.5, wheelRadius * 0.5, wheelWidth + 0.02, 16]}
            />
            <meshStandardMaterial color="#b8b8be" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
