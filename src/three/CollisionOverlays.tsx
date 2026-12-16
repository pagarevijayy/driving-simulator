// Collision contact marker, dynamic steering-projected guidelines,
// crisp parking-bay markings, 3D reference pins, and ideal trajectory path.

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Line } from '@react-three/drei'
import { sim, useUI } from '../sim/store'
import { getActiveVehicleProfile } from '../sim/vehicle'
import { projectVehiclePath } from '../sim/trajectory'

export function CollisionOverlays() {
  const contactMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.95 }),
    [],
  )
  const contactMesh = useMemo(() => new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14)), [])
  contactMesh.visible = false

  useFrame(() => {
    if (sim.collisionContacts.length > 0) {
      const c = sim.collisionContacts[0]
      contactMesh.position.set(c.x, 0.45, c.z)
      contactMesh.visible = true
    } else {
      contactMesh.visible = false
    }
  })

  return (
    <>
      <primitive object={contactMesh} material={contactMat} />
      <DynamicParkingGuidelines />
    </>
  )
}

const GUIDE_STEPS = 30
const GUIDE_LENGTH = 7.5
const GUIDE_MARK_DISTANCES = [0.6, 1.5, 3.0, 5.0, 7.0]

function DynamicParkingGuidelines() {
  const group = useMemo(() => {
    const makeLine = (material: THREE.LineBasicMaterial, count: number) => {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
      const line = new THREE.Line(geometry, material)
      line.frustumCulled = false
      return line
    }
    const railsMaterial = new THREE.LineBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false })
    const centerMaterial = new THREE.LineDashedMaterial({ color: '#fde047', transparent: true, opacity: 0.5, dashSize: 0.3, gapSize: 0.25, depthWrite: false, toneMapped: false })
    const markerMaterial = new THREE.LineBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false })
    const root = new THREE.Group()
    root.add(makeLine(railsMaterial, GUIDE_STEPS + 1))
    root.add(makeLine(railsMaterial.clone(), GUIDE_STEPS + 1))
    root.add(makeLine(centerMaterial, GUIDE_STEPS + 1))
    const markerCount = GUIDE_MARK_DISTANCES.length * 2
    const markerGeometry = new THREE.BufferGeometry()
    markerGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(markerCount * 3), 3))
    const markers = new THREE.LineSegments(markerGeometry, markerMaterial)
    markers.frustumCulled = false
    root.add(markers)
    return root
  }, [])

  useEffect(() => () => {
    group.traverse((object) => {
      const line = object as THREE.Line
      line.geometry?.dispose()
      const material = line.material
      if (Array.isArray(material)) material.forEach((entry) => entry.dispose())
      else material?.dispose()
    })
  }, [group])

  useFrame(() => {
    const ui = useUI.getState()
    const vehicle = sim.vehicle
    const profile = getActiveVehicleProfile()
    const showInMode = ui.mode === 'practice' && ui.aids.guideLines
    const inActiveGear = vehicle.gear === 'D' || vehicle.gear === 'R'
    const isReverseView = ui.camera === 'reverse'
    const direction: 1 | -1 = isReverseView ? -1 : vehicle.gear === 'R' ? -1 : 1
    const visible = showInMode && (inActiveGear || isReverseView)
    group.visible = visible
    if (!visible) return

    const points = projectVehiclePath(vehicle, profile, direction, GUIDE_LENGTH, GUIDE_STEPS)
    const halfWidth = profile.width / 2 + 0.14
    const left = group.children[0] as THREE.Line
    const right = group.children[1] as THREE.Line
    const center = group.children[2] as THREE.Line
    const markers = group.children[3] as THREE.LineSegments
    const leftPositions = left.geometry.getAttribute('position') as THREE.BufferAttribute
    const rightPositions = right.geometry.getAttribute('position') as THREE.BufferAttribute
    const centerPositions = center.geometry.getAttribute('position') as THREE.BufferAttribute

    const writePoint = (attribute: THREE.BufferAttribute, index: number, x: number, z: number) => {
      const y = surfaceHeight(z) + 0.035
      attribute.setXYZ(index, x, y, z)
    }
    for (let index = 0; index < points.length; index += 1) {
      const point = points[index]
      const rightX = Math.cos(point.heading)
      const rightZ = -Math.sin(point.heading)
      writePoint(leftPositions, index, point.x - rightX * halfWidth, point.z - rightZ * halfWidth)
      writePoint(rightPositions, index, point.x + rightX * halfWidth, point.z + rightZ * halfWidth)
      writePoint(centerPositions, index, point.x, point.z)
    }
    leftPositions.needsUpdate = true
    rightPositions.needsUpdate = true
    centerPositions.needsUpdate = true
    center.computeLineDistances()

    const markerPositions = markers.geometry.getAttribute('position') as THREE.BufferAttribute
    for (let index = 0; index < GUIDE_MARK_DISTANCES.length; index += 1) {
      const sample = Math.min(GUIDE_STEPS, Math.round((GUIDE_MARK_DISTANCES[index] / GUIDE_LENGTH) * GUIDE_STEPS))
      const point = points[sample]
      const rightX = Math.cos(point.heading)
      const rightZ = -Math.sin(point.heading)
      writePoint(markerPositions, index * 2, point.x - rightX * halfWidth, point.z - rightZ * halfWidth)
      writePoint(markerPositions, index * 2 + 1, point.x + rightX * halfWidth, point.z + rightZ * halfWidth)
    }
    markerPositions.needsUpdate = true
  })

  return <primitive object={group} />
}

export function ParkingSpaceOverlay() {
  const revision = useUI((state) => state.sceneRevision)
  const mode = useUI((state) => state.mode)
  const aids = useUI((state) => state.aids)
  const stepIndex = useUI((state) => state.stepIndex)
  const area = sim.targetArea
  void revision

  const showTeaching = mode === 'practice' && aids.guideLines

  return (
    <>
      {area && (
        <group position={[area.x, surfaceHeight(area.z) + 0.015, area.z]} rotation={[0, area.yaw, 0]}>
          {/* Solid crisp white parking bay lines (yellow highlight on pivot corners in Practice) */}
          <BayLine length={area.length} offset={[-area.width / 2, 0, 0]} rotationY={0} color="#f8fafc" />
          <BayLine length={area.length} offset={[area.width / 2, 0, 0]} rotationY={0} color="#f8fafc" />
          <BayLine length={area.width} offset={[0, 0, -area.length / 2]} rotationY={Math.PI / 2} color={showTeaching ? '#facc15' : '#f8fafc'} />
          <BayLine length={area.width} offset={[0, 0, area.length / 2]} rotationY={Math.PI / 2} color="#f8fafc" />
        </group>
      )}
      {showTeaching && <ActiveReferencePin stepIndex={stepIndex} />}
      <TrajectoryOverlay />
    </>
  )
}

/** 3D vertical yellow beacon, ground ring, and optional stop/turn-in alignment bar. */
function ActiveReferencePin({ stepIndex }: { stepIndex: number }) {
  const ringRef = useRef<THREE.Mesh>(null!)
  const pin = sim.referencePoints[Math.min(stepIndex, Math.max(0, sim.referencePoints.length - 1))]

  useFrame(({ clock }) => {
    if (!ringRef.current) return
    const pulse = 1 + Math.sin(clock.elapsedTime * 4) * 0.1
    ringRef.current.scale.set(pulse, pulse, 1)
  })

  if (!pin || pin.pin === false) return null
  const y = surfaceHeight(pin.z)
  const isMirrorCue = pin.kind === 'mirror'
  const bar = pin.alignmentBar

  return (
    <>
      <group position={[pin.x, y, pin.z]}>
        <mesh ref={ringRef} position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[isMirrorCue ? 0.24 : 0.32, isMirrorCue ? 0.36 : 0.46, 28]} />
          <meshBasicMaterial color="#facc15" transparent opacity={0.94} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
        {isMirrorCue && (
          <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.1, 0.17, 20]} />
            <meshBasicMaterial color="#fde047" transparent opacity={0.9} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        )}
        <mesh position={[0, 0.85, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 1.65, 12]} />
          <meshBasicMaterial color="#facc15" transparent opacity={0.8} toneMapped={false} />
        </mesh>
        <mesh position={[0, 1.72, 0]}>
          <sphereGeometry args={[0.115, 14, 14]} />
          <meshBasicMaterial color="#fde047" toneMapped={false} />
        </mesh>
      </group>
      {bar && (
        <group position={[bar.x, surfaceHeight(bar.z) + 0.032, bar.z]} rotation={[0, bar.yaw ?? 0, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[bar.width ?? 2.2, 0.1]} />
            <meshBasicMaterial color="#facc15" transparent opacity={0.78} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        </group>
      )}
    </>
  )
}

interface TrajectoryLeg {
  gear: 'D' | 'R'
  points: { x: number; z: number }[]
}

function splitTrajectoryLegs(points: typeof sim.targetTrajectory): TrajectoryLeg[] {
  const legs: TrajectoryLeg[] = []
  for (const pt of points) {
    const gear = pt.gear ?? 'D'
    const last = legs[legs.length - 1]
    if (!last || last.gear !== gear) {
      if (last && last.points.length > 0) {
        const prev = last.points[last.points.length - 1]
        legs.push({ gear, points: [prev, { x: pt.x, z: pt.z }] })
      } else {
        legs.push({ gear, points: [{ x: pt.x, z: pt.z }] })
      }
    } else {
      last.points.push({ x: pt.x, z: pt.z })
    }
  }
  return legs.filter((leg) => leg.points.length >= 2)
}

function computeChevrons(points: { x: number; z: number }[], spacing = 2.0): { x: number; z: number; yaw: number }[] {
  const chevrons: { x: number; z: number; yaw: number }[] = []
  let accum = spacing * 0.45
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i]
    const b = points[i + 1]
    const dx = b.x - a.x
    const dz = b.z - a.z
    const segLen = Math.hypot(dx, dz)
    if (segLen < 1e-3) continue
    accum += segLen
    if (accum >= spacing) {
      accum = 0
      chevrons.push({
        x: (a.x + b.x) * 0.5,
        z: (a.z + b.z) * 0.5,
        yaw: Math.atan2(dx, dz),
      })
    }
  }
  return chevrons
}

function TrajectoryOverlay() {
  const mode = useUI((state) => state.mode)
  const aids = useUI((state) => state.aids)
  const revision = useUI((state) => state.sceneRevision)
  const gear = useUI((state) => state.gear)
  const stepIndex = useUI((state) => state.stepIndex)
  void revision
  void stepIndex

  if (mode === 'exam' || !aids.guideLines || sim.targetTrajectory.length < 2) return null

  const legs = splitTrajectoryLegs(sim.targetTrajectory)
  if (legs.length === 0) return null

  let activeLegIdx = 0
  if (gear !== 'P') {
    const vx = sim.vehicle.x
    const vz = sim.vehicle.z
    let bestDist = Infinity
    legs.forEach((leg, idx) => {
      if (leg.gear !== gear) return
      for (const pt of leg.points) {
        const d = Math.hypot(pt.x - vx, pt.z - vz)
        if (d < bestDist) {
          bestDist = d
          activeLegIdx = idx
        }
      }
    })
  }

  return (
    <>
      {legs.map((leg, idx) => {
        const isActive = idx === activeLegIdx
        const color = leg.gear === 'R' ? (isActive ? '#7dd3fc' : '#94a3b8') : (isActive ? '#f8fafc' : '#cbd5e1')
        const chevrons = isActive ? computeChevrons(leg.points) : []
        return (
          <group key={`traj-leg-${idx}`}>
            <Line
              points={leg.points.map((point) => [point.x, surfaceHeight(point.z) + (isActive ? 0.032 : 0.024), point.z] as [number, number, number])}
              color={color}
              lineWidth={isActive ? 2.5 : 1.5}
              dashed
              dashSize={0.34}
              gapSize={0.24}
              transparent
              opacity={isActive ? 0.94 : 0.32}
            />
            {chevrons.map((ch, cIdx) => (
              <group
                key={`chev-${idx}-${cIdx}`}
                position={[ch.x, surfaceHeight(ch.z) + 0.036, ch.z]}
                rotation={[0, ch.yaw, 0]}
              >
                <mesh position={[-0.075, 0, 0.01]} rotation={[-Math.PI / 2, 0, 0.68]}>
                  <planeGeometry args={[0.06, 0.24]} />
                  <meshBasicMaterial color={color} transparent opacity={0.95} side={THREE.DoubleSide} toneMapped={false} />
                </mesh>
                <mesh position={[0.075, 0, 0.01]} rotation={[-Math.PI / 2, 0, -0.68]}>
                  <planeGeometry args={[0.06, 0.24]} />
                  <meshBasicMaterial color={color} transparent opacity={0.95} side={THREE.DoubleSide} toneMapped={false} />
                </mesh>
              </group>
            ))}
          </group>
        )
      })}
    </>
  )
}

function surfaceHeight(z: number): number {
  return sim.gradeOriginY + (sim.gradeOriginZ - z) * sim.roadGrade
}

function BayLine({
  length,
  offset,
  rotationY,
  color,
}: {
  length: number
  offset: [number, number, number]
  rotationY: number
  color: string
}) {
  return (
    <mesh position={offset} rotation={[-Math.PI / 2, rotationY, 0]}>
      <planeGeometry args={[0.12, length]} />
      <meshBasicMaterial color={color} />
    </mesh>
  )
}
