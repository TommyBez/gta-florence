'use client'

import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Html } from '@react-three/drei'
import { gameRefs } from '@/lib/game-refs'
import { getCurrentMission, useGameStore } from '@/lib/game-store'

export function MissionMarker() {
  const ref = useRef<THREE.Group>(null)
  const missionIndex = useGameStore((s) => s.missionIndex)
  const completeMission = useGameStore((s) => s.completeMission)
  const mission = getCurrentMission(missionIndex)

  useFrame((frameState) => {
    if (!ref.current) return
    ref.current.position.set(mission.x, 0, mission.z)
    ref.current.rotation.y = frameState.clock.elapsedTime * 1.2
    const dist = Math.hypot(gameRefs.playerX - mission.x, gameRefs.playerZ - mission.z)
    if (dist < 5) completeMission()
  })

  return (
    <group ref={ref}>
      <mesh position={[0, 8, 0]}>
        <cylinderGeometry args={[0.1, 1.2, 16, 3]} />
        <meshStandardMaterial color="#ffd60a" emissive="#ffd60a" emissiveIntensity={1.5} />
      </mesh>
      <Html position={[0, 26, 0]} center>
        <div className="pointer-events-none select-none whitespace-nowrap rounded-lg bg-black/80 px-3 py-1.5 text-sm font-semibold text-yellow-300 shadow-lg">
          {mission.label}
        </div>
      </Html>
    </group>
  )
}
