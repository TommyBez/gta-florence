'use client'

import { Text } from '@react-three/drei'
import {
  BUILDINGS,
  BRIDGE_XS,
  RIVER_Z_MAX,
  RIVER_Z_MIN,
  WORLD_HALF,
} from '@/lib/city-layout'

function Buildings() {
  return (
    <group>
      {BUILDINGS.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]}>
          <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial color={b.color} roughness={0.9} />
          </mesh>
          {/* terracotta roof */}
          <mesh position={[0, b.h + 1.4, 0]} castShadow>
            <boxGeometry args={[b.w + 1.5, 2.8, b.d + 1.5]} />
            <meshStandardMaterial color="#a8442a" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function Duomo() {
  return (
    <group position={[8, 0, -95]}>
      {/* nave */}
      <mesh position={[-8, 11, 0]} castShadow receiveShadow>
        <boxGeometry args={[34, 22, 18]} />
        <meshStandardMaterial color="#f2ede2" roughness={0.85} />
      </mesh>
      {/* green marble stripes (facade) */}
      <mesh position={[-25.2, 11, 0]}>
        <boxGeometry args={[0.6, 22, 18.2]} />
        <meshStandardMaterial color="#2e6b4f" roughness={0.8} />
      </mesh>
      {/* drum */}
      <mesh position={[14, 16, 0]} castShadow>
        <cylinderGeometry args={[11, 11, 12, 8]} />
        <meshStandardMaterial color="#f2ede2" roughness={0.85} />
      </mesh>
      {/* Brunelleschi's dome */}
      <mesh position={[14, 24, 0]} castShadow>
        <sphereGeometry args={[11, 8, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#b04a2a" roughness={0.7} flatShading />
      </mesh>
      {/* lantern */}
      <mesh position={[14, 36.5, 0]} castShadow>
        <cylinderGeometry args={[1.4, 1.8, 5, 8]} />
        <meshStandardMaterial color="#f2ede2" />
      </mesh>
      <Text
        position={[-8, 26, 0]}
        fontSize={3}
        color="#3b3b3b"
        anchorX="center"
      >
        IL DUOMO
      </Text>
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
      <mesh position={[0, 19, 4.05]}>
        <boxGeometry args={[8.05, 38, 0.1]} />
        <meshStandardMaterial color="#d9cdb4" roughness={0.85} />
      </mesh>
      <mesh position={[0, 39.5, 0]} castShadow>
        <boxGeometry args={[9.5, 3, 9.5]} />
        <meshStandardMaterial color="#2e6b4f" roughness={0.8} />
      </mesh>
    </group>
  )
}

function Baptistery() {
  return (
    <mesh position={[-34, 6, -82]} castShadow>
      <cylinderGeometry args={[6, 6, 12, 8]} />
      <meshStandardMaterial color="#e8e2d2" roughness={0.85} flatShading />
    </mesh>
  )
}

function PalazzoVecchio() {
  return (
    <group position={[80, 0, 5]}>
      <mesh position={[0, 10, 0]} castShadow>
        <boxGeometry args={[16, 20, 24]} />
        <meshStandardMaterial color="#9a8466" roughness={0.95} />
      </mesh>
      {/* crenellated top */}
      <mesh position={[0, 21.2, 0]} castShadow>
        <boxGeometry args={[18, 2.4, 26]} />
        <meshStandardMaterial color="#857055" roughness={0.95} />
      </mesh>
      {/* Arnolfo tower */}
      <mesh position={[0, 30, -6]} castShadow>
        <boxGeometry args={[5, 22, 5]} />
        <meshStandardMaterial color="#9a8466" roughness={0.95} />
      </mesh>
      <mesh position={[0, 42, -6]} castShadow>
        <boxGeometry args={[6.5, 2, 6.5]} />
        <meshStandardMaterial color="#857055" />
      </mesh>
    </group>
  )
}

function Arno() {
  const riverWidth = RIVER_Z_MAX - RIVER_Z_MIN
  const riverCenter = (RIVER_Z_MAX + RIVER_Z_MIN) / 2
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, riverCenter]}>
        <planeGeometry args={[WORLD_HALF * 2, riverWidth]} />
        <meshStandardMaterial color="#4f7d6e" roughness={0.25} metalness={0.1} />
      </mesh>
      {/* embankment walls */}
      <mesh position={[0, 0.4, RIVER_Z_MIN]}>
        <boxGeometry args={[WORLD_HALF * 2, 1.4, 1]} />
        <meshStandardMaterial color="#bba98c" />
      </mesh>
      <mesh position={[0, 0.4, RIVER_Z_MAX]}>
        <boxGeometry args={[WORLD_HALF * 2, 1.4, 1]} />
        <meshStandardMaterial color="#bba98c" />
      </mesh>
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
        <meshStandardMaterial color="#c9b690" roughness={0.9} />
      </mesh>
      {/* arches */}
      {[-riverWidth / 4, riverWidth / 4].map((z, i) => (
        <mesh key={i} position={[0, -0.8, z]}>
          <boxGeometry args={[12, 1.6, 3]} />
          <meshStandardMaterial color="#a8946e" />
        </mesh>
      ))}
      {vecchio && (
        <>
          {/* the famous shops hanging over the edges */}
          {[-4, 4].map((side) =>
            [-14, -4, 6, 16].map((z) => (
              <group key={`${side}-${z}`} position={[side * 1.7, 2.6, z - 1]}>
                <mesh castShadow>
                  <boxGeometry args={[3.4, 4.4, 7]} />
                  <meshStandardMaterial color={side < 0 ? '#d9a066' : '#c97b4a'} roughness={0.9} />
                </mesh>
                <mesh position={[0, 2.6, 0]} castShadow>
                  <boxGeometry args={[4, 1, 7.6]} />
                  <meshStandardMaterial color="#a8442a" />
                </mesh>
              </group>
            )),
          )}
          {/* Vasari corridor on top */}
          <mesh position={[6.8, 5.6, 0]} castShadow>
            <boxGeometry args={[2.4, 2.4, riverWidth + 4]} />
            <meshStandardMaterial color="#e8cfa0" />
          </mesh>
          <Text
            position={[0, 9, 0]}
            rotation={[0, Math.PI / 2, 0]}
            fontSize={2.2}
            color="#3b3b3b"
            anchorX="center"
          >
            PONTE VECCHIO
          </Text>
        </>
      )}
    </group>
  )
}

function Streets() {
  // simple dark asphalt cross-grid over the ground
  const roads: { x: number; z: number; w: number; d: number }[] = []
  for (let i = -4; i <= 4; i++) {
    roads.push({ x: i * 40, z: 0, w: 10, d: WORLD_HALF * 2 })
    roads.push({ x: 0, z: i * 40, w: WORLD_HALF * 2, d: 10 })
  }
  return (
    <group>
      {roads.map((r, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[r.x, 0.02, r.z]} receiveShadow>
          <planeGeometry args={[r.w, r.d]} />
          <meshStandardMaterial color="#5a5550" roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

export function City() {
  return (
    <group>
      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[WORLD_HALF * 2, WORLD_HALF * 2]} />
        <meshStandardMaterial color="#b5a888" roughness={1} />
      </mesh>
      <Streets />
      <Arno />
      {BRIDGE_XS.map((x) => (
        <Bridge key={x} x={x} vecchio={x === 0} />
      ))}
      <Buildings />
      <Duomo />
      <Campanile />
      <Baptistery />
      <PalazzoVecchio />
      {/* distant Tuscan hills */}
      {[
        [-150, -260, 90],
        [40, -280, 120],
        [200, -250, 80],
        [-60, 270, 110],
        [160, 280, 90],
      ].map(([x, z, r], i) => (
        <mesh key={i} position={[x, -r * 0.72, z]}>
          <sphereGeometry args={[r, 16, 12]} />
          <meshStandardMaterial color="#7d8f5e" roughness={1} />
        </mesh>
      ))}
    </group>
  )
}
