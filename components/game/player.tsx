'use client'

import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { collidesWithWorld } from '@/lib/city-layout'
import { gameRefs } from '@/lib/game-refs'
import { useGameStore } from '@/lib/game-store'
import { Human, randomAppearance, type MotionRef } from './human'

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
const WALK_SPEED = 9 // default pace is a run
const RUN_SPEED = 15 // hold Shift to sprint

export function Player() {
  const keys = useKeys()
  const carRef = useRef<THREE.Group>(null)
  const footRef = useRef<THREE.Group>(null)
  const { camera, gl } = useThree()
  const [inCar, setInCar] = useState(true)
  const setBusted = useGameStore((s) => s.setBusted)
  const triggerPunch = useGameStore((s) => s.triggerPunch)
  const playerMotion = useRef<MotionRef>({ speed: 0 })
  const playerLook = useRef(randomAppearance(42))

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
    driftAngle: 0,
  })

  // ---- mouse-click punch (on foot) ----
  useEffect(() => {
    const canvas = gl.domElement
    function onClick(e: MouseEvent) {
      if (inCar) return
      // Store click in screen coords — punch logic runs in useFrame below
      gameRefs.punchRequested = true
    }
    canvas.addEventListener('click', onClick)
    return () => canvas.removeEventListener('click', onClick)
  }, [gl, inCar])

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
          st.driftAngle = 0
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
      // ---- car physics ----
      if (forward > 0) st.speed += CAR_ACCEL * delta
      else if (forward < 0) st.speed -= (st.speed > 0 ? CAR_BRAKE : CAR_ACCEL * 0.6) * delta
      else {
        if (st.speed > 0) st.speed = Math.max(0, st.speed - CAR_FRICTION * delta)
        else st.speed = Math.min(0, st.speed + CAR_FRICTION * delta)
      }
      st.speed = THREE.MathUtils.clamp(st.speed, -12, CAR_MAX_SPEED)

      const steerStrength = THREE.MathUtils.clamp(Math.abs(st.speed) / 10, 0, 1.6)
      const drifting = !!(k['Space']) && Math.abs(st.speed) > 6

      if (drifting) {
        // Drift: heading turns faster, movement direction lags behind
        const driftSteer = steerStrength * 2.2
        st.carHeading += turn * driftSteer * delta * Math.sign(st.speed || 1)
        // Drift angle grows with steering input
        const targetDrift = -turn * 0.65 * Math.sign(st.speed || 1)
        st.driftAngle += (targetDrift - st.driftAngle) * 4.0 * delta
        st.driftAngle = THREE.MathUtils.clamp(st.driftAngle, -0.9, 0.9)
        // Extra friction while drifting
        st.speed -= Math.abs(st.speed) * 1.8 * delta
      } else {
        st.carHeading += turn * steerStrength * 1.6 * delta * Math.sign(st.speed || 1)
        // Drift recovers quickly when not holding space
        st.driftAngle *= Math.pow(0.0001, delta)
      }

      const moveHeading = st.carHeading + st.driftAngle
      const nx = st.carX + Math.sin(moveHeading) * st.speed * delta
      const nz = st.carZ + Math.cos(moveHeading) * st.speed * delta
      if (collidesWithWorld(nx, nz, 1.6)) {
        st.speed *= -0.3 // bounce back a bit
      } else {
        st.carX = nx
        st.carZ = nz
      }
      st.wheelSpin += st.speed * delta * 2
    } else {
      // ---- on foot ----
      const running = !!(k['ShiftLeft'] || k['ShiftRight'])
      const moveSpeed = running ? RUN_SPEED : WALK_SPEED
      if (turn !== 0) st.footHeading += turn * 2.6 * delta
      if (forward !== 0) {
        const speed = moveSpeed * forward
        const nx = st.footX + Math.sin(st.footHeading) * speed * delta
        const nz = st.footZ + Math.cos(st.footHeading) * speed * delta
        if (!collidesWithWorld(nx, nz, 0.6)) {
          st.footX = nx
          st.footZ = nz
        }
      }

      // ---- punch on click ----
      if (gameRefs.punchRequested) {
        gameRefs.punchRequested = false
        let closestDist = 3.5 // max punch range
        let closestIdx = -1
        for (let i = 0; i < gameRefs.peds.length; i++) {
          const ped = gameRefs.peds[i]
          if (ped.knocked) continue
          const d = Math.hypot(st.footX - ped.x, st.footZ - ped.z)
          if (d < closestDist) {
            // also check that ped is roughly in front of the player
            const dx = ped.x - st.footX
            const dz = ped.z - st.footZ
            const dot = Math.sin(st.footHeading) * dx + Math.cos(st.footHeading) * dz
            if (dot > 0) {
              closestDist = d
              closestIdx = i
            }
          }
        }
        if (closestIdx >= 0) {
          gameRefs.punchTarget = closestIdx
          triggerPunch()
          // small lunge forward
          st.footX += Math.sin(st.footHeading) * 1.2
          st.footZ += Math.cos(st.footHeading) * 1.2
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
    const onFootSpeed = forward !== 0 ? (k['ShiftLeft'] || k['ShiftRight'] ? RUN_SPEED : WALK_SPEED) : 0
    gameRefs.speed = inCar ? st.speed : onFootSpeed
    gameRefs.inCar = inCar
    playerMotion.current.speed = inCar ? 0 : onFootSpeed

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
        {/* lower body */}
        <mesh position={[0, 0.78, 0]} castShadow>
          <boxGeometry args={[2.4, 0.7, 5]} />
          <meshPhysicalMaterial color="#b1121f" metalness={0.7} roughness={0.25} clearcoat={1} clearcoatRoughness={0.15} />
        </mesh>
        {/* hood (slightly lower, tapered front) */}
        <mesh position={[0, 1.18, 1.7]} castShadow>
          <boxGeometry args={[2.3, 0.32, 1.6]} />
          <meshPhysicalMaterial color="#b1121f" metalness={0.7} roughness={0.25} clearcoat={1} clearcoatRoughness={0.15} />
        </mesh>
        {/* trunk */}
        <mesh position={[0, 1.18, -1.85]} castShadow>
          <boxGeometry args={[2.3, 0.32, 1.3]} />
          <meshPhysicalMaterial color="#b1121f" metalness={0.7} roughness={0.25} clearcoat={1} clearcoatRoughness={0.15} />
        </mesh>
        {/* cabin frame */}
        <mesh position={[0, 1.62, -0.25]} castShadow>
          <boxGeometry args={[2.05, 0.62, 2.5]} />
          <meshStandardMaterial color="#8e0e18" metalness={0.5} roughness={0.3} />
        </mesh>
        {/* glass canopy */}
        <mesh position={[0, 1.66, -0.25]}>
          <boxGeometry args={[1.95, 0.56, 2.42]} />
          <meshPhysicalMaterial
            color="#9fc4d8"
            metalness={0}
            roughness={0.05}
            transmission={0.6}
            transparent
            opacity={0.85}
          />
        </mesh>
        {/* chrome side trim */}
        {[-1.21, 1.21].map((wx) => (
          <mesh key={wx} position={[wx, 0.78, 0]}>
            <boxGeometry args={[0.04, 0.08, 4.6]} />
            <meshStandardMaterial color="#d8d8d8" metalness={1} roughness={0.15} />
          </mesh>
        ))}
        {/* front bumper */}
        <mesh position={[0, 0.55, 2.55]} castShadow>
          <boxGeometry args={[2.45, 0.3, 0.25]} />
          <meshStandardMaterial color="#c9c9c9" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* rear bumper */}
        <mesh position={[0, 0.55, -2.55]} castShadow>
          <boxGeometry args={[2.45, 0.3, 0.25]} />
          <meshStandardMaterial color="#c9c9c9" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* wheels with rims */}
        {[
          [-1.15, 1.7],
          [1.15, 1.7],
          [-1.15, -1.7],
          [1.15, -1.7],
        ].map(([wx, wz], i) => (
          <group key={i} position={[wx, 0.45, wz]} rotation={[0, 0, Math.PI / 2]}>
            <mesh>
              <cylinderGeometry args={[0.45, 0.45, 0.38, 16]} />
              <meshStandardMaterial color="#161616" roughness={0.95} />
            </mesh>
            <mesh position={[0, wx > 0 ? 0.2 : -0.2, 0]}>
              <cylinderGeometry args={[0.22, 0.22, 0.02, 12]} />
              <meshStandardMaterial color="#b8b8b8" metalness={1} roughness={0.2} />
            </mesh>
          </group>
        ))}
        {/* headlights */}
        {[-0.8, 0.8].map((wx, i) => (
          <mesh key={i} position={[wx, 0.95, 2.52]}>
            <cylinderGeometry args={[0.18, 0.18, 0.08, 12]} />
            <meshStandardMaterial color="#fff7d6" emissive="#fff3b0" emissiveIntensity={2} />
          </mesh>
        ))}
        {/* taillights */}
        {[-0.85, 0.85].map((wx, i) => (
          <mesh key={i} position={[wx, 1, -2.52]}>
            <boxGeometry args={[0.5, 0.18, 0.06]} />
            <meshStandardMaterial color="#ff2a2a" emissive="#c40000" emissiveIntensity={1.4} />
          </mesh>
        ))}
        {/* side mirrors */}
        {[-1.25, 1.25].map((wx) => (
          <mesh key={wx} position={[wx, 1.45, 0.9]}>
            <boxGeometry args={[0.18, 0.12, 0.22]} />
            <meshStandardMaterial color="#8e0e18" metalness={0.5} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* On-foot character */}
      <group ref={footRef} visible={false}>
        <Human appearance={playerLook.current} motionRef={playerMotion.current} />
      </group>
    </>
  )
}
