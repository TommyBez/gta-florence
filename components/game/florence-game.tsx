'use client'

import { Suspense, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Environment, Sky } from '@react-three/drei'
import { City } from './city'
import { Player } from './player'
import { Pedestrians, Traffic, Police } from './npcs'
import { MissionMarker } from './mission-marker'
import { Hud } from './hud'

function StartScreen({ onStart }: { onStart: () => void }) {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/70">
      <div className="mx-4 max-w-md text-center">
        <p className="text-sm uppercase tracking-[0.4em] text-yellow-400">Grand Tour Auto</p>
        <h1 className="mt-2 text-5xl font-black uppercase italic tracking-tight text-white text-balance">
          Firenze <span className="text-yellow-400">VI</span>
        </h1>
        <p className="mt-4 text-white/80 leading-relaxed text-pretty">
          {"Welcome to Renaissance Florence. Run missions across the Arno, dodge the Polizia, and don't crash into the Duomo."}
        </p>
        <button
          onClick={onStart}
          className="mt-8 rounded-lg bg-yellow-400 px-8 py-3 text-lg font-bold uppercase tracking-wide text-black shadow-lg transition-transform hover:scale-105"
        >
          Start
        </button>
        <div className="mt-4 text-xs text-white/50 space-y-1">
          <p>WASD or arrows to drive · F to enter/exit your car</p>
          <p>Space to drift · Shift to sprint on foot</p>
          <p>Click on pedestrians to punch (on foot)</p>
        </div>
      </div>
    </div>
  )
}

export function FlorenceGame() {
  const [started, setStarted] = useState(false)

  return (
    <div className="relative h-screen w-full bg-[#87a8c9]">
      {!started && <StartScreen onStart={() => setStarted(true)} />}
      <Canvas shadows dpr={[1, 1.5]} camera={{ position: [0, 10, 190], fov: 60 }}>
        <Suspense fallback={null}>
          <Sky sunPosition={[60, 18, -100]} turbidity={8} rayleigh={2.4} mieCoefficient={0.02} />
          <Environment preset="sunset" background={false} />
          <hemisphereLight args={['#ffd9b0', '#5c5648', 0.45]} />
          <directionalLight
            position={[60, 55, -80]}
            intensity={2.2}
            color="#ffd9a8"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-camera-left={-140}
            shadow-camera-right={140}
            shadow-camera-top={140}
            shadow-camera-bottom={-140}
            shadow-camera-far={400}
            shadow-bias={-0.0003}
          />
          <fog attach="fog" args={['#dcb98f', 130, 460]} />
          <City />
          <Player />
          <Pedestrians />
          <Traffic />
          <Police />
          <MissionMarker />
        </Suspense>
      </Canvas>
      {started && <Hud />}
    </div>
  )
}
