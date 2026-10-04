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
  const steerWheel = useRef<THREE.Group>(null!)

  const bodyLen = profile.length
  const bodyWid = profile.width
  const wb = profile.wheelbase
  const ft = profile.frontTrack
  const rt = profile.rearTrack

  // Wheel geometry positions
  const frontZ = wb / 2   // front axle ahead of centre
  const rearZ = -wb / 2
  const wheelRadius = profile.wheelRadius
  const wheelWidth = profile.wheelWidth

  useFrame(() => {
    const v = sim.vehicle
    if (root.current) {
      root.current.position.set(v.x, v.y, v.z)
      root.current.rotation.y = v.heading
    }
    if (steerFL.current) steerFL.current.rotation.y = v.steeringAngle
    if (steerFR.current) steerFR.current.rotation.y = v.steeringAngle
    // Steering and rolling are separate pivots: yaw about Y, then roll about X.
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
      <group rotation={[0, Math.PI, 0]}>
      {/* Lower body / chassis */}
      <mesh position={[0, wheelRadius + 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[bodyWid, 0.5, bodyLen]} />
        <meshStandardMaterial color={profile.color} metalness={0.42} roughness={0.36} />
      </mesh>

      {/* Main body / cabin lower half */}
      <mesh position={[0, wheelRadius + 0.7, 0]} castShadow receiveShadow>
        <boxGeometry args={[bodyWid * 0.95, 0.35, bodyLen * 0.98]} />
        <meshStandardMaterial color={profile.color} metalness={0.42} roughness={0.36} />
      </mesh>

      {/* Side glazing, door handles, and mirrors. */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh
            position={[side * bodyWid * 0.452, wheelRadius + 1.04, bodyLen * 0.02]}
            rotation={[0, side * Math.PI / 2, 0]}
          >
            <planeGeometry args={[0.72, 0.29]} />
            <meshStandardMaterial color="#8eb6c3" metalness={0.5} roughness={0.18} transparent opacity={0.58} side={THREE.DoubleSide} />
          </mesh>
          <mesh
            position={[side * bodyWid * 0.452, wheelRadius + 1.04, -bodyLen * 0.19]}
            rotation={[0, side * Math.PI / 2, 0]}
          >
            <planeGeometry args={[0.62, 0.27]} />
            <meshStandardMaterial color="#8eb6c3" metalness={0.5} roughness={0.18} transparent opacity={0.58} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[side * bodyWid * 0.49, 0.91, bodyLen * 0.03]}>
            <boxGeometry args={[0.035, 0.035, 0.2]} />
            <meshStandardMaterial color="#c4c7c8" metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh position={[side * bodyWid * 0.52, wheelRadius + 0.96, bodyLen * 0.23]} castShadow>
            <boxGeometry args={[0.19, 0.12, 0.22]} />
            <meshStandardMaterial color={profile.color} metalness={0.38} roughness={0.32} />
          </mesh>
          <mesh position={[side * bodyWid * 0.57, wheelRadius + 0.96, bodyLen * 0.23]}>
            <boxGeometry args={[0.015, 0.075, 0.14]} />
            <meshStandardMaterial color="#9fc2ca" metalness={0.6} roughness={0.16} />
          </mesh>
        </group>
      ))}

      {/* Open greenhouse frame keeps real window apertures around the driver. */}
      {[-1, 1].map((side) => (
        <group key={`pillar-${side}`}>
          <mesh position={[side * bodyWid * 0.4, wheelRadius + 1.02, bodyLen * 0.2]} rotation={[0.12, 0, 0]} castShadow>
            <boxGeometry args={[0.07, 0.62, 0.08]} />
            <meshStandardMaterial color={profile.color} metalness={0.4} roughness={0.36} />
          </mesh>
          <mesh position={[side * bodyWid * 0.4, wheelRadius + 1.03, -bodyLen * 0.02]} castShadow>
            <boxGeometry args={[0.065, 0.62, 0.07]} />
            <meshStandardMaterial color={profile.color} metalness={0.4} roughness={0.36} />
          </mesh>
          <mesh position={[side * bodyWid * 0.4, wheelRadius + 1.01, -bodyLen * 0.29]} rotation={[-0.12, 0, 0]} castShadow>
            <boxGeometry args={[0.08, 0.62, 0.08]} />
            <meshStandardMaterial color={profile.color} metalness={0.4} roughness={0.36} />
          </mesh>
        </group>
      ))}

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
          opacity={0.32}
          side={THREE.DoubleSide}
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
          opacity={0.32}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Roof */}
      <mesh
        position={[0, profile.height - 0.025, -bodyLen * 0.05]}
        castShadow
      >
        <boxGeometry args={[bodyWid * 0.88, 0.05, bodyLen * 0.5]} />
        <meshStandardMaterial color={profile.color} metalness={0.42} roughness={0.36} />
      </mesh>
      <mesh position={[0, profile.height - 0.058, -bodyLen * 0.05]}>
        <boxGeometry args={[bodyWid * 0.82, 0.012, bodyLen * 0.43]} />
        <meshStandardMaterial color="#292d31" roughness={0.88} side={THREE.DoubleSide} />
      </mesh>

      {/* Hood (front top) */}
      <mesh
        position={[0, wheelRadius + 0.82, bodyLen * 0.3]}
        castShadow
      >
        <boxGeometry args={[bodyWid * 0.9, 0.05, bodyLen * 0.28]} />
        <meshStandardMaterial color={profile.color} metalness={0.42} roughness={0.36} />
      </mesh>

      {/* Dashboard and front fascia details. */}
      <mesh position={[0, wheelRadius + 0.67, bodyLen * 0.19]} castShadow>
        <boxGeometry args={[bodyWid * 0.82, 0.2, 0.32]} />
        <meshStandardMaterial color="#23272c" roughness={0.74} />
      </mesh>
      <mesh position={[0, wheelRadius + 0.68, bodyLen / 2 - 0.02]}>
        <boxGeometry args={[0.58, 0.17, 0.045]} />
        <meshStandardMaterial color="#171a1e" metalness={0.25} roughness={0.42} />
      </mesh>
      <mesh position={[0, wheelRadius + 0.69, bodyLen / 2 - 0.045]}>
        <boxGeometry args={[0.46, 0.018, 0.018]} />
        <meshStandardMaterial color="#a9b1b3" metalness={0.8} roughness={0.25} />
      </mesh>

      {/* Front bumper */}
      <mesh position={[0, wheelRadius + 0.25, bodyLen / 2 - 0.08]} castShadow>
        <boxGeometry args={[bodyWid * 0.95, 0.2, 0.12]} />
        <meshStandardMaterial color="#2a2a2e" roughness={0.9} />
      </mesh>

      {/* Rear bumper */}
      <mesh position={[0, wheelRadius + 0.25, -bodyLen / 2 + 0.08]} castShadow>
        <boxGeometry args={[bodyWid * 0.95, 0.2, 0.12]} />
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
      <DriverSeat x={-bodyWid * 0.22} />
      {/* Passenger seat — LEFT */}
      <DriverSeat x={bodyWid * 0.22} isPassenger />

      {/* Steering wheel — visible only inside the cockpit. */}
      <group
        ref={steerWheel}
        position={[-bodyWid * 0.22, wheelRadius + 0.9, bodyLen * 0.18]}
      >
        <mesh>
          <torusGeometry args={[0.18, 0.025, 10, 28]} />
          <meshStandardMaterial color="#1a1a1e" roughness={0.6} />
        </mesh>
        {[0, 1, 2].map((spoke) => {
          const angle = spoke * Math.PI * 2 / 3
          return (
            <mesh
              key={spoke}
              position={[Math.sin(angle) * 0.075, Math.cos(angle) * 0.075, 0]}
              rotation={[0, 0, -angle]}
            >
              <boxGeometry args={[0.032, 0.15, 0.025]} />
              <meshStandardMaterial color="#777d80" metalness={0.72} roughness={0.3} />
            </mesh>
          )
        })}
        <mesh position={[0, 0, 0.012]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.035, 16]} />
          <meshStandardMaterial color="#aeb7bb" metalness={0.78} roughness={0.25} />
        </mesh>
      </group>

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
    </group>
  )
}

function DriverSeat({ x, isPassenger = false }: { x: number; isPassenger?: boolean }) {
  const isRight = x < 0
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
  // The wheel assembly rolls around its lateral axle; the front mount steers separately.
  return (
    <group position={[x, wheelRadius, z]}>
      <group ref={steerRef}>
        <group ref={groupRef}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[wheelRadius, wheelRadius, wheelWidth, 24]} />
            <meshStandardMaterial color="#111316" roughness={0.92} />
          </mesh>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * wheelWidth * 0.48, 0, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[wheelRadius * 0.53, wheelRadius * 0.53, 0.035, 20]} />
                <meshStandardMaterial color="#aeb7bb" metalness={0.82} roughness={0.24} />
              </mesh>
              <mesh position={[side * 0.025, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[wheelRadius * 0.15, wheelRadius * 0.15, 0.04, 16]} />
                <meshStandardMaterial color="#d4d9db" metalness={0.82} roughness={0.2} />
              </mesh>
              {Array.from({ length: 5 }, (_, index) => {
                const angle = index * Math.PI * 2 / 5
                return (
                  <mesh
                    key={index}
                    position={[side * 0.025, Math.cos(angle) * wheelRadius * 0.31, Math.sin(angle) * wheelRadius * 0.31]}
                    rotation={[angle, 0, 0]}
                  >
                    <boxGeometry args={[0.035, wheelRadius * 0.48, 0.045]} />
                    <meshStandardMaterial color="#d4d9db" metalness={0.82} roughness={0.22} />
                  </mesh>
                )
              })}
            </group>
          ))}
        </group>
      </group>
    </group>
  )
}
