import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { still } from '../../state/input'
import { config } from '../scene.config'
import { artShape } from './artMaterial'
import type { Monitor } from './buildOffice'
// the office shows its own source code
import source from './buildOffice.ts?raw'

const ROW = 40, WIDE = 1024, ROWS = 72

/** The code, written once into one tall picture that all terminals share. */
function write() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDE
  canvas.height = ROWS * ROW
  const c = canvas.getContext('2d')!
  c.font = `600 ${ROW * 0.72}px ui-monospace, Menlo, monospace`
  c.textBaseline = 'middle'
  source.split('\n').filter((l) => l.trim()).slice(0, ROWS).forEach((line, i) => {
    const y = (i + 0.5) * ROW, comment = /^\s*(\/\/|\/\*|\*)/.test(line)
    const [, space, word, more] = /^(\s*)(import|export|const|for|return|if|function)?(.*)$/.exec(line)!
    const one = c.measureText('0').width
    if (word) { c.fillStyle = config.surface.sign; c.fillText(word, space.length * one, y) }
    c.fillStyle = comment ? '#7d716a' : '#d9d3cb'
    c.fillText(more, (space.length + (word?.length ?? 0)) * one, y)
  })
  const map = new THREE.CanvasTexture(canvas)
  map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 8
  return map
}

/** One screen: code that moves on a row at a time, curves that wander by, or dark glass when it is switched off. */
function Terminal({ slot, seed, map, level }: { slot: Monitor; seed: number; map: THREE.Texture; level: { value: number } }) {
  const off = slot.shows === 'off', graph = slot.shows === 'graph'
  const { shape, material } = useMemo(() => {
    const shape = artShape(slot)
    // from the left edge in pixels of the picture, and downwards from the top in rows
    const p = shape.getAttribute('position'), uv = shape.getAttribute('uv')
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / slot.w + 0.5, 1 - p.getY(i) / slot.h)
    const material = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map }, uRow: { value: seed * 11 }, uOff: { value: off ? 1 : 0 }, uGraph: { value: graph ? 1 : 0 }, uInk: { value: new THREE.Color().setStyle(config.surface.sign, THREE.LinearSRGBColorSpace) }, uLevel: level, uSeen: { value: ((WIDE * slot.h) / slot.w / ROW) } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          p.xyz *= 1.0 - 0.14 / max(length(p.xyz), 0.1);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform float uRow, uOff, uGraph, uLevel, uSeen; uniform vec3 uInk; varying vec2 vUv;
        float curve(float x, float k) { return 0.5 + k * (0.16 * sin(x * 7.0 + k * 3.0) + 0.1 * sin(x * 17.0 + 1.3) + 0.05 * sin(x * 31.0 + k)); }
        void main() {
          // dark glass, with the light of the room lying across one corner
          float sheen = smoothstep(0.55, 0.0, abs(vUv.x + vUv.y * 0.55 - 0.42)) * (1.0 - vUv.y);
          vec3 c = vec3(0.030, 0.024, 0.022) + vec3(0.075, 0.062, 0.056) * sheen * uOff;
          if (uGraph > 0.5) {
            // drawn in cells, like an old measuring device
            vec2 n = vec2(56.0, 34.0), q = (floor(vUv * n) + 0.5) / n, grid = step(vec2(0.86), fract(vUv * vec2(7.0, 4.25)));
            float x = q.x + floor(uRow * 6.0) / 56.0, high = 1.0 - q.y, a = curve(x, 1.0), b = curve(x * 0.7, -0.6) - 0.14;
            c += vec3(0.16, 0.13, 0.12) * max(grid.x, grid.y);
            c = mix(c, vec3(0.31, 0.49, 0.47), step(high, b) * 0.55);
            c = mix(c, uInk, step(abs(high - a), 0.03));
            c *= step(0.07, vUv.x) * step(vUv.x, 0.93) * step(0.1, vUv.y) * step(vUv.y, 0.9) * 0.75 + 0.25;
          } else if (uOff < 0.5) {
            vec2 at = (vUv - 0.5) * 1.1 + 0.5 + vec2(-0.03, 0.0);
            vec4 t = texture2D(uMap, vec2(at.x, 1.0 - (floor(uRow) + at.y * uSeen) / ${ROWS}.0));
            c += pow(t.rgb, vec3(1.0 / 2.2)) * t.a * 0.86 * step(0.0, at.x);
          }
          gl_FragColor = vec4(pow(c * uLevel, vec3(2.2)), 1.0);
          #include <colorspace_fragment>
        }`,
    })
    return { shape, material }
  }, [slot, seed, map, level, off])
  useFrame((_, dt) => { if (!off && !still.matches) material.uniforms.uRow.value = (material.uniforms.uRow.value + Math.min(dt, 0.05) * (0.7 + (seed % 3) * 0.35)) % ROWS })
  return <mesh geometry={shape} material={material} position={[slot.x, slot.y, slot.z]} rotation={[0, slot.turn, slot.roll ?? 0]} raycast={() => null} />
}

export function Terminals({ slots, level }: { slots: Monitor[]; level: { value: number } }) {
  const map = useMemo(write, [])
  return <>{slots.map((s, i) => <Terminal key={i} slot={s} seed={i} map={map} level={level} />)}</>
}
