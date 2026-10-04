// RHD Indian hatchback built from primitives. All four wheels rotate from
// the sim's wheelSpin; Ackermann front-wheel angles derive from the canonical
// vehicle steeringAngle, and the cockpit wheel uses the same state.
// Driver seat + steering wheel are on the RIGHT side (per §3, RHD).

import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { sim, useUI } from '../sim/store'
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
  const roof = useRef<THREE.Mesh>(null!)
  const headliner = useRef<THREE.Mesh>(null!)
  const hood = useRef<THREE.Mesh>(null!)
  const exteriorCabin = useRef<THREE.Group>(null!)
  const exteriorPillars = useRef<THREE.Group>(null!)
  const exteriorFront = useRef<THREE.Group>(null!)

  const bodyLen = profile.length
  const bodyWid = profile.width
  const wb = profile.wheelbase
  const ft = profile.frontTrack
  const rt = profile.rearTrack
  const bodyShellGeometry = useMemo(
    () => createBodyShellGeometry(bodyWid * 0.95, bodyLen * 0.78, 0.3),
    [bodyLen, bodyWid],
  )

  useEffect(() => () => bodyShellGeometry.dispose(), [bodyShellGeometry])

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
    const wheelSteering = ackermannSteering(v.steeringAngle, profile)
    if (steerFL.current) steerFL.current.rotation.y = wheelSteering.right
    if (steerFR.current) steerFR.current.rotation.y = wheelSteering.left
    // Steering and rolling are separate pivots: yaw about Y, then roll about X.
    const spin = v.wheelSpin
    const setSpin = (g: THREE.Group | null) => {
      if (g) g.rotation.x = spin
    }
    setSpin(wheelFL.current)
    setSpin(wheelFR.current)
    setSpin(wheelRL.current)
    setSpin(wheelRR.current)
    // The cockpit wheel follows the canonical road-wheel angle through the
    // profile's steering ratio and returns automatically as the state unwinds.
    if (steerWheel.current) {
      steerWheel.current.rotation.z = -v.steeringAngle * profile.steeringWheelRatio
    }
    const showRoof = useUI.getState().camera !== 'driver'
    if (roof.current) roof.current.visible = showRoof
    if (headliner.current) headliner.current.visible = showRoof
    if (hood.current) hood.current.visible = showRoof
    if (exteriorCabin.current) exteriorCabin.current.visible = showRoof
    if (exteriorPillars.current) exteriorPillars.current.visible = showRoof
    if (exteriorFront.current) exteriorFront.current.visible = showRoof
  })

  return (
    <group ref={root} position={[0, 0, 0]}>
      <group rotation={[0, Math.PI, 0]}>
      <group ref={exteriorCabin}>
        {/* Lower body / chassis stays outside the Driver camera. */}
        <RoundedBox args={[bodyWid, 0.5, bodyLen]} radius={0.09} smoothness={4} position={[0, wheelRadius + 0.35, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={profile.color} metalness={0.42} roughness={0.36} />
        </RoundedBox>
        <mesh geometry={bodyShellGeometry} position={[0, wheelRadius + 0.4, -bodyLen * 0.02]} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={profile.color} metalness={0.42} roughness={0.36} />
        </mesh>
      </group>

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
          <RoundedBox args={[0.19, 0.12, 0.22]} radius={0.04} smoothness={3} position={[side * bodyWid * 0.52, wheelRadius + 0.96, bodyLen * 0.23]} castShadow>
            <meshStandardMaterial color={profile.color} metalness={0.38} roughness={0.32} />
          </RoundedBox>
          <SideMirrorReflection side={side} profile={profile} vehicleRoot={root} />
        </group>
      ))}

      {/* Open greenhouse frame keeps real window apertures around the driver. */}
      <group ref={exteriorPillars}>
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
      </group>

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
          opacity={0.12}
          depthWrite={false}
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
          opacity={0.22}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Roof */}
      <RoundedBox ref={roof} args={[bodyWid * 0.88, 0.05, bodyLen * 0.5]} radius={0.035} smoothness={3} position={[0, profile.height - 0.025, -bodyLen * 0.05]} castShadow>
        <meshStandardMaterial color={profile.color} metalness={0.42} roughness={0.36} />
      </RoundedBox>
      <mesh ref={headliner} position={[0, profile.height - 0.058, -bodyLen * 0.05]}>
        <boxGeometry args={[bodyWid * 0.82, 0.012, bodyLen * 0.43]} />
        <meshStandardMaterial color="#292d31" roughness={0.88} side={THREE.DoubleSide} />
      </mesh>

      {/* Hood (front top) */}
      <RoundedBox ref={hood} args={[bodyWid * 0.9, 0.045, bodyLen * 0.24]} radius={0.04} smoothness={4} position={[0, wheelRadius + 0.62, bodyLen * 0.32]} castShadow>
        <meshStandardMaterial color={profile.color} metalness={0.42} roughness={0.36} />
      </RoundedBox>

      {/* Dashboard and front fascia details. */}
      <mesh position={[0, wheelRadius + 0.76, bodyLen * 0.16]} castShadow>
        <boxGeometry args={[bodyWid * 0.78, 0.08, 0.46]} />
        <meshStandardMaterial color="#252b31" roughness={0.7} />
      </mesh>
      <mesh position={[-bodyWid * 0.23, wheelRadius + 0.86, bodyLen * 0.19]}>
        <boxGeometry args={[0.5, 0.16, 0.04]} />
        <meshStandardMaterial color="#0b1118" metalness={0.35} roughness={0.3} />
      </mesh>
      <mesh position={[bodyWid * 0.16, wheelRadius + 0.84, bodyLen * 0.18]}>
        <boxGeometry args={[0.42, 0.09, 0.05]} />
        <meshStandardMaterial color="#111820" emissive="#172c3b" emissiveIntensity={0.35} roughness={0.35} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={`door-trim-${side}`} position={[side * bodyWid * 0.48, wheelRadius + 0.59, -0.02]} rotation={[0, side * Math.PI / 2, 0]}>
          <boxGeometry args={[0.72, 0.035, 0.035]} />
          <meshStandardMaterial color="#171c21" roughness={0.82} />
        </mesh>
      ))}
      <mesh position={[0, wheelRadius + 0.67, bodyLen * 0.19]} castShadow>
        <boxGeometry args={[bodyWid * 0.72, 0.11, 0.22]} />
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

      {/* Front grille and cabin rear-view mirror. */}
      <RoundedBox args={[bodyWid * 0.3, 0.2, 0.055]} radius={0.035} smoothness={3} position={[0, wheelRadius + 0.52, bodyLen / 2 - 0.025]}>
        <meshStandardMaterial color="#171a1e" metalness={0.24} roughness={0.5} />
      </RoundedBox>
      {[0, 1, 2].map((bar) => (
        <mesh key={bar} position={[0, wheelRadius + 0.46 + bar * 0.055, bodyLen / 2 - 0.058]}>
          <boxGeometry args={[bodyWid * 0.25, 0.012, 0.012]} />
          <meshStandardMaterial color="#a5abad" metalness={0.8} roughness={0.24} />
        </mesh>
      ))}
      <RoundedBox args={[0.3, 0.075, 0.055]} radius={0.025} smoothness={3} position={[-bodyWid * 0.22, profile.height - 0.12, bodyLen * 0.22]}>
        <meshStandardMaterial color="#24282b" roughness={0.55} />
      </RoundedBox>
      <RearViewMirror profile={profile} vehicleRoot={root} />
      {[-1, 1].map((side) => (
        <group key={`interior-mirror-${side}`}>
          <RoundedBox args={[0.13, 0.065, 0.04]} radius={0.02} smoothness={2} position={[side * bodyWid * 0.4, profile.height - 0.22, bodyLen * 0.2]}>
            <meshStandardMaterial color="#313639" roughness={0.56} />
          </RoundedBox>
          <mesh position={[side * bodyWid * 0.4, profile.height - 0.22, bodyLen * 0.2 + 0.023]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.095, 0.04]} />
            <meshStandardMaterial color="#9fb8be" metalness={0.86} roughness={0.18} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}

      <group ref={exteriorFront}>
      {/* Front bumper */}
      <RoundedBox args={[bodyWid * 0.95, 0.2, 0.12]} radius={0.05} smoothness={3} position={[0, wheelRadius + 0.25, bodyLen / 2 - 0.08]} castShadow>
        <meshStandardMaterial color="#2a2a2e" roughness={0.9} />
      </RoundedBox>

      {/* Rear bumper */}
      <RoundedBox args={[bodyWid * 0.95, 0.2, 0.12]} radius={0.05} smoothness={3} position={[0, wheelRadius + 0.25, -bodyLen / 2 + 0.08]} castShadow>
        <meshStandardMaterial color="#2a2a2e" roughness={0.9} />
      </RoundedBox>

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
      </group>

      {/* Driver seat — on the RIGHT (positive X) side, RHD */}
      <DriverSeat x={-profile.driverSeatPosition.x} />
      {/* Passenger seat — LEFT */}
      <DriverSeat x={profile.driverSeatPosition.x} />

      {/* Steering wheel — visible only inside the cockpit. */}
      <group
        ref={steerWheel}
        position={[-profile.steeringWheelPosition.x, profile.steeringWheelPosition.y, -profile.steeringWheelPosition.z]}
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

function createBodyShellGeometry(width: number, length: number, height: number): THREE.ExtrudeGeometry {
  const halfWidth = width / 2
  const halfLength = length / 2
  const shape = new THREE.Shape()
  shape.moveTo(-halfWidth * 0.76, halfLength)
  shape.lineTo(halfWidth * 0.76, halfLength)
  shape.lineTo(halfWidth, halfLength * 0.78)
  shape.lineTo(halfWidth, -halfLength * 0.48)
  shape.lineTo(halfWidth * 0.82, -halfLength * 0.86)
  shape.lineTo(halfWidth * 0.42, -halfLength)
  shape.lineTo(-halfWidth * 0.42, -halfLength)
  shape.lineTo(-halfWidth * 0.82, -halfLength * 0.86)
  shape.lineTo(-halfWidth, -halfLength * 0.48)
  shape.lineTo(-halfWidth, halfLength * 0.78)
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelThickness: 0.025,
    bevelSize: 0.035,
    steps: 1,
  })
}

/** Convert the one canonical center-steering state into front tire angles. */
function ackermannSteering(angle: number, profile: VehicleProfile): { left: number; right: number } {
  if (Math.abs(angle) < 1e-6) return { left: 0, right: 0 }
  const tangent = Math.tan(Math.abs(angle))
  const halfTrack = profile.trackWidth / 2
  const inner = Math.atan2(profile.wheelbase * tangent, profile.wheelbase - halfTrack * tangent)
  const outer = Math.atan2(profile.wheelbase * tangent, profile.wheelbase + halfTrack * tangent)
  const sign = Math.sign(angle)
  // Local +X is the visual left side after the model's PI body rotation.
  return angle > 0
    ? { left: sign * inner, right: sign * outer }
    : { left: sign * outer, right: sign * inner }
}

function RearViewMirror({
  profile,
  vehicleRoot,
}: {
  profile: VehicleProfile
  vehicleRoot: RefObject<THREE.Group>
}) {
  const { gl, scene } = useThree()
  const renderTimer = useRef(0)
  const target = useMemo(() => new THREE.WebGLRenderTarget(192, 96, { depthBuffer: false }), [])
  const mirrorCamera = useMemo(() => new THREE.PerspectiveCamera(72, 2, 0.1, 80), [])
  const mirrorMaterial = useMemo(
    () => new THREE.MeshBasicMaterial({ map: target.texture, side: THREE.DoubleSide }),
    [target],
  )

  useEffect(() => () => {
    target.dispose()
    mirrorMaterial.dispose()
  }, [mirrorMaterial, target])

  useFrame((_, delta) => {
    const root = vehicleRoot.current
    if (useUI.getState().camera !== 'driver' || !root) return
    renderTimer.current += delta
    if (renderTimer.current < 0.1) return
    renderTimer.current = 0
    const vehicle = sim.vehicle
    const localX = profile.width * 0.22
    const localZ = -profile.length * 0.22
    const mirrorPosition = vehiclePoint(vehicle.x, vehicle.z, vehicle.heading, localX, vehicle.y + profile.height - 0.12, localZ)
    const rearPoint = vehiclePoint(vehicle.x, vehicle.z, vehicle.heading, localX, vehicle.y + profile.height - 0.12, localZ + 12)
    mirrorCamera.position.copy(mirrorPosition)
    mirrorCamera.up.set(0, 1, 0)
    mirrorCamera.lookAt(rearPoint)

    const wasVisible = root.visible
    root.visible = false
    try {
      gl.setRenderTarget(target)
      gl.clear()
      gl.render(scene, mirrorCamera)
    } finally {
      gl.setRenderTarget(null)
      root.visible = wasVisible
    }
  }, -1)

  return (
    <mesh
      position={[-profile.width * 0.22, profile.height - 0.12, profile.length * 0.22 + 0.031]}
      rotation={[0, Math.PI, 0]}
      material={mirrorMaterial}
    >
      <planeGeometry args={[0.25, 0.045]} />
    </mesh>
  )
}

/** Live side mirror reflection, rendered from the same world state as the car. */
function SideMirrorReflection({ side, profile, vehicleRoot }: { side: number; profile: VehicleProfile; vehicleRoot: RefObject<THREE.Group> }) {
  const { gl, scene } = useThree()
  const target = useMemo(() => new THREE.WebGLRenderTarget(128, 64, { depthBuffer: false }), [])
  const mirrorCamera = useMemo(() => new THREE.PerspectiveCamera(62, 2, 0.08, 70), [])
  const material = useMemo(() => new THREE.MeshBasicMaterial({ map: target.texture, side: THREE.DoubleSide, toneMapped: false }), [target])
  const timer = useRef(0)

  useEffect(() => () => {
    target.dispose()
    material.dispose()
  }, [material, target])

  useFrame((_, delta) => {
    if (useUI.getState().camera !== 'driver') return
    timer.current += delta
    if (timer.current < 0.12) return
    timer.current = 0
    const v = sim.vehicle
    const localX = side * profile.width * 0.58
    const localZ = profile.length * 0.23
    const position = vehiclePoint(v.x, v.z, v.heading, localX, v.y + profile.height * 0.76, localZ)
    const targetPoint = vehiclePoint(v.x, v.z, v.heading, localX + side * 3.0, v.y + 0.75, localZ - 5.5)
    mirrorCamera.position.copy(position)
    mirrorCamera.lookAt(targetPoint)
    const wasVisible = vehicleRoot.current?.visible ?? true
    if (vehicleRoot.current) vehicleRoot.current.visible = false
    try {
      gl.setRenderTarget(target)
      gl.clear()
      gl.render(scene, mirrorCamera)
    } finally {
      gl.setRenderTarget(null)
      if (vehicleRoot.current) vehicleRoot.current.visible = wasVisible
    }
  })

  return (
    <mesh position={[side * profile.width * 0.57, profile.wheelRadius + 0.96, profile.length * 0.23 + 0.018]} rotation={[0, side * Math.PI / 2, 0]} material={material}>
      <planeGeometry args={[0.14, 0.075]} />
    </mesh>
  )
}

function vehiclePoint(
  x: number,
  z: number,
  heading: number,
  localX: number,
  y: number,
  localZ: number,
): THREE.Vector3 {
  const c = Math.cos(heading)
  const s = Math.sin(heading)
  return new THREE.Vector3(
    x + localX * c + localZ * s,
    y,
    z - localX * s + localZ * c,
  )
}

function DriverSeat({ x }: { x: number }) {
  const camera = useUI((state) => state.camera)
  return (
    <group position={[x, 0.75, 0.05]}>
      {/* Seat base */}
      <mesh castShadow>
        <boxGeometry args={[0.4, 0.08, 0.5]} />
        <meshStandardMaterial color="#1a1a1e" roughness={0.85} />
      </mesh>
      {/* Seat back */}
      {camera !== 'driver' && (
        <mesh position={[0, 0.3, -0.22]} castShadow>
          <boxGeometry args={[0.4, 0.55, 0.08]} />
          <meshStandardMaterial color="#2a2a30" roughness={0.85} />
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
