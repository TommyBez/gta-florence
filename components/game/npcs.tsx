'use client'

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { collidesWithWorld } from '@/lib/city-layout'
import { gameRefs, type PedRef } from '@/lib/game-refs'
import { useGameStore } from '@/lib/game-store'
import { Human, randomAppearance, type HumanAppearance, type MotionRef } from './human'

interface Ped {
  x: number
  z: number
  heading: number
  knocked: boolean
  knockedAt: number
  cooldown: number
  walkSpeed: number
  paused: boolean
  pauseUntil: number
  appearance: HumanAppearance
  motion: MotionRef
}

function spawnPed(seedX: number, seedZ: number, seed: number): Ped {
  let x = seedX
  let z = seedZ
  // nudge out of collisions
  for (let i = 0; i < 20 && collidesWithWorld(x, z, 0.6); i++) {
    x += 3
    z += 2
  }
  return {
    x,
    z,
    heading: Math.random() * Math.PI * 2,
    knocked: false,
    knockedAt: 0,
    cooldown: 0,
    walkSpeed: 1.4 + Math.random() * 1.2,
    paused: false,
    pauseUntil: 0,
    appearance: randomAppearance(seed),
    motion: { speed: 0 },
  }
}

export function Pedestrians() {
  const peds = useMemo<Ped[]>(() => {
    const list: Ped[] = []
    const spots = [
      [20, -50], [40, -100], [-10, -130], [60, 20], [100, -10],
      [-60, 20], [-100, -60], [-140, -140], [140, -80], [20, 110],
      [-40, 130], [-120, 160], [100, 140], [160, 120], [60, 170],
      [-160, -20], [180, -40], [-20, 30], [140, -160], [-80, 100],
    ]
    for (let i = 0; i < spots.length; i++) list.push(spawnPed(spots[i][0], spots[i][1], i + 1))
    return list
  }, [])

  const groupRefs = useRef<(THREE.Group | null)[]>([])
  // Stable ref array so Player can read per-frame ped positions
  const pedRefs = useRef<PedRef[]>([])
  const prevPunchTick = useRef(0)

  useFrame((frameState, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const t = frameState.clock.elapsedTime

    // ---- react to punch ----
    const punchTick = useGameStore.getState().punchTick
    if (punchTick !== prevPunchTick.current) {
      prevPunchTick.current = punchTick
      const targetIdx = gameRefs.punchTarget
      if (targetIdx >= 0 && targetIdx < peds.length) {
        const ped = peds[targetIdx]
        if (!ped.knocked) {
          ped.knocked = true
          ped.knockedAt = t
          ped.cooldown = 8
          useGameStore.getState().addWanted()
        }
      }
      gameRefs.punchTarget = -1
    }

    // ---- populate ped refs for Player punch detection ----
    if (pedRefs.current.length !== peds.length) {
      pedRefs.current = peds.map(() => ({ x: 0, z: 0, knocked: false }))
    }
    gameRefs.peds = pedRefs.current

    for (let i = 0; i < peds.length; i++) {
      const p = peds[i]
      const g = groupRefs.current[i]
      if (!g) continue
      p.cooldown = Math.max(0, p.cooldown - delta)

      // update shared ref
      pedRefs.current[i].x = p.x
      pedRefs.current[i].z = p.z
      pedRefs.current[i].knocked = p.knocked

      if (p.knocked) {
        p.motion.speed = 0
        // recover after 6 seconds
        if (t - p.knockedAt > 6) p.knocked = false
      } else {
        // occasionally stop and look around like a tourist
        if (!p.paused && Math.random() < 0.002) {
          p.paused = true
          p.pauseUntil = t + 1.5 + Math.random() * 3
        }
        if (p.paused && t > p.pauseUntil) {
          p.paused = false
          p.heading += (Math.random() - 0.5) * 2
        }

        if (p.paused) {
          p.motion.speed = 0
          // slow idle turn while looking around
          p.heading += Math.sin(t * 0.7 + i) * 0.15 * delta
        } else {
          // wander with gentle drift instead of sharp turns
          if (Math.random() < 0.015) p.heading += (Math.random() - 0.5) * 0.9
          const nx = p.x + Math.sin(p.heading) * p.walkSpeed * delta
          const nz = p.z + Math.cos(p.heading) * p.walkSpeed * delta
          if (collidesWithWorld(nx, nz, 0.6)) p.heading += Math.PI / 2
          else {
            p.x = nx
            p.z = nz
          }
          p.motion.speed = p.walkSpeed

          // flee if the player's car is barreling toward them
          const distToCar = Math.hypot(gameRefs.playerX - p.x, gameRefs.playerZ - p.z)
          if (gameRefs.inCar && Math.abs(gameRefs.speed) > 15 && distToCar < 12) {
            p.heading = Math.atan2(p.x - gameRefs.playerX, p.z - gameRefs.playerZ)
            p.motion.speed = 4.5
            const fx = p.x + Math.sin(p.heading) * 4.5 * delta
            const fz = p.z + Math.cos(p.heading) * 4.5 * delta
            if (!collidesWithWorld(fx, fz, 0.6)) {
              p.x = fx
              p.z = fz
            }
          }
        }

        // hit by player car?
        const dist = Math.hypot(gameRefs.playerX - p.x, gameRefs.playerZ - p.z)
        if (dist < 2.2 && gameRefs.inCar && Math.abs(gameRefs.speed) > 8 && p.cooldown === 0) {
          p.knocked = true
          p.knockedAt = t
          p.cooldown = 8
          useGameStore.getState().addWanted()
        }
      }

      g.position.set(p.x, 0, p.z)
      g.rotation.y = p.heading
      g.rotation.x = p.knocked ? -Math.PI / 2 : 0
      g.position.y = p.knocked ? 0.5 : 0
    }
  })

  return (
    <group>
      {peds.map((p, i) => (
        <group key={i} ref={(el) => { groupRefs.current[i] = el }} position={[p.x, 0, p.z]}>
          <Human appearance={p.appearance} motionRef={p.motion} phaseOffset={i * 1.7} />
        </group>
      ))}
    </group>
  )
}

interface TrafficCar {
  x: number
  z: number
  heading: number
  speed: number
  color: string
  cooldown: number
}

const CAR_COLORS = ['#3d5a80', '#6b705c', '#e9c46a', '#fff', '#444']

export function Traffic() {
  const cars = useMemo<TrafficCar[]>(() => {
    const lanes = [
      { x: -100, z: -180, heading: 0 },
      { x: 60, z: 180, heading: Math.PI },
      { x: -180, z: 20, heading: Math.PI / 2 },
      { x: 180, z: -20, heading: -Math.PI / 2 },
      { x: 0, z: -160, heading: 0 },
      { x: 120, z: 160, heading: Math.PI },
    ]
    return lanes.map((l, i) => ({ ...l, speed: 10 + (i % 3) * 3, color: CAR_COLORS[i % CAR_COLORS.length], cooldown: 0 }))
  }, [])

  const refs = useRef<(THREE.Group | null)[]>([])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]
      const g = refs.current[i]
      if (!g) continue
      c.cooldown = Math.max(0, c.cooldown - delta)
      const nx = c.x + Math.sin(c.heading) * c.speed * delta
      const nz = c.z + Math.cos(c.heading) * c.speed * delta
      if (collidesWithWorld(nx, nz, 1.6)) {
        // turn at obstacles
        c.heading += Math.PI / 2
      } else {
        c.x = nx
        c.z = nz
      }
      // crash with player
      const dist = Math.hypot(gameRefs.playerX - c.x, gameRefs.playerZ - c.z)
      if (dist < 3.2 && gameRefs.inCar && Math.abs(gameRefs.speed) > 10 && c.cooldown === 0) {
        c.cooldown = 6
        c.heading += Math.PI
        useGameStore.getState().addWanted()
      }
      g.position.set(c.x, 0, c.z)
      g.rotation.y = c.heading
    }
  })

  return (
    <group>
      {cars.map((c, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el }}>
          <mesh position={[0, 0.85, 0]} castShadow>
            <boxGeometry args={[2.2, 0.9, 4.6]} />
            <meshStandardMaterial color={c.color} metalness={0.3} roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.6, -0.3]} castShadow>
            <boxGeometry args={[1.9, 0.7, 2.2]} />
            <meshStandardMaterial color="#222" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export function Police() {
  const ref = useRef<THREE.Group>(null)
  const lightRef = useRef<THREE.Mesh>(null)
  const state = useRef({ x: 180, z: -180, heading: 0, bustedCooldown: 0 })

  useFrame((frameState, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const st = state.current
    const wanted = useGameStore.getState().wanted
    st.bustedCooldown = Math.max(0, st.bustedCooldown - delta)

    if (wanted > 0) {
      const dx = gameRefs.playerX - st.x
      const dz = gameRefs.playerZ - st.z
      const dist = Math.hypot(dx, dz)
      const targetHeading = Math.atan2(dx, dz)
      // smooth turn
      let diff = targetHeading - st.heading
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      st.heading += THREE.MathUtils.clamp(diff, -2 * delta, 2 * delta)
      const speed = 14 + wanted * 5
      const nx = st.x + Math.sin(st.heading) * speed * delta
      const nz = st.z + Math.cos(st.heading) * speed * delta
      if (!collidesWithWorld(nx, nz, 1.6)) {
        st.x = nx
        st.z = nz
      } else {
        st.heading += Math.PI / 3
      }
      // busted?
      if (dist < 4.5 && Math.abs(gameRefs.speed) < 6 && st.bustedCooldown === 0) {
        st.bustedCooldown = 10
        const s = useGameStore.getState()
        s.setBusted(true)
        s.clearWanted()
        useGameStore.setState({ money: Math.max(0, s.money - 200) })
        // police drives off
        st.x = 180
        st.z = -180
      }
    }

    gameRefs.policeX = st.x
    gameRefs.policeZ = st.z
    if (ref.current) {
      ref.current.position.set(st.x, 0, st.z)
      ref.current.rotation.y = st.heading
    }
    if (lightRef.current) {
      const mat = lightRef.current.material as THREE.MeshStandardMaterial
      const flash = Math.sin(frameState.clock.elapsedTime * 10) > 0
      mat.color.set(flash ? '#ff3b3b' : '#3b6bff')
      mat.emissive.set(flash ? '#ff3b3b' : '#3b6bff')
    }
  })

  return (
    <group ref={ref}>
      <mesh position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[2.3, 0.9, 4.8]} />
        <meshStandardMaterial color="#1d3557" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.6, -0.2]} castShadow>
        <boxGeometry args={[2, 0.7, 2.4]} />
        <meshStandardMaterial color="#fff" />
      </mesh>
      <mesh ref={lightRef} position={[0, 2.1, -0.2]}>
        <boxGeometry args={[1, 0.3, 0.6]} />
        <meshStandardMaterial color="#ff3b3b" emissive="#ff3b3b" emissiveIntensity={2} />
      </mesh>
    </group>
  )
}
