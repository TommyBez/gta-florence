import { create } from 'zustand'

export interface MissionDef {
  label: string
  x: number
  z: number
  reward: number
}

export const MISSIONS: MissionDef[] = [
  { label: 'Pick up gelato at Piazza del Duomo', x: 30, z: -70, reward: 150 },
  { label: 'Deliver the gelato across Ponte Vecchio', x: 0, z: 110, reward: 250 },
  { label: 'Collect a "package" in the Oltrarno', x: -140, z: 160, reward: 400 },
  { label: 'Drop it at Piazza della Signoria', x: 80, z: -14, reward: 500 },
  { label: 'Meet the Don by the Arno (east bank)', x: 150, z: 30, reward: 650 },
  { label: 'Espresso run back to the Duomo', x: -10, z: -60, reward: 800 },
]

interface GameState {
  money: number
  wanted: number
  missionIndex: number
  busted: boolean
  startedAt: number
  addMoney: (n: number) => void
  addWanted: () => void
  clearWanted: () => void
  completeMission: () => void
  setBusted: (b: boolean) => void
  /** Incremented each time a ped is punched — triggers NPC reaction */
  punchTick: number
  triggerPunch: () => void
}

export const useGameStore = create<GameState>((set) => ({
  money: 0,
  wanted: 0,
  missionIndex: 0,
  busted: false,
  startedAt: Date.now(),
  punchTick: 0,
  addMoney: (n) => set((s) => ({ money: s.money + n })),
  addWanted: () => set((s) => ({ wanted: Math.min(5, s.wanted + 1) })),
  clearWanted: () => set({ wanted: 0 }),
  completeMission: () =>
    set((s) => {
      const mission = MISSIONS[s.missionIndex % MISSIONS.length]
      return { money: s.money + mission.reward, missionIndex: s.missionIndex + 1 }
    }),
  setBusted: (b) => set({ busted: b }),
  triggerPunch: () => set((s) => ({ punchTick: s.punchTick + 1 })),
}))

export function getCurrentMission(missionIndex: number): MissionDef {
  return MISSIONS[missionIndex % MISSIONS.length]
}
