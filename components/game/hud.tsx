'use client'

import { useEffect, useRef, useState } from 'react'
import { Star } from 'lucide-react'
import {
  BUILDINGS,
  RIVER_Z_MAX,
  RIVER_Z_MIN,
  WORLD_HALF,
} from '@/lib/city-layout'
import { gameRefs } from '@/lib/game-refs'
import { MISSIONS, getCurrentMission, useGameStore } from '@/lib/game-store'

const MAP_SIZE = 144

function worldToMap(v: number) {
  return ((v + WORLD_HALF) / (WORLD_HALF * 2)) * MAP_SIZE
}

function Minimap() {
  const playerRef = useRef<HTMLDivElement>(null)
  const policeRef = useRef<HTMLDivElement>(null)
  const missionRef = useRef<HTMLDivElement>(null)
  const missionIndex = useGameStore((s) => s.missionIndex)
  const mission = getCurrentMission(missionIndex)

  useEffect(() => {
    let raf: number
    function tick() {
      if (playerRef.current) {
        playerRef.current.style.transform = `translate(${worldToMap(gameRefs.playerX) - 5}px, ${worldToMap(gameRefs.playerZ) - 5}px) rotate(${-gameRefs.heading + Math.PI}rad)`
      }
      if (policeRef.current) {
        policeRef.current.style.transform = `translate(${worldToMap(gameRefs.policeX) - 3}px, ${worldToMap(gameRefs.policeZ) - 3}px)`
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div
      className="relative overflow-hidden rounded-lg border-2 border-white/30 bg-[#b5a888]/90 shadow-xl"
      style={{ width: MAP_SIZE, height: MAP_SIZE }}
      aria-label="Minimap of Florence"
      role="img"
    >
      {/* river */}
      <div
        className="absolute left-0 w-full bg-[#4f7d6e]"
        style={{
          top: worldToMap(RIVER_Z_MIN),
          height: worldToMap(RIVER_Z_MAX) - worldToMap(RIVER_Z_MIN),
        }}
      />
      {/* buildings */}
      {BUILDINGS.map((b, i) => (
        <div
          key={i}
          className="absolute bg-[#8a6f4f]"
          style={{
            left: worldToMap(b.x - b.w / 2),
            top: worldToMap(b.z - b.d / 2),
            width: (b.w / (WORLD_HALF * 2)) * MAP_SIZE,
            height: (b.d / (WORLD_HALF * 2)) * MAP_SIZE,
          }}
        />
      ))}
      {/* mission */}
      <div
        ref={missionRef}
        className="absolute size-2.5 animate-pulse rounded-full bg-yellow-400 ring-1 ring-black/40"
        style={{ left: worldToMap(mission.x) - 5, top: worldToMap(mission.z) - 5 }}
      />
      {/* police */}
      <div ref={policeRef} className="absolute size-1.5 rounded-full bg-blue-500 ring-1 ring-white/60" />
      {/* player */}
      <div ref={playerRef} className="absolute size-2.5">
        <div className="size-0 border-x-[5px] border-b-[9px] border-x-transparent border-b-white drop-shadow" />
      </div>
    </div>
  )
}

function WantedStars() {
  const wanted = useGameStore((s) => s.wanted)
  return (
    <div className="flex gap-1" aria-label={`Wanted level ${wanted} of 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`size-5 ${i < wanted ? 'fill-yellow-400 text-yellow-400' : 'text-white/25'}`}
        />
      ))}
    </div>
  )
}

function MissionCompleteToast() {
  const missionIndex = useGameStore((s) => s.missionIndex)
  const [reward, setReward] = useState<number | null>(null)
  const prev = useRef(missionIndex)

  useEffect(() => {
    if (missionIndex > prev.current) {
      const justDone = MISSIONS[(missionIndex - 1) % MISSIONS.length]
      setReward(justDone.reward)
      const t = setTimeout(() => setReward(null), 2600)
      prev.current = missionIndex
      return () => clearTimeout(t)
    }
    prev.current = missionIndex
  }, [missionIndex])

  if (reward === null) return null

  return (
    <div className="absolute left-1/2 top-24 -translate-x-1/2 animate-in fade-in slide-in-from-top-4">
      <div className="rounded-xl border border-yellow-400/50 bg-black/85 px-6 py-3 text-center shadow-2xl">
        <p className="text-xs uppercase tracking-[0.2em] text-yellow-400">Missione Completata</p>
        <p className="mt-1 text-2xl font-black text-green-400">{`+$${reward.toLocaleString()}`}</p>
      </div>
    </div>
  )
}

export function Hud() {
  const money = useGameStore((s) => s.money)
  const missionIndex = useGameStore((s) => s.missionIndex)
  const busted = useGameStore((s) => s.busted)
  const mission = getCurrentMission(missionIndex)

  return (
    <div className="pointer-events-none absolute inset-0 select-none font-sans">
      {/* top left: minimap */}
      <div className="absolute left-4 top-4 flex flex-col gap-2">
        <Minimap />
      </div>

      <MissionCompleteToast />

      {/* top right: money + wanted */}
      <div className="absolute right-4 top-4 flex flex-col items-end gap-2">
        <div className="rounded-lg bg-black/70 px-4 py-2 text-xl font-bold text-green-400 shadow-lg">
          ${money.toLocaleString()}
        </div>
        <div className="rounded-lg bg-black/70 px-3 py-2 shadow-lg">
          <WantedStars />
        </div>
      </div>

      {/* bottom center: mission */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2">
        <div className="rounded-xl bg-black/75 px-5 py-3 text-center shadow-xl">
          <p className="text-xs uppercase tracking-widest text-yellow-400">
            Mission {missionIndex + 1}
          </p>
          <p className="mt-0.5 text-base font-semibold text-white text-balance">{mission.label}</p>
        </div>
      </div>

      {/* bottom left: controls */}
      <div className="absolute bottom-6 left-4 hidden rounded-lg bg-black/60 px-4 py-3 text-xs leading-relaxed text-white/80 shadow-lg md:block">
        <p>
          <span className="font-bold text-white">WASD / Arrows</span> — drive & run
        </p>
        <p>
          <span className="font-bold text-white">Space</span> — drift / handbrake
        </p>
        <p>
          <span className="font-bold text-white">Shift</span> — sprint on foot
        </p>
        <p>
          <span className="font-bold text-white">F</span> — enter / exit car
        </p>
        <p>
          <span className="font-bold text-white">Click</span> — punch (on foot)
        </p>
        <p className="text-white/50">Hit pedestrians or cars and the Polizia will chase you...</p>
      </div>

      {/* busted overlay */}
      {busted && (
        <div className="absolute inset-0 flex items-center justify-center bg-blue-950/60">
          <div className="text-center">
            <p className="text-6xl font-black uppercase tracking-widest text-blue-300 drop-shadow-lg">
              Busted!
            </p>
            <p className="mt-2 text-lg text-white/90">{'The Polizia fined you $200. Drive away to continue.'}</p>
          </div>
        </div>
      )}
    </div>
  )
}
