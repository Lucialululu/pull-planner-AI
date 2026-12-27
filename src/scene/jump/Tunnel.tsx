import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { jump } from '../../state/stage'
import { cosmosGlsl, cosmosUniforms, syncCosmosMaterial } from '../cosmos/cosmosMaterial'
import { places } from '../place'
import { config } from '../scene.config'

const LENGTH = 170
const STARS = 2000
/** Pieces per line, so that it can bend. */
const PIECES = 14

/** The cosmos dragged past: drawn on the whole window, stretched away from the middle and wound like the lines. */
function makeHaze() {
  return new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    uniforms: { ...cosmosUniforms(), uAspect: { value: 1 }, uTravel: { value: 0 }, uTwist: { value: 0 }, uShow: { value: 0 }, uCore: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.5, 1.0); }',
    fragmentShader: /* glsl */ `
      ${cosmosGlsl}
      uniform float uAspect, uTravel, uTwist, uShow, uCore; varying vec2 vP;
      void main() {
        vec2 p = vP * vec2(uAspect, 1.0);
        float r = length(p), l = log(r + 0.03);
        float a = atan(p.y, p.x) - uTwist * l * 0.55;
        // far along the way, slow across it: long soft rays
        vec2 way = vec2(cos(a), sin(a));
        vec3 c = cosmos(vec3(way * 2.6, l * 0.30 - uTravel * 0.009));
        // split into many fine rays, so no large bright patch is left
        float ray = soft(vec3(way * 15.0, l * 0.5 - uTravel * 0.02));
        c *= smoothstep(0.02, 1.3, r) * (0.12 + 1.5 * pow(smoothstep(0.3, 0.75, ray), 1.6));
        // where the lines come from it is warm
        vec3 core = (uAccent * 0.55 + uBody) * uCore * exp(-r * 4.2);
        float g = 0.5 * (hash12(floor(gl_FragCoord.xy / uGrainSize)) + hash12(floor(gl_FragCoord.xy / uGrainSize) + 91.7));
        gl_FragColor = vec4((c * uShow + core) * uGain * mix(1.0, g * 2.0, uGrain), 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

/** Stars that stretch into lines and wind around the way ahead. Each is a narrow ribbon between where it is and where it was. */
function makeStreaks() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uSize: { value: new THREE.Vector2(1, 1) },
      uDpr: { value: 1 },
      uTravel: { value: 0 },
      uStretch: { value: 0 },
      uTwist: { value: 0 },
      uShow: { value: 0 },
      uAccent: { value: new THREE.Color() },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aStar; // x, y, start, brightness
      attribute float aKind; // 0 a pale line, 1 an ember one, 2 a broad soft ray
      uniform vec2 uSize; uniform float uDpr, uTravel, uStretch, uTwist;
      varying float vTone, vSide, vKind;
      vec4 at(float z) {
        float a = uTwist * z / 34.0, c = cos(a), s = sin(a);
        return projectionMatrix * modelViewMatrix * vec4(mat2(c, s, -s, c) * aStar.xy, z, 1.0);
      }
      void main() {
        float z = -mod(aStar.z - uTravel, ${LENGTH}.0);
        float tail = uStretch * (0.4 + aStar.w) * (aKind > 1.5 ? 1.6 : 1.0);
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        vTone = 0.0; vSide = 0.0; vKind = aKind;
        // the part behind the eye is cut off
        float head = min(z, -0.5), end = z - tail;
        if (end > -0.6) return;
        // finer steps near the eye, where the line covers most of the window
        float t = position.x * position.x, here = mix(head, end, t);
        vec4 c = at(here), d = at(here - max(0.02, 0.01 * -here));
        vec2 sc = c.xy / c.w * uSize * 0.5, sd = d.xy / d.w * uSize * 0.5, dir = sd - sc;
        float len = length(dir);
        dir = len > 0.0001 ? dir / len : vec2(1.0, 0.0);
        float w = (aKind > 1.5 ? 16.0 * aStar.w * min(1.0, 14.0 / -here) + 1.0 : 0.7 + 0.5 * aStar.w) * uDpr;
        vec2 off = vec2(-dir.y, dir.x) * position.y * (w + 1.0) * 0.5;
        // a star that is not moving is still a dot
        off += dir * (position.x < 0.01 ? -0.5 : position.x > 0.99 ? 0.5 : 0.0) * min(w, 2.0 * uDpr);
        c.xy += off / (uSize * 0.5) * c.w;
        gl_Position = c;
        vSide = position.y * (w + 1.0) / w;
        // brightest at the head, fading in from far away and out again right beside the eye
        vTone = (0.35 + 0.65 * aStar.w) * mix(1.0, 0.06, t) * smoothstep(165.0, 40.0, -here) * smoothstep(0.5, 5.0, -here);
        if (aKind > 1.5) vTone *= 0.34;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uShow; uniform vec3 uAccent; varying float vTone, vSide, vKind;
      void main() {
        float edge = vKind > 1.5 ? pow(max(0.0, 1.0 - vSide * vSide), 1.5) : 1.0 - smoothstep(0.6, 1.3, abs(vSide));
        vec3 tint = vKind > 0.5 ? uAccent * 1.15 : vec3(0.95, 0.92, 0.88);
        // at the rim of a thin line the tone can fall a little below zero
        gl_FragColor = vec4(tint * pow(max(0.0, vTone) * uShow, 1.8) * edge, 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

function starShape() {
  const g = new THREE.InstancedBufferGeometry()
  const strip: number[] = [], index: number[] = []
  for (let i = 0; i <= PIECES; i++) {
    strip.push(i / PIECES, -1, 0, i / PIECES, 1, 0)
    if (i) { const k = i * 2; index.push(k - 2, k - 1, k + 1, k - 2, k + 1, k) }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3))
  g.setIndex(index)
  const star = new Float32Array(STARS * 4), kind = new Float32Array(STARS)
  // the same stars every time
  let seed = 7
  const next = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < STARS; i++) {
    const a = next() * Math.PI * 2
    // most run close by, some far out, none straight at the eye
    const r = i % 3 ? 0.35 + next() * 4.4 : 4 + next() * 13
    star.set([Math.cos(a) * r, Math.sin(a) * r, next() * LENGTH, next()], i * 4)
    kind[i] = i % 13 === 0 ? 2 : i % 5 === 0 ? 1 : 0
  }
  g.setAttribute('aStar', new THREE.InstancedBufferAttribute(star, 4))
  g.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 1))
  g.instanceCount = STARS
  return g
}

/** The jump: nothing but light lines and the cosmos rushing past, faster and faster until the control room comes out of them. */
export function Tunnel() {
  const group = useRef<THREE.Group>(null!)
  const { haze, streaks, stars } = useMemo(() => ({ haze: makeHaze(), streaks: makeStreaks(), stars: starShape() }), [])

  useLayoutEffect(() => {
    let travel = 0
    places.set('tunnel', {
      group: group.current,
      prepare(camera, f) {
        const c = config.jump
        const pace = jump.speed * (1 + 0.9 * jump.rush)
        travel += c.speed * pace * f.dt * (jump.out ? -1 : 1)
        camera.fov = jumpFov()
        camera.far = LENGTH + 10
        camera.position.set(0, 0, 0)
        camera.rotation.set(0, 0, 0)
        group.current.rotation.z = travel * 0.0022

        const { smoothstep } = THREE.MathUtils
        const leaving = 1 - smoothstep(jump.open, 0.2, 0.82)
        const h = haze.uniforms
        syncCosmosMaterial(haze, f.dpr)
        h.uAspect.value = f.size.x / f.size.y
        h.uTravel.value = travel
        h.uTwist.value = jump.twist * c.twist
        h.uGain.value = c.haze
        h.uShow.value = smoothstep(jump.speed, 0.15, 1) * (1 - smoothstep(jump.open, 0, 0.6))
        h.uCore.value = jump.rush * 0.9 * (1 - smoothstep(jump.open, 0.1, 0.65))
        const v = streaks.uniforms
        v.uSize.value.copy(f.size)
        v.uDpr.value = f.dpr
        v.uTravel.value = travel
        v.uStretch.value = c.streak * pace
        v.uTwist.value = jump.twist * c.twist
        v.uShow.value = Math.min(1, jump.speed * 3 + jump.leave) * leaving
        v.uAccent.value.set(config.cosmos.accent)
      },
    })
    return () => void places.delete('tunnel')
  }, [haze, streaks])

  return (
    <group ref={group}>
      <mesh material={haze} frustumCulled={false} renderOrder={-1} raycast={() => null}><planeGeometry args={[2, 2]} /></mesh>
      <mesh geometry={stars} material={streaks} frustumCulled={false} raycast={() => null} />
    </group>
  )
}

/** The view widens as speed builds, and once more in the rush at the end. The ship is seen through the same lens while it leaves. */
export const jumpFov = () => {
  const { lerp, smootherstep } = THREE.MathUtils, c = config.jump
  return lerp(lerp(config.ship.fov, c.fov, smootherstep(jump.speed, 0, 1)), c.rush, jump.mode === 'arrive' || jump.mode === 'dissolve' ? 1 : jump.rush)
}
