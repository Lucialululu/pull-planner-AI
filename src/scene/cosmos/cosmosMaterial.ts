import * as THREE from 'three'
import { config } from '../scene.config'

/**
 * The soft, grainy gradient. Three uses:
 *  sky    full screen behind the ship, gathered around its middle
 *  glass  seen through a window: follows the view direction, so it feels far away
 *  glow   on small windows, engines and floors: follows the object itself
 */
export type CosmosMode = 'sky' | 'glass' | 'glow'

const vertexShader = /* glsl */ `
varying vec3 vWorld;
varying vec3 vLocal;
varying vec2 vScreen;
varying float vFacing;
uniform vec2 uSnap; // half the size of the small picture of a low-poly room, or 0
void main() {
  vLocal = position;
  vFacing = 1.0;
  #ifdef SKY
    gl_Position = vec4(position.xy, 0.99999, 1.0);
    vScreen = position.xy;
    vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
    vWorld = cameraPosition + (inverse(viewMatrix) * vec4(normalize(v.xyz / v.w), 0.0)).xyz;
  #else
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    #ifdef GLOW
      vFacing = dot(normalize(normalMatrix * normal), normalize(-(viewMatrix * w).xyz));
    #endif
    vec4 eye = viewMatrix * w;
    // corners settle on pixels there; it stands a little clear of the wall behind it, which moves as well
    if (uSnap.x > 0.0) eye.xyz *= 1.0 - 0.25 / max(length(eye.xyz), 1.0);
    gl_Position = projectionMatrix * eye;
    if (uSnap.x > 0.0 && gl_Position.w > 0.5) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uSnap + 0.5) / uSnap * gl_Position.w;
    vScreen = gl_Position.xy / gl_Position.w;
  #endif
}
`

/** The colours and the soft noise, shared with the tunnel. */
export const cosmosGlsl = /* glsl */ `
uniform vec3 uDeep, uBody, uCool, uAccent;
uniform float uTime, uGain, uScale, uWarp, uContrast, uAccentAmount, uGrain, uGrainSize, uStars;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float hash12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float soft(vec3 p) { return noise(p) * 0.62 + noise(p * 2.1 + 7.3) * 0.27 + noise(p * 4.3 + 3.1) * 0.11; }

vec3 cosmos(vec3 p) {
  vec3 q = p * uScale + vec3(3.7, 1.3, uTime);
  float w = soft(q * 0.8 + 11.0);
  float a = soft(q + uWarp * vec3(w, -w, w * 0.6) * 2.0);
  float b = soft(q * 0.9 + vec3(21.0, 5.0, -uTime) + uWarp * a * 1.6);
  a = pow(smoothstep(0.22, 0.78, a), uContrast);
  b = pow(smoothstep(0.28, 0.8, b), uContrast);
  // mostly dark: the body colour carries it, the cool one drifts through, the accent only at the brightest edge
  vec3 c = uDeep * (0.3 + 0.9 * max(a, b));
  c += uBody * a * (1.0 - 0.45 * b);
  c += uCool * b * b * 0.75;
  c = mix(c, uAccent, uAccentAmount * smoothstep(0.42, 0.95, a) * smoothstep(0.55, 0.05, b));
  return c;
}
`

const fragmentShader = /* glsl */ `
${cosmosGlsl}
uniform float uAspect, uHaze;
uniform vec2 uCenter, uShake;
uniform vec3 uFade; // glow only: centre height or radius fade, see below
varying vec3 vWorld;
varying vec3 vLocal;
varying vec2 vScreen;
varying float vFacing;

float stars(vec3 d) {
  float s = 0.0;
  for (int i = 0; i < 2; i++) {
    float k = i == 0 ? 46.0 : 92.0;
    vec3 p = d * k;
    vec3 c = floor(p);
    float r = hash13(c + 5.0);
    if (r > 0.965) {
      vec3 o = vec3(hash13(c + 1.0), hash13(c + 2.0), hash13(c + 3.0)) * 0.6 + 0.2;
      float dist = length(d - normalize(c + o));
      float px = length(fwidth(d)) * 0.5;
      s += (1.0 - smoothstep(px * 0.5, px * (i == 0 ? 1.9 : 1.3), dist)) * (0.35 + 0.65 * fract(r * 777.0));
    }
  }
  return s;
}

void main() {
  vec2 cell = floor(gl_FragCoord.xy / uGrainSize);
  float g = 0.5 * (hash12(cell) + hash12(cell + 91.7));
  float amount = uGain;
  vec3 light = vec3(0.0);
  #if defined(SKY) || defined(GLASS)
    vec3 d = normalize(vWorld - cameraPosition);
    vec3 c = cosmos(d * 2.2);
    light = vec3(stars(normalize(d + vec3(uShake, 0.0))) * uStars);
  #else
    vec3 c;
    if (uFade.z < -0.5) {
      // markings and lamps: always warm, and the same on both sides of the ship
      vec3 q = vec3(abs(vLocal.x), vLocal.y, vLocal.z) * uFade.x;
      c = mix(uBody * 1.25, uAccent, smoothstep(0.3, 0.72, soft(q + vec3(5.2, 1.7, uTime * 2.0))));
    } else if (uFade.z > 2.5) c = mix(uBody, uAccent, 0.35);
    else c = cosmos(vLocal * uFade.x);
  #endif
  #ifdef SKY
    vec2 s = (vScreen - uCenter) * vec2(uAspect, 1.0);
    // a slanted bank of colour, uneven at its edges
    s = mat2(0.86, -0.5, 0.5, 0.86) * s;
    float edge = soft(vec3(s * 1.6, uTime * 2.0)) - 0.5;
    float r = length(s * vec2(0.78, 1.25)) + edge * 0.5;
    amount *= uHaze * pow(1.0 - smoothstep(0.0, 1.0, r / (uFade.y * 2.3)), 1.9);
  #endif
  #ifdef GLOW
    // y is the length of the fade and z what it follows: -1 marking, 0 none, 1 radius, 2 height downwards, 3 the same for the beam of a lamp
    if (uFade.z > 1.5) amount *= pow(clamp(1.0 + vLocal.y / uFade.y, 0.0, 1.0), 2.2) * pow(abs(vFacing), 2.5);
    else if (uFade.z > 0.5) amount *= pow(clamp(1.0 - length(vLocal.xz - vec2(0.0, -uFade.y * 0.55)) / uFade.y, 0.0, 1.0), 1.5);
  #endif
  c *= amount * mix(1.0, g * 2.0, uGrain);
  gl_FragColor = vec4(c + light, 1.0);
  #include <colorspace_fragment>
}
`

export const cosmosUniforms = () => ({
  uDeep: { value: new THREE.Color() },
  uBody: { value: new THREE.Color() },
  uCool: { value: new THREE.Color() },
  uAccent: { value: new THREE.Color() },
  uTime: { value: 0 },
  uGain: { value: 1 },
  uScale: { value: 1 },
  uWarp: { value: 1 },
  uContrast: { value: 1 },
  uAccentAmount: { value: 0 },
  uGrain: { value: 0 },
  uGrainSize: { value: 1 },
  uStars: { value: 0 },
})

export function makeCosmosMaterial(mode: CosmosMode, fade: [number, number, number] = [0.5, 1, 0]) {
  const glow = mode === 'glow' && fade[2] > 0
  return new THREE.ShaderMaterial({
    defines: { [mode.toUpperCase()]: '' },
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
    depthWrite: mode !== 'sky' && !glow,
    depthTest: mode !== 'sky',
    transparent: glow,
    blending: glow ? THREE.AdditiveBlending : THREE.NoBlending,
    uniforms: {
      ...cosmosUniforms(),
      uShake: { value: new THREE.Vector2() },
      uSnap: { value: new THREE.Vector2() },
      uAspect: { value: 1 },
      uCenter: { value: new THREE.Vector2() },
      uHaze: { value: 1 },
      uFade: { value: new THREE.Vector3(...fade) },
    },
  })
}

export function syncCosmosMaterial(m: THREE.ShaderMaterial, dpr: number) {
  const c = config.cosmos
  const u = m.uniforms
  u.uDeep.value.set(c.deep)
  u.uBody.value.set(c.body)
  u.uCool.value.set(c.cool)
  u.uAccent.value.set(c.accent)
  u.uScale.value = c.scale
  u.uWarp.value = c.warp
  u.uContrast.value = c.contrast
  u.uAccentAmount.value = c.accentAmount
  u.uGrain.value = c.grain
  u.uGrainSize.value = Math.max(1, Math.round(c.grainSize * dpr))
  u.uStars.value = c.stars
}
