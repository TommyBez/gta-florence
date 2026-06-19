// Mutable transient state shared between the 3D loop and the HUD without re-renders.

export interface PedRef {
  x: number
  z: number
  knocked: boolean
}

export const gameRefs = {
  playerX: 0,
  playerZ: 160,
  heading: Math.PI,
  speed: 0,
  inCar: true,
  policeX: 180,
  policeZ: -180,
  /** Populated by the Pedestrians component each frame */
  peds: [] as PedRef[],
  /** Set by Player on mouse click to trigger a punch check */
  punchRequested: false,
  /** Index of the ped targeted by the punch (-1 = none) */
  punchTarget: -1,
}
