import { describe, expect, it } from 'vitest'

import { readGpx } from '../course/gpx'
import { buildGraph, DEFAULT_BUILD, type OsmWay } from './graph'
import { findStop, followTrack, matchRide, planRoute, shortestPath, toGpx } from './plan'
import { decodeTrack, encodeTrack, fromFile, heightGraph, toFile, type Region } from './region'

const LAT0 = 39.82
const LON0 = 2.88
const point = (x: number, y: number) => ({ lat: LAT0 + y / 111195, lon: LON0 + x / (111195 * Math.cos((LAT0 * Math.PI) / 180)) })

describe('track encoding', () => {
  it('round-trips to a metre and a decimetre', () => {
    const track = [
      { lat: 39.82011, lon: 2.88022, ele: 512.34 },
      { lat: 39.81999, lon: 2.88101, ele: 498.06 },
      { lat: 39.9, lon: 3.1, ele: -1.2 },
    ]
    const back = decodeTrack(encodeTrack(track))
    back.forEach((p, k) => {
      expect(p.lat).toBeCloseTo(track[k]!.lat, 5)
      expect(p.lon).toBeCloseTo(track[k]!.lon, 5)
      expect(Math.abs(p.ele - track[k]!.ele)).toBeLessThanOrEqual(0.05)
    })
  })
})

// A triangle of roads, A at the origin, B 2 km east, C 1 km north of the middle,
// on a slope rising 2 m per 100 m towards the east. A to B is one-way eastbound.
function triangle(): Region {
  const at: Record<number, [number, number]> = { 1: [0, 0], 2: [2000, 0], 3: [1000, 1000] }
  const way = (id: number, nodes: number[], tags: Record<string, string> = {}): OsmWay => ({
    id,
    tags: { highway: 'secondary', ...tags },
    nodes,
    geometry: nodes.map((n) => point(...at[n]!)),
  })
  const { graph } = buildGraph([way(1, [1, 2], { oneway: 'yes', name: 'Carrer Major' }), way(2, [2, 3]), way(3, [3, 1])], {
    ...DEFAULT_BUILD,
    deadEndM: 0,
    minorDeadEndM: 0,
  })
  const ground = (x: number) => 100 + x * 0.02
  const { nodes, roads } = heightGraph(graph, { lat: LAT0, lon: LON0 }, (x) => ground(x))
  return {
    name: 'Test',
    credit: 'test data',
    nodes,
    roads,
    places: [
      { name: 'Sóller', kind: 'town', ...point(0, 0) },
      { name: 'Coll de Sóller', kind: 'pass', ...point(1000, 1000) },
      { name: 'Fornalutx', kind: 'village', ...point(2000, 0) },
    ],
  }
}

describe('heightGraph', () => {
  it('follows the ground, and meets every junction at one height', () => {
    const region = triangle()
    for (const road of region.roads) {
      expect(road.track[0]!.ele).toBeCloseTo(region.nodes[road.a]!.ele, 6)
      expect(road.track[road.track.length - 1]!.ele).toBeCloseTo(region.nodes[road.b]!.ele, 6)
      // 10 m apart
      expect(road.track.length).toBeGreaterThan(road.length / 10 - 1)
    }
    const east = region.nodes.find((n) => n.lon > LON0 + 0.02)!
    expect(east.ele).toBeCloseTo(140, 0)
  })
})

describe('planRoute', () => {
  it('finds places by name, ignoring accents and case', () => {
    const region = triangle()
    expect(findStop(region, 'soller').label).toBe('Sóller')
    expect(findStop(region, 'COLL DE SOLLER').label).toBe('Coll de Sóller')
    expect(findStop(region, '39.83,2.9')).toMatchObject({ lat: 39.83, lon: 2.9 })
    expect(() => findStop(region, 'Valldemossa')).toThrow(/No place/)
  })

  it('takes the one-way road only the way it goes', () => {
    const region = triangle()
    const from = (name: string) => region.nodes.findIndex((n) => Math.abs(n.lat - findStop(region, name).lat) < 1e-4 && Math.abs(n.lon - findStop(region, name).lon) < 1e-4)
    const a = from('Sóller')
    const b = from('Fornalutx')
    const length = (legs: ReturnType<typeof shortestPath>) => legs!.reduce((sum, leg) => sum + region.roads[leg.road]!.length, 0)
    // The pass is no junction (only two roads meet there), so the way round is one road of about 2.8 km.
    expect(length(shortestPath(region, a, b))).toBeCloseTo(2000, -1) // straight along the one-way street
    expect(length(shortestPath(region, b, a))).toBeCloseTo(2828, -1) // round by the pass
  })

  it('joins roads into one track, turned the way they are ridden, as a GPX the app reads', () => {
    const region = triangle()
    const stops = ['Fornalutx', 'Sóller'].map((n) => findStop(region, n))
    const { points } = planRoute(region, stops)
    expect(points[0]!.lon).toBeGreaterThan(points[points.length - 1]!.lon)
    for (let k = 1; k < points.length; k++) {
      // no doubled junctions, no jumps
      const step = Math.hypot((points[k]!.lat - points[k - 1]!.lat) * 111195, (points[k]!.lon - points[k - 1]!.lon) * 85500)
      expect(step).toBeGreaterThan(1)
      expect(step).toBeLessThan(12)
    }
    const gpx = readGpx(toGpx('Fornalutx to Sóller', points, 'test'))
    expect(gpx.name).toBe('Fornalutx to Sóller')
    expect(gpx.points).toHaveLength(points.length)
    expect(gpx.elevations[0]).toBeCloseTo(140, 0)
  })

  it('comes back to the start on a loop', () => {
    const region = triangle()
    const { points } = planRoute(region, [findStop(region, 'Sóller'), findStop(region, 'Fornalutx')], { loop: true })
    expect(points[0]!.lat).toBeCloseTo(points[points.length - 1]!.lat, 6)
    expect(points[0]!.lon).toBeCloseTo(points[points.length - 1]!.lon, 6)
  })
})

describe('region file', () => {
  it('round-trips, and refuses what is not one', () => {
    const region = triangle()
    const back = fromFile(JSON.parse(JSON.stringify(toFile(region))))
    expect(back.roads).toHaveLength(region.roads.length)
    expect(back.roads[0]!.track[5]!.ele).toBeCloseTo(region.roads[0]!.track[5]!.ele, 1)
    expect(back.places[0]!.name).toBe('Sóller')
    expect(() => fromFile({ format: 'something else' })).toThrow(/not a region/)
    expect(() => fromFile({ ...toFile(region), version: 2 })).toThrow(/version 2/)
  })
})

describe('matchRide', () => {
  it('follows a ride round the triangle along its roads', () => {
    const region = triangle()
    // Sóller to Fornalutx on the one-way street, back over the pass: points every 50 m, a few metres off the road
    const ride = [
      ...Array.from({ length: 41 }, (_, k) => point(k * 50, 4)),
      ...Array.from({ length: 29 }, (_, k) => point(2000 - k * 35, k * 35 - 3)),
      ...Array.from({ length: 29 }, (_, k) => point(1000 - k * 35, 1000 - k * 35 + 3)),
    ]
    const { legs, gaps } = matchRide(region, ride)
    expect(gaps).toEqual([])
    const length = legs.reduce((s, l) => s + region.roads[l.road]!.length, 0)
    expect(length).toBeCloseTo(2000 + 2828, -2)
  })

  it('marks where the ride went a way the roads do not', () => {
    const region = triangle()
    // out along the one-way street and straight back down it: the roads only allow the way round by the pass
    const ride = [...Array.from({ length: 41 }, (_, k) => point(k * 50, 0)), ...Array.from({ length: 41 }, (_, k) => point(2000 - k * 50, -5))]
    const { gaps } = matchRide(region, ride)
    expect(gaps).toHaveLength(1)
    expect(gaps[0]!.from).toBeCloseTo(2000, -2)
  })

  it('does not take a short cut for a long way round outside the region', () => {
    const region = triangle()
    // out of Sóller to the west, 4 km round outside the region, and back into Sóller, then on along the one-way street
    const loop = Array.from({ length: 81 }, (_, k) => {
      const a = (k / 80) * 2 * Math.PI
      return point(-640 + 640 * Math.cos(a), 640 * Math.sin(a))
    })
    const ride = [...loop, ...Array.from({ length: 41 }, (_, k) => point(k * 50, 0))]
    const { legs, gaps } = matchRide(region, ride)
    // the loop leaves Sóller and comes back to it: a gap of its own, and the one-way street after it is followed
    expect(legs).toHaveLength(1)
    expect(gaps).toHaveLength(1)
    expect(gaps[0]!.to - gaps[0]!.from).toBeGreaterThan(3500)
  })

  it("keeps the ride's own line where the roads do not go, meeting the junctions at their heights", () => {
    const region = triangle()
    // out along the one-way street and straight back down it, against the one-way
    const ride = [...Array.from({ length: 41 }, (_, k) => point(k * 50, 0)), ...Array.from({ length: 41 }, (_, k) => point(2000 - k * 50, -5))]
    const { pieces, gaps } = matchRide(region, ride)
    expect(gaps).toHaveLength(1)
    expect(pieces.map((p) => p.kind)).toEqual(['roads', 'ride'])
    // the terrain says 0 m everywhere on the way back; the track is tilted to meet B at 140 m and A at 100 m
    const track = followTrack(region, ride, pieces, (line) => line.map(() => 0))
    let length = 0
    for (let k = 1; k < track.length; k++) {
      const step = Math.hypot((track[k]!.lat - track[k - 1]!.lat) * 111195, (track[k]!.lon - track[k - 1]!.lon) * 85500)
      expect(step).toBeLessThan(55)
      length += step
    }
    expect(length).toBeCloseTo(4000, -2) // not round by the pass
    expect(track[0]!.ele).toBeCloseTo(100, 0)
    expect(Math.max(...track.map((p) => p.ele))).toBeCloseTo(140, 0)
    expect(track[track.length - 1]!.ele).toBeCloseTo(100, 0)
  })

  it('takes the ride through a town when the roads go round it, even at much the same length', () => {
    // the only road from A to B bends 300 m north; the ride went straight, down a street the region does not have
    const at: Record<number, [number, number]> = { 1: [0, 0], 2: [500, 300], 3: [1000, 0] }
    const { graph } = buildGraph(
      [{ id: 1, tags: { highway: 'tertiary' }, nodes: [1, 2, 3], geometry: [1, 2, 3].map((n) => point(...at[n]!)) }],
      { ...DEFAULT_BUILD, deadEndM: 0, minorDeadEndM: 0 },
    )
    const { nodes, roads } = heightGraph(graph, { lat: LAT0, lon: LON0 }, () => 100)
    const region: Region = { name: 'Town', credit: 'test', nodes, roads, places: [] }
    expect(roads[0]!.length).toBeLessThan(1000 * 1.3 + 150) // so the length alone would let the road stand in
    const ride = Array.from({ length: 41 }, (_, k) => point(k * 25, 3))
    const { pieces, legs, gaps } = matchRide(region, ride)
    expect(legs).toEqual([])
    expect(gaps).toHaveLength(1)
    expect(pieces.map((p) => p.kind)).toEqual(['ride'])
  })

  it('skips the junction of the other carriageway, which the roads reach only by a detour', () => {
    // a dual carriageway: eastbound P - J1 - Q at y = 0, westbound Q2 - J2 - P2 at y = -40,
    // joined at both ends; a side road at J1, another at J2, 100 m further east
    const at: Record<number, [number, number]> = {
      1: [0, 0], 2: [1000, 0], 3: [2000, 0], 4: [2000, -40], 5: [1100, -40], 6: [0, -40],
      7: [1000, 1000], 8: [1100, -1040], 9: [-1000, 0], 10: [3000, 0],
    }
    const way = (id: number, nodes: number[], tags: Record<string, string> = {}): OsmWay => ({
      id,
      tags: { highway: 'primary', ...tags },
      nodes,
      geometry: nodes.map((n) => point(...at[n]!)),
    })
    const { graph } = buildGraph(
      [
        way(1, [1, 2, 3], { oneway: 'yes' }),
        way(2, [4, 5, 6], { oneway: 'yes' }),
        way(3, [6, 1]),
        way(4, [3, 4]),
        way(5, [2, 7], { highway: 'tertiary' }),
        way(6, [5, 8], { highway: 'tertiary' }),
        way(7, [9, 1]),
        way(8, [3, 10]),
      ],
      { ...DEFAULT_BUILD, deadEndM: 0, minorDeadEndM: 0 },
    )
    const { nodes, roads } = heightGraph(graph, { lat: LAT0, lon: LON0 }, () => 100)
    const region: Region = { name: 'Dual', credit: 'test', nodes, roads, places: [] }
    // eastbound, the GPS line 15 m south of the eastbound side: it comes within 25 m of J2
    const ride = Array.from({ length: 121 }, (_, k) => point(-500 + k * 25, -15))
    const { legs, gaps } = matchRide(region, ride)
    expect(gaps).toEqual([])
    const length = legs.reduce((s, l) => s + region.roads[l.road]!.length, 0)
    expect(length).toBeCloseTo(2000, -2) // P to Q along the eastbound side, no detour round by J2
  })

  it('marks a ride that starts or ends outside the region', () => {
    const region = triangle()
    // 3 km in from the west, then along the one-way street
    const ride = [...Array.from({ length: 61 }, (_, k) => point(-3000 + k * 50, 0)), ...Array.from({ length: 41 }, (_, k) => point(k * 50, 0))]
    const { legs, gaps } = matchRide(region, ride)
    expect(gaps).toEqual([{ from: 0, to: expect.closeTo(3000, -2) }])
    expect(legs).toHaveLength(1)
  })
})
