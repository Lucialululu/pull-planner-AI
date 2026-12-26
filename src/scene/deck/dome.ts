import * as THREE from 'three'
import type { Sketch } from '../lines/Sketch'
import { grown, type Flat } from './parts'

/** The part of a polygon where n·p <= c. */
function clip(p: Flat, nx: number, ny: number, c: number): Flat {
  const out: Flat = []
  p.forEach(([ax, ay], i) => {
    const [bx, by] = p[(i + 1) % p.length], a = ax * nx + ay * ny - c, b = bx * nx + by * ny - c
    if (a <= 0) out.push([ax, ay])
    if (a < 0 !== b < 0 && a !== b) { const t = a / (a - b); out.push([ax + (bx - ax) * t, ay + (by - ay) * t]) }
  })
  return out
}
const middle = (p: Flat) => {
  let area = 0, x = 0, y = 0
  p.forEach(([ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length], k = ax * by - bx * ay; area += k; x += (ax + bx) * k; y += (ay + by) * k })
  return { area: Math.abs(area / 2), at: [x / (3 * area), y / (3 * area)] as [number, number] }
}

/** Divides the unit disc into `n` cells of about one size, like soap bubbles pressed together. Points run clockwise. */
function cells(n: number): Flat[] {
  const disc: Flat = Array.from({ length: 96 }, (_, i) => { const a = (i / 96) * Math.PI * 2; return [Math.cos(a), -Math.sin(a)] })
  let seeds: Flat = Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + 0.5) / n), a = i * 2.39996 + 0.5 * Math.sin(i * 7.3); return [r * Math.cos(a), r * Math.sin(a)] })
  let list: Flat[] = []
  for (let k = 0; k < 5; k++) {
    list = seeds.map(([x, y], i) => seeds.reduce((p, [u, v], j) => (i === j ? p : clip(p, u - x, v - y, (u * u + v * v - x * x - y * y) / 2)), disc))
    seeds = list.map((p) => middle(p).at)
  }
  return list
}

/**
 * A glass dome on a frame of irregular cells. `edge(a)` is the outline it stands on, seen from above:
 * its distance from the middle at angle a. The frame hides what is behind it and throws the shadows.
 */
export function dome(s: Sketch, edge: (a: number) => number, rise: number, n: number, bar: number, coarse = false) {
  // the frame begins a little above the foot
  const foot = 0.95
  const on = ([x, y]: [number, number], out = 1) => {
    const t = Math.min(1 / foot, Math.hypot(x, y)) * foot * (Math.PI / 2), a = Math.atan2(y, x), r = edge(a) * Math.sin(t) * out
    return new THREE.Vector3(Math.cos(a) * r, Math.cos(t) * rise * out, Math.sin(a) * r)
  }
  for (const cell of cells(n)) {
    const hole = grown(cell, -bar)
    const outer: Flat = [], inner: Flat = []
    const mix = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    cell.forEach((p, i) => {
      const j = (i + 1) % cell.length, h = (i + cell.length - 1) % cell.length
      const long = Math.hypot(hole[j][0] - hole[i][0], hole[j][1] - hole[i][1]), before = Math.hypot(hole[h][0] - hole[i][0], hole[h][1] - hole[i][1])
      // the corners of an opening are rounded
      const round = 0.07, f = Math.min(0.45, round / long), g = Math.min(0.45, round / before)
      const steps = coarse ? 1 : 4
      for (let k = 0; k <= steps; k++) {
        const t = k / steps, a = mix(hole[i], hole[h], g * (1 - t)), b = mix(hole[i], hole[j], f * t)
        inner.push(mix(a, b, t))
        outer.push(t < 0.5 ? mix(p, cell[h], g * (1 - 2 * t)) : mix(p, cell[j], f * (2 * t - 1)))
      }
      const parts = Math.max(1, Math.round((long * (1 - 2 * f)) / (coarse ? 0.3 : 0.06)))
      for (let k = 1; k < parts; k++) { const t = f + ((1 - 2 * f) * k) / parts; inner.push(mix(hole[i], hole[j], t)); outer.push(mix(p, cell[j], t)) }
    })
    const g = new THREE.BufferGeometry(), v: number[] = []
    const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => { for (const q of [a, b, c, a, c, d]) v.push(q.x, q.y, q.z) }
    inner.forEach((_, i) => {
      const j = (i + 1) % inner.length
      quad(on(outer[i]), on(outer[j]), on(inner[j]), on(inner[i]))
      // the depth of the bar, seen at a slant
      quad(on(inner[i]), on(inner[j]), on(inner[j], 1.03), on(inner[i], 1.03))
    })
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    s.solid(g, { silent: true, open: true })
    s.line(inner.map((p) => on(p, 0.998)), 'edge', true)
  }
  s.sheet((u, v) => { const a = u * Math.PI * 2, r = 1 + v * (1 / foot - 1); return on([Math.cos(a) * r, Math.sin(a) * r]) }, 96, 2, { silent: true })
  s.sheet((u, v) => { const a = u * Math.PI * 2; return on([Math.cos(a) * v, Math.sin(a) * v], 1.035) }, 96, 24, 'glass')
}
