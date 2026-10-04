// Collision + parking-space 3D overlays. Reads from the sim store each
// frame inside useFrame.

import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { sim } from '../sim/store'
import { Line } from '@react-three/drei'
import { useUI } from '../sim/store'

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

  return <primitive object={contactMesh} material={contactMat} />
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
