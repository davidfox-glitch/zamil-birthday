import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import TypographyFlower from './TypographyFlower'
import ReflectiveFloor from './ReflectiveFloor'
import ParticleSystem from './ParticleSystem'
import CameraController from './CameraController'
import Moon from './Moon'
import StarField from './StarField'
import { createGrowthTimeline } from '../animations/growthTimeline'
import { STEM } from '../utils/petalCoordinates'

function Lighting() {
  // lights for the glossy floor; the sentences carry their own pink key / champagne rim in-shader
  return (
    <>
      <ambientLight intensity={1} color="#ffe6ee" />
      <pointLight position={[3, 8, 5]} intensity={40} distance={30} color="#ffb3c8" />
      <spotLight position={[-6, 10, -4]} angle={0.5} penumbra={1} intensity={60} color="#ffe2b8" />
    </>
  )
}

export default function Experience({ atlas, flower, playId, started = true, isMobile, onReveal }) {
  const { size } = useThree()
  const [free, setFree] = useState(false)
  const tlRef = useRef(null)
  const startedRef = useRef(started)
  startedRef.current = started
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 }, uGrow: { value: 0 }, uAssemble: { value: 0 }, uBudScale: { value: 0.16 },
      uBloom: { value: 0 }, uLeaf: { value: 0 }, uLeafOpen: { value: 0 }, uSway: { value: 0 }, uDust: { value: 0 }, uSpin: { value: 0 },
      uB0: { value: STEM.P0 }, uB1: { value: STEM.P1 }, uB2: { value: STEM.P2 }, uB3: { value: STEM.P3 },
      uHeadBase: { value: flower.headBase },
    }),
    [flower]
  )
  const cam = useMemo(() => ({}), [])

  // Keep the reflective floor just as visible when portrait framing pulls the camera back.
  const aspect = size.width / Math.max(1, size.height)
  const fogDensity = aspect < 1 ? Math.max(0.016, 0.03 * Math.min(1, aspect * 1.45)) : 0.03

  useLayoutEffect(() => {
    setFree(false)
    const tl = createGrowthTimeline(uniforms, cam, { onComplete: () => setFree(true), onReveal })
    tlRef.current = tl
    // dev helpers: ?seek=12 jumps into the growth, &pause freezes it there
    const q = new URLSearchParams(window.location.search)
    const seek = Number(q.get('seek'))
    if (seek && playId === 0) {
      tl.seek(seek)
      if (q.has('pause')) tl.pause()
      if (seek >= 25.4) onReveal?.()
    } else if (!startedRef.current) {
      // Hold at t=0 while warming up WebGL behind the intro overlay.
      tl.pause(0)
    }
    return () => {
      tlRef.current = null
      tl.kill()
    }
  }, [uniforms, cam, playId, onReveal])

  useEffect(() => {
    if (started && tlRef.current && tlRef.current.paused() && !new URLSearchParams(window.location.search).has('pause')) {
      tlRef.current.play(0)
    }
  }, [started])

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05)
    uniforms.uTime.value += d
    // slow spin of the flower, starting once the bloom has settled
    if (startedRef.current) uniforms.uSpin.value += d * 0.11 * uniforms.uSway.value
  })

  return (
    <>
      <color attach="background" args={['#070306']} />
      <fogExp2 attach="fog" args={['#070306', fogDensity]} />
      <Lighting />
      <TypographyFlower atlas={atlas} flower={flower} uniforms={uniforms} />
      <ParticleSystem uniforms={uniforms} />
      <StarField uniforms={uniforms} />
      <ReflectiveFloor isMobile={isMobile} />
      {/* Update camera before Moon so Moon never lags behind on slower mobile GPUs */}
      <CameraController cam={cam} uniforms={uniforms} free={free} />
      <Moon />
      <EffectComposer multisampling={isMobile ? 0 : 4}>
        <Bloom mipmapBlur luminanceThreshold={0.86} luminanceSmoothing={0.2} intensity={0.35} radius={0.6} />
        <Vignette eskil={false} offset={0.3} darkness={0.6} />
      </EffectComposer>
    </>
  )
}
