// A small ring of instanced road tiles follows Free Drive. Matrices and
// deterministic roadside props are refreshed only when the vehicle enters a
// new tile; the renderer never creates another copy of the world per frame.

import { useLayoutEffect, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import {
  CURB_STRIPE_LENGTH,
  CURB_STRIPE_PERIOD,
  CURB_WIDTH,
  LANE_DASH_LENGTH,
  LANE_DASH_PERIOD,
  ROAD_LENGTH,
  SHOULDER_WIDTH,
  getRoadLayout,
  type RoadLaneCount,
} from '../sim/road'
import { ROAD_TILE_LENGTH, ROAD_TILE_RADIUS, roadsideScenery, tileIdAt } from '../sim/roadWorld'
import { sim, useUI } from '../sim/store'

const TILE_COUNT = ROAD_TILE_RADIUS * 2 + 1
const DASHES_PER_TILE = Math.ceil(ROAD_TILE_LENGTH / LANE_DASH_PERIOD) + 1
const MAX_INTERNAL_MARKINGS = 5
const TREES_PER_TILE = 6
const BUILDINGS_PER_TILE = 2
const CURB_STRIPES_PER_TILE = ROAD_TILE_LENGTH / CURB_STRIPE_PERIOD
const CURB_HEIGHT = 0.15

const BUILDING_COLORS = ['#e7d7bd', '#d8c9ad', '#c8c7b7', '#e1c7a8']

type MeshRef = MutableRefObject<THREE.InstancedMesh>

export function StreamingRoadWorld() {
  const world = useRef<THREE.Group>(null!)
  const surfaces = useRef<THREE.Group>(null!)
  const curbs = useRef<THREE.InstancedMesh>(null!)
  const laneWhiteGeometry = useRef<THREE.BufferGeometry>(null!)
  const laneYellowGeometry = useRef<THREE.BufferGeometry>(null!)
  const curbStripes = useRef<THREE.InstancedMesh>(null!)
  const trunks = useRef<THREE.InstancedMesh>(null!)
  const crowns = useRef<THREE.InstancedMesh>(null!)
  const buildings = useRef<THREE.InstancedMesh>(null!)
  const roofs = useRef<THREE.InstancedMesh>(null!)
  const lanes = useUI((state) => state.roadLanes)
  const lastCenterTile = useRef(Number.NaN)
  const lastLanes = useRef<RoadLaneCount>(lanes)

  const updateWorld = () => {
    const centerTile = tileIdAt(sim.vehicle.z)
    if (lanes !== sim.roadLanes) sim.roadLanes = lanes
    if (centerTile === lastCenterTile.current && lastLanes.current === lanes) return
    lastCenterTile.current = centerTile
    lastLanes.current = lanes
    const layout = getRoadLayout(lanes)
    const worldOriginZ = centerTile * ROAD_TILE_LENGTH
    world.current.position.z = worldOriginZ
    surfaces.current.position.z = 0

    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    const whiteVertices: number[] = []
    const yellowVertices: number[] = []
    const addDash = (vertices: number[], x: number, z: number) => {
      const halfX = 0.075
      const halfZ = LANE_DASH_LENGTH / 2
      const y = 0.008
      vertices.push(
        x - halfX, y, z - halfZ, x + halfX, y, z - halfZ, x + halfX, y, z + halfZ,
        x - halfX, y, z - halfZ, x + halfX, y, z + halfZ, x - halfX, y, z + halfZ,
      )
    }
    const set = (
      mesh: THREE.InstancedMesh,
      index: number,
      x: number,
      y: number,
      z: number,
      sx = 1,
      sy = 1,
      sz = 1,
    ) => {
      dummy.position.set(x, y, z)
      dummy.scale.set(sx, sy, sz)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
    }

    for (let slot = 0; slot < TILE_COUNT; slot += 1) {
      const tileId = centerTile + slot - ROAD_TILE_RADIUS
      const tileCenter = tileId * ROAD_TILE_LENGTH
      const tileMin = tileCenter - ROAD_TILE_LENGTH / 2

      for (const side of [-1, 1]) {
        const sideIndex = slot * 2 + (side > 0 ? 1 : 0)
        set(curbs.current, sideIndex, side * layout.curbCenterX, CURB_HEIGHT / 2, tileCenter - worldOriginZ)
      }

      const dashOrigin = -ROAD_LENGTH / 2 + LANE_DASH_LENGTH / 2
      for (let marking = 0; marking < MAX_INTERNAL_MARKINGS; marking += 1) {
        const markingX = layout.internalMarkings[marking]
        for (let dash = 0; dash < DASHES_PER_TILE; dash += 1) {
          if (markingX === undefined) {
            continue
          }
          const z = dashOrigin + Math.ceil((tileMin - dashOrigin) / LANE_DASH_PERIOD) * LANE_DASH_PERIOD
            + dash * LANE_DASH_PERIOD
          if (z >= tileCenter + ROAD_TILE_LENGTH / 2) {
          } else {
            const vertices = Math.abs(markingX) < 0.01 ? yellowVertices : whiteVertices
            addDash(vertices, markingX, z - worldOriginZ)
          }
        }
      }

      const stripeOrigin = -ROAD_LENGTH / 2 + CURB_STRIPE_PERIOD / 2
      const firstStripe = stripeOrigin + Math.ceil((tileMin - stripeOrigin) / CURB_STRIPE_PERIOD) * CURB_STRIPE_PERIOD
      for (let stripe = 0; stripe < CURB_STRIPES_PER_TILE; stripe += 1) {
        const z = firstStripe + stripe * CURB_STRIPE_PERIOD
        for (const side of [-1, 1]) {
          const index = (slot * CURB_STRIPES_PER_TILE + stripe) * 2 + (side > 0 ? 1 : 0)
          set(curbStripes.current, index, side * layout.curbCenterX, CURB_HEIGHT / 2, z - worldOriginZ)
        }
      }

      const scenery = roadsideScenery(tileId)
      for (let index = 0; index < TREES_PER_TILE; index += 1) {
        const tree = scenery.trees[index]
        const instance = slot * TREES_PER_TILE + index
        const scale = tree.scale
        set(trunks.current, instance, tree.x, 1.1 * scale, tileCenter + tree.z - worldOriginZ, scale, scale, scale)
        set(crowns.current, instance, tree.x, 2.65 * scale, tileCenter + tree.z - worldOriginZ, 1.15 * scale, 1.05 * scale, 1.15 * scale)
      }

      for (let index = 0; index < BUILDINGS_PER_TILE; index += 1) {
        const instance = slot * BUILDINGS_PER_TILE + index
        const building = scenery.buildings[index]
        if (!building) {
          set(buildings.current, instance, 0, -100, 0, 0, 0, 0)
          set(roofs.current, instance, 0, -100, 0, 0, 0, 0)
          continue
        }
        const z = tileCenter + building.z - worldOriginZ
        set(buildings.current, instance, building.x, building.height / 2, z, building.width, building.height, building.depth)
        set(roofs.current, instance, building.x, building.height + 0.16, z, building.width * 1.12, 0.32, building.depth * 1.12)
        buildings.current.setColorAt(instance, color.set(BUILDING_COLORS[building.color]))
        roofs.current.setColorAt(instance, color.set('#955d3e'))
      }
    }

    const updateGeometry = (geometry: THREE.BufferGeometry, vertices: number[]) => {
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
      geometry.computeBoundingSphere()
    }
    updateGeometry(laneWhiteGeometry.current, whiteVertices)
    updateGeometry(laneYellowGeometry.current, yellowVertices)

    const meshes: MeshRef[] = [curbs, curbStripes, trunks, crowns, buildings, roofs]
    for (const meshRef of meshes) {
      meshRef.current.instanceMatrix.needsUpdate = true
      if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true
      meshRef.current.computeBoundingSphere()
    }
  }

  useLayoutEffect(() => {
    updateWorld()
  })
  useFrame(() => updateWorld())

  const planeRotation: [number, number, number] = [-Math.PI / 2, 0, 0]
  const activeLength = TILE_COUNT * ROAD_TILE_LENGTH
  const layout = getRoadLayout(lanes)
  return (
    <group ref={world}>
      <group ref={surfaces}>
        <mesh rotation={planeRotation} position={[0, -0.012, 0]} receiveShadow>
          <planeGeometry args={[1600, activeLength]} />
          <meshStandardMaterial color="#6f7d50" roughness={1} />
        </mesh>
        <mesh rotation={planeRotation} position={[0, 0.001, 0]} receiveShadow>
          <planeGeometry args={[layout.width, activeLength]} />
          <meshStandardMaterial color="#2b2d31" roughness={0.95} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={`shoulder-${side}`} rotation={planeRotation} position={[side * layout.shoulderCenterX, 0.002, 0]} receiveShadow>
            <planeGeometry args={[SHOULDER_WIDTH, activeLength]} />
            <meshStandardMaterial color="#77766c" roughness={0.96} />
          </mesh>
        ))}
        {[-1, 1].map((side) => (
          <mesh key={`edge-${side}`} rotation={planeRotation} position={[side * layout.edgeLineX, 0.006, 0]}>
            <planeGeometry args={[0.15, activeLength]} />
            <meshBasicMaterial color="#f0f0f0" />
          </mesh>
        ))}
      </group>
      <instancedMesh ref={curbs} args={[undefined, undefined, TILE_COUNT * 2]} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry args={[CURB_WIDTH, CURB_HEIGHT, ROAD_TILE_LENGTH]} />
        <meshStandardMaterial color="#d9b94a" roughness={0.8} />
      </instancedMesh>
      <mesh frustumCulled={false}>
        <bufferGeometry ref={laneWhiteGeometry} />
        <meshBasicMaterial color="#f0f0f0" side={THREE.DoubleSide} />
      </mesh>
      <mesh frustumCulled={false}>
        <bufferGeometry ref={laneYellowGeometry} />
        <meshBasicMaterial color="#e8ca4a" side={THREE.DoubleSide} />
      </mesh>
      <instancedMesh ref={curbStripes} args={[undefined, undefined, TILE_COUNT * CURB_STRIPES_PER_TILE * 2]} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry args={[CURB_WIDTH + 0.005, CURB_HEIGHT + 0.005, CURB_STRIPE_LENGTH]} />
        <meshStandardMaterial color="#26282a" roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={trunks} args={[undefined, undefined, TILE_COUNT * TREES_PER_TILE]} castShadow frustumCulled={false}>
        <cylinderGeometry args={[0.16, 0.24, 2.2, 7]} />
        <meshStandardMaterial color="#6b5137" roughness={0.96} />
      </instancedMesh>
      <instancedMesh ref={crowns} args={[undefined, undefined, TILE_COUNT * TREES_PER_TILE]} castShadow frustumCulled={false}>
        <sphereGeometry args={[1.2, 8, 6]} />
        <meshStandardMaterial color="#547246" roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={buildings} args={[undefined, undefined, TILE_COUNT * BUILDINGS_PER_TILE]} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.92} />
      </instancedMesh>
      <instancedMesh ref={roofs} args={[undefined, undefined, TILE_COUNT * BUILDINGS_PER_TILE]} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.92} />
      </instancedMesh>
    </group>
  )
}
