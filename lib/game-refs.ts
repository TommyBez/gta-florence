// Mutable transient state shared between the 3D loop and the HUD without re-renders.

export const gameRefs = {
  playerX: 0,
  playerZ: 160,
  heading: Math.PI,
  speed: 0,
  inCar: true,
  policeX: 180,
  policeZ: -180,
}
