// Procedural layout for stylized Florence. Shared by renderer, collision, and minimap.

export interface BuildingDef {
  x: number
  z: number
  w: number
  d: number
  h: number
  color: string
}

export const WORLD_HALF = 200

// Arno river band (z axis)
export const RIVER_Z_MIN = 45
export const RIVER_Z_MAX = 95

// Bridge x centers (Ponte Vecchio is at 0)
export const BRIDGE_XS = [0, -120, 120]
export const BRIDGE_HALF_WIDTH = 7

// Piazza del Duomo clear zone
const PLAZA = { xMin: -40, xMax: 70, zMin: -140, zMax: -50 }
// Piazza della Signoria clear zone
const SIGNORIA = { xMin: 50, xMax: 110, zMin: -20, zMax: 30 }

function mulberry32(seed: number) {
  let a = seed
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const PALETTE = ['#c97b4a', '#d9a066', '#e8cfa0', '#b85c38', '#d6b88a', '#9c5b3c', '#e3b778']

function inZone(x: number, z: number, zone: { xMin: number; xMax: number; zMin: number; zMax: number }) {
  return x > zone.xMin && x < zone.xMax && z > zone.zMin && z < zone.zMax
}

function generateBuildings(): BuildingDef[] {
  const rand = mulberry32(42)
  const buildings: BuildingDef[] = []
  for (let ix = 0; ix < 10; ix++) {
    for (let iz = 0; iz < 10; iz++) {
      const x = -180 + ix * 40
      const z = -180 + iz * 40
      // keep river clear
      if (z + 16 > RIVER_Z_MIN && z - 16 < RIVER_Z_MAX) continue
      if (inZone(x, z, PLAZA) || inZone(x, z, SIGNORIA)) continue
      // skip a few blocks for variety (small piazzas)
      if (rand() < 0.12) continue
      const w = 22 + rand() * 8
      const d = 22 + rand() * 8
      const h = 9 + rand() * 14
      const color = PALETTE[Math.floor(rand() * PALETTE.length)]
      buildings.push({ x, z, w, d, h, color })
    }
  }
  return buildings
}

export const BUILDINGS: BuildingDef[] = generateBuildings()

// Landmark collision boxes: { x, z, w, d }
export const LANDMARK_BOXES = [
  { x: 8, z: -95, w: 52, d: 24 }, // Duomo nave + dome
  { x: -24, z: -100, w: 10, d: 10 }, // Campanile (Giotto's tower)
  { x: -34, z: -82, w: 12, d: 12 }, // Baptistery
  { x: 80, z: 5, w: 18, d: 26 }, // Palazzo Vecchio
]

export function isOnBridge(x: number) {
  return BRIDGE_XS.some((bx) => Math.abs(x - bx) < BRIDGE_HALF_WIDTH)
}

export function isInRiver(z: number) {
  return z > RIVER_Z_MIN && z < RIVER_Z_MAX
}

/** Returns true if position (x,z) with given radius collides with the world. */
export function collidesWithWorld(x: number, z: number, radius: number): boolean {
  if (Math.abs(x) > WORLD_HALF - 2 || Math.abs(z) > WORLD_HALF - 2) return true
  // river blocks unless on a bridge
  if (isInRiver(z) && !isOnBridge(x)) return true
  for (const b of BUILDINGS) {
    if (
      x + radius > b.x - b.w / 2 &&
      x - radius < b.x + b.w / 2 &&
      z + radius > b.z - b.d / 2 &&
      z - radius < b.z + b.d / 2
    )
      return true
  }
  for (const l of LANDMARK_BOXES) {
    if (
      x + radius > l.x - l.w / 2 &&
      x - radius < l.x + l.w / 2 &&
      z + radius > l.z - l.d / 2 &&
      z - radius < l.z + l.d / 2
    )
      return true
  }
  return false
}
