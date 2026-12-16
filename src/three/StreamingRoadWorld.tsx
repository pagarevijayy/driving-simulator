// A small ring of instanced road tiles follows Free Drive. Matrices and
// deterministic roadside props are refreshed only when the vehicle enters a
// new tile; the renderer never creates another copy of the world per frame.

import { useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react'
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
import {
  createAsphaltTexture,
  createBuildingFacadeTexture,
  createFoliageTexture,
  createGrassTexture,
  createSidewalkTexture,
} from './proceduralTextures'

const TILE_COUNT = ROAD_TILE_RADIUS * 2 + 1
const DASHES_PER_TILE = Math.ceil(ROAD_TILE_LENGTH / LANE_DASH_PERIOD) + 1
const MAX_INTERNAL_MARKINGS = 5
const TREES_PER_TILE = 6
const BUILDINGS_PER_TILE = 2
const LAMPS_PER_TILE = 4
const CURB_STRIPES_PER_TILE = ROAD_TILE_LENGTH / CURB_STRIPE_PERIOD
const CURB_HEIGHT = 0.15

const BUILDING_COLORS = ['#f2eee6', '#e3e8ee', '#e7dfd4', '#d8e0e8']

type MeshRef = MutableRefObject<THREE.InstancedMesh>

export function StreamingRoadWorld() {
  const world = useRef<THREE.Group>(null!)
  const surfaces = useRef<THREE.Group>(null!)
  const curbs = useRef<THREE.InstancedMesh>(null!)
  const laneWhiteGeometry = useRef<THREE.BufferGeometry>(null!)
  const laneYellowGeometry = useRef<THREE.BufferGeometry>(null!)
  const curbStripes = useRef<THREE.InstancedMesh>(null!)
  const trunks = useRef<THREE.InstancedMesh>(null!)
  const crownsMain = useRef<THREE.InstancedMesh>(null!)
  const crownsSide = useRef<THREE.InstancedMesh>(null!)
  const crownsTop = useRef<THREE.InstancedMesh>(null!)
  const buildings = useRef<THREE.InstancedMesh>(null!)
  const roofs = useRef<THREE.InstancedMesh>(null!)
  const lampPosts = useRef<THREE.InstancedMesh>(null!)
  const lampHeads = useRef<THREE.InstancedMesh>(null!)
  const lanes = useUI((state) => state.roadLanes)
  const lastCenterTile = useRef(Number.NaN)
  const lastLanes = useRef<RoadLaneCount>(lanes)

  const activeLength = TILE_COUNT * ROAD_TILE_LENGTH
  const textures = useMemo(() => ({
    asphalt: createAsphaltTexture(Math.max(1, lanes), Math.round(activeLength / 5)),
    grass: createGrassTexture(180, Math.round(activeLength / 6)),
    paver: createSidewalkTexture(1, Math.round(activeLength / 2)),
    foliage: createFoliageTexture(),
    facade: createBuildingFacadeTexture(0),
  }), [activeLength, lanes])

  useEffect(() => () => {
    textures.asphalt.dispose()
    textures.grass.dispose()
    textures.paver.dispose()
    textures.foliage.dispose()
    textures.facade.dispose()
  }, [textures])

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
          if (markingX === undefined) continue
          const z = dashOrigin + Math.ceil((tileMin - dashOrigin) / LANE_DASH_PERIOD) * LANE_DASH_PERIOD
            + dash * LANE_DASH_PERIOD
          if (z < tileCenter + ROAD_TILE_LENGTH / 2) {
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
        const tz = tileCenter + tree.z - worldOriginZ
        set(trunks.current, instance, tree.x, 1.15 * scale, tz, scale, scale, scale)
        set(crownsMain.current, instance, tree.x, 2.75 * scale, tz, 1.2 * scale, 1.05 * scale, 1.2 * scale)
        set(crownsSide.current, instance, tree.x + (index % 2 === 0 ? 0.55 : -0.55) * scale, 2.45 * scale, tz + 0.3 * scale, 0.85 * scale, 0.78 * scale, 0.85 * scale)
        set(crownsTop.current, instance, tree.x + 0.1 * scale, 3.6 * scale, tz - 0.12 * scale, 0.92 * scale, 0.85 * scale, 0.92 * scale)
      }

      for (let index = 0; index < LAMPS_PER_TILE; index += 1) {
        const side = index % 2 === 0 ? -1 : 1
        const zOffset = index < 2 ? -ROAD_TILE_LENGTH * 0.25 : ROAD_TILE_LENGTH * 0.25
        const instance = slot * LAMPS_PER_TILE + index
        const lx = side * (layout.width / 2 + CURB_WIDTH + 0.75)
        const lz = tileCenter + zOffset - worldOriginZ
        set(lampPosts.current, instance, lx, 2.35, lz)
        set(lampHeads.current, instance, lx - side * 0.45, 4.65, lz)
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
        const tallH = building.height * 1.65
        set(buildings.current, instance, building.x, tallH / 2, z, building.width, tallH, building.depth)
        set(roofs.current, instance, building.x, tallH + 0.2, z, building.width + 0.35, 0.4, building.depth + 0.35)
        buildings.current.setColorAt(instance, color.set(BUILDING_COLORS[building.color]))
        roofs.current.setColorAt(instance, color.set('#64748b'))
      }
    }

    const updateGeometry = (geometry: THREE.BufferGeometry, vertices: number[]) => {
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
      geometry.computeBoundingSphere()
    }
    updateGeometry(laneWhiteGeometry.current, whiteVertices)
    updateGeometry(laneYellowGeometry.current, yellowVertices)

    const meshes: MeshRef[] = [
      curbs,
      curbStripes,
      trunks,
      crownsMain,
      crownsSide,
      crownsTop,
      buildings,
      roofs,
      lampPosts,
      lampHeads,
    ]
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
  const layout = getRoadLayout(lanes)
  return (
    <group ref={world}>
      <group ref={surfaces}>
        <mesh rotation={planeRotation} position={[0, -0.012, 0]} receiveShadow>
          <planeGeometry args={[1600, activeLength]} />
          <meshStandardMaterial map={textures.grass} roughness={0.96} />
        </mesh>
        <mesh rotation={planeRotation} position={[0, 0.001, 0]} receiveShadow>
          <planeGeometry args={[layout.width, activeLength]} />
          <meshStandardMaterial map={textures.asphalt} roughness={0.88} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={`shoulder-${side}`} rotation={planeRotation} position={[side * layout.shoulderCenterX, 0.002, 0]} receiveShadow>
            <planeGeometry args={[SHOULDER_WIDTH + 0.5, activeLength]} />
            <meshStandardMaterial map={textures.paver} roughness={0.92} />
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
        <cylinderGeometry args={[0.12, 0.22, 2.3, 8]} />
        <meshStandardMaterial color="#5d432c" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={crownsMain} args={[undefined, undefined, TILE_COUNT * TREES_PER_TILE]} castShadow frustumCulled={false}>
        <dodecahedronGeometry args={[1.18, 1]} />
        <meshStandardMaterial map={textures.foliage} color="#4e7942" roughness={0.88} />
      </instancedMesh>
      <instancedMesh ref={crownsSide} args={[undefined, undefined, TILE_COUNT * TREES_PER_TILE]} castShadow frustumCulled={false}>
        <dodecahedronGeometry args={[0.9, 1]} />
        <meshStandardMaterial map={textures.foliage} color="#436938" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={crownsTop} args={[undefined, undefined, TILE_COUNT * TREES_PER_TILE]} castShadow frustumCulled={false}>
        <dodecahedronGeometry args={[0.94, 1]} />
        <meshStandardMaterial map={textures.foliage} color="#5f8f4e" roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={lampPosts} args={[undefined, undefined, TILE_COUNT * LAMPS_PER_TILE]} castShadow frustumCulled={false}>
        <cylinderGeometry args={[0.045, 0.07, 4.7, 8]} />
        <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.4} />
      </instancedMesh>
      <instancedMesh ref={lampHeads} args={[undefined, undefined, TILE_COUNT * LAMPS_PER_TILE]} frustumCulled={false}>
        <boxGeometry args={[0.95, 0.07, 0.18]} />
        <meshStandardMaterial color="#64748b" emissive="#fef08a" emissiveIntensity={0.3} metalness={0.5} roughness={0.35} />
      </instancedMesh>
      <instancedMesh ref={buildings} args={[undefined, undefined, TILE_COUNT * BUILDINGS_PER_TILE]} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial map={textures.facade} color="#ffffff" roughness={0.78} metalness={0.12} />
      </instancedMesh>
      <instancedMesh ref={roofs} args={[undefined, undefined, TILE_COUNT * BUILDINGS_PER_TILE]} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.82} />
      </instancedMesh>
    </group>
  )
}
