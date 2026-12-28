import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

// A glowing crescent moon that stays in the upper-right of the sky on any screen.
// It lives in camera space, so it is always in view while the camera circles the flower.

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1) * 0.28 + noise(p * 4.3) * 0.17; }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float R = 0.34;

    // crescent: the lit disc minus a shadow disc shifted to the upper-left
    float dOuter = R - r;
    vec2 c = vec2(-0.44 * R, 0.2 * R);
    float dInner = length(p - c) - R * 0.96;
    float lit = smoothstep(0.0, 0.012, dOuter) * smoothstep(0.0, 0.014, dInner);
    float disc = smoothstep(0.0, 0.010, dOuter);
    float dark = disc * (1.0 - lit);

    // surface: pale rock, soft maria and fine craters
    vec2 q = p / R * 2.4;
    float tex = fbm(q + 4.0);
    float maria = smoothstep(0.44, 0.7, fbm(q * 1.3 + 9.0));
    vec3 litCol = mix(vec3(0.78, 0.87, 0.98), vec3(1.0, 0.99, 0.96), 0.45 + 0.55 * tex);
    litCol = mix(litCol, vec3(0.46, 0.55, 0.68), maria * 0.55);
    litCol *= 0.72 + 0.28 * smoothstep(0.0, 0.05, dInner);   // darker towards the inner edge

    // blue-white glow that hugs the crescent, slowly breathing
    float d = max(0.0, max(-dOuter, -dInner));
    float near = exp(-d * 9.0);
    float far = exp(-d * 2.6);
    float edge = 1.0 - smoothstep(0.62, 0.97, r);
    float pulse = 0.88 + 0.12 * sin(uTime * 0.7);
    float glow = (near * 0.55 + far * 0.17) * pulse * edge;
    vec3 glowCol = mix(vec3(0.3, 0.58, 1.0), vec3(0.8, 0.92, 1.0), near);

    // small twinkling stars around the moon
    float stars = 0.0;
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      float sc = 22.0 + fi * 22.0;
      vec2 sp = p * sc + fi * 17.3;
      vec2 cell = floor(sp);
      vec2 f = fract(sp) - 0.5;
      vec2 off = (vec2(hash(cell + 1.7), hash(cell + 7.3)) - 0.5) * 0.7;
      float h = hash(cell + 3.1);
      float star = smoothstep(0.085 - fi * 0.02, 0.0, length(f - off)) * step(0.84, h);
      float tw = 0.55 + 0.45 * sin(uTime * (0.8 + h * 1.8) + h * 50.0);
      stars += star * tw * (1.0 - fi * 0.4);
    }
    stars *= (1.0 - smoothstep(0.25, 0.9, r)) * 0.85;

    vec3 col = litCol * lit * 1.25
             + vec3(0.12, 0.16, 0.24) * dark * 0.7
             + glowCol * glow
             + vec3(0.85, 0.92, 1.0) * stars;
    float a = clamp(lit + dark * 0.5 + glow + stars, 0.0, 1.0);
    gl_FragColor = vec4(col / max(a, 0.001), a);
  }
`

export default function Moon() {
  const ref = useRef()
  const { camera, size } = useThree()
  const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1), [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
      }),
    []
  )
  const tmp = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, dt) => {
    const m = ref.current
    if (!m) return
    material.uniforms.uTime.value += Math.min(dt, 0.05)
    const d = 12
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d
    const aspect = camera.aspect || size.width / Math.max(1, size.height)
    const halfW = halfH * aspect
    const isPortrait = aspect < 0.85
    const s = isPortrait ? Math.min(halfW * 0.56, halfH * 0.34) : Math.min(halfW * 0.9, halfH * 0.68)
    const t = state.clock.elapsedTime
    // Guaranteed safe upper-right placement on every aspect ratio (never clipped off the right edge).
    const x = halfW * (isPortrait ? 0.60 : 0.78) + Math.sin(t * 0.13) * 0.015 * halfH
    const y = halfH * (isPortrait ? 0.78 : 0.68) + Math.cos(t * 0.11) * 0.012 * halfH
    camera.updateMatrixWorld()
    tmp.set(x, y, -d).applyQuaternion(camera.quaternion).add(camera.position)
    m.position.copy(tmp)
    m.quaternion.copy(camera.quaternion)
    m.scale.set(s, s, 1)
  })

  return <mesh ref={ref} geometry={geometry} material={material} frustumCulled={false} renderOrder={4} />
}
