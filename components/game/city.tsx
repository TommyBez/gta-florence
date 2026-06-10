'use client'

import { useMemo } from 'react'
import * as THREE from 'three'
import { MeshReflectorMaterial } from '@react-three/drei'
import {
  BUILDINGS,
  BRIDGE_XS,
  RIVER_Z_MAX,
  RIVER_Z_MIN,
  WORLD_HALF,
} from '@/lib/city-layout'

const tmpObj = new THREE.Object3D()

function seededRand(seed: number) {
  let a = seed
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface WindowInstance {
  pos: [number, number, number]
  rotY: number
  lit: boolean
}

function computeWindows(): WindowInstance[] {
  const rand = seededRand(7)
  const wins: WindowInstance[] = []
  for (const b of BUILDINGS) {
    const floors = Math.max(2, Math.floor(b.h / 4))
    const facades: { rotY: number; alongW: boolean; offset: number }[] = [
      { rotY: 0, alongW: true, offset: b.d / 2 },
      { rotY: Math.PI, alongW: true, offset: -b.d / 2 },
      { rotY: Math.PI / 2, alongW: false, offset: b.w / 2 },
      { rotY: -Math.PI / 2, alongW: false, offset: -b.w / 2 },
    ]
    for (const f of facades) {
      const span = (f.alongW ? b.w : b.d) - 5
      const cols = Math.max(2, Math.floor(span / 4.5))
      for (let fl = 0; fl < floors; fl++) {
        const y = 3 + (fl * (b.h - 4.5)) / Math.max(1, floors - 1)
        for (let c = 0; c < cols; c++) {
          if (rand() < 0.12) continue
          const t = cols === 1 ? 0 : (c / (cols - 1) - 0.5) * span
          const px = f.alongW ? b.x + t : b.x + f.offset
          const pz = f.alongW ? b.z + f.offset : b.z + t
          wins.push({ pos: [px, y, pz], rotY: f.rotY, lit: rand() < 0.18 })
        }
      }
    }
  }
  return wins
}

function placeInstances(
  mesh: THREE.InstancedMesh | null,
  list: WindowInstance[],
  depth: number,
) {
  if (!mesh) return
  list.forEach((w, i) => {
    tmpObj.position.set(
      w.pos[0] + Math.sin(w.rotY) * depth,
      w.pos[1],
      w.pos[2] + Math.cos(w.rotY) * depth,
    )
    tmpObj.rotation.set(0, w.rotY, 0)
    tmpObj.scale.set(1, 1, 1)
    tmpObj.updateMatrix()
    mesh.setMatrixAt(i, tmpObj.matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
}

function Windows() {
  const { dark, lit, all } = useMemo(() => {
    const computed = computeWindows()
    return {
      dark: computed.filter((w) => !w.lit),
      lit: computed.filter((w) => w.lit),
      all: computed,
    }
  }, [])

  return (
    <group>
      {/* stone frames */}
      <instancedMesh
        ref={(m) => placeInstances(m, all, 0.05)}
        args={[undefined, undefined, all.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1.7, 2.6, 0.12]} />
        <meshStandardMaterial color="#efe6d2" roughness={0.9} />
      </instancedMesh>
      {/* dark glass */}
      <instancedMesh
        ref={(m) => placeInstances(m, dark, 0.14)}
        args={[undefined, undefined, dark.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1.3, 2.2, 0.06]} />
        <meshStandardMaterial color="#1c2430" roughness={0.15} metalness={0.6} />
      </instancedMesh>
      {/* warm lit windows */}
      <instancedMesh
        ref={(m) => placeInstances(m, lit, 0.14)}
        args={[undefined, undefined, lit.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1.3, 2.2, 0.06]} />
        <meshStandardMaterial color="#ffd9a0" emissive="#ff9d3d" emissiveIntensity={1.2} />
      </instancedMesh>
    </group>
  )
}

function Buildings() {
  return (
    <group>
      {BUILDINGS.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]}>
          {/* stucco body */}
          <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial color={b.color} roughness={0.95} />
          </mesh>
          {/* stone base */}
          <mesh position={[0, 0.9, 0]} receiveShadow>
            <boxGeometry args={[b.w + 0.3, 1.8, b.d + 0.3]} />
            <meshStandardMaterial color="#a99a82" roughness={1} />
          </mesh>
          {/* cornice */}
          <mesh position={[0, b.h + 0.25, 0]} castShadow>
            <boxGeometry args={[b.w + 1.2, 0.5, b.d + 1.2]} />
            <meshStandardMaterial color="#d9cdb4" roughness={0.9} />
          </mesh>
          {/* pitched terracotta roof */}
          <mesh
            position={[0, b.h + 0.5 + (3 + b.h * 0.08) / 2, 0]}
            rotation={[0, Math.PI / 4, 0]}
            scale={[b.w * 0.78, 1, b.d * 0.78]}
            castShadow
          >
            <coneGeometry args={[1, 3 + b.h * 0.08, 4]} />
            <meshStandardMaterial color="#a8442a" roughness={0.85} flatShading />
          </mesh>
        </group>
      ))}
      <Windows />
    </group>
  )
}

function Duomo() {
  const ribs = useMemo(() => Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2), [])
  return (
    <group position={[8, 0, -95]}>
      {/* nave */}
      <mesh position={[-8, 11, 0]} castShadow receiveShadow>
        <boxGeometry args={[34, 22, 18]} />
        <meshStandardMaterial color="#f4efe4" roughness={0.8} />
      </mesh>
      {/* green marble striping on nave */}
      {[5, 10, 15, 20].map((y) => (
        <mesh key={y} position={[-8, y, 0]}>
          <boxGeometry args={[34.15, 0.7, 18.15]} />
          <meshStandardMaterial color="#2e6b4f" roughness={0.7} />
        </mesh>
      ))}
      {/* facade with pink + green marble panels */}
      <mesh position={[-25.2, 11, 0]}>
        <boxGeometry args={[0.6, 22, 18.2]} />
        <meshStandardMaterial color="#e8dfd0" roughness={0.7} />
      </mesh>
      {[-6, 0, 6].map((z) => (
        <mesh key={z} position={[-25.55, 9, z]}>
          <boxGeometry args={[0.2, 12, 2.6]} />
          <meshStandardMaterial color="#b76e79" roughness={0.7} />
        </mesh>
      ))}
      {/* octagonal drum with round windows */}
      <mesh position={[14, 16, 0]} castShadow>
        <cylinderGeometry args={[11, 11, 12, 8]} />
        <meshStandardMaterial color="#f4efe4" roughness={0.8} flatShading />
      </mesh>
      {ribs.map((a, i) => (
        <mesh
          key={`oculus-${i}`}
          position={[
            14 + Math.cos(a + Math.PI / 8) * 10.6,
            16,
            Math.sin(a + Math.PI / 8) * 10.6,
          ]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[1.6, 1.6, 0.4, 16]} />
          <meshStandardMaterial color="#22303f" roughness={0.2} metalness={0.5} />
        </mesh>
      ))}
      {/* Brunelleschi's dome */}
      <mesh position={[14, 22, 0]} castShadow>
        <sphereGeometry args={[11, 8, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#9e3d22" roughness={0.75} flatShading />
      </mesh>
      {/* white marble ribs */}
      {ribs.map((a, i) => (
        <group key={`rib-${i}`} position={[14, 22, 0]} rotation={[0, -a, 0]}>
          <mesh position={[10.2, 4.2, 0]} rotation={[0, 0, 0.5]}>
            <boxGeometry args={[0.7, 9.5, 0.7]} />
            <meshStandardMaterial color="#efe6d2" roughness={0.8} />
          </mesh>
        </group>
      ))}
      {/* lantern */}
      <mesh position={[14, 34.2, 0]} castShadow>
        <cylinderGeometry args={[1.3, 1.7, 4.6, 8]} />
        <meshStandardMaterial color="#f4efe4" flatShading />
      </mesh>
      <mesh position={[14, 37.2, 0]}>
        <coneGeometry args={[1.5, 2, 8]} />
        <meshStandardMaterial color="#c9a227" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  )
}

function Campanile() {
  return (
    <group position={[-24, 0, -100]}>
      <mesh position={[0, 19, 0]} castShadow>
        <boxGeometry args={[8, 38, 8]} />
        <meshStandardMaterial color="#efe7d6" roughness={0.85} />
      </mesh>
      {/* marble banding */}
      {[8, 16, 24, 32].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <boxGeometry args={[8.15, 0.6, 8.15]} />
          <meshStandardMaterial color="#2e6b4f" roughness={0.7} />
        </mesh>
      ))}
      {/* belfry openings */}
      {[0, Math.PI / 2].map((r, i) => (
        <mesh key={i} position={[0, 33, 0]} rotation={[0, r, 0]}>
          <boxGeometry args={[8.2, 5, 3.2]} />
          <meshStandardMaterial color="#1d2530" roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 39.5, 0]} castShadow>
        <boxGeometry args={[9.5, 3, 9.5]} />
        <meshStandardMaterial color="#efe7d6" roughness={0.8} />
      </mesh>
    </group>
  )
}

function Baptistery() {
  return (
    <group position={[-34, 0, -82]}>
      <mesh position={[0, 6, 0]} castShadow>
        <cylinderGeometry args={[6, 6, 12, 8]} />
        <meshStandardMaterial color="#ece5d4" roughness={0.8} flatShading />
      </mesh>
      {[3.5, 8.5].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[6.08, 6.08, 0.5, 8]} />
          <meshStandardMaterial color="#2e6b4f" roughness={0.7} flatShading />
        </mesh>
      ))}
      <mesh position={[0, 13.4, 0]} castShadow>
        <coneGeometry args={[6.2, 3.5, 8]} />
        <meshStandardMaterial color="#f4efe4" roughness={0.85} flatShading />
      </mesh>
    </group>
  )
}

function PalazzoVecchio() {
  return (
    <group position={[80, 0, 5]}>
      <mesh position={[0, 10, 0]} castShadow>
        <boxGeometry args={[16, 20, 24]} />
        <meshStandardMaterial color="#8f7a5d" roughness={1} />
      </mesh>
      {/* rusticated stone courses */}
      {[3, 7, 11, 15].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <boxGeometry args={[16.15, 0.35, 24.15]} />
          <meshStandardMaterial color="#7a684e" roughness={1} />
        </mesh>
      ))}
      {/* machicolated gallery */}
      <mesh position={[0, 21.2, 0]} castShadow>
        <boxGeometry args={[18, 2.4, 26]} />
        <meshStandardMaterial color="#7a684e" roughness={1} />
      </mesh>
      {/* crenellations */}
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[-7.5 + i * 2.5, 23.2, 13.2]} castShadow>
          <boxGeometry args={[1.4, 1.6, 0.6]} />
          <meshStandardMaterial color="#7a684e" roughness={1} />
        </mesh>
      ))}
      {/* Arnolfo tower */}
      <mesh position={[0, 30, -6]} castShadow>
        <boxGeometry args={[5, 22, 5]} />
        <meshStandardMaterial color="#8f7a5d" roughness={1} />
      </mesh>
      <mesh position={[0, 42, -6]} castShadow>
        <boxGeometry args={[6.5, 2, 6.5]} />
        <meshStandardMaterial color="#7a684e" />
      </mesh>
      <mesh position={[0, 44.4, -6]} castShadow>
        <coneGeometry args={[2.4, 3, 4]} />
        <meshStandardMaterial color="#6e5c42" flatShading />
      </mesh>
    </group>
  )
}

function Arno() {
  const riverWidth = RIVER_Z_MAX - RIVER_Z_MIN
  const riverCenter = (RIVER_Z_MAX + RIVER_Z_MIN) / 2
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.55, riverCenter]}>
        <planeGeometry args={[WORLD_HALF * 2, riverWidth]} />
        <MeshReflectorMaterial
          resolution={512}
          mirror={0.55}
          blur={[300, 80]}
          mixBlur={0.9}
          mixStrength={1.2}
          depthScale={0.4}
          color="#3d6356"
          roughness={0.5}
          metalness={0.1}
        />
      </mesh>
      {/* embankment walls */}
      {[RIVER_Z_MIN, RIVER_Z_MAX].map((z) => (
        <group key={z}>
          <mesh position={[0, 0.5, z]}>
            <boxGeometry args={[WORLD_HALF * 2, 1.8, 1.2]} />
            <meshStandardMaterial color="#b3a184" roughness={1} />
          </mesh>
          <mesh position={[0, 1.5, z]}>
            <boxGeometry args={[WORLD_HALF * 2, 0.25, 1.5]} />
            <meshStandardMaterial color="#cabfa6" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Bridge({ x, vecchio }: { x: number; vecchio?: boolean }) {
  const riverWidth = RIVER_Z_MAX - RIVER_Z_MIN
  const riverCenter = (RIVER_Z_MAX + RIVER_Z_MIN) / 2
  return (
    <group position={[x, 0, riverCenter]}>
      {/* deck */}
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[12, 0.6, riverWidth + 6]} />
        <meshStandardMaterial color="#c4b08a" roughness={0.95} />
      </mesh>
      {/* parapets */}
      {[-5.8, 5.8].map((side) => (
        <mesh key={side} position={[side, 0.9, 0]}>
          <boxGeometry args={[0.5, 1, riverWidth + 6]} />
          <meshStandardMaterial color="#ab9772" roughness={1} />
        </mesh>
      ))}
      {/* stone arches */}
      {[-riverWidth / 4, riverWidth / 4].map((z, i) => (
        <group key={i}>
          <mesh position={[0, -0.9, z]}>
            <boxGeometry args={[12, 1.8, 3.4]} />
            <meshStandardMaterial color="#9c8862" roughness={1} />
          </mesh>
          <mesh position={[0, -1.6, z]} rotation={[Math.PI / 2, 0, Math.PI / 2]}>
            <cylinderGeometry args={[2.6, 2.6, 12, 16, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#8d7a55" roughness={1} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      {vecchio && (
        <>
          {/* the famous goldsmith shops hanging over the edges */}
          {[-4, 4].map((side) =>
            [-14, -4, 6, 16].map((z) => (
              <group key={`${side}-${z}`} position={[side * 1.7, 2.6, z - 1]}>
                <mesh castShadow>
                  <boxGeometry args={[3.4, 4.4, 7]} />
                  <meshStandardMaterial
                    color={side < 0 ? '#d9a066' : '#c97b4a'}
                    roughness={0.95}
                  />
                </mesh>
                {/* shuttered window */}
                <mesh position={[side < 0 ? -1.75 : 1.75, 0.3, 0]}>
                  <boxGeometry args={[0.1, 1.6, 1.2]} />
                  <meshStandardMaterial color="#5a4632" roughness={0.9} />
                </mesh>
                <mesh position={[0, 2.6, 0]} castShadow>
                  <boxGeometry args={[4, 1, 7.6]} />
                  <meshStandardMaterial color="#a8442a" roughness={0.85} />
                </mesh>
              </group>
            )),
          )}
          {/* Vasari corridor on top */}
          <mesh position={[6.8, 5.6, 0]} castShadow>
            <boxGeometry args={[2.4, 2.4, riverWidth + 4]} />
            <meshStandardMaterial color="#e3cb9c" roughness={0.9} />
          </mesh>
        </>
      )}
    </group>
  )
}

function Streets() {
  const roads: { x: number; z: number; w: number; d: number }[] = []
  for (let i = -4; i <= 4; i++) {
    roads.push({ x: i * 40, z: 0, w: 10, d: WORLD_HALF * 2 })
    roads.push({ x: 0, z: i * 40, w: WORLD_HALF * 2, d: 10 })
  }

  // dashed center lines, skipping intersections
  const dashes = useMemo(() => {
    const list: { x: number; z: number; vertical: boolean }[] = []
    for (let i = -4; i <= 4; i++) {
      const c = i * 40
      for (let p = -WORLD_HALF + 4; p < WORLD_HALF - 4; p += 8) {
        const m = ((p % 40) + 40) % 40
        if (m < 7 || m > 33) continue
        list.push({ x: c, z: p, vertical: true })
        list.push({ x: p, z: c, vertical: false })
      }
    }
    return list
  }, [])

  return (
    <group>
      {roads.map((r, i) => (
        <group key={i}>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[r.x, 0.02, r.z]}
            receiveShadow
          >
            <planeGeometry args={[r.w, r.d]} />
            <meshStandardMaterial color="#46423e" roughness={1} />
          </mesh>
          {/* sidewalks */}
          {[-1, 1].map((s) => (
            <mesh
              key={s}
              position={
                r.w < r.d
                  ? [r.x + s * (r.w / 2 + 1.1), 0.1, r.z]
                  : [r.x, 0.1, r.z + s * (r.d / 2 + 1.1)]
              }
              receiveShadow
            >
              <boxGeometry args={r.w < r.d ? [2.2, 0.2, r.d] : [r.w, 0.2, 2.2]} />
              <meshStandardMaterial color="#9a907e" roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
      {/* lane dashes */}
      <instancedMesh
        ref={(m) => {
          if (!m) return
          dashes.forEach((d, i) => {
            tmpObj.position.set(d.x, 0.04, d.z)
            tmpObj.rotation.set(-Math.PI / 2, 0, d.vertical ? 0 : Math.PI / 2)
            tmpObj.scale.set(1, 1, 1)
            tmpObj.updateMatrix()
            m.setMatrixAt(i, tmpObj.matrix)
          })
          m.instanceMatrix.needsUpdate = true
        }}
        args={[undefined, undefined, dashes.length]}
        frustumCulled={false}
      >
        <planeGeometry args={[0.35, 3.2]} />
        <meshStandardMaterial color="#d8d2c4" roughness={0.9} />
      </instancedMesh>
    </group>
  )
}

function StreetLamps() {
  const lamps = useMemo(() => {
    const inRiver = (z: number) => z > RIVER_Z_MIN - 2 && z < RIVER_Z_MAX + 2
    const list: [number, number][] = []
    for (let i = -4; i <= 4; i++) {
      const c = i * 40 + 6.5 // sidewalk side of each road
      // midblock positions, halfway between intersections
      for (let m = -140; m <= 180; m += 40) {
        // lamp along a vertical road (x = const, z varies)
        if (!inRiver(m)) list.push([c, m])
        // lamp along a horizontal road (z = const, x varies)
        if (!inRiver(c)) list.push([m, c])
      }
    }
    return list
  }, [])

  return (
    <group>
      <instancedMesh
        ref={(m) => {
          if (!m) return
          lamps.forEach(([x, z], i) => {
            tmpObj.position.set(x, 2.6, z)
            tmpObj.rotation.set(0, 0, 0)
            tmpObj.scale.set(1, 1, 1)
            tmpObj.updateMatrix()
            m.setMatrixAt(i, tmpObj.matrix)
          })
          m.instanceMatrix.needsUpdate = true
        }}
        args={[undefined, undefined, lamps.length]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.12, 0.18, 5.2, 6]} />
        <meshStandardMaterial color="#2f2f33" roughness={0.6} metalness={0.6} />
      </instancedMesh>
      <instancedMesh
        ref={(m) => {
          if (!m) return
          lamps.forEach(([x, z], i) => {
            tmpObj.position.set(x, 5.4, z)
            tmpObj.rotation.set(0, 0, 0)
            tmpObj.scale.set(1, 1, 1)
            tmpObj.updateMatrix()
            m.setMatrixAt(i, tmpObj.matrix)
          })
          m.instanceMatrix.needsUpdate = true
        }}
        args={[undefined, undefined, lamps.length]}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.42, 8, 8]} />
        <meshStandardMaterial color="#ffe9b8" emissive="#ffb74d" emissiveIntensity={1.6} />
      </instancedMesh>
    </group>
  )
}

function Cypresses() {
  const trees = useMemo(() => {
    const rand = seededRand(99)
    const list: { x: number; z: number; s: number }[] = []
    // along the river embankments
    for (let x = -190; x <= 190; x += 14) {
      if (BRIDGE_XS.some((bx) => Math.abs(x - bx) < 10)) continue
      if (rand() < 0.3) continue
      list.push({ x: x + rand() * 4, z: RIVER_Z_MIN - 4, s: 0.8 + rand() * 0.5 })
      list.push({ x: x + rand() * 4, z: RIVER_Z_MAX + 4, s: 0.8 + rand() * 0.5 })
    }
    // piazza accents
    const spots: [number, number][] = [
      [-15, -60],
      [50, -60],
      [60, 20],
      [100, -10],
      [-150, -150],
      [150, 150],
      [-150, 150],
      [150, -150],
    ]
    for (const [x, z] of spots) list.push({ x, z, s: 1 + rand() * 0.4 })
    return list
  }, [])

  return (
    <group>
      <instancedMesh
        ref={(m) => {
          if (!m) return
          trees.forEach((t, i) => {
            tmpObj.position.set(t.x, 0.8 * t.s, t.z)
            tmpObj.rotation.set(0, 0, 0)
            tmpObj.scale.set(t.s, t.s, t.s)
            tmpObj.updateMatrix()
            m.setMatrixAt(i, tmpObj.matrix)
          })
          m.instanceMatrix.needsUpdate = true
        }}
        args={[undefined, undefined, trees.length]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.18, 0.26, 1.6, 6]} />
        <meshStandardMaterial color="#5d4630" roughness={1} />
      </instancedMesh>
      <instancedMesh
        ref={(m) => {
          if (!m) return
          trees.forEach((t, i) => {
            tmpObj.position.set(t.x, 5 * t.s, t.z)
            tmpObj.rotation.set(0, 0, 0)
            tmpObj.scale.set(t.s, t.s, t.s)
            tmpObj.updateMatrix()
            m.setMatrixAt(i, tmpObj.matrix)
          })
          m.instanceMatrix.needsUpdate = true
        }}
        args={[undefined, undefined, trees.length]}
        frustumCulled={false}
        castShadow
      >
        <coneGeometry args={[1.1, 6.8, 7]} />
        <meshStandardMaterial color="#2d4a2b" roughness={1} />
      </instancedMesh>
    </group>
  )
}

export function City() {
  return (
    <group>
      {/* warm stone-toned ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[WORLD_HALF * 2, WORLD_HALF * 2]} />
        <meshStandardMaterial color="#aa9c80" roughness={1} />
      </mesh>
      <Streets />
      <StreetLamps />
      <Cypresses />
      <Arno />
      {BRIDGE_XS.map((x) => (
        <Bridge key={x} x={x} vecchio={x === 0} />
      ))}
      <Buildings />
      <Duomo />
      <Campanile />
      <Baptistery />
      <PalazzoVecchio />
      {/* distant Tuscan hills, hazier and flatter */}
      {[
        [-150, -280, 100],
        [40, -300, 130],
        [200, -270, 90],
        [-60, 290, 120],
        [160, 300, 100],
      ].map(([x, z, r], i) => (
        <mesh key={i} position={[x, -r * 0.78, z]} scale={[1.6, 0.9, 1]}>
          <sphereGeometry args={[r, 20, 14]} />
          <meshStandardMaterial color="#8a9a6e" roughness={1} />
        </mesh>
      ))}
    </group>
  )
}
