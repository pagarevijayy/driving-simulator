// Multi-profile vehicle model (Hatchback, Sedan, SUV) with cohesive RHD/LHD
// cockpit, live instrument cluster, infotainment screen, sculpted exterior
// doors/handles/mirrors (visible in side-mirror reflections), and Ackermann wheels.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { sim, useUI } from '../sim/store'
import { getActiveVehicleProfile, type VehicleProfile } from '../sim/vehicle'
import { formatSpeed } from '../sim/config'

export function Hatchback() {
  const profile = useUI((s) => {
    void s.vehicleId
    return getActiveVehicleProfile()
  })
  const steeringSide = useUI((s) => s.trafficSide === 'LEFT' ? 'RIGHT' : 'LEFT')
  const sideSign = steeringSide === 'RIGHT' ? 1 : -1

  const root = useRef<THREE.Group>(null!)
  const wheelFL = useRef<THREE.Group>(null!)
  const wheelFR = useRef<THREE.Group>(null!)
  const wheelRL = useRef<THREE.Group>(null!)
  const wheelRR = useRef<THREE.Group>(null!)
  const steerFL = useRef<THREE.Group>(null!)
  const steerFR = useRef<THREE.Group>(null!)
  const steerWheel = useRef<THREE.Group>(null!)
  const roofGroup = useRef<THREE.Group>(null!)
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
    () => createBodyShellGeometry(bodyWid * 0.96, bodyLen * 0.86, 0.34),
    [bodyLen, bodyWid],
  )
  useEffect(() => () => bodyShellGeometry.dispose(), [bodyShellGeometry])

  // Note: the vehicle model is authored nose-first along local +Z, then rotated
  // by PI about Y inside `root`. That means local -X here corresponds to
  // physics +X (RIGHT side of the car), and local +X corresponds to LEFT side.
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
    if (roofGroup.current) roofGroup.current.visible = !isDriver
    if (sideGlassGroup.current) sideGlassGroup.current.visible = !isDriver
    if (cabinFillShell.current) cabinFillShell.current.visible = !isDriver
    if (interiorOnlyGroup.current) interiorOnlyGroup.current.visible = isDriver
  })

  const beltY = wheelRadius + (isSuv ? 0.62 : 0.54)
  const roofY = profile.height - 0.03
  const greenhouseH = Math.max(0.44, roofY - beltY - 0.06)
  const cabinCenterZ = isSedan ? -bodyLen * 0.03 : -bodyLen * 0.06
  const cabinLen = isSedan ? bodyLen * 0.44 : bodyLen * 0.52

  return (
    <group ref={root} name="player-vehicle" position={[0, 0, 0]}>
      <group rotation={[0, Math.PI, 0]}>
        {/* Lower sculpted body & wheel-well chassis */}
        <RoundedBox
          args={[bodyWid * 0.96, 0.36, bodyLen * 0.94]}
          radius={0.08}
          smoothness={4}
          position={[0, wheelRadius + 0.24, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={profile.color} metalness={0.38} roughness={0.35} />
        </RoundedBox>
        <mesh
          ref={cabinFillShell}
          geometry={bodyShellGeometry}
          position={[0, wheelRadius + 0.28, -bodyLen * 0.01]}
          rotation={[-Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={profile.color} metalness={0.38} roughness={0.35} />
        </mesh>

        {/* Sculpted hood (starts forward of the windshield cowl so it never bleeds into the dash) */}
        <RoundedBox
          args={[bodyWid * 0.88, 0.07, bodyLen * 0.23]}
          radius={0.03}
          smoothness={3}
          position={[0, beltY - 0.02, bodyLen * 0.34]}
          rotation={[0.09, 0, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={profile.color} metalness={0.4} roughness={0.33} />
        </RoundedBox>

        {/* Rear deck / trunk lid */}
        <RoundedBox
          args={[bodyWid * 0.88, 0.09, isSedan ? bodyLen * 0.19 : bodyLen * 0.12]}
          radius={0.03}
          smoothness={3}
          position={[0, beltY + 0.05, -bodyLen * (isSedan ? 0.37 : 0.39)]}
          castShadow
        >
          <meshStandardMaterial color={profile.color} metalness={0.38} roughness={0.35} />
        </RoundedBox>

        {/* Side doors, trim, chrome door handles & physical wing mirror housings */}
        {[-1, 1].map((side) => (
          <group key={`side-${side}`}>
            <mesh position={[side * (bodyWid * 0.485), wheelRadius + 0.14, 0]}>
              <boxGeometry args={[0.04, 0.08, bodyLen * 0.62]} />
              <meshStandardMaterial color="#1b2026" roughness={0.8} />
            </mesh>
            {/* Front & rear door handles — key visual reference in side mirrors */}
            <RoundedBox
              args={[0.045, 0.038, 0.17]}
              radius={0.012}
              smoothness={2}
              position={[side * (bodyWid * 0.495), beltY - 0.05, bodyLen * 0.06]}
            >
              <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.25} />
            </RoundedBox>
            <RoundedBox
              args={[0.045, 0.038, 0.17]}
              radius={0.012}
              smoothness={2}
              position={[side * (bodyWid * 0.495), beltY - 0.05, -bodyLen * 0.17]}
            >
              <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.25} />
            </RoundedBox>

            {/* Physical Door Mirror (ORVM) stalk + housing + reflective face */}
            <mesh position={[side * (bodyWid * 0.51), beltY + 0.05, bodyLen * 0.19]}>
              <boxGeometry args={[0.09, 0.045, 0.05]} />
              <meshStandardMaterial color="#181c20" roughness={0.65} />
            </mesh>
            <RoundedBox
              args={[0.17, 0.105, 0.085]}
              radius={0.025}
              smoothness={3}
              position={[side * (bodyWid * 0.56), beltY + 0.07, bodyLen * 0.19]}
              castShadow
            >
              <meshStandardMaterial color={profile.color} metalness={0.38} roughness={0.32} />
            </RoundedBox>
            <mesh
              position={[side * (bodyWid * 0.56), beltY + 0.07, bodyLen * 0.145]}
              rotation={[0, Math.PI, 0]}
            >
              <planeGeometry args={[0.135, 0.075]} />
              <meshStandardMaterial color="#7aa2bd" emissive="#24384a" emissiveIntensity={0.45} metalness={0.4} roughness={0.25} />
            </mesh>

            {/* A-pillar, B-pillar, C-pillar */}
            <mesh
              position={[side * (bodyWid * 0.43), beltY + greenhouseH * 0.5, bodyLen * 0.18]}
              rotation={[-0.44, 0, side * 0.08]}
              castShadow
            >
              <boxGeometry args={[0.055, greenhouseH * 1.12, 0.065]} />
              <meshStandardMaterial color="#1f252c" roughness={0.65} />
            </mesh>
            <mesh
              position={[side * (bodyWid * 0.44), beltY + greenhouseH * 0.5, -bodyLen * 0.03]}
              rotation={[0, 0, side * 0.06]}
              castShadow
            >
              <boxGeometry args={[0.05, greenhouseH, 0.08]} />
              <meshStandardMaterial color="#181c22" roughness={0.75} />
            </mesh>
            <mesh
              position={[side * (bodyWid * 0.43), beltY + greenhouseH * 0.5, cabinCenterZ - cabinLen * 0.48]}
              rotation={[0.38, 0, side * 0.08]}
              castShadow
            >
              <boxGeometry args={[0.065, greenhouseH * 1.08, 0.095]} />
              <meshStandardMaterial color={profile.color} metalness={0.35} roughness={0.38} />
            </mesh>
          </group>
        ))}

        {/* Front windshield header bar + mounted Center IRVM */}
        <mesh position={[0, roofY + 0.01, bodyLen * 0.06]}>
          <boxGeometry args={[bodyWid * 0.86, 0.035, 0.08]} />
          <meshStandardMaterial color="#232830" roughness={0.8} />
        </mesh>
        <group position={[0, roofY - 0.07, bodyLen * 0.08]}>
          <mesh position={[0, 0.045, 0]}>
            <boxGeometry args={[0.022, 0.06, 0.025]} />
            <meshStandardMaterial color="#16191d" roughness={0.7} />
          </mesh>
          <RoundedBox args={[0.20, 0.052, 0.032]} radius={0.014} smoothness={2} position={[0, 0, 0]}>
            <meshStandardMaterial color="#1b2026" roughness={0.55} />
          </RoundedBox>
          <mesh position={[0, 0, -0.017]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.18, 0.038]} />
            <meshStandardMaterial color="#8faec2" emissive="#233749" emissiveIntensity={0.35} metalness={0.5} roughness={0.2} />
          </mesh>
        </group>

        {/* Roof — hidden in Driver View, re-enabled temporarily for Top Minimap */}
        <group ref={roofGroup} name="player-roof">
          <RoundedBox
            args={[bodyWid * 0.84, 0.05, cabinLen]}
            radius={0.03}
            smoothness={3}
            position={[0, roofY, cabinCenterZ]}
            castShadow
          >
            <meshStandardMaterial color={profile.color} metalness={0.4} roughness={0.35} />
          </RoundedBox>
          <mesh position={[0, roofY + 0.026, cabinCenterZ + 0.08]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[bodyWid * 0.58, cabinLen * 0.42]} />
            <meshStandardMaterial color="#172330" metalness={0.75} roughness={0.15} />
          </mesh>
        </group>

        <group ref={sideGlassGroup} name="player-glass">
          <mesh position={[0, beltY + greenhouseH * 0.48, bodyLen * 0.15]} rotation={[Math.PI / 2 - 0.5, 0, 0]}>
            <planeGeometry args={[bodyWid * 0.82, greenhouseH * 1.15]} />
            <meshStandardMaterial color="#1c3044" metalness={0.65} roughness={0.15} transparent opacity={0.34} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, beltY + greenhouseH * 0.48, cabinCenterZ - cabinLen * 0.5]} rotation={[-Math.PI / 2 + 0.48, 0, 0]}>
            <planeGeometry args={[bodyWid * 0.80, greenhouseH * 1.05]} />
            <meshStandardMaterial color="#162535" metalness={0.65} roughness={0.18} transparent opacity={0.48} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh
              key={`glass-${side}`}
              position={[side * (bodyWid * 0.435), beltY + greenhouseH * 0.46, cabinCenterZ]}
              rotation={[0, side * Math.PI / 2, 0]}
            >
              <planeGeometry args={[cabinLen * 0.88, greenhouseH * 0.82]} />
              <meshStandardMaterial color="#1b3145" metalness={0.65} roughness={0.15} transparent opacity={0.36} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>

        {/* Exterior front/rear bumpers, grille, headlights, brake & reverse lights */}
        <RoundedBox args={[bodyWid * 0.96, 0.19, 0.14]} radius={0.045} smoothness={3} position={[0, wheelRadius + 0.16, bodyLen / 2 - 0.06]} castShadow>
          <meshStandardMaterial color="#23272d" roughness={0.85} />
        </RoundedBox>
        <RoundedBox args={[bodyWid * 0.96, 0.19, 0.14]} radius={0.045} smoothness={3} position={[0, wheelRadius + 0.16, -bodyLen / 2 + 0.06]} castShadow>
          <meshStandardMaterial color="#23272d" roughness={0.85} />
        </RoundedBox>

        <RoundedBox args={[bodyWid * 0.42, 0.16, 0.05]} radius={0.025} smoothness={2} position={[0, wheelRadius + 0.34, bodyLen / 2 - 0.02]}>
          <meshStandardMaterial color="#14181d" roughness={0.5} />
        </RoundedBox>
        {[0, 1].map((bar) => (
          <mesh key={bar} position={[0, wheelRadius + 0.31 + bar * 0.05, bodyLen / 2 - 0.005]}>
            <boxGeometry args={[bodyWid * 0.36, 0.012, 0.015]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
          </mesh>
        ))}

        {[-1, 1].map((side) => (
          <mesh key={`hl-${side}`} position={[side * bodyWid * 0.34, wheelRadius + 0.40, bodyLen / 2 - 0.01]}>
            <boxGeometry args={[0.24, 0.11, 0.04]} />
            <meshStandardMaterial color="#fffbe6" emissive="#fef08a" emissiveIntensity={0.85} />
          </mesh>
        ))}

        <BrakeLight x={-bodyWid * 0.34} y={wheelRadius + 0.44} z={-bodyLen / 2 + 0.015} />
        <BrakeLight x={bodyWid * 0.34} y={wheelRadius + 0.44} z={-bodyLen / 2 + 0.015} />
        <ReverseLight y={wheelRadius + 0.34} z={-bodyLen / 2 + 0.015} />

        {/* Cockpit Dashboard, Instrument Cluster, Infotainment & Seats */}
        <group position={[0, beltY + 0.02, bodyLen * 0.16]}>
          {/* Full-width dark dash cowl */}
          <RoundedBox args={[bodyWid * 0.88, 0.22, 0.46]} radius={0.03} smoothness={2} position={[0, -0.02, 0.02]}>
            <meshStandardMaterial color="#1f252d" roughness={0.8} />
          </RoundedBox>
          <mesh position={[0, -0.14, -0.02]}>
            <boxGeometry args={[bodyWid * 0.86, 0.12, 0.42]} />
            <meshStandardMaterial color="#14181e" roughness={0.88} />
          </mesh>
          <group position={[steerLocalX, 0.12, 0.03]}>
            <RoundedBox args={[0.36, 0.14, 0.14]} radius={0.025} smoothness={2}>
              <meshStandardMaterial color="#11151b" roughness={0.7} />
            </RoundedBox>
            <InstrumentClusterScreen />
          </group>
          <group position={[0, 0.13, 0.02]}>
            <RoundedBox args={[0.32, 0.14, 0.04]} radius={0.015} smoothness={2}>
              <meshStandardMaterial color="#0f141a" roughness={0.45} />
            </RoundedBox>
            <InfotainmentScreen />
          </group>
          {[-1, 1].map((side) => (
            <mesh key={`vent-${side}`} position={[side * bodyWid * 0.36, 0.03, -0.17]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.042, 0.042, 0.03, 14]} />
              <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.35} />
            </mesh>
          ))}
        </group>

        <Seat x={driverLocalX} hideBackrestInDriver />
        <Seat x={passengerLocalX} hideBackrestInDriver={false} />

        {/* Cockpit Steering Column & High-Contrast Steering Wheel */}
        <group position={[steerLocalX, steerLocalY, steerLocalZ]} rotation={[0.26, 0, 0]}>
          <mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.045, 0.055, 0.24, 14]} />
            <meshStandardMaterial color="#1c2128" roughness={0.75} />
          </mesh>
          <group ref={steerWheel}>
            <mesh>
              <torusGeometry args={[0.175, 0.024, 12, 32]} />
              <meshStandardMaterial color="#181c22" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.175, 0]}>
              <boxGeometry args={[0.024, 0.048, 0.052]} />
              <meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.35} />
            </mesh>
            {[0, 1, 2].map((spoke) => {
              const angle = spoke === 0 ? Math.PI : spoke === 1 ? Math.PI * 0.35 : -Math.PI * 0.35
              return (
                <mesh
                  key={spoke}
                  position={[Math.sin(angle) * 0.075, Math.cos(angle) * 0.075, 0]}
                  rotation={[0, 0, -angle]}
                >
                  <boxGeometry args={[0.032, 0.15, 0.022]} />
                  <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.28} />
                </mesh>
              )
            })}
            <mesh position={[0, 0, -0.012]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.052, 0.052, 0.036, 18]} />
              <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
            </mesh>
          </group>
        </group>

        <group ref={interiorOnlyGroup}>
          {[-1, 1].map((side) => (
            <mesh key={`door-card-${side}`} position={[side * (bodyWid * 0.45), beltY - 0.16, bodyLen * 0.04]}>
              <boxGeometry args={[0.05, 0.34, bodyLen * 0.48]} />
              <meshStandardMaterial color="#1e242c" roughness={0.85} />
            </mesh>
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

function InstrumentClusterScreen() {
  const canvas = useMemo(() => {
    const el = document.createElement('canvas')
    el.width = 256
    el.height = 128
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
    const key = `${ui.gear}|${spd.value}|${spd.unit}`
    if (key === lastKey.current) return
    lastKey.current = key

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#090e14'
    ctx.fillRect(0, 0, 256, 128)

    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(54, 66, 38, Math.PI * 0.75, Math.PI * 2.25)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(202, 66, 38, Math.PI * 0.75, Math.PI * 2.25)
    ctx.stroke()

    ctx.fillStyle = '#f8fafc'
    ctx.font = 'bold 24px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(spd.value, 54, 72)
    ctx.fillStyle = '#94a3b8'
    ctx.font = '11px system-ui, sans-serif'
    ctx.fillText(spd.unit, 54, 90)

    const gearColor = ui.gear === 'R' ? '#fb7185' : ui.gear === 'D' ? '#34d399' : '#fbbf24'
    ctx.fillStyle = gearColor
    ctx.font = 'bold 46px system-ui, sans-serif'
    ctx.fillText(ui.gear, 128, 76)

    ctx.fillStyle = '#cbd5e1'
    ctx.font = 'bold 16px system-ui, sans-serif'
    ctx.fillText(ui.gear === 'P' ? '0.8' : '1.4', 202, 70)
    ctx.fillStyle = '#64748b'
    ctx.font = '10px system-ui, sans-serif'
    ctx.fillText('x1000', 202, 88)

    texture.needsUpdate = true
  })

  return (
    <mesh position={[0, 0, -0.072]} rotation={[0, Math.PI, 0]}>
      <planeGeometry args={[0.32, 0.11]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  )
}

function InfotainmentScreen() {
  const canvas = useMemo(() => {
    const el = document.createElement('canvas')
    el.width = 256
    el.height = 112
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
    const key = `${ui.gear}|${sensorBucket}`
    if (key === lastKey.current) return
    lastKey.current = key

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#0c1520'
    ctx.fillRect(0, 0, 256, 112)
    ctx.strokeStyle = '#1e293b'
    ctx.lineWidth = 2
    ctx.strokeRect(4, 4, 248, 104)

    ctx.fillStyle = '#94a3b8'
    ctx.font = 'bold 14px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('PARK ASSIST', 128, 36)

    ctx.fillStyle = ui.gear === 'R' ? '#38bdf8' : sensorBucket === 'CLOSE' ? '#fb7185' : '#34d399'
    ctx.font = 'bold 16px system-ui, sans-serif'
    const status = ui.gear === 'R' ? 'REVERSE CAM ACTIVE' : ui.gear === 'P' ? 'PARKED · READY' : `DRIVE · ${sensorBucket}`
    ctx.fillText(status, 128, 72)

    texture.needsUpdate = true
  })

  return (
    <mesh position={[0, 0, -0.022]} rotation={[0, Math.PI, 0]}>
      <planeGeometry args={[0.29, 0.115]} />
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
      <mesh castShadow>
        <boxGeometry args={[0.42, 0.09, 0.48]} />
        <meshStandardMaterial color="#1a1d22" roughness={0.85} />
      </mesh>
      {!(hideBackrestInDriver && camera === 'driver') && (
        <mesh position={[0, 0.32, -0.21]} rotation={[-0.12, 0, 0]} castShadow>
          <boxGeometry args={[0.42, 0.56, 0.09]} />
          <meshStandardMaterial color="#252930" roughness={0.85} />
        </mesh>
      )}
    </group>
  )
}

function BrakeLight({ x, y, z }: { x: number; y: number; z: number }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  useFrame(() => {
    const braking = sim.vehicle.brakeApplied || sim.vehicle.gear === 'P'
    if (mat.current) {
      mat.current.emissiveIntensity = braking ? 1.5 : 0.25
    }
  })
  return (
    <mesh position={[x, y, z]}>
      <boxGeometry args={[0.30, 0.11, 0.04]} />
      <meshStandardMaterial ref={mat} color="#5c0a0a" emissive="#ef4444" emissiveIntensity={0.25} />
    </mesh>
  )
}

function ReverseLight({ y, z }: { y: number; z: number }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  useFrame(() => {
    const reverse = sim.vehicle.gear === 'R'
    if (mat.current) {
      mat.current.emissiveIntensity = reverse ? 1.6 : 0.05
    }
  })
  return (
    <mesh position={[0, y, z]}>
      <boxGeometry args={[0.20, 0.09, 0.04]} />
      <meshStandardMaterial ref={mat} color="#1e293b" emissive="#ffffff" emissiveIntensity={0.05} />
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
            <cylinderGeometry args={[wheelRadius, wheelRadius, wheelWidth, 24]} />
            <meshStandardMaterial color="#111316" roughness={0.92} />
          </mesh>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * wheelWidth * 0.48, 0, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[wheelRadius * 0.55, wheelRadius * 0.55, 0.035, 20]} />
                <meshStandardMaterial color="#aeb7bb" metalness={0.82} roughness={0.24} />
              </mesh>
              <mesh position={[side * 0.025, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[wheelRadius * 0.16, wheelRadius * 0.16, 0.04, 16]} />
                <meshStandardMaterial color="#d4d9db" metalness={0.82} roughness={0.2} />
              </mesh>
              {Array.from({ length: 5 }, (_, index) => {
                const angle = index * Math.PI * 2 / 5
                return (
                  <mesh
                    key={index}
                    position={[side * 0.025, Math.cos(angle) * wheelRadius * 0.32, Math.sin(angle) * wheelRadius * 0.32]}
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
