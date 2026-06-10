'use client'

import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { collidesWithWorld } from '@/lib/city-layout'
import { gameRefs } from '@/lib/game-refs'
import { useGameStore } from '@/lib/game-store'

function useKeys() {
  const keys = useRef<Record<string, boolean>>({})
  useEffect(() => {
    function down(e: KeyboardEvent) {
      keys.current[e.code] = true
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
    }
    function up(e: KeyboardEvent) {
      keys.current[e.code] = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])
  return keys
}

const CAR_MAX_SPEED = 38
const CAR_ACCEL = 22
const CAR_BRAKE = 50
const CAR_FRICTION = 10
const WALK_SPEED = 7

export function Player() {
  const keys = useKeys()
  const carRef = useRef<THREE.Group>(null)
  const footRef = useRef<THREE.Group>(null)
  const { camera } = useThree()
  const [inCar, setInCar] = useState(true)
  const setBusted = useGameStore((s) => s.setBusted)

  // mutable physics state
  const state = useRef({
    carX: 0,
    carZ: 160,
    carHeading: Math.PI,
    speed: 0,
    footX: 0,
    footZ: 160,
    footHeading: Math.PI,
    fToggleReady: true,
    wheelSpin: 0,
  })

  // wanted level decay
  useEffect(() => {
    const id = setInterval(() => {
      const s = useGameStore.getState()
      if (s.wanted > 0) useGameStore.setState({ wanted: s.wanted - 1 })
    }, 12000)
    return () => clearInterval(id)
  }, [])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const k = keys.current
    const st = state.current
    const forward = (k['KeyW'] || k['ArrowUp'] ? 1 : 0) - (k['KeyS'] || k['ArrowDown'] ? 1 : 0)
    const turn = (k['KeyA'] || k['ArrowLeft'] ? 1 : 0) - (k['KeyD'] || k['ArrowRight'] ? 1 : 0)

    // enter / exit vehicle
    if (k['KeyF']) {
      if (st.fToggleReady) {
        st.fToggleReady = false
        if (inCar) {
          st.footX = st.carX + Math.cos(st.carHeading) * 4
          st.footZ = st.carZ - Math.sin(st.carHeading) * 0 + Math.cos(st.carHeading + Math.PI / 2) * 0
          // place beside car
          st.footX = st.carX + Math.sin(st.carHeading + Math.PI / 2) * 4
          st.footZ = st.carZ + Math.cos(st.carHeading + Math.PI / 2) * 4
          if (collidesWithWorld(st.footX, st.footZ, 0.8)) {
            st.footX = st.carX
            st.footZ = st.carZ + 4
          }
          st.footHeading = st.carHeading
          st.speed = 0
          setInCar(false)
        } else {
          const dist = Math.hypot(st.footX - st.carX, st.footZ - st.carZ)
          if (dist < 6) setInCar(true)
        }
      }
    } else {
      st.fToggleReady = true
    }

    if (inCar) {
      // car physics
      if (forward > 0) st.speed += CAR_ACCEL * delta
      else if (forward < 0) st.speed -= (st.speed > 0 ? CAR_BRAKE : CAR_ACCEL * 0.6) * delta
      else {
        if (st.speed > 0) st.speed = Math.max(0, st.speed - CAR_FRICTION * delta)
        else st.speed = Math.min(0, st.speed + CAR_FRICTION * delta)
      }
      st.speed = THREE.MathUtils.clamp(st.speed, -12, CAR_MAX_SPEED)
      const steerStrength = THREE.MathUtils.clamp(Math.abs(st.speed) / 10, 0, 1.6)
      st.carHeading += turn * steerStrength * 1.6 * delta * Math.sign(st.speed || 1)

      const nx = st.carX + Math.sin(st.carHeading) * st.speed * delta
      const nz = st.carZ + Math.cos(st.carHeading) * st.speed * delta
      if (collidesWithWorld(nx, nz, 1.6)) {
        st.speed *= -0.3 // bounce back a bit
      } else {
        st.carX = nx
        st.carZ = nz
      }
      st.wheelSpin += st.speed * delta * 2
    } else {
      // on foot
      if (turn !== 0) st.footHeading += turn * 2.6 * delta
      if (forward !== 0) {
        const speed = WALK_SPEED * forward
        const nx = st.footX + Math.sin(st.footHeading) * speed * delta
        const nz = st.footZ + Math.cos(st.footHeading) * speed * delta
        if (!collidesWithWorld(nx, nz, 0.6)) {
          st.footX = nx
          st.footZ = nz
        }
      }
    }

    // write transforms
    if (carRef.current) {
      carRef.current.position.set(st.carX, 0, st.carZ)
      carRef.current.rotation.y = st.carHeading
    }
    if (footRef.current) {
      footRef.current.visible = !inCar
      footRef.current.position.set(st.footX, 0, st.footZ)
      footRef.current.rotation.y = st.footHeading
    }

    // publish to HUD / NPCs
    const px = inCar ? st.carX : st.footX
    const pz = inCar ? st.carZ : st.footZ
    const ph = inCar ? st.carHeading : st.footHeading
    gameRefs.playerX = px
    gameRefs.playerZ = pz
    gameRefs.heading = ph
    gameRefs.speed = inCar ? st.speed : forward !== 0 ? WALK_SPEED : 0
    gameRefs.inCar = inCar

    // chase camera
    const camDist = inCar ? 16 : 9
    const camHeight = inCar ? 8 : 5
    const target = new THREE.Vector3(px, 0, pz)
    const desired = new THREE.Vector3(
      px - Math.sin(ph) * camDist,
      camHeight,
      pz - Math.cos(ph) * camDist,
    )
    camera.position.lerp(desired, 1 - Math.pow(0.001, delta))
    camera.lookAt(target.x, 2.5, target.z)

    // busted check handled by police; clear busted flag if moving fast
    if (useGameStore.getState().busted && Math.abs(st.speed) > 5) setBusted(false)
  })

  return (
    <>
      {/* The car (always in the world) */}
      <group ref={carRef}>
        {/* body */}
        <mesh position={[0, 0.9, 0]} castShadow>
          <boxGeometry args={[2.4, 1, 5]} />
          <meshStandardMaterial color="#c1121f" metalness={0.4} roughness={0.35} />
        </mesh>
        {/* cabin */}
        <mesh position={[0, 1.75, -0.4]} castShadow>
          <boxGeometry args={[2, 0.85, 2.4]} />
          <meshStandardMaterial color="#2b2b2b" metalness={0.2} roughness={0.4} />
        </mesh>
        {/* wheels */}
        {[
          [-1.15, 1.7],
          [1.15, 1.7],
          [-1.15, -1.7],
          [1.15, -1.7],
        ].map(([wx, wz], i) => (
          <mesh key={i} position={[wx, 0.45, wz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.45, 0.45, 0.4, 12]} />
            <meshStandardMaterial color="#1a1a1a" roughness={0.9} />
          </mesh>
        ))}
        {/* headlights */}
        {[-0.8, 0.8].map((wx, i) => (
          <mesh key={i} position={[wx, 0.95, 2.5]}>
            <boxGeometry args={[0.4, 0.25, 0.1]} />
            <meshStandardMaterial color="#fff7d6" emissive="#fff3b0" emissiveIntensity={1.5} />
          </mesh>
        ))}
      </group>

      {/* On-foot character */}
      <group ref={footRef} visible={false}>
        <mesh position={[0, 1, 0]} castShadow>
          <capsuleGeometry args={[0.4, 1, 4, 8]} />
          <meshStandardMaterial color="#3a5a8c" roughness={0.8} />
        </mesh>
        <mesh position={[0, 2.05, 0]} castShadow>
          <sphereGeometry args={[0.32, 12, 12]} />
          <meshStandardMaterial color="#e0ac69" roughness={0.8} />
        </mesh>
      </group>
    </>
  )
}
