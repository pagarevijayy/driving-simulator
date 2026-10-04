// Deterministic roadside props shared by the streamed renderer and collision
// system. Tile IDs are world coordinates; recycling never changes a prop's
// position for a given tile.

export const ROAD_TILE_LENGTH = 96
export const ROAD_TILE_RADIUS = 4

export interface RoadsideTree {
  x: number
  z: number
  scale: number
}

export interface RoadsideBuilding {
  x: number
  z: number
  width: number
  height: number
  depth: number
  color: number
}

export interface RoadsideScenery {
  trees: RoadsideTree[]
  buildings: RoadsideBuilding[]
}

export function roadsideScenery(tileId: number): RoadsideScenery {
  let seed = ((tileId | 0) ^ 0x6d2b79f5) >>> 0
  const random = () => {
    seed = (seed + 0x6d2b79f5) >>> 0
    let value = seed
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }

  const trees: RoadsideTree[] = []
  for (const side of [-1, 1]) {
    for (let index = 0; index < 3; index += 1) {
      trees.push({
        x: side * (11.5 + random() * 2.8),
        z: -43 + random() * 86,
        scale: 0.8 + random() * 0.45,
      })
    }
  }

  const buildings: RoadsideBuilding[] = []
  for (const side of [-1, 1]) {
    if (random() < 0.72) {
      buildings.push({
        x: side * (19 + random() * 8),
        z: -38 + random() * 76,
        width: 5 + random() * 4,
        height: 3 + random() * 3,
        depth: 5 + random() * 5,
        color: Math.floor(random() * 4),
      })
    }
  }
  return { trees, buildings }
}

export function tileIdAt(z: number): number {
  return Math.floor(z / ROAD_TILE_LENGTH + 0.5)
}
