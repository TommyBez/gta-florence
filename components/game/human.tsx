'use client'

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export interface HumanAppearance {
  skin: string
  hair: string
  shirt: string
  pants: string
  shoes: string
  scale: number
  hasJacket: boolean
  jacket: string
  hairStyle: 'short' | 'long' | 'bald'
}

export interface MotionRef {
  /** current movement speed in m/s — drives the walk cycle */
  speed: number
}

const SKIN_TONES = ['#f1c8a5', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a86b3c']
const HAIR_COLORS = ['#2b1b0e', '#0e0e0e', '#5a3825', '#8a8a8a', '#b5651d', '#3d2b1f']
const SHIRT_COLORS = ['#8c2f39', '#3a5a8c', '#5a7a52', '#d9c08c', '#46494c', '#7d6b91', '#b5895a', '#92655a']
const PANTS_COLORS = ['#2f3640', '#4b3f33', '#37415c', '#5b5b5b', '#3e4a3d', '#6b5b4a']
const JACKET_COLORS = ['#23303e', '#4a3326', '#54405c', '#384d3e']

export function randomAppearance(seed: number): HumanAppearance {
  // deterministic pseudo-random from seed
  function rnd(n: number) {
    const x = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453
    return x - Math.floor(x)
  }
  const styles: HumanAppearance['hairStyle'][] = ['short', 'short', 'long', 'short', 'bald', 'long']
  return {
    skin: SKIN_TONES[Math.floor(rnd(1) * SKIN_TONES.length)],
    hair: HAIR_COLORS[Math.floor(rnd(2) * HAIR_COLORS.length)],
    shirt: SHIRT_COLORS[Math.floor(rnd(3) * SHIRT_COLORS.length)],
    pants: PANTS_COLORS[Math.floor(rnd(4) * PANTS_COLORS.length)],
    shoes: rnd(5) > 0.5 ? '#2b2b2b' : '#4a3526',
    scale: 0.92 + rnd(6) * 0.18,
    hasJacket: rnd(7) > 0.55,
    jacket: JACKET_COLORS[Math.floor(rnd(8) * JACKET_COLORS.length)],
    hairStyle: styles[Math.floor(rnd(9) * styles.length)],
  }
}

// ---- shared geometry + material caches (one allocation for the whole crowd) ----
const GEO = {
  thigh: new THREE.CapsuleGeometry(0.095, 0.3, 4, 8),
  calf: new THREE.CapsuleGeometry(0.08, 0.26, 4, 8),
  shoe: new THREE.BoxGeometry(0.16, 0.09, 0.3),
  hips: new THREE.BoxGeometry(0.36, 0.18, 0.22),
  chest: new THREE.CylinderGeometry(0.17, 0.21, 0.52, 10),
  collar: new THREE.CylinderGeometry(0.12, 0.14, 0.1, 8),
  shoulders: new THREE.BoxGeometry(0.46, 0.12, 0.2),
  upperArm: new THREE.CapsuleGeometry(0.065, 0.2, 4, 8),
  forearm: new THREE.CapsuleGeometry(0.055, 0.16, 4, 8),
  hand: new THREE.SphereGeometry(0.06, 8, 8),
  neck: new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8),
  head: new THREE.SphereGeometry(0.15, 14, 14),
  ear: new THREE.SphereGeometry(0.035, 6, 6),
  nose: new THREE.ConeGeometry(0.025, 0.06, 6),
  hair: new THREE.SphereGeometry(0.155, 12, 12),
  ponytail: new THREE.CylinderGeometry(0.09, 0.11, 0.24, 8),
}

const materialCache = new Map<string, THREE.MeshStandardMaterial>()
function mat(color: string, roughness: number): THREE.MeshStandardMaterial {
  const key = `${color}-${roughness}`
  let m = materialCache.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness })
    materialCache.set(key, m)
  }
  return m
}

interface HumanProps {
  appearance: HumanAppearance
  motionRef: MotionRef
  /** phase offset so crowds don't walk in sync */
  phaseOffset?: number
}

/**
 * Articulated human with swinging arms/legs, knee+elbow bend,
 * torso lean and head bob driven by motionRef.speed.
 */
export function Human({ appearance: a, motionRef, phaseOffset = 0 }: HumanProps) {
  const root = useRef<THREE.Group>(null)
  const torso = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null)
  const armR = useRef<THREE.Group>(null)
  const forearmL = useRef<THREE.Group>(null)
  const forearmR = useRef<THREE.Group>(null)
  const legL = useRef<THREE.Group>(null)
  const legR = useRef<THREE.Group>(null)
  const calfL = useRef<THREE.Group>(null)
  const calfR = useRef<THREE.Group>(null)

  const phase = useRef(phaseOffset)

  const topColor = a.hasJacket ? a.jacket : a.shirt

  const limbMat = useMemo(
    () => ({
      skin: mat(a.skin, 0.75),
      top: mat(topColor, 0.85),
      shirt: mat(a.shirt, 0.85),
      pants: mat(a.pants, 0.9),
      shoes: mat(a.shoes, 0.6),
      hair: mat(a.hair, 0.95),
    }),
    [a, topColor],
  )

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const speed = Math.abs(motionRef.speed)
    const walking = speed > 0.2
    // 0 → walk, 1 → full run (blend kicks in above ~4.5 m/s)
    const run = THREE.MathUtils.clamp((speed - 4.5) / 6, 0, 1)
    // advance gait phase proportional to speed
    phase.current += delta * (walking ? 4 + speed * 1.3 : 0)
    const t = phase.current
    const amp = walking ? THREE.MathUtils.clamp(speed / 5, 0.45, 1 + run * 0.35) : 0

    const swing = Math.sin(t) * (0.65 + run * 0.35) * amp
    const counterSwing = Math.sin(t + Math.PI) * (0.65 + run * 0.35) * amp

    if (legL.current) legL.current.rotation.x = swing
    if (legR.current) legR.current.rotation.x = counterSwing
    // knees bend only on the back-swing — much higher kick when running
    if (calfL.current) calfL.current.rotation.x = Math.max(0, -Math.sin(t)) * (0.9 + run * 0.8) * amp
    if (calfR.current) calfR.current.rotation.x = Math.max(0, Math.sin(t)) * (0.9 + run * 0.8) * amp

    if (armL.current) armL.current.rotation.x = counterSwing * (0.8 + run * 0.3)
    if (armR.current) armR.current.rotation.x = swing * (0.8 + run * 0.3)
    // arms pump at ~90° when running instead of hanging
    const elbowBase = -0.35 - run * 0.75
    if (forearmL.current) forearmL.current.rotation.x = elbowBase - Math.max(0, Math.sin(t)) * 0.4 * amp
    if (forearmR.current) forearmR.current.rotation.x = elbowBase - Math.max(0, -Math.sin(t)) * 0.4 * amp

    // body bob + forward lean — both grow with run intensity
    if (root.current) {
      root.current.position.y = walking ? Math.abs(Math.sin(t * 2)) * (0.05 + run * 0.07) * amp : 0
    }
    if (torso.current) {
      torso.current.rotation.x = walking ? (0.08 + run * 0.22) * amp : 0
      torso.current.rotation.y = walking ? Math.sin(t) * (0.06 + run * 0.04) * amp : 0
    }
    if (head.current) {
      head.current.rotation.x = walking ? -(0.06 + run * 0.12) * amp : 0
    }
  })

  return (
    <group ref={root} scale={a.scale}>
      {/* legs (pivot at hip, y=0.92) */}
      {[
        { ref: legL, calf: calfL, x: -0.13 },
        { ref: legR, calf: calfR, x: 0.13 },
      ].map(({ ref, calf, x }, i) => (
        <group key={i} ref={ref} position={[x, 0.92, 0]}>
          {/* thigh */}
          <mesh position={[0, -0.24, 0]} geometry={GEO.thigh} material={limbMat.pants} />
          {/* calf pivots at knee */}
          <group ref={calf} position={[0, -0.48, 0]}>
            <mesh position={[0, -0.2, 0]} geometry={GEO.calf} material={limbMat.pants} />
            {/* shoe */}
            <mesh position={[0, -0.41, 0.06]} geometry={GEO.shoe} material={limbMat.shoes} />
          </group>
        </group>
      ))}

      {/* hips */}
      <mesh position={[0, 0.95, 0]} geometry={GEO.hips} material={limbMat.pants} />

      {/* torso group (pivot at hips) */}
      <group ref={torso} position={[0, 1.04, 0]}>
        {/* chest — slightly tapered; the only shadow caster keeps the crowd cheap */}
        <mesh position={[0, 0.26, 0]} castShadow geometry={GEO.chest} material={limbMat.top} />
        {/* shirt collar visible under jacket */}
        {a.hasJacket && (
          <mesh position={[0, 0.47, 0.02]} geometry={GEO.collar} material={limbMat.shirt} />
        )}
        {/* shoulders */}
        <mesh position={[0, 0.46, 0]} geometry={GEO.shoulders} material={limbMat.top} />

        {/* arms (pivot at shoulder) */}
        {[
          { ref: armL, fore: forearmL, x: -0.27 },
          { ref: armR, fore: forearmR, x: 0.27 },
        ].map(({ ref, fore, x }, i) => (
          <group key={i} ref={ref} position={[x, 0.42, 0]}>
            {/* upper arm */}
            <mesh position={[0, -0.16, 0]} geometry={GEO.upperArm} material={limbMat.top} />
            {/* forearm pivots at elbow */}
            <group ref={fore} position={[0, -0.32, 0]}>
              <mesh position={[0, -0.13, 0]} geometry={GEO.forearm} material={limbMat.skin} />
              {/* hand */}
              <mesh position={[0, -0.26, 0]} geometry={GEO.hand} material={limbMat.skin} />
            </group>
          </group>
        ))}

        {/* head group (pivot at neck) */}
        <group ref={head} position={[0, 0.55, 0]}>
          {/* neck */}
          <mesh position={[0, 0.04, 0]} geometry={GEO.neck} material={limbMat.skin} />
          {/* head — slightly oval */}
          <mesh
            position={[0, 0.21, 0]}
            castShadow
            geometry={GEO.head}
            material={limbMat.skin}
            scale={[0.85, 1, 0.9]}
          />
          {/* ears */}
          {[-0.125, 0.125].map((ex) => (
            <mesh key={ex} position={[ex, 0.2, 0]} geometry={GEO.ear} material={limbMat.skin} />
          ))}
          {/* nose */}
          <mesh position={[0, 0.18, 0.13]} geometry={GEO.nose} material={limbMat.skin} />
          {/* hair */}
          {a.hairStyle !== 'bald' && (
            <mesh
              position={[0, a.hairStyle === 'long' ? 0.24 : 0.28, -0.015]}
              geometry={GEO.hair}
              material={limbMat.hair}
              scale={a.hairStyle === 'long' ? [0.92, 1.05, 0.98] : [0.88, 0.62, 0.92]}
            />
          )}
          {a.hairStyle === 'long' && (
            <mesh position={[0, 0.08, -0.1]} geometry={GEO.ponytail} material={limbMat.hair} />
          )}
        </group>
      </group>
    </group>
  )
}
