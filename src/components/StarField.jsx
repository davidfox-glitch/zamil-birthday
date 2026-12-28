import { useMemo } from 'react'
import * as THREE from 'three'

// A quiet dome of small twinkling stars behind the flower, like a clear night sky.
export default function StarField({ uniforms, radius = 110 }) {
  const [geometry, material] = useMemo(() => {
    const g = new THREE.SphereGeometry(radius, 32, 16)
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float layer(vec2 uv, float sc, float thr, float t) {
          vec2 sp = uv * sc;
          vec2 cell = floor(sp), f = fract(sp) - 0.5;
          float h = hash(cell);
          vec2 off = (vec2(hash(cell + 3.7), hash(cell + 9.1)) - 0.5) * 0.7;
          float star = smoothstep(0.09, 0.0, length(f - off)) * step(thr, h);
          float tw = 0.55 + 0.45 * sin(t * (0.7 + h * 1.9) + h * 55.0);
          return star * tw * (0.35 + 0.65 * hash(cell + 5.3));
        }
        void main() {
          vec3 d = normalize(vDir);
          vec2 uv = vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0))) / 3.14159265;
          float s = layer(uv, 62.0, 0.85, uTime) + layer(uv + 3.1, 118.0, 0.88, uTime) * 0.6;
          s *= smoothstep(-0.02, 0.18, d.y);          // only above the horizon
          gl_FragColor = vec4(vec3(0.82, 0.9, 1.0) * s * 0.9, 1.0);
        }`,
    })
    return [g, m]
  }, [uniforms, radius])
  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={-1} />
}
