import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { STEM } from '../utils/petalCoordinates'

const DEG = Math.PI / 180

/**
 * Scripted cinematography while the flower grows (values tweened by the master timeline),
 * then hands over to mouse/touch orbit + zoom with a slow auto-orbit.
 */
export default function CameraController({ cam, uniforms, free }) {
  const { camera, size } = useThree()
  const controls = useRef()
  const target = useRef(new THREE.Vector3(0, 1, 0))
  const curve = useMemo(() => new THREE.CubicBezierCurve3(STEM.P0, STEM.P1, STEM.P2, STEM.P3), [])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const fixed = useMemo(() => new THREE.Vector3(), [])

  const view = useMemo(() => new URLSearchParams(window.location.search).get('view')?.split(',').map(Number), [])
  const aspect = size.width / Math.max(1, size.height)
  const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  const revealMinR = (3.5 * 1.38) / (halfTan * Math.max(0.25, aspect))
  const maxDist = Math.max(34, revealMinR * 1.45)

  useFrame(() => {
    if (free) return
    if (view) Object.assign(cam, { radius: view[0], az: view[1], el: view[2], ty: view[3], follow: 0 })
    // follow the bud as the stem lifts it; keep the full bloom cleanly inside both portrait & wide screens
    curve.getPoint(uniforms.uGrow.value, tmp)
    tmp.y += 0.3 + 0.5 * uniforms.uBudScale.value
    const portrait = THREE.MathUtils.clamp((1 - aspect) / 0.55, 0, 1)
    // nudge portrait slightly down so the petals stay clear of the upper-right moon
    const tyOffset = portrait * (1 - cam.follow) * 0.75
    fixed.set(0, cam.ty + tyOffset, 0)
    target.current.copy(fixed).lerp(tmp, cam.follow)
    const neededW = (0.9 + 2.6 * uniforms.uBloom.value) * Math.max(0.45, uniforms.uBudScale.value)
    const rForWidth = (neededW * 1.38) / (halfTan * Math.max(0.25, aspect))
    // ensure wide/short laptop screens never crop the top of the bloom during the reveal
    const rForTop = ((9.3 - target.current.y) / halfTan) * (1 - cam.follow)
    const r = view ? cam.radius : Math.max(cam.radius, rForWidth, rForTop)
    const az = cam.az * DEG, el = cam.el * DEG
    camera.position.set(
      target.current.x + r * Math.cos(el) * Math.sin(az),
      Math.max(0.25, target.current.y + r * Math.sin(el)),
      target.current.z + r * Math.cos(el) * Math.cos(az)
    )
    camera.lookAt(target.current)
    camera.updateMatrixWorld()
  })

  useEffect(() => {
    if (free && controls.current) {
      controls.current.target.copy(target.current)
      controls.current.update()
    }
  }, [free])

  return (
    <OrbitControls
      ref={controls}
      enabled={free}
      enableDamping
      dampingFactor={0.06}
      autoRotate={free}
      autoRotateSpeed={0.35}
      minDistance={2.5}
      maxDistance={maxDist}
      maxPolarAngle={Math.PI / 2 - 0.04}
      enablePan={false}
    />
  )
}
