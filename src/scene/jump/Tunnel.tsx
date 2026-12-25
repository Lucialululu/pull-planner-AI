import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { jump } from '../../state/stage'
import { cosmosGlsl, cosmosUniforms, syncCosmosMaterial } from '../cosmos/cosmosMaterial'
import { places } from '../place'
import { config } from '../scene.config'

const LENGTH = 150
const STARS = 520

/** Bends everything in the tunnel the same way: nothing near the eye, more the further away it is. */
const bendGlsl = /* glsl */ `
uniform vec2 uBend;
vec3 bend(vec3 p) { float k = p.z / 60.0; return vec3(p.xy + uBend * k * k, p.z); }
`

/** The inside of an eight-sided tube, the shape of the hatches. The rings are drawn by the shader. */
function makeWalls() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      ...cosmosUniforms(),
      uBend: { value: new THREE.Vector2() },
      uTravel: { value: 0 },
      uSpeed: { value: 0 },
      uWalls: { value: 0 },
      uRings: { value: 5 },
      uRingTone: { value: 1 },
      uDpr: { value: 1 },
    },
    vertexShader: /* glsl */ `
      ${bendGlsl}
      varying vec3 vP; varying float vCorner;
      attribute float aCorner;
      void main() {
        vP = position; vCorner = aCorner;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(bend(position), 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${cosmosGlsl}
      uniform float uTravel, uSpeed, uWalls, uRings, uRingTone, uDpr;
      varying vec3 vP; varying float vCorner;
      void main() {
        float depth = -vP.z;
        float along = depth + uTravel;
        // the walls form from far away towards us, and the far end stays dark
        float seen = smoothstep(0.0, 0.35, uWalls * 1.35 - 1.0 + depth / ${LENGTH}.0) * exp(-depth / 46.0) * smoothstep(${LENGTH}.0, 90.0, depth);
        // rings: a thin line, softened along the way it moves, so they glide past and never flicker
        float r = along / uRings;
        float px = fwidth(depth);
        float half_ = max(px * uDpr * 0.55, uSpeed * 0.28);
        float d = abs(fract(r + 0.5) - 0.5) * uRings;
        float ring = (1.0 - smoothstep(half_, half_ + px * 1.2, d)) * min(1.0, px * uDpr * 0.75 / half_ + 0.05);
        ring *= smoothstep(0.7, 0.2, px / uRings);
        // the eight edges
        float e = abs(fract(vCorner + 0.5) - 0.5);
        float edge = 1.0 - smoothstep(0.35, 1.35, e / max(fwidth(vCorner), 1e-5) / uDpr * 1.6);
        vec3 c = cosmos(vec3(vP.xy * 0.42, along * 0.075));
        float g = 0.5 * (hash12(floor(gl_FragCoord.xy / uGrainSize)) + hash12(floor(gl_FragCoord.xy / uGrainSize) + 91.7));
        c *= uGain * mix(1.0, g * 2.0, uGrain);
        float line = max(ring * uRingTone, edge * 0.3);
        vec3 white = vec3(0.90, 0.88, 0.84) * pow(line, 2.2);
        // near the eye the walls thin out, so the edges of the picture stay calm
        float near = smoothstep(1.0, 9.0, depth);
        gl_FragColor = vec4((c * near + white * (0.25 + 0.75 * near)) * seen, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

function wallShape(radius: number) {
  const steps = 90
  const pos: number[] = [], corner: number[] = []
  const at = (j: number, i: number) => {
    const a = ((j + 0.5) / 8) * Math.PI * 2
    // more steps near the eye, where the bend shows most on screen
    return [Math.cos(a) * radius, Math.sin(a) * radius, -LENGTH * Math.pow(i / steps, 1.5) + 0.5]
  }
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < 8; j++) {
      for (const [dj, di] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        pos.push(...at(j + dj, i + di))
        corner.push(j + dj)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute(corner, 1))
  return g
}

/** Stars that stretch into lines. Each is one quad between where it is and where it was. */
function makeStreaks() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uBend: { value: new THREE.Vector2() },
      uSize: { value: new THREE.Vector2(1, 1) },
      uDpr: { value: 1 },
      uTravel: { value: 0 },
      uStretch: { value: 0 },
      uShow: { value: 0 },
    },
    vertexShader: /* glsl */ `
      ${bendGlsl}
      attribute vec4 aStar; // x, y, start, brightness
      uniform vec2 uSize; uniform float uDpr, uTravel, uStretch;
      varying float vTone; varying float vSide;
      void main() {
        float z = -mod(aStar.z - uTravel, ${LENGTH}.0);
        vec3 a = vec3(aStar.xy, z);
        vec3 b = vec3(aStar.xy, z - uStretch * (0.5 + aStar.w));
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        vTone = 0.0; vSide = 0.0;
        if (a.z > -0.6) a.z = -0.6;
        if (b.z > -0.7) return;
        vec4 ca = projectionMatrix * modelViewMatrix * vec4(bend(a), 1.0);
        vec4 cb = projectionMatrix * modelViewMatrix * vec4(bend(b), 1.0);
        vec2 sa = ca.xy / ca.w * uSize * 0.5, sb = cb.xy / cb.w * uSize * 0.5;
        vec2 dir = sb - sa; float len = length(dir);
        dir = len > 0.01 ? dir / len : vec2(1.0, 0.0);
        float w = (0.6 + 0.5 * aStar.w) * uDpr;
        bool far = position.x > 0.5;
        vec4 c = far ? cb : ca;
        vec2 off = vec2(-dir.y, dir.x) * position.y * (w + 1.0) * 0.5 + dir * (far ? w : -w) * 0.5;
        c.xy += off / (uSize * 0.5) * c.w;
        gl_Position = c;
        vSide = position.y * (w + 1.0) * 0.5 / (w * 0.5);
        // brighter at the head, fading in from far away and out again right beside the eye
        vTone = (0.35 + 0.65 * aStar.w) * (far ? 0.12 : 1.0) * smoothstep(75.0, 22.0, -z) * smoothstep(0.6, 6.0, -z);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uShow; varying float vTone; varying float vSide;
      void main() {
        float v = vTone * uShow * (1.0 - smoothstep(0.6, 1.3, abs(vSide)));
        gl_FragColor = vec4(vec3(0.95, 0.92, 0.88) * pow(v, 2.2), 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

function starShape() {
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3))
  g.setIndex([0, 1, 2, 0, 2, 3])
  const star = new Float32Array(STARS * 4)
  // the same stars every time
  let seed = 7
  const next = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < STARS; i++) {
    const a = next() * Math.PI * 2
    // most run inside the tube, some outside it, none straight at the eye
    const r = i % 4 ? 0.7 + next() * 2.2 : 3.4 + next() * 9
    star.set([Math.cos(a) * r, Math.sin(a) * r, next() * LENGTH, next()], i * 4)
  }
  g.setAttribute('aStar', new THREE.InstancedBufferAttribute(star, 4))
  g.instanceCount = STARS
  return g
}

/** The jump: one tube and one batch of stars. */
export function Tunnel() {
  const group = useRef<THREE.Group>(null!)
  const { walls, streaks, shape, stars } = useMemo(() => ({ walls: makeWalls(), streaks: makeStreaks(), shape: wallShape(config.jump.radius), stars: starShape() }), [])

  useLayoutEffect(() => {
    let travel = 0
    places.set('tunnel', {
      group: group.current,
      prepare(camera, f) {
        const c = config.jump
        const speed = c.speed * jump.speed
        travel += speed * f.dt
        camera.fov = jumpFov()
        camera.far = LENGTH + 10
        camera.position.set(0, 0, 0)
        camera.rotation.set(0, 0, 0)
        group.current.rotation.z = travel * 0.0016

        const bend = c.bend * jump.bend
        const u = walls.uniforms
        syncCosmosMaterial(walls, f.dpr)
        u.uTime.value = f.time * 0.05
        u.uGain.value = c.glow
        u.uDpr.value = f.dpr
        u.uTravel.value = travel
        u.uSpeed.value = speed / 60
        u.uWalls.value = jump.walls
        u.uRings.value = c.rings
        u.uRingTone.value = c.ringTone
        u.uBend.value.set(Math.sin(f.time * 1.1) * bend, Math.cos(f.time * 0.8) * bend * 0.6)
        const v = streaks.uniforms
        v.uBend.value.copy(u.uBend.value)
        v.uSize.value.copy(f.size)
        v.uDpr.value = f.dpr
        v.uTravel.value = travel
        v.uStretch.value = c.streak * jump.speed
        v.uShow.value = Math.min(1, jump.speed * 3 + jump.leave) * (1 - jump.open * jump.open)
      },
    })
    return () => void places.delete('tunnel')
  }, [walls, streaks])

  return (
    <group ref={group}>
      <mesh geometry={shape} material={walls} frustumCulled={false} raycast={() => null} />
      <mesh geometry={stars} material={streaks} frustumCulled={false} raycast={() => null} />
    </group>
  )
}

/** The view widens as speed builds. The ship is seen through the same lens while it leaves. */
export const jumpFov = () => THREE.MathUtils.lerp(config.ship.fov, config.jump.fov, THREE.MathUtils.smootherstep(jump.speed, 0, 1))
/** How large the far end of the tunnel is by now: the half height of the opening, on a screen from -1 to 1. */
export function jumpHole() {
  const distance = LENGTH * 0.62 * Math.pow(1 - jump.open, 2.4) + 0.4
  return config.jump.radius / (distance * Math.tan(THREE.MathUtils.degToRad(jumpFov() / 2)))
}
