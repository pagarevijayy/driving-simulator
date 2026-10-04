// Shared road cross-section, marking, curb, and parking dimensions in metres.
export const ROAD_WIDTH = 7
export const ROAD_LENGTH = 200
export const LANE_WIDTH = ROAD_WIDTH / 2
export const ROAD_EDGE_LINE_INSET = 0.15
export const ROAD_EDGE_LINE_X = ROAD_WIDTH / 2 - ROAD_EDGE_LINE_INSET
export const CENTER_DIVIDER_X = 0
export const CURB_WIDTH = 0.5
export const CURB_CENTER_X = ROAD_WIDTH / 2 + CURB_WIDTH / 2
export const CURB_INNER_EDGE_X = CURB_CENTER_X - CURB_WIDTH / 2
export const SHOULDER_WIDTH = 1.2
export const SHOULDER_CENTER_X = ROAD_WIDTH / 2 + CURB_WIDTH + SHOULDER_WIDTH / 2
export const LEFT_LANE_CENTER_X = -LANE_WIDTH / 2

export const LANE_DASH_LENGTH = 1.6
export const LANE_DASH_GAP = 1.4
export const LANE_DASH_PERIOD = LANE_DASH_LENGTH + LANE_DASH_GAP

export const CURB_STRIPE_LENGTH = 2.5
export const CURB_STRIPE_PERIOD = 8
export const CURB_STRIPE_COUNT = Math.floor(ROAD_LENGTH / CURB_STRIPE_PERIOD)

export type RoadLaneCount = 1 | 2 | 4 | 6

export interface RoadLayout {
  lanes: RoadLaneCount
  width: number
  edgeLineX: number
  curbCenterX: number
  shoulderCenterX: number
  laneCenters: number[]
  internalMarkings: number[]
}

/** Shared free-drive road geometry for single-lane roads and wider highways. */
export function getRoadLayout(lanes: RoadLaneCount): RoadLayout {
  const width = lanes * 3.5
  const half = width / 2
  const laneCenters = Array.from({ length: lanes }, (_, index) => -half + 1.75 + index * 3.5)
  const internalMarkings: number[] = []
  for (let index = 1; index < lanes; index += 1) {
    internalMarkings.push(-half + index * 3.5)
  }
  return {
    lanes,
    width,
    edgeLineX: half - ROAD_EDGE_LINE_INSET,
    curbCenterX: half + CURB_WIDTH / 2,
    shoulderCenterX: half + CURB_WIDTH + SHOULDER_WIDTH / 2,
    laneCenters,
    internalMarkings,
  }
}

export function leftTrafficLaneCenter(lanes: RoadLaneCount): number {
  return getRoadLayout(lanes).laneCenters[0]
}
