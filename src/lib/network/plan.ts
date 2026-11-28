/**
 * Routes through a region: from place to place along the roads, the short
 * way, never against a one-way street.
 *
 * Pure.
 */

import { metres } from './graph.ts'
import type { Place, Region, TrackPoint } from './region.ts'
import type { LatLon } from '../course/geo.ts'

export class PlanError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PlanError'
  }
}

/** Case and accents ignored: "soller" finds Sóller, "coll de soller" finds Coll de Sóller. */
export function normaliseName(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/** A place by name, or a "lat,lon" pair. Exact names beat names that merely start the same way. */
export function findStop(region: Region, query: string): LatLon & { label: string } {
  const pair = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(query)
  if (pair) return { lat: Number(pair[1]), lon: Number(pair[2]), label: query.trim() }

  const wanted = normaliseName(query)
  const exact = region.places.filter((p) => normaliseName(p.name) === wanted)
  const start = exact.length > 0 ? exact : region.places.filter((p) => normaliseName(p.name).startsWith(wanted))
  // A town beats a hamlet of the same name.
  const order = ['town', 'village', 'suburb', 'pass', 'hamlet']
  const found = [...start].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
  if (found.length === 0) throw new PlanError(`No place called "${query}" in ${region.name}.`)
  const best = found[0]!
  const rivals = found.filter((p) => p.kind === best.kind && normaliseName(p.name) !== normaliseName(best.name))
  if (exact.length === 0 && rivals.length > 0) {
    throw new PlanError(`"${query}" could be ${found.slice(0, 5).map(describe).join(', ')}. Say which.`)
  }
  return { lat: best.lat, lon: best.lon, label: best.name }
}

const describe = (p: Place) => `${p.name} (${p.kind})`

/** The junction nearest a point. */
export function nearestNode(region: Region, p: LatLon): number {
  let best = -1
  let bestD = Number.POSITIVE_INFINITY
  region.nodes.forEach((n, i) => {
    const d = metres(n, p)
    if (d < bestD) [best, bestD] = [i, d]
  })
  return best
}

export interface Leg {
  road: number
  /** Ridden from `a` to `b`. */
  forward: boolean
}

/** The shortest way from one junction to another, or null if the roads do not connect them. */
export function shortestPath(region: Region, from: number, to: number): Leg[] | null {
  const out = new Map<number, Leg[]>()
  region.roads.forEach((road, i) => {
    ;(out.get(road.a) ?? out.set(road.a, []).get(road.a)!).push({ road: i, forward: true })
    if (!road.oneway) (out.get(road.b) ?? out.set(road.b, []).get(road.b)!).push({ road: i, forward: false })
  })
  const dist = new Float64Array(region.nodes.length).fill(Number.POSITIVE_INFINITY)
  const via: (Leg | null)[] = new Array(region.nodes.length).fill(null)
  const heap = new MinHeap()
  dist[from] = 0
  heap.push(0, from)
  while (heap.size > 0) {
    const [d, node] = heap.pop()!
    if (d > dist[node]!) continue
    if (node === to) break
    for (const leg of out.get(node) ?? []) {
      const road = region.roads[leg.road]!
      const next = leg.forward ? road.b : road.a
      const nd = d + road.length
      if (nd < dist[next]!) {
        dist[next] = nd
        via[next] = leg
        heap.push(nd, next)
      }
    }
  }
  if (!Number.isFinite(dist[to]!)) return null
  const legs: Leg[] = []
  for (let node = to; node !== from; ) {
    const leg = via[node]!
    legs.push(leg)
    const road = region.roads[leg.road]!
    node = leg.forward ? road.a : road.b
  }
  return legs.reverse()
}

/** Places to points along the roads, joined end to end. A loop comes back to where it started. */
export function planRoute(region: Region, stops: readonly LatLon[], options: { loop?: boolean } = {}): { points: TrackPoint[]; legs: Leg[] } {
  if (stops.length < 2 && !options.loop) throw new PlanError('A route needs at least two places.')
  const nodes = stops.map((s) => nearestNode(region, s))
  if (options.loop) nodes.push(nodes[0]!)
  const legs: Leg[] = []
  for (let i = 1; i < nodes.length; i++) {
    if (nodes[i] === nodes[i - 1]) continue
    const path = shortestPath(region, nodes[i - 1]!, nodes[i]!)
    if (!path) throw new PlanError(`No way along the roads from stop ${i} to stop ${i + 1}.`)
    legs.push(...path)
  }
  if (legs.length === 0) throw new PlanError('Those places are at the same junction.')
  return { points: trackOf(region, legs), legs }
}

/** The points of a chain of roads, each in the direction it is ridden, without doubling the junctions. */
export function trackOf(region: Region, legs: readonly Leg[]): TrackPoint[] {
  const points: TrackPoint[] = []
  for (const leg of legs) {
    const track = region.roads[leg.road]!.track
    const ordered = leg.forward ? track : [...track].reverse()
    points.push(...(points.length === 0 ? ordered : ordered.slice(1)))
  }
  return points
}

export function toGpx(name: string, points: readonly TrackPoint[], credit: string): string {
  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const pts = points
    .map((p) => `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}"><ele>${p.ele.toFixed(1)}</ele></trkpt>`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- ${escape(credit)} -->
<gpx version="1.1" creator="bikeathome route planner" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${escape(name)}</name></metadata>
  <trk><name>${escape(name)}</name><trkseg>
${pts}
  </trkseg></trk>
</gpx>
`
}

/** A binary heap of [priority, value], smallest priority first. */
class MinHeap {
  private readonly items: [number, number][] = []
  get size(): number {
    return this.items.length
  }
  push(priority: number, value: number): void {
    const items = this.items
    items.push([priority, value])
    let i = items.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (items[parent]![0] <= items[i]![0]) break
      ;[items[parent], items[i]] = [items[i]!, items[parent]!]
      i = parent
    }
  }
  pop(): [number, number] | undefined {
    const items = this.items
    if (items.length === 0) return undefined
    const top = items[0]!
    const last = items.pop()!
    if (items.length > 0) {
      items[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < items.length && items[l]![0] < items[m]![0]) m = l
        if (r < items.length && items[r]![0] < items[m]![0]) m = r
        if (m === i) break
        ;[items[m], items[i]] = [items[i]!, items[m]!]
        i = m
      }
    }
    return top
  }
}

export interface Match {
  legs: Leg[]
  /** Stretches of the ride the roads could not follow, in metres along the ride: off the region, or on roads it does not have. */
  gaps: { from: number; to: number }[]
}

/**
 * Follows a ride along a region's roads: which junctions it passed, in order,
 * and the roads between them. A junction counts as passed when the ride comes
 * within `radius` of it; between two such junctions the roads are the
 * shortest way. Where that way is much longer or much shorter than the ride
 * itself went, the ride was on roads the region does not have, and that
 * stretch is a gap.
 */
export function matchRide(region: Region, ride: readonly LatLon[], radius = 35): Match {
  // junctions on a grid, for finding the near ones quickly
  const cell = 200
  const k = 111195
  const kx = k * Math.cos(((region.nodes[0]?.lat ?? 0) * Math.PI) / 180)
  const key = (p: LatLon) => `${Math.floor((p.lon * kx) / cell)},${Math.floor((p.lat * k) / cell)}`
  const grid = new Map<string, number[]>()
  region.nodes.forEach((n, i) => (grid.get(key(n)) ?? grid.set(key(n), []).get(key(n))!).push(i))
  const near = (p: LatLon): number => {
    const cx = Math.floor((p.lon * kx) / cell)
    const cy = Math.floor((p.lat * k) / cell)
    let best = -1
    let bestD = radius
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const i of grid.get(`${cx + dx},${cy + dy}`) ?? []) {
          const d = metres(region.nodes[i]!, p)
          if (d < bestD) [best, bestD] = [i, d]
        }
      }
    }
    return best
  }

  // Junctions passed, each with where the ride last was at it: a leg starts when the ride leaves a junction.
  // Leaving one and coming back to it without passing another is a loop on roads the region does not have.
  const LOOP_M = 500
  const passed: { node: number; at: number; arrived: number }[] = []
  const gaps: { from: number; to: number }[] = []
  let along = 0
  ride.forEach((p, i) => {
    if (i > 0) along += metres(ride[i - 1]!, p)
    const node = near(p)
    if (node < 0) return
    const last = passed[passed.length - 1]
    if (last?.node === node) {
      if (along - last.at > LOOP_M) gaps.push({ from: last.at, to: along })
      last.at = along
    } else passed.push({ node, at: along, arrived: along })
  })

  const legs: Leg[] = []
  for (let i = 1; i < passed.length; i++) {
    const from = passed[i - 1]!
    const to = passed[i]!
    const rode = to.at - from.at
    const path = shortestPath(region, from.node, to.node)
    const length = path ? path.reduce((s, l) => s + region.roads[l.road]!.length, 0) : Number.POSITIVE_INFINITY
    // The roads may run a little longer than the GPS line through a bend; much longer means another way,
    // and much shorter means the ride went somewhere else in between: a loop outside the region, say.
    if (!path || length > rode * 1.3 + 150 || length < rode * 0.7 - 150) {
      gaps.push({ from: from.at, to: to.at })
      continue
    }
    legs.push(...path)
  }
  // A ride that starts or ends well away from any junction of the region left it there.
  const first = passed[0]
  const last = passed[passed.length - 1]
  const OUTSIDE_M = 500
  if (!first) gaps.push({ from: 0, to: along })
  else {
    if (first.arrived > OUTSIDE_M) gaps.unshift({ from: 0, to: first.arrived })
    if (along - last!.at > OUTSIDE_M) gaps.push({ from: last!.at, to: along })
  }
  return { legs, gaps }
}
