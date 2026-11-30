/**
 * Plans a route through a region, from place to place along its roads, and
 * makes the files to ride it: a GPX with the region's heights, and a 3D course.
 *
 *   npm run plan -- --region public/regions/mallorca-north.json "Port de Sóller" "Sa Calobra" --loop --name "Sa Calobra"
 *
 * Places are found by name, ignoring accents and case, or given as "lat,lon".
 * The route is the shortest along the roads between each pair, never against
 * a one-way street. --loop comes back to the first place.
 *
 *   npm run plan -- --region public/regions/mallorca-north.json --follow my-ride.gpx --name "Lluc and back"
 *
 * --follow rebuilds a recorded ride along the region's roads instead: the
 * same junctions in the same order. Where the ride left the roads the region
 * has (a footpath, an old town's lanes, beyond the region's edge), the ride's
 * own line stands in, with heights from the terrain model like the course
 * tool's, and the tool says where.
 */

import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

import { localFrame, type LatLon } from '../src/lib/course/geo.ts'
import { readGpx } from '../src/lib/course/gpx.ts'
import { buildProfile, cumulative, heightsAt, resample } from '../src/lib/course/profile.ts'
import { sourceFor } from '../src/lib/course/sources.ts'
import { metres } from '../src/lib/network/graph.ts'
import { findStop, followTrack, matchRide, pieceLine, planRoute, toGpx, type Leg } from '../src/lib/network/plan.ts'
import { fromFile, type Region, type TrackPoint } from '../src/lib/network/region.ts'
import { TileSet } from './tiles.ts'

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      region: { type: 'string' },
      name: { type: 'string' },
      out: { type: 'string', default: '.' },
      loop: { type: 'boolean', default: false },
      follow: { type: 'string' },
      'no-terrain': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  })
  if (values.help || !values.region || (!values.follow && positionals.length < 2)) {
    console.log('Usage: npm run plan -- --region <region.json> <place> <place> [...] [--loop] [--name <name>] [--out <dir>]')
    console.log('       npm run plan -- --region <region.json> --follow <ride.gpx> [--name <name>] [--out <dir>]')
    process.exit(values.help ? 0 : 1)
  }
  const region = fromFile(JSON.parse(await readFile(resolve(values.region), 'utf8')))
  const { name, legs, points, summary } = values.follow ? await follow(region, values.follow, values.name) : plan(region, positionals, values.loop!, values.name)

  let climb = 0
  for (let k = 1; k < points.length; k++) climb += Math.max(0, points[k]!.ele - points[k - 1]!.ele)
  let steepest = 0
  for (let k = 0; k + 10 < points.length; k++) steepest = Math.max(steepest, (points[k + 10]!.ele - points[k]!.ele) / 100)
  let length = 0
  for (let k = 1; k < points.length; k++) length += metres(points[k - 1]!, points[k]!)

  console.log(`${name}: ${summary}`)
  console.log(`  distance  ${(length / 1000).toFixed(1)} km, climbing ${Math.round(climb)} m, steepest ${(steepest * 100).toFixed(1)}% over 100 m`)
  console.log(`  roads     ${roadsOf(region, legs)}`)

  const outDir = resolve(values.out!)
  await mkdir(outDir, { recursive: true })
  const slug = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'route'
  const gpx = join(outDir, `${slug}.gpx`)
  await writeFile(gpx, toGpx(name, points, region.credit))
  console.log(`  wrote     ${gpx}`)

  if (!values['no-terrain']) {
    console.log('')
    execFileSync(process.execPath, [join(import.meta.dirname, 'course.ts'), gpx, '--keep-heights', '--out', outDir], { stdio: 'inherit' })
  }
}

function plan(region: Region, queries: readonly string[], loop: boolean, name: string | undefined) {
  const stops = queries.map((q) => findStop(region, q))
  const { legs, points } = planRoute(region, stops, { loop })
  return {
    name: name ?? stops.map((s) => s.label).join(' – ') + (loop ? ' loop' : ''),
    legs,
    points,
    summary: stops.map((s) => s.label).join(' → ') + (loop ? ' → back' : ''),
  }
}

async function follow(region: Region, file: string, name: string | undefined) {
  const ride = readGpx(await readFile(resolve(file), 'utf8'))
  const { pieces, legs, gaps } = matchRide(region, ride.points)
  if (legs.length === 0) throw new Error(`The ride in ${file} does not follow any roads of ${region.name}.`)
  let total = 0
  for (let k = 1; k < ride.points.length; k++) total += metres(ride.points[k - 1]!, ride.points[k]!)
  const km = (m: number) => (m / 1000).toFixed(1)
  console.log(`Following ${file}: ${km(total)} km recorded`)
  for (const g of gaps) {
    const where = g.from === 0 ? 'the start, outside the region' : g.to >= total - 1 ? 'the end, outside the region' : 'off its roads'
    console.log(`  own line  km ${km(g.from)} to ${km(g.to)} (${km(g.to - g.from)} km), ${where}`)
  }
  const off = gaps.reduce((s, g) => s + g.to - g.from, 0)
  console.log(gaps.length === 0 ? '  roads     the whole ride' : `  roads     all but ${km(off)} km, where the ride's own line stands in`)

  // Heights for the ride's own stretches, the way the course tool finds them.
  const lines = pieces.flatMap((p) => (p.kind === 'ride' ? [pieceLine(region, ride.points, p)] : []))
  const centre = { lat: ride.points.reduce((s, p) => s + p.lat, 0) / ride.points.length, lon: ride.points.reduce((s, p) => s + p.lon, 0) / ride.points.length }
  const source = sourceFor(centre)
  if (lines.length > 0 && !source) throw new Error('No terrain model covers this ride, so its own stretches would have no heights.')
  const frame = localFrame(centre)
  const tiles = source ? new TileSet(source) : null
  if (source && tiles) {
    for (const line of lines) {
      for (const p of resample(line.map(frame.toLocal)).points) {
        for (const [dx, dz] of [[-10, -10], [10, -10], [-10, 10], [10, 10]] as const) {
          tiles.want(source.fineTile(...source.project(frame.toLatLon(p.x + dx, p.z + dz))))
        }
      }
    }
    await tiles.load('own line')
  }
  const heights = (line: readonly LatLon[]): number[] => {
    const local = line.map(frame.toLocal)
    const resampled = resample(local)
    const profile = buildProfile(resampled, (x, z) => {
      const [px, py] = source!.project(frame.toLatLon(x, z))
      return tiles!.sample(source!.fineTile(px, py), px, py)
    })
    return heightsAt({ distance: resampled.distance, heights: profile.heights }, cumulative(local))
  }
  const points: TrackPoint[] = followTrack(region, ride.points, pieces, heights)
  return { name: name ?? ride.name ?? 'Followed ride', legs, points, summary: `the ride in ${file}, along ${region.name}'s roads` }
}

/** The roads in the order ridden, consecutive stretches of the same road run together. */
function roadsOf(region: Region, legs: readonly Leg[]): string {
  const runs: { label: string; metres: number }[] = []
  for (const leg of legs) {
    const road = region.roads[leg.road]!
    const label = [road.ref, road.name].filter(Boolean).join(' ') || road.highway
    const last = runs[runs.length - 1]
    if (last && last.label === label) last.metres += road.length
    else runs.push({ label, metres: road.length })
  }
  return runs
    .filter((r) => r.metres >= 300)
    .map((r) => `${r.label} ${(r.metres / 1000).toFixed(1)} km`)
    .join(' → ')
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
