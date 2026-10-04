// Collision + parking-space 3D overlays. Reads from the sim store each
// frame inside useFrame.

import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { sim } from '../sim/store'
import { INDIAN_HATCHBACK } from '../sim/vehicle'
import { ParallelParkingLayout as L } from '../drills/ParallelParkingDrill'
import { computeCollisions } from '../sim/collision'

export function CollisionOverlays() {
  const contactMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ff3030', transparent: true, opacity: 0.9 }),
    [],
  )
  const contactMesh = useMemo(() => new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 12)), [])
  contactMesh.visible = false

  useFrame(() => {
    const result = computeCollisions(
      sim.vehicle,
      INDIAN_HATCHBACK,
      sim.obstacles,
    )
    sim.collisionContacts = result.contacts
    sim.curbDist = result.curbDist
    if (result.curbDist < sim.minCurbDist) sim.minCurbDist = result.curbDist
    if (result.hasContact && !sim.hasContacted) {
      sim.collisionCount += 1
    }
    sim.hasContacted = result.hasContact

    // Visual: red marker at contact point when colliding.
    if (result.contacts.length > 0) {
      const c = result.contacts[0]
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
  const isPP = sim.drillId === 'parallel-parking'
  if (!isPP) return null

  const cx = L.PARKED_X
  const cz = L.SPACE_CENTER_Z
  const len = L.PARKING_SPACE_LENGTH
  const wid = L.PARKING_SPACE_WIDTH

  // Yellow dashed outline (4 lines).
  return (
    <group position={[cx, 0.01, cz]}>
      {/* Long edges */}
      <DashedLine length={len} offset={[0, 0, wid / 2]} rotationY={0} />
      <DashedLine length={len} offset={[0, 0, -wid / 2]} rotationY={0} />
      {/* Short edges */}
      <DashedLine length={wid} offset={[0, 0, 0]} rotationY={Math.PI / 2} />
      <DashedLine length={wid} offset={[0, 0, 0]} rotationY={Math.PI / 2} />
    </group>
  )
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
