import * as THREE from 'three'
import { config } from '../scene.config'

const vertexShader = /* glsl */ `
attribute vec3 aStart;
attribute vec3 aEnd;
attribute vec3 aN1;
attribute vec3 aN2;
attribute vec2 aStyle; // weight class, kind
uniform vec2 uSize;    // drawing buffer, in pixels
uniform float uDpr;
uniform float uWidth[5];
uniform float uTone[5];
uniform float uSilhouette;
uniform float uFarWidth;
uniform float uFarTone;
uniform float uLift;
uniform float uNear;
uniform float uFar;
uniform float uReveal;
uniform vec2 uRevealY;
varying vec3 vP;     // position along and across in pixels, times w
varying vec2 vShape; // half width and length in pixels, times w
varying float vTone;

float hash(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }

void main() {
  vec3 a = (modelViewMatrix * vec4(aStart, 1.0)).xyz;
  vec3 b = (modelViewMatrix * vec4(aEnd, 1.0)).xyz;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vP = vec3(0.0, 0.0, 1.0);
  vShape = vec2(0.0);
  vTone = 0.0;

  float zNear = -0.05;
  if (a.z > zNear && b.z > zNear) return;
  if (a.z > zNear) a = mix(a, b, (a.z - zNear) / (a.z - b.z));
  if (b.z > zNear) b = mix(b, a, (b.z - zNear) / (b.z - a.z));

  vec3 toEye = -0.5 * (a + b);
  float f1 = dot(normalMatrix * aN1, toEye);
  float f2 = dot(normalMatrix * aN2, toEye);
  float kind = aStyle.y;
  bool turns = kind > 0.5 && f1 * f2 < 0.0;
  if (kind > 1.5 && kind < 2.5 && !turns) return;
  if (kind > 0.5 && kind < 1.5 && f1 < 0.0 && f2 < 0.0) return;

  // moving towards the eye keeps the place on screen but wins against the own surface
  a *= 1.0 - uLift / max(length(a), 0.1);
  b *= 1.0 - uLift / max(length(b), 0.1);
  vec4 ca = projectionMatrix * vec4(a, 1.0);
  vec4 cb = projectionMatrix * vec4(b, 1.0);
  vec2 sa = ca.xy / ca.w * uSize * 0.5;
  vec2 sb = cb.xy / cb.w * uSize * 0.5;
  vec2 dir = sb - sa;
  float len = length(dir);
  dir = len > 0.001 ? dir / len : vec2(1.0, 0.0);
  vec2 side = vec2(-dir.y, dir.x);

  bool atB = position.x > 0.5;
  float depth = smoothstep(uNear, uFar, length(atB ? b : a));
  int w = int(aStyle.x + 0.5);
  float width = uWidth[w] * uDpr * mix(1.0, uFarWidth, depth) * (turns ? uSilhouette : 1.0);
  float shown = max(width, 1.0);
  vTone = uTone[w] * mix(1.0, uFarTone, depth) * min(1.0, width) ;

  // lines appear from the bottom up, each at a slightly different moment
  float h = (mix(aStart.y, aEnd.y, position.x) - uRevealY.x) / (uRevealY.y - uRevealY.x);
  vTone *= smoothstep(0.0, 0.12, uReveal * 1.45 - h - 0.3 * hash(aStart + aEnd));

  float hw = shown * 0.5;
  float pad = hw + 1.0;
  float along = atB ? len + pad : -pad;
  float across = position.y * pad;
  vec4 c = atB ? cb : ca;
  vec2 off = dir * (atB ? pad : -pad) + side * across;
  c.xy += off / (uSize * 0.5) * c.w;
  gl_Position = c;
  vP = vec3(along, across, 1.0) * c.w;
  vShape = vec2(hw, len) * c.w;
}
`

const fragmentShader = /* glsl */ `
uniform vec3 uColor;
uniform float uGain;
varying vec3 vP;
varying vec2 vShape;
varying float vTone;
void main() {
  vec2 p = vP.xy / vP.z;
  vec2 s = vShape / vP.z;
  float d = length(vec2(p.x - clamp(p.x, 0.0, s.y), p.y));
  float cover = clamp(s.x + 0.5 - d, 0.0, 1.0);
  float v = min(1.0, vTone * uGain) * cover;
  if (v < 0.004) discard;
  gl_FragColor = vec4(uColor * v, 1.0);
  // tones are chosen as they appear on screen, so the curve is undone here and applied on output
  gl_FragColor.rgb = pow(gl_FragColor.rgb, vec3(2.2));
  #include <colorspace_fragment>
}
`

/** Lines keep the brighter value where they overlap, so joints never show as dots. */
export function makeLineMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: {
      uSize: { value: new THREE.Vector2(1, 1) },
      uDpr: { value: 1 },
      uWidth: { value: [1, 1, 1, 1, 1] },
      uTone: { value: [1, 1, 1, 1, 1] },
      uSilhouette: { value: 1 },
      uFarWidth: { value: 1 },
      uFarTone: { value: 1 },
      uLift: { value: 0 },
      uNear: { value: 1 },
      uFar: { value: 2 },
      uReveal: { value: 1 },
      uRevealY: { value: new THREE.Vector2(0, 1) },
      uColor: { value: new THREE.Color(1, 1, 1) },
      uGain: { value: 1 },
    },
  })
}

export function syncLineMaterial(m: THREE.ShaderMaterial, near: number, far: number, lift: number, f: { size: THREE.Vector2; dpr: number }) {
  const l = config.lines
  const u = m.uniforms
  u.uWidth.value = [l.section, l.contour, l.edge, l.detail, l.hair]
  u.uTone.value = [l.sectionTone, l.contourTone, l.edgeTone, l.detailTone, l.hairTone]
  u.uSilhouette.value = l.silhouette
  u.uFarWidth.value = l.farWidth
  u.uFarTone.value = l.farTone
  u.uLift.value = lift
  u.uSize.value.copy(f.size)
  // small windows get finer lines, or the drawing clogs up
  u.uDpr.value = f.dpr * THREE.MathUtils.clamp(Math.min(f.size.x, f.size.y * 1.3) / f.dpr / 1000, 0.55, 1)
  u.uNear.value = near
  u.uFar.value = far
  // kept in screen values, see the fragment shader
  u.uColor.value.setStyle(l.color, THREE.LinearSRGBColorSpace)
}

/** Plain black that hides what is behind it, pushed back a little so its own lines stay clear. */
export const blackFill = new THREE.MeshBasicMaterial({
  color: 0x000000,
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
})
