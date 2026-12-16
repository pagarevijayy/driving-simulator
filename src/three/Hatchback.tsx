// Multi-profile 2026 vehicle model (Hatchback, Sedan, SUV) with cohesive RHD/LHD
// wraparound cockpit, gapless A-pillar/roof-header framing, recessed aerodynamic
// ORVMs, dual high-DPI digital displays, flat-bottom steering wheel, LED lighting,
// and Ackermann wheels.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { sim, useUI } from '../sim/store'
import { getActiveVehicleProfile, type VehicleProfile } from '../sim/vehicle'
import { formatSpeed } from '../sim/config'

type Vec3Tuple = [number, number, number]

export function Hatchback() {
  const profile = useUI((s) => {
    void s.vehicleId
    return getActiveVehicleProfile()
  })
  const steeringSide = useUI((s) => (s.trafficSide === 'LEFT' ? 'RIGHT' : 'LEFT'))
  const sideSign = steeringSide === 'RIGHT' ? 1 : -1

  const root = useRef<THREE.Group>(null!)
  const wheelFL = useRef<THREE.Group>(null!)
  const wheelFR = useRef<THREE.Group>(null!)
  const wheelRL = useRef<THREE.Group>(null!)
  const wheelRR = useRef<THREE.Group>(null!)
  const steerFL = useRef<THREE.Group>(null!)
  const steerFR = useRef<THREE.Group>(null!)
  const steerWheel = useRef<THREE.Group>(null!)
  const roofPanelGroup = useRef<THREE.Group>(null!)
  const sideGlassGroup = useRef<THREE.Group>(null!)
  const interiorOnlyGroup = useRef<THREE.Group>(null!)
  const cabinFillShell = useRef<THREE.Mesh>(null!)

  const bodyLen = profile.length
  const bodyWid = profile.width
  const wb = profile.wheelbase
  const ft = profile.frontTrack
  const rt = profile.rearTrack
  const wheelRadius = profile.wheelRadius
  const wheelWidth = profile.wheelWidth
  const frontZ = wb / 2
  const rearZ = -wb / 2
  const isSedan = profile.id === 'sedan'
  const isSuv = profile.id === 'suv'

  const bodyShellGeometry = useMemo(
    () => createBodyShellGeometry(bodyWid * 0.96, bodyLen * 0.88, 0.34),
    [bodyLen, bodyWid],
  )
  useEffect(() => () => bodyShellGeometry.dispose(), [bodyShellGeometry])

  // Note: the vehicle model is authored nose-first along local +Z, then rotated
  // by PI about Y inside `root`. That means local -X corresponds to physics +X
  // (RIGHT side of the car), and local +X corresponds to physics -X (LEFT side).
  const driverLocalX = -sideSign * Math.abs(profile.driverSeatPosition.x)
  const passengerLocalX = -driverLocalX
  const steerLocalX = -sideSign * Math.abs(profile.steeringWheelPosition.x)
  const steerLocalY = profile.steeringWheelPosition.y
  const steerLocalZ = -profile.steeringWheelPosition.z

  useFrame(() => {
    const v = sim.vehicle
    if (root.current) {
      root.current.position.set(v.x, v.y, v.z)
      root.current.rotation.y = v.heading
    }
    const wheelSteering = ackermannSteering(v.steeringAngle, profile)
    if (steerFL.current) steerFL.current.rotation.y = wheelSteering.right
    if (steerFR.current) steerFR.current.rotation.y = wheelSteering.left

    const spin = v.wheelSpin
    if (wheelFL.current) wheelFL.current.rotation.x = spin
    if (wheelFR.current) wheelFR.current.rotation.x = spin
    if (wheelRL.current) wheelRL.current.rotation.x = spin
    if (wheelRR.current) wheelRR.current.rotation.x = spin

    if (steerWheel.current) {
      steerWheel.current.rotation.z = -v.steeringAngle * profile.steeringWheelRatio
    }

    const isDriver = useUI.getState().camera === 'driver'
    // In driver view, hide only the exterior top roof sheet & side glass planes
    // while keeping the continuous A-pillar/header/headliner frame visible.
    if (roofPanelGroup.current) roofPanelGroup.current.visible = !isDriver
    if (sideGlassGroup.current) sideGlassGroup.current.visible = !isDriver
    if (cabinFillShell.current) cabinFillShell.current.visible = !isDriver
    if (interiorOnlyGroup.current) interiorOnlyGroup.current.visible = isDriver
  })

  const beltY = wheelRadius + (isSuv ? 0.62 : 0.54)
  const roofY = profile.height - 0.02
  const cowlZ = bodyLen * 0.255
  const headerZ = bodyLen * 0.085
  const rearHeaderZ = -bodyLen * (isSedan ? 0.26 : 0.36)
  const cabinCenterZ = (headerZ + rearHeaderZ) / 2
  const cabinLen = headerZ - rearHeaderZ
  const bPillarZ = -bodyLen * 0.05

  return (
    <group ref={root} name="player-vehicle" position={[0, 0, 0]}>
      <group rotation={[0, Math.PI, 0]}>
        {/* Lower sculpted body & wheel-well chassis */}
        <RoundedBox
          args={[bodyWid * 0.96, 0.36, bodyLen * 0.95]}
          radius={0.08}
          smoothness={4}
          position={[0, wheelRadius + 0.24, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={profile.color} metalness={0.44} roughness={0.28} />
        </RoundedBox>
        <mesh
          ref={cabinFillShell}
          geometry={bodyShellGeometry}
          position={[0, wheelRadius + 0.28, -bodyLen * 0.01]}
          rotation={[-Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={profile.color} metalness={0.44} roughness={0.28} />
        </mesh>

        {/* Sculpted hood with twin character creases + tucked wiper blades */}
        <group position={[0, beltY - 0.025, bodyLen * 0.36]} rotation={[0.085, 0, 0]}>
          <RoundedBox args={[bodyWid * 0.89, 0.065, bodyLen * 0.24]} radius={0.03} smoothness={3} castShadow receiveShadow>
            <meshStandardMaterial color={profile.color} metalness={0.46} roughness={0.26} />
          </RoundedBox>
          {[-1, 1].map((side) => (
            <mesh key={`crease-${side}`} position={[side * bodyWid * 0.26, 0.032, 0.02]}>
              <boxGeometry args={[0.035, 0.014, bodyLen * 0.20]} />
              <meshStandardMaterial color={profile.color} metalness={0.5} roughness={0.24} />
            </mesh>
          ))}
        </group>

        {/* Cowl grille & resting windshield wiper blades */}
        <group position={[0, beltY + 0.012, cowlZ + 0.01]}>
          <mesh>
            <boxGeometry args={[bodyWid * 0.86, 0.025, 0.07]} />
            <meshStandardMaterial color="#13171d" roughness={0.82} />
          </mesh>
          {[-0.22, 0.26].map((wx, idx) => (
            <mesh key={`wiper-${idx}`} position={[wx, 0.018, -0.01]} rotation={[0, idx === 0 ? 0.08 : 0.14, 0]}>
              <boxGeometry args={[0.42, 0.012, 0.016]} />
              <meshStandardMaterial color="#0f1217" roughness={0.7} />
            </mesh>
          ))}
        </group>

        {/* Rear deck / trunk lid */}
        <RoundedBox
          args={[bodyWid * 0.88, 0.09, isSedan ? bodyLen * 0.20 : bodyLen * 0.13]}
          radius={0.03}
          smoothness={3}
          position={[0, beltY + 0.05, -bodyLen * (isSedan ? 0.37 : 0.40)]}
          castShadow
        >
          <meshStandardMaterial color={profile.color} metalness={0.44} roughness={0.28} />
        </RoundedBox>

        {/* Side doors, gloss-black rocker trim, flush handles, A/B/C pillars, roof rails & ORVMs */}
        {[-1, 1].map((side) => {
          const aBot: Vec3Tuple = [side * (bodyWid * 0.445), beltY + 0.01, cowlZ]
          const aTop: Vec3Tuple = [side * (bodyWid * 0.398), roofY - 0.015, headerZ]
          const bBot: Vec3Tuple = [side * (bodyWid * 0.445), beltY + 0.01, bPillarZ]
          const bTop: Vec3Tuple = [side * (bodyWid * 0.402), roofY - 0.015, bPillarZ]
          const cBot: Vec3Tuple = [side * (bodyWid * 0.442), beltY + 0.02, rearHeaderZ - 0.16]
          const cTop: Vec3Tuple = [side * (bodyWid * 0.398), roofY - 0.015, rearHeaderZ]

          return (
            <group key={`side-${side}`}>
              {/* Lower rocker trim */}
              <mesh position={[side * (bodyWid * 0.485), wheelRadius + 0.13, 0]}>
                <boxGeometry args={[0.04, 0.075, bodyLen * 0.62]} />
                <meshStandardMaterial color="#15191f" roughness={0.65} />
              </mesh>
              {/* Flush modern door handles — visual reference in live side mirrors */}
              <RoundedBox
                args={[0.04, 0.032, 0.17]}
                radius={0.012}
                smoothness={2}
                position={[side * (bodyWid * 0.493), beltY - 0.055, bodyLen * 0.06]}
              >
                <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.22} />
              </RoundedBox>
              <RoundedBox
                args={[0.04, 0.032, 0.17]}
                radius={0.012}
                smoothness={2}
                position={[side * (bodyWid * 0.493), beltY - 0.055, -bodyLen * 0.17]}
              >
                <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.22} />
              </RoundedBox>

              {/* Sculpted 2026 Aerodynamic ORVM mounted seamlessly on triangular mirror sail */}
              <SideMirror side={side} bodyWid={bodyWid} beltY={beltY} mountZ={cowlZ - 0.06} bodyColor={profile.color} />

              {/* Continuous Pillars & Side Roof Rails (mathematically connected endpoints) */}
              <PillarSegment from={aBot} to={aTop} width={0.048} depth={0.062} color="#262b33" />
              <PillarSegment from={bBot} to={bTop} width={0.046} depth={0.075} color="#171b21" />
              <PillarSegment from={cBot} to={cTop} width={0.062} depth={0.088} color={profile.color} metalness={0.4} roughness={0.32} />
              <PillarSegment from={aTop} to={bTop} width={0.048} depth={0.046} color="#282d36" />
              <PillarSegment from={bTop} to={cTop} width={0.048} depth={0.046} color="#282d36" />
            </group>
          )
        })}

        {/* Continuous 2026 Windshield Header, Headliner, Sun Visors, ADAS Pod & Frameless IRVM */}
        <group>
          {/* Sculpted header trim connecting left aTop to right aTop */}
          <RoundedBox
            args={[bodyWid * 0.80, 0.036, 0.12]}
            radius={0.015}
            smoothness={3}
            position={[0, roofY - 0.01, headerZ - 0.04]}
          >
            <meshStandardMaterial color="#2b313a" roughness={0.82} />
          </RoundedBox>
          {/* Lighter woven headliner underside */}
          <mesh position={[0, roofY - 0.029, headerZ - 0.05]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[bodyWid * 0.75, 0.11]} />
            <meshStandardMaterial color="#c9d0d8" roughness={0.92} />
          </mesh>
          {/* Overhead dome light / SOS console */}
          <RoundedBox args={[0.14, 0.016, 0.075]} radius={0.006} smoothness={2} position={[0, roofY - 0.028, headerZ - 0.07]}>
            <meshStandardMaterial color="#1b2027" roughness={0.6} />
          </RoundedBox>
          {/* Folded sun visors (compact so they never obstruct PiP mirrors or road) */}
          {[-1, 1].map((side) => (
            <RoundedBox
              key={`visor-${side}`}
              args={[bodyWid * 0.30, 0.016, 0.075]}
              radius={0.006}
              smoothness={2}
              position={[side * (bodyWid * 0.22), roofY - 0.032, headerZ - 0.05]}
              rotation={[0.28, 0, 0]}
            >
              <meshStandardMaterial color="#b4bcc6" roughness={0.9} />
            </RoundedBox>
          ))}
          {/* ADAS windshield camera pod + frameless auto-dimming IRVM */}
          <group position={[0, roofY - 0.048, headerZ - 0.005]}>
            <RoundedBox args={[0.068, 0.044, 0.058]} radius={0.01} smoothness={2} position={[0, 0.015, 0.012]}>
              <meshStandardMaterial color="#14181e" roughness={0.65} />
            </RoundedBox>
            <mesh position={[0, -0.015, -0.015]} rotation={[0.45, 0, 0]}>
              <cylinderGeometry args={[0.008, 0.009, 0.042, 10]} />
              <meshStandardMaterial color="#181c22" roughness={0.5} />
            </mesh>
            <group position={[0, -0.038, -0.032]}>
              <RoundedBox args={[0.19, 0.048, 0.022]} radius={0.01} smoothness={3}>
                <meshStandardMaterial color="#14181e" metalness={0.35} roughness={0.45} />
              </RoundedBox>
              <mesh position={[0, 0, -0.0115]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[0.178, 0.038]} />
                <meshStandardMaterial color="#7ea3bd" emissive="#1c2f40" emissiveIntensity={0.32} metalness={0.85} roughness={0.1} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Roof sheet + panoramic glass + shark-fin antenna (hidden in Driver View, re-enabled for Top Minimap) */}
        <group ref={roofPanelGroup} name="player-roof">
          <RoundedBox
            args={[bodyWid * 0.82, 0.044, cabinLen]}
            radius={0.022}
            smoothness={3}
            position={[0, roofY, cabinCenterZ]}
            castShadow
          >
            <meshStandardMaterial color={profile.color} metalness={0.44} roughness={0.3} />
          </RoundedBox>
          {/* Panoramic smoked glass roof */}
          <mesh position={[0, roofY + 0.023, cabinCenterZ + 0.06]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[bodyWid * 0.62, cabinLen * 0.56]} />
            <meshStandardMaterial color="#111d2a" metalness={0.85} roughness={0.1} />
          </mesh>
          {/* Shark-fin antenna */}
          <mesh position={[0, roofY + 0.055, rearHeaderZ + 0.22]} rotation={[-0.25, 0, 0]}>
            <boxGeometry args={[0.032, 0.065, 0.14]} />
            <meshStandardMaterial color="#14181f" metalness={0.4} roughness={0.35} />
          </mesh>
        </group>

        {/* Exterior Glass (hidden in Driver View so cockpit stays razor-sharp) */}
        <group ref={sideGlassGroup} name="player-glass">
          <mesh
            position={[0, (beltY + roofY) * 0.5, (cowlZ + headerZ) * 0.5]}
            rotation={[Math.PI / 2 - Math.atan2(roofY - beltY, cowlZ - headerZ), 0, 0]}
          >
            <planeGeometry args={[bodyWid * 0.80, Math.hypot(roofY - beltY, cowlZ - headerZ) * 0.98]} />
            <meshStandardMaterial color="#1b3044" metalness={0.75} roughness={0.12} transparent opacity={0.32} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh
            position={[0, (beltY + roofY) * 0.5, rearHeaderZ - 0.08]}
            rotation={[-Math.PI / 2 + 0.52, 0, 0]}
          >
            <planeGeometry args={[bodyWid * 0.78, (roofY - beltY) * 1.1]} />
            <meshStandardMaterial color="#142332" metalness={0.75} roughness={0.14} transparent opacity={0.45} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh
              key={`glass-${side}`}
              position={[side * (bodyWid * 0.425), (beltY + roofY) * 0.5, cabinCenterZ]}
              rotation={[0, side * Math.PI / 2, 0]}
            >
              <planeGeometry args={[cabinLen * 0.92, (roofY - beltY) * 0.88]} />
              <meshStandardMaterial color="#182c3f" metalness={0.75} roughness={0.12} transparent opacity={0.34} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>

        {/* Exterior Front & Rear Bumpers, Grille, LED DRL Headlights, Connected Rear Light Bar */}
        <RoundedBox args={[bodyWid * 0.96, 0.18, 0.14]} radius={0.045} smoothness={3} position={[0, wheelRadius + 0.15, bodyLen / 2 - 0.06]} castShadow>
          <meshStandardMaterial color="#1c2026" roughness={0.78} />
        </RoundedBox>
        <RoundedBox args={[bodyWid * 0.96, 0.18, 0.14]} radius={0.045} smoothness={3} position={[0, wheelRadius + 0.15, -bodyLen / 2 + 0.06]} castShadow>
          <meshStandardMaterial color="#1c2026" roughness={0.78} />
        </RoundedBox>

        <RoundedBox args={[bodyWid * 0.46, 0.16, 0.05]} radius={0.025} smoothness={2} position={[0, wheelRadius + 0.34, bodyLen / 2 - 0.02]}>
          <meshStandardMaterial color="#11151b" roughness={0.45} />
        </RoundedBox>
        {[0, 1].map((bar) => (
          <mesh key={bar} position={[0, wheelRadius + 0.31 + bar * 0.05, bodyLen / 2 - 0.004]}>
            <boxGeometry args={[bodyWid * 0.38, 0.012, 0.015]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
          </mesh>
        ))}

        {[-1, 1].map((side) => (
          <group key={`hl-${side}`} position={[side * bodyWid * 0.34, wheelRadius + 0.40, bodyLen / 2 - 0.01]}>
            <mesh>
              <boxGeometry args={[0.26, 0.095, 0.04]} />
              <meshStandardMaterial color="#f8fafc" emissive="#fef9c3" emissiveIntensity={0.95} />
            </mesh>
            <mesh position={[0, 0.042, 0.012]}>
              <boxGeometry args={[0.25, 0.014, 0.02]} />
              <meshStandardMaterial color="#ffffff" emissive="#e0f2fe" emissiveIntensity={1.4} />
            </mesh>
          </group>
        ))}

        <BrakeLight x={-bodyWid * 0.34} y={wheelRadius + 0.44} z={-bodyLen / 2 + 0.014} />
        <BrakeLight x={bodyWid * 0.34} y={wheelRadius + 0.44} z={-bodyLen / 2 + 0.014} />
        {/* Connected 2026 LED tail light accent bar */}
        <mesh position={[0, wheelRadius + 0.44, -bodyLen / 2 + 0.012]}>
          <boxGeometry args={[bodyWid * 0.56, 0.024, 0.022]} />
          <meshStandardMaterial color="#7f1d1d" emissive="#ef4444" emissiveIntensity={0.75} />
        </mesh>
        <ReverseLight y={wheelRadius + 0.33} z={-bodyLen / 2 + 0.015} />

        {/* 2026 Wraparound Cockpit Dashboard, Dual Panoramic Screens, Ambient LED & Center Console */}
        <group position={[0, beltY + 0.01, cowlZ - 0.24]}>
          {/* Main soft-touch sculpted upper dashboard */}
          <RoundedBox args={[bodyWid * 0.87, 0.17, 0.48]} radius={0.038} smoothness={3} position={[0, -0.01, 0.04]}>
            <meshStandardMaterial color="#1d232b" roughness={0.76} />
          </RoundedBox>
          {/* Lower knee bolster / dark graphite trim */}
          <RoundedBox args={[bodyWid * 0.85, 0.12, 0.42]} radius={0.025} smoothness={2} position={[0, -0.14, 0.01]}>
            <meshStandardMaterial color="#12161c" roughness={0.86} />
          </RoundedBox>
          {/* Brushed aluminum decorative dash blade */}
          <RoundedBox args={[bodyWid * 0.83, 0.016, 0.028]} radius={0.005} smoothness={2} position={[0, 0.018, -0.195]}>
            <meshStandardMaterial color="#64748b" metalness={0.78} roughness={0.28} />
          </RoundedBox>
          {/* Subtle 2026 ambient LED light strip across dashboard */}
          <mesh position={[0, 0.008, -0.198]}>
            <boxGeometry args={[bodyWid * 0.82, 0.007, 0.016]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.15} toneMapped={false} />
          </mesh>
          {/* Defroster vent slot along windshield base */}
          <mesh position={[0, 0.076, 0.16]}>
            <boxGeometry args={[bodyWid * 0.52, 0.008, 0.042]} />
            <meshStandardMaterial color="#0d1015" roughness={0.9} />
          </mesh>

          {/* 10.25" Floating Digital Driver Cluster */}
          <group position={[steerLocalX, 0.115, -0.02]}>
            <RoundedBox args={[0.37, 0.145, 0.024]} radius={0.014} smoothness={3}>
              <meshStandardMaterial color="#0b0f14" metalness={0.35} roughness={0.35} />
            </RoundedBox>
            <RoundedBox args={[0.385, 0.024, 0.095]} radius={0.01} smoothness={2} position={[0, 0.072, 0.032]}>
              <meshStandardMaterial color="#181d25" roughness={0.7} />
            </RoundedBox>
            <InstrumentClusterScreen />
          </group>

          {/* 12.3" Floating Infotainment Display slightly angled toward driver */}
          <group position={[0, 0.125, -0.06]} rotation={[0, sideSign * 0.11, 0]}>
            <RoundedBox args={[0.36, 0.155, 0.022]} radius={0.014} smoothness={3}>
              <meshStandardMaterial color="#0a0e14" metalness={0.4} roughness={0.3} />
            </RoundedBox>
            <InfotainmentScreen />
          </group>

          {/* Sleek horizontal climate vents */}
          {[-1, 1].map((side) => (
            <group key={`vent-${side}`} position={[side * bodyWid * 0.34, 0.025, -0.198]}>
              <RoundedBox args={[0.11, 0.034, 0.016]} radius={0.006} smoothness={2}>
                <meshStandardMaterial color="#0f141a" roughness={0.6} />
              </RoundedBox>
              <mesh position={[0, 0, -0.006]}>
                <boxGeometry args={[0.09, 0.008, 0.01]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Center Console Tunnel with Wireless Charging Pad, Rotary Drive Selector & Cupholders */}
        <group position={[0, beltY - 0.18, -0.02]}>
          <RoundedBox args={[0.25, 0.19, 0.88]} radius={0.03} smoothness={2} position={[0, 0, 0.08]}>
            <meshStandardMaterial color="#151a21" roughness={0.8} />
          </RoundedBox>
          {/* Satin console top trim */}
          <RoundedBox args={[0.21, 0.018, 0.54]} radius={0.008} smoothness={2} position={[0, 0.098, 0.16]}>
            <meshStandardMaterial color="#232a34" metalness={0.35} roughness={0.4} />
          </RoundedBox>
          {/* Wireless charger pad */}
          <mesh position={[0, 0.109, 0.31]} rotation={[-0.18, 0, 0]}>
            <boxGeometry args={[0.13, 0.008, 0.16]} />
            <meshStandardMaterial color="#0e1217" roughness={0.9} />
          </mesh>
          {/* Rotary electronic drive selector */}
          <mesh position={[0, 0.122, 0.14]}>
            <cylinderGeometry args={[0.034, 0.038, 0.028, 22]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
          </mesh>
          {/* Dual cupholders */}
          {[-0.045, 0.045].map((cx, i) => (
            <mesh key={`cup-${i}`} position={[cx, 0.105, -0.02]}>
              <cylinderGeometry args={[0.034, 0.032, 0.014, 18]} />
              <meshStandardMaterial color="#0b0e12" roughness={0.85} />
            </mesh>
          ))}
          {/* Center armrest */}
          <RoundedBox args={[0.21, 0.06, 0.30]} radius={0.024} smoothness={2} position={[0, 0.12, -0.22]}>
            <meshStandardMaterial color="#1e242d" roughness={0.75} />
          </RoundedBox>
        </group>

        <Seat x={driverLocalX} hideBackrestInDriver />
        <Seat x={passengerLocalX} hideBackrestInDriver={false} />

        {/* 2026 Steering Column, Indicator/Wiper Stalks & Flat-Bottom Steering Wheel */}
        <group position={[steerLocalX, steerLocalY, steerLocalZ]} rotation={[0.25, 0, 0]}>
          <RoundedBox args={[0.105, 0.095, 0.24]} radius={0.022} smoothness={2} position={[0, -0.005, 0.13]}>
            <meshStandardMaterial color="#181d24" roughness={0.75} />
          </RoundedBox>
          {/* Column stalks (turn indicator & wiper levers) */}
          {[-1, 1].map((side) => (
            <mesh key={`stalk-${side}`} position={[side * 0.085, 0.015, 0.065]} rotation={[0, 0, side * -0.18]}>
              <boxGeometry args={[0.095, 0.014, 0.016]} />
              <meshStandardMaterial color="#11151b" roughness={0.65} />
            </mesh>
          ))}
          <group ref={steerWheel}>
            {/* Rim */}
            <mesh>
              <torusGeometry args={[0.172, 0.021, 14, 36]} />
              <meshStandardMaterial color="#151920" roughness={0.48} />
            </mesh>
            {/* Flush top-center alignment marker */}
            <mesh position={[0, 0.172, 0]}>
              <cylinderGeometry args={[0.0225, 0.0225, 0.016, 16]} />
              <meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.45} />
            </mesh>
            {/* 3 satin metallic spokes */}
            {[0, 1, 2].map((spoke) => {
              const angle = spoke === 0 ? Math.PI : spoke === 1 ? Math.PI * 0.42 : -Math.PI * 0.42
              return (
                <mesh
                  key={spoke}
                  position={[Math.sin(angle) * 0.082, Math.cos(angle) * 0.082, 0]}
                  rotation={[0, 0, -angle]}
                >
                  <boxGeometry args={[0.030, 0.145, 0.018]} />
                  <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.25} />
                </mesh>
              )
            })}
            {/* Sculpted center airbag hub + metallic emblem */}
            <mesh position={[0, 0, -0.01]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.056, 0.062, 0.034, 22]} />
              <meshStandardMaterial color="#1e242c" metalness={0.3} roughness={0.5} />
            </mesh>
            <mesh position={[0, 0, -0.028]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.022, 0.0035, 8, 20]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
            </mesh>
          </group>
        </group>

        {/* Interior Door Cards with Window Sill, Armrest, Ambient Light Strip & Speaker */}
        <group ref={interiorOnlyGroup}>
          {[-1, 1].map((side) => (
            <group key={`door-card-${side}`} position={[side * (bodyWid * 0.445), beltY - 0.15, bodyLen * 0.04]}>
              <RoundedBox args={[0.055, 0.34, bodyLen * 0.50]} radius={0.015} smoothness={2}>
                <meshStandardMaterial color="#1a2028" roughness={0.82} />
              </RoundedBox>
              {/* Upper door sill meeting A-pillar sail */}
              <mesh position={[0, 0.165, 0]}>
                <boxGeometry args={[0.062, 0.032, bodyLen * 0.50]} />
                <meshStandardMaterial color="#12161c" roughness={0.75} />
              </mesh>
              {/* Ambient door light strip */}
              <mesh position={[-side * 0.029, 0.11, 0]}>
                <boxGeometry args={[0.006, 0.007, bodyLen * 0.40]} />
                <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.0} toneMapped={false} />
              </mesh>
              {/* Door armrest */}
              <RoundedBox args={[0.075, 0.045, bodyLen * 0.24]} radius={0.014} smoothness={2} position={[-side * 0.025, 0.01, -0.02]}>
                <meshStandardMaterial color="#232a34" roughness={0.7} />
              </RoundedBox>
            </group>
          ))}
        </group>

        <Wheel groupRef={wheelFL} steerRef={steerFL} x={-ft / 2} z={frontZ} wheelRadius={wheelRadius} wheelWidth={wheelWidth} />
        <Wheel groupRef={wheelFR} steerRef={steerFR} x={ft / 2} z={frontZ} wheelRadius={wheelRadius} wheelWidth={wheelWidth} />
        <Wheel groupRef={wheelRL} x={-rt / 2} z={rearZ} wheelRadius={wheelRadius} wheelWidth={wheelWidth} />
        <Wheel groupRef={wheelRR} x={rt / 2} z={rearZ} wheelRadius={wheelRadius} wheelWidth={wheelWidth} />
      </group>
    </group>
  )
}

function PillarSegment({
  from,
  to,
  width,
  depth,
  color,
  metalness = 0.12,
  roughness = 0.72,
}: {
  from: Vec3Tuple
  to: Vec3Tuple
  width: number
  depth: number
  color: string
  metalness?: number
  roughness?: number
}) {
  const { position, quaternion, length } = useMemo(() => {
    const start = new THREE.Vector3(...from)
    const end = new THREE.Vector3(...to)
    const dir = end.clone().sub(start)
    const len = dir.length()
    const mid = start.clone().add(end).multiplyScalar(0.5)
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.normalize(),
    )
    return { position: [mid.x, mid.y, mid.z] as Vec3Tuple, quaternion: quat, length: len }
  }, [from, to])

  return (
    <mesh position={position} quaternion={quaternion} castShadow>
      <boxGeometry args={[width, length + 0.02, depth]} />
      <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} />
    </mesh>
  )
}

function SideMirror({
  side,
  bodyWid,
  beltY,
  mountZ,
  bodyColor,
}: {
  side: number
  bodyWid: number
  beltY: number
  mountZ: number
  bodyColor: string
}) {
  const housingX = side * (bodyWid * 0.545)
  const housingY = beltY + 0.068
  const housingZ = mountZ - 0.045

  return (
    <group>
      {/* Triangular gloss-black mirror sail at A-pillar corner */}
      <RoundedBox
        args={[0.045, 0.095, 0.13]}
        radius={0.012}
        smoothness={2}
        position={[side * (bodyWid * 0.455), beltY + 0.032, mountZ]}
      >
        <meshStandardMaterial color="#14181f" metalness={0.35} roughness={0.35} />
      </RoundedBox>
      {/* Swept mirror arm */}
      <mesh
        position={[side * (bodyWid * 0.495), beltY + 0.048, mountZ - 0.02]}
        rotation={[0, -side * 0.25, side * 0.22]}
      >
        <boxGeometry args={[0.095, 0.028, 0.042]} />
        <meshStandardMaterial color="#14181f" metalness={0.3} roughness={0.45} />
      </mesh>
      {/* Aerodynamic mirror housing + recessed reflective glass */}
      <group position={[housingX, housingY, housingZ]} rotation={[0, -side * 0.14, 0]}>
        {/* Upper body-colored cap */}
        <RoundedBox args={[0.165, 0.098, 0.072]} radius={0.026} smoothness={4} castShadow>
          <meshStandardMaterial color={bodyColor} metalness={0.44} roughness={0.26} />
        </RoundedBox>
        {/* Lower gloss-black skirt */}
        <RoundedBox args={[0.155, 0.026, 0.068]} radius={0.01} smoothness={2} position={[0, -0.038, 0]}>
          <meshStandardMaterial color="#12161c" roughness={0.45} />
        </RoundedBox>
        {/* Thin LED turn-signal light strip */}
        <mesh position={[side * 0.02, 0, 0.035]}>
          <boxGeometry args={[0.11, 0.01, 0.008]} />
          <meshStandardMaterial color="#fef3c7" emissive="#f59e0b" emissiveIntensity={0.45} />
        </mesh>
        {/* Dark recessed mirror bezel & flush mirror glass (never detached!) */}
        <mesh position={[0, 0.002, -0.0365]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.142, 0.076]} />
          <meshStandardMaterial color="#0f1318" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.002, -0.0375]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.128, 0.064]} />
          <meshStandardMaterial color="#83a8c4" emissive="#1c3245" emissiveIntensity={0.35} metalness={0.86} roughness={0.08} />
        </mesh>
      </group>
    </group>
  )
}

function InstrumentClusterScreen() {
  const canvas = useMemo(() => {
    const el = document.createElement('canvas')
    el.width = 512
    el.height = 200
    return el
  }, [])
  const texture = useMemo(() => {
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [canvas])
  const lastKey = useRef('')

  useEffect(() => () => texture.dispose(), [texture])

  useFrame(() => {
    if (useUI.getState().camera !== 'driver') return
    const ui = useUI.getState()
    const spd = formatSpeed(ui.speedKmh, ui.units)
    const steerBucket = Math.round(ui.steeringDeg / 3)
    const key = `${ui.gear}|${spd.value}|${spd.unit}|${steerBucket}`
    if (key === lastKey.current) return
    lastKey.current = key

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const grad = ctx.createLinearGradient(0, 0, 0, 200)
    grad.addColorStop(0, '#07111d')
    grad.addColorStop(1, '#04080f')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 512, 200)

    // Subtle glowing border
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)'
    ctx.lineWidth = 3
    ctx.strokeRect(4, 4, 504, 192)

    // Left speed dial arc
    ctx.strokeStyle = '#1e293b'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.arc(110, 108, 62, Math.PI * 0.78, Math.PI * 2.22)
    ctx.stroke()

    const speedRatio = Math.min(1, ui.speedKmh / 50)
    ctx.strokeStyle = '#38bdf8'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.arc(110, 108, 62, Math.PI * 0.78, Math.PI * (0.78 + speedRatio * 1.44))
    ctx.stroke()

    ctx.fillStyle = '#f8fafc'
    ctx.font = 'bold 42px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(spd.value, 110, 116)
    ctx.fillStyle = '#94a3b8'
    ctx.font = 'bold 15px system-ui, sans-serif'
    ctx.fillText(spd.unit.toUpperCase(), 110, 142)

    // Center Gear & Readiness Card
    const gearColor = ui.gear === 'R' ? '#fb7185' : ui.gear === 'D' ? '#34d399' : '#fbbf24'
    ctx.fillStyle = 'rgba(255,255,255,0.05)'
    ctx.fillRect(204, 28, 104, 144)
    ctx.fillStyle = gearColor
    ctx.font = 'bold 74px system-ui, sans-serif'
    ctx.fillText(ui.gear, 256, 108)
    ctx.fillStyle = gearColor
    ctx.font = 'bold 14px system-ui, sans-serif'
    ctx.fillText(ui.gear === 'P' ? 'PARK' : ui.gear === 'R' ? 'REVERSE' : 'READY', 256, 146)

    // Right ADAS / Steering Gauge
    ctx.strokeStyle = '#1e293b'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.arc(402, 108, 62, Math.PI * 0.78, Math.PI * 2.22)
    ctx.stroke()

    ctx.fillStyle = '#e2e8f0'
    ctx.font = 'bold 26px system-ui, sans-serif'
    ctx.fillText(`${Math.abs(Math.round(ui.steeringDeg))}°`, 402, 108)
    ctx.fillStyle = '#64748b'
    ctx.font = 'bold 13px system-ui, sans-serif'
    ctx.fillText(Math.abs(ui.steeringDeg) < 2 ? 'CENTER' : ui.steeringDeg > 0 ? 'STEER L' : 'STEER R', 402, 134)

    texture.needsUpdate = true
  })

  return (
    <mesh position={[0, 0, -0.013]} rotation={[0, Math.PI, 0]}>
      <planeGeometry args={[0.345, 0.125]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  )
}

function InfotainmentScreen() {
  const canvas = useMemo(() => {
    const el = document.createElement('canvas')
    el.width = 512
    el.height = 220
    return el
  }, [])
  const texture = useMemo(() => {
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [canvas])
  const lastKey = useRef('')

  useEffect(() => () => texture.dispose(), [texture])

  useFrame(() => {
    if (useUI.getState().camera !== 'driver') return
    const ui = useUI.getState()
    const sensorBucket = ui.minSensorM < 0.4 ? 'CLOSE' : ui.minSensorM < 1.2 ? 'NEAR' : 'CLEAR'
    const distText = ui.minSensorM < 2.4 ? `${(ui.minSensorM * 100).toFixed(0)}cm` : 'CLR'
    const key = `${ui.gear}|${sensorBucket}|${distText}`
    if (key === lastKey.current) return
    lastKey.current = key

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const grad = ctx.createLinearGradient(0, 0, 512, 220)
    grad.addColorStop(0, '#0a1422')
    grad.addColorStop(1, '#070c14')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 512, 220)

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)'
    ctx.lineWidth = 3
    ctx.strokeRect(4, 4, 504, 212)

    // Top bar
    ctx.fillStyle = 'rgba(255,255,255,0.06)'
    ctx.fillRect(8, 8, 496, 36)
    ctx.fillStyle = '#38bdf8'
    ctx.font = 'bold 16px system-ui, sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('PARK ASSIST 360', 22, 32)
    ctx.fillStyle = '#cbd5e1'
    ctx.textAlign = 'right'
    ctx.fillText('22.0°C · AUTO', 490, 32)

    // Mini car silhouette on left
    ctx.fillStyle = '#1e293b'
    ctx.strokeStyle = sensorBucket === 'CLOSE' ? '#fb7185' : sensorBucket === 'NEAR' ? '#fbbf24' : '#34d399'
    ctx.lineWidth = 4
    ctx.fillRect(72, 74, 58, 108)
    ctx.strokeRect(72, 74, 58, 108)

    // Right status readout
    ctx.textAlign = 'left'
    ctx.fillStyle = ui.gear === 'R' ? '#38bdf8' : sensorBucket === 'CLOSE' ? '#fb7185' : '#34d399'
    ctx.font = 'bold 28px system-ui, sans-serif'
    const headline =
      ui.gear === 'R'
        ? 'REVERSE ASSIST'
        : ui.gear === 'P'
          ? 'VEHICLE PARKED'
          : `PROXIMITY: ${sensorBucket}`
    ctx.fillText(headline, 168, 114)

    ctx.fillStyle = '#94a3b8'
    ctx.font = '18px system-ui, sans-serif'
    ctx.fillText(`Nearest object: ${ui.minSensorM < 2.4 ? `${(ui.minSensorM * 100).toFixed(0)} cm` : 'Clear (>2.4 m)'}`, 168, 152)

    texture.needsUpdate = true
  })

  return (
    <mesh position={[0, 0, -0.012]} rotation={[0, Math.PI, 0]}>
      <planeGeometry args={[0.338, 0.135]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  )
}

function createBodyShellGeometry(width: number, length: number, height: number): THREE.ExtrudeGeometry {
  const halfWidth = width / 2
  const halfLength = length / 2
  const shape = new THREE.Shape()
  shape.moveTo(-halfWidth * 0.78, halfLength)
  shape.lineTo(halfWidth * 0.78, halfLength)
  shape.lineTo(halfWidth, halfLength * 0.76)
  shape.lineTo(halfWidth, -halfLength * 0.50)
  shape.lineTo(halfWidth * 0.86, -halfLength * 0.88)
  shape.lineTo(halfWidth * 0.45, -halfLength)
  shape.lineTo(-halfWidth * 0.45, -halfLength)
  shape.lineTo(-halfWidth * 0.86, -halfLength * 0.88)
  shape.lineTo(-halfWidth, -halfLength * 0.50)
  shape.lineTo(-halfWidth, halfLength * 0.76)
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelThickness: 0.025,
    bevelSize: 0.03,
    steps: 1,
  })
}

function ackermannSteering(angle: number, profile: VehicleProfile): { left: number; right: number } {
  if (Math.abs(angle) < 1e-6) return { left: 0, right: 0 }
  const tangent = Math.tan(Math.abs(angle))
  const halfTrack = profile.trackWidth / 2
  const inner = Math.atan2(profile.wheelbase * tangent, profile.wheelbase - halfTrack * tangent)
  const outer = Math.atan2(profile.wheelbase * tangent, profile.wheelbase + halfTrack * tangent)
  const sign = Math.sign(angle)
  return angle > 0
    ? { left: sign * inner, right: sign * outer }
    : { left: sign * outer, right: sign * inner }
}

function Seat({ x, hideBackrestInDriver }: { x: number; hideBackrestInDriver: boolean }) {
  const camera = useUI((state) => state.camera)
  return (
    <group position={[x, 0.52, -0.04]}>
      <RoundedBox args={[0.44, 0.09, 0.48]} radius={0.025} smoothness={2} castShadow>
        <meshStandardMaterial color="#181d23" roughness={0.82} />
      </RoundedBox>
      {!(hideBackrestInDriver && camera === 'driver') && (
        <group position={[0, 0.32, -0.21]} rotation={[-0.12, 0, 0]}>
          <RoundedBox args={[0.43, 0.54, 0.095]} radius={0.025} smoothness={2} castShadow>
            <meshStandardMaterial color="#20262f" roughness={0.82} />
          </RoundedBox>
          <RoundedBox args={[0.22, 0.16, 0.075]} radius={0.02} smoothness={2} position={[0, 0.34, 0.01]} castShadow>
            <meshStandardMaterial color="#1b2028" roughness={0.8} />
          </RoundedBox>
        </group>
      )}
    </group>
  )
}

function BrakeLight({ x, y, z }: { x: number; y: number; z: number }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  useFrame(() => {
    const braking = sim.vehicle.brakeApplied || sim.vehicle.gear === 'P'
    if (mat.current) {
      mat.current.emissiveIntensity = braking ? 1.55 : 0.32
    }
  })
  return (
    <mesh position={[x, y, z]}>
      <boxGeometry args={[0.30, 0.095, 0.04]} />
      <meshStandardMaterial ref={mat} color="#5c0a0a" emissive="#ef4444" emissiveIntensity={0.32} />
    </mesh>
  )
}

function ReverseLight({ y, z }: { y: number; z: number }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  useFrame(() => {
    const reverse = sim.vehicle.gear === 'R'
    if (mat.current) {
      mat.current.emissiveIntensity = reverse ? 1.6 : 0.06
    }
  })
  return (
    <mesh position={[0, y, z]}>
      <boxGeometry args={[0.20, 0.07, 0.04]} />
      <meshStandardMaterial ref={mat} color="#1e293b" emissive="#ffffff" emissiveIntensity={0.06} />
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
  return (
    <group position={[x, wheelRadius, z]}>
      <group ref={steerRef}>
        <group ref={groupRef}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[wheelRadius, wheelRadius, wheelWidth, 26]} />
            <meshStandardMaterial color="#101215" roughness={0.92} />
          </mesh>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * wheelWidth * 0.48, 0, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[wheelRadius * 0.56, wheelRadius * 0.56, 0.035, 22]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.84} roughness={0.22} />
              </mesh>
              <mesh position={[side * 0.025, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[wheelRadius * 0.16, wheelRadius * 0.16, 0.04, 16]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.18} />
              </mesh>
              {Array.from({ length: 5 }, (_, index) => {
                const angle = (index * Math.PI * 2) / 5
                return (
                  <mesh
                    key={index}
                    position={[side * 0.025, Math.cos(angle) * wheelRadius * 0.32, Math.sin(angle) * wheelRadius * 0.32]}
                    rotation={[angle, 0, 0]}
                  >
                    <boxGeometry args={[0.035, wheelRadius * 0.48, 0.042]} />
                    <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} />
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
