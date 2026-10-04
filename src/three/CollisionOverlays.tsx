// Collision + parking-space 3D overlays. Reads from the sim store each
// frame inside useFrame.

import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { sim } from '../sim/store'
import { Line } from '@react-three/drei'
import { useUI } from '../sim/store'
import { INDIAN_HATCHBACK } from '../sim/vehicle'
import { projectVehiclePath } from '../sim/trajectory'

export function CollisionOverlays() {
  const contactMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ff3030', transparent: true, opacity: 0.9 }),
    [],
  )
  const contactMesh = useMemo(() => new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 12)), [])
  contactMesh.visible = false

  useFrame(() => {
    if (sim.collisionContacts.length > 0) {
      const c = sim.collisionContacts[0]
      contactMesh.position.set(c.x, 0.5, c.z)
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
const GUIDE_LENGTH = 9
const GUIDE_MARK_DISTANCES = [2, 4, 6, 8]

function DynamicParkingGuidelines() {
  const group = useMemo(() => {
    const makeLine = (material: THREE.LineBasicMaterial, count: number) => {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
      const line = new THREE.Line(geometry, material)
      line.frustumCulled = false
      return line
    }
    const railsMaterial = new THREE.LineBasicMaterial({ color: '#ffd232', transparent: true, opacity: 0.94, depthWrite: false, toneMapped: false })
    const centerMaterial = new THREE.LineDashedMaterial({ color: '#ffe58a', transparent: true, opacity: 0.64, dashSize: 0.35, gapSize: 0.28, depthWrite: false, toneMapped: false })
    const markerMaterial = new THREE.LineBasicMaterial({ color: '#ffd232', transparent: true, opacity: 0.52, depthWrite: false, toneMapped: false })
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
    const mode = useUI.getState().camera
    const vehicle = sim.vehicle
    const isReverseView = mode === 'reverse'
    const direction: 1 | -1 = isReverseView ? -1 : vehicle.gear === 'R' ? -1 : 1
    const visible = mode === 'top' || isReverseView || (mode === 'driver' && direction > 0)
    group.visible = visible
    if (!visible) return

    const points = projectVehiclePath(vehicle, INDIAN_HATCHBACK, direction, GUIDE_LENGTH, GUIDE_STEPS)
    const halfWidth = INDIAN_HATCHBACK.width / 2 + 0.18
    const left = group.children[0] as THREE.Line
    const right = group.children[1] as THREE.Line
    const center = group.children[2] as THREE.Line
    const markers = group.children[3] as THREE.LineSegments
    const leftPositions = left.geometry.getAttribute('position') as THREE.BufferAttribute
    const rightPositions = right.geometry.getAttribute('position') as THREE.BufferAttribute
    const centerPositions = center.geometry.getAttribute('position') as THREE.BufferAttribute

    const writePoint = (attribute: THREE.BufferAttribute, index: number, x: number, z: number) => {
      const y = surfaceHeight(z) + 0.045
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

// Parking-space outline for parallel parking.
export function ParkingSpaceOverlay() {
  const revision = useUI((state) => state.sceneRevision)
  const area = sim.targetArea
  void revision
  if (!area) return <TrajectoryOverlay />

  return (
    <>
      <group position={[area.x, surfaceHeight(area.z) + 0.015, area.z]} rotation={[0, area.yaw, 0]}>
        <DashedLine length={area.length} offset={[-area.width / 2, 0, 0]} rotationY={0} />
        <DashedLine length={area.length} offset={[area.width / 2, 0, 0]} rotationY={0} />
        <DashedLine length={area.width} offset={[0, 0, -area.length / 2]} rotationY={Math.PI / 2} />
        <DashedLine length={area.width} offset={[0, 0, area.length / 2]} rotationY={Math.PI / 2} />
        {sim.referencePoints.map((point) => {
          const dx = point.x - area.x
          const dz = point.z - area.z
          const x = dx * Math.cos(area.yaw) - dz * Math.sin(area.yaw)
          const z = dx * Math.sin(area.yaw) + dz * Math.cos(area.yaw)
          return (
        <group key={`${point.label}-${point.x}-${point.z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 0.05, 12]} />
            <meshBasicMaterial color="#f4c84a" />
          </mesh>
        </group>
          )
        })}
      </group>
      <TrajectoryOverlay />
    </>
  )
}

function TrajectoryOverlay() {
  const mode = useUI((state) => state.mode)
  const revision = useUI((state) => state.sceneRevision)
  void revision
  if (mode === 'exam' || sim.targetTrajectory.length < 2) return null
  return (
    <Line
      points={sim.targetTrajectory.map((point) => [point.x, surfaceHeight(point.z) + 0.035, point.z] as [number, number, number])}
      color="#64d7b5"
      lineWidth={2}
      dashed
      dashSize={0.22}
      gapSize={0.14}
    />
  )
}

function surfaceHeight(z: number): number {
  return sim.gradeOriginY + (sim.gradeOriginZ - z) * sim.roadGrade
}

function DashedLine({
  length,
  offset,
  rotationY,
}: {
  length: number
  offset: [number, number, number]
  rotationY: number
}) {
  // Render as a series of short yellow segments.
  const dashes = []
  const dashLen = 0.4
  const gap = 0.3
  for (let d = -length / 2 + dashLen / 2; d < length / 2; d += dashLen + gap) {
    dashes.push(d)
  }
  return (
    <group position={offset} rotation={[0, rotationY, 0]}>
      {dashes.map((d, i) => (
        <mesh
          key={i}
          position={[0, 0, d]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[0.12, dashLen]} />
          <meshBasicMaterial color="#f5d040" />
        </mesh>
      ))}
    </group>
  )
}
