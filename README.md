# bikeathome

Ride your own GPX routes on a smart trainer, in the browser.

**[Open it →](https://kuekerino.github.io/bikeathome/)** — Chrome or Edge, desktop or Android
to pair a trainer, any browser for the demo ride.

Built for a **Wahoo Kickr Core 2 with a Zwift Cog** — a single-sprocket setup where
physical shifting is impossible, so the app shifts in software and sends the resulting
resistance to the trainer over standard Bluetooth FTMS. A **Zwift Click** on the
handlebars is the shifter; the keyboard works too, and stays live as a fallback.

Riders with a normal cassette are supported: switch the drivetrain setting to
`cassette` and the app sends the true route gradient while you shift on the bike.

Nothing here is Wahoo-specific beyond the defaults. FTMS is an open standard, so most
modern smart trainers should work.

There is no backend. Your GPX files and your rides are read and kept in your browser
and never sent anywhere.

## Try it without a trainer

```sh
npm install
npm run dev      # http://localhost:5173
```

Click **Or try the demo climb**, then **Use demo trainer**, then **Start ride**. The
simulated rider holds a target power and adjusts cadence, so shifting behaves the way
it would on the road: too tall a gear and it grinds, too small and it spins out. Demo
mode works in any browser, including Safari.

## Two ways to ride

**A route.** Load a GPX, or try the demo climb, and the trainer follows the real
gradient while your speed follows the road.

**Just pedal.** No route at all: set a wattage and hold it, the way an exercise bike
works. Flat and endless, so there is no gradient, no elevation and nothing to finish —
it still records, and still exports as a ride. Pick it from **Just pedal** on the
opening screen. Resistance follows the flat road and the gears work as they always do;
tick **Hold a set power** if you would rather pedal against a fixed wattage.

Everything below applies to both.

## Riding it for real

Requires **Chrome or Edge** — on Windows, macOS, Linux or Android. Safari and Firefox do
not implement Web Bluetooth, and no browser on iPhone or iPad can, because iOS makes them
all Safari underneath. Installing Chrome on an iPad will not help. It works on
`localhost` without HTTPS; any other host must be served over HTTPS.

1. Wake the trainer by turning the cranks, and press the Click until it flashes.
2. **Quit Zwift, MyWhoosh and the Wahoo app first.** Only one application can hold the
   trainer's Bluetooth connection, and a background app will quietly keep it.
3. Load your GPX, then **Pair trainer** and **Pair Zwift Click**. Each opens the
   browser's device chooser, which is why they need a click rather than happening on
   their own.
4. Set your rider and bike weight under **Rider and drivetrain**, and set the same
   figure in the Wahoo app so the trainer's own model agrees with this one.

Shift with the Click, or with <kbd>+</kbd> / <kbd>−</kbd> / the arrow keys. Export
writes a TCX file that Strava, intervals.icu and Garmin Connect all accept.

### Holding a set power

Tick **Hold a set power** — on a route or on a free ride — and the trainer holds that
wattage, whatever gear you are in and whatever cadence you turn. ERG, in the usual
jargon. Three step buttons either side of the number move it by 1, 10 or 50 W, because
setting an effort mid-interval is not a job for a text field.

**Shifting stops changing your effort while this is on.** That is what holding a power
means: pick a taller gear and the trainer takes resistance away to keep you at the
number. Gears become a way to choose a comfortable cadence, nothing more. The gear
readout dims to say so. Turn the hold off and the gear decides everything again.

Speed is unaffected either way: it still comes from the watts the trainer reports and
the gradient, so a session in watt mode is still a ride and still exports as one.

### Structured workouts

Load a Zwift **`.zwo`** and it drives the target power: warmups, ramps, intervals with
their repeats intact, cooldowns, cadence targets and free-ride blocks. The panel shows
the current step, what is left of it, and what comes next — and says "interval 4 of 6"
rather than "step 8 of 13", because a repeat stays a repeat rather than being flattened
on import.

**Skip step** and **Back a step** are there because sessions get interrupted. Both are
actions, so they can be put on a key or a shifter button under **Controls**.

Two things worth knowing:

- **A `.zwo` written in percentages needs an FTP**, set in the same panel. Nothing is
  guessed — riding 70% of a number nobody chose is worse than not starting.
- **Absolute watts work too.** A value above 10 is read as watts and below it as a
  fraction of FTP, which is the usual convention. It matters because **an FTP test
  cannot be written as a percentage of FTP**, so a test protocol has to be expressible
  in plain watts.

The workout says how hard; the route still says how far. Speed comes from the watts you
actually produce against the real gradient, exactly as it does on any other ride.

### Training to heart rate

Pair a strap and the rate shows on the dashboard — with a heart that beats in time with
it — and goes into the export. With **Hold a
set power** on you can also set a **ceiling**: hold 145 W but never above 137 bpm, and
the target eases off by itself when your heart disagrees — then comes back once you are
clear of it.

This exists because the same wattage costs a different heart rate on a hot day, on tired
legs or after bad sleep, so an endurance ride prescribed in watts quietly stops being an
endurance ride. The ceiling comes down faster than it goes back up, holds inside a small
deadband rather than hunting, and never pushes above what you asked for. Untick **Ease
the watts off automatically** to get the warning without the intervention.

### Remapping the controls

Under **Controls**, every key and every shifter button can be pointed at any action —
shifting, the watt steps, pausing. Add a key by pressing it rather than typing its name.

Shifter buttons work the same way, but they have to introduce themselves first: press
one and it appears in the list under its own id, and you say what it does. Nothing is
guessed. A button matching a documented Zwift layout arrives already shifting; anything
else does nothing until you bind it, because guessing wrong means shifting the wrong
way at the wrong moment.

### Appearance and accessibility

Under **Appearance and accessibility**: **light, dark or follow the system**, a **high
contrast** switch that applies on top of either, and **text size** up to 150%. The theme
is applied before the first paint, so choosing light does not mean a dark flash on every
load.

Colours were picked against measured contrast rather than by eye — every text pair clears
4.5:1 and control borders clear 3:1, in all four combinations. The layout was checked for
horizontal scrolling down to 320 pixels wide at 150% text, and connection state is shown
by shape as well as colour, since green against grey is no indicator at all to a rider who
cannot separate the two.

If your operating system asks for more contrast, the app honours that without you finding
the switch, and it redraws its borders in the system palette under Windows High Contrast.

**Announce what changes** reads out new intervals, the heart rate ceiling being crossed,
and the ride starting or finishing. Deliberately *not* the live numbers: a dashboard
where the power changes four times a second is unusable read aloud. For those, bind
**Read the numbers aloud** to a key or a shifter button under **Controls** and hear them
when you ask.

### Past rides

Rides are saved as you go — every thirty seconds and again when you close the tab — so a
browser crash or a shut laptop costs you nothing. **Past rides** lists them newest first
with time, distance, average power and average heart rate. Each one can be exported to
TCX long after the fact, deleted, or, if it followed a workout, ridden again.

Stored in the browser with IndexedDB, not cookies: a cookie holds about 4 KB and is sent
to the server on every request, and a forty-minute ride is several hundred kilobytes.
Local storage would fill after a handful of rides and take the settings with it. The app
also asks the browser to keep the data rather than treat it as disposable cache.

It is still per-browser and still never uploaded. Export anything you would mind losing.

### Pairing once instead of every time

Enable `chrome://flags/#enable-web-bluetooth-new-permissions-backend` and devices you
have paired come back on their own when you reopen the page — no chooser, no clicking.
Without the flag Chrome forgets the permission when the tab closes, and there is no way
around that from a web page.

It is best-effort either way. A trainer that is asleep, out of range or held by another
app just stays disconnected, silently, and the pairing buttons work as they always did.

## How it works

Your speed comes from the watts the trainer reports and the **real** gradient of the
route, balanced against gravity, rolling resistance and air drag. The gear never
enters that calculation — it only scales the resistance you feel, which is what
decides how much power a given cadence produces.

That split is deliberate. It keeps recorded watts and speed honest, so an exported
ride is a real ride. It is also why cassette mode needs no separate code path: at a
gear ratio of 1.0 the whole thing reduces to the force the road really puts against
you.

Every resisting force — gravity, rolling, air — is worked out here, at the speed you
are really travelling, and handed to the trainer as a single slope. The trainer is
told to add nothing of its own. It has to be that way round: the only speed a trainer
knows is its wheel, which turns with your cadence through a fixed cog, and that is not
the speed you are doing on the road. Letting it add wind resistance from the wrong
number is what used to make shifting meaningless — a harder gear means a lower
cadence, so the wheel slowed, so the trainer quietly took away more than the gear had
added.

Climbing, a harder gear raises the gradient sent to the trainer. Descending it lowers
it *towards* zero, restoring something to push against instead of spinning out.

Two things change what the legs meet, and only that; speed is always worked out from the
real road:

- **Hill feel**, under **Rider and drivetrain**, sets how much of each climb the trainer
  makes you feel, from 25 to 100%. Outside, momentum carries you over a short rise you
  barely notice; on a trainer every slope reaches the legs at once, so the full gradient
  can feel like a wall. 75% is a good place to start. Level road and descents are left as
  they are.
- **Descents never leave the pedals empty.** When gravity outweighs the air and the
  tyres, the honest force is negative, and a trainer cannot push. Instead it is asked for
  half of what your speed would cost on level road, in your gear. On the road every pedal
  stroke has to accelerate you and the bike, which a trainer's flywheel cannot imitate;
  this stands in for it.

The virtual gears are the same 24 ratios Zwift uses, measured against whatever
chainring and cog your bike is actually in, so the middle of the block feels neutral.

## Things worth knowing

- **The trainer cannot push.** Downhill it is given something to press against instead
  (see above), and a harder gear makes that more. The app still moves you at proper
  descent speed either way.
- **Get the chainring right.** Virtual gears are measured against the gear the bike is
  really in. With the default of 34 teeth on a bike whose chain sits on a 50, every
  virtual gear is half as tall again as its number says, and an easy ride happens in the
  lowest gears with nothing left at the top.
- **The Kickr Core 2 tops out around 16% simulated gradient.** Beyond that — a steep
  climb in a very tall virtual gear — the trainer clips, and the highest gears stop
  feeling different from one another.
- **Only the unencrypted shifters work.** The Zwift Click and the Zwift Ride controller
  speak in the clear and are supported; the Zwift Play controllers require an encrypted
  handshake that this app does not do. On a Ride, the three side buttons under the left
  hood shift down and the three under the right shift up, and every other button gets
  a row under **Controls** that does nothing until you give it a meaning. If shifting
  misbehaves, the keyboard still works.
- **Settings and routes are per-browser.** No account, no sync. Switching from a laptop
  to a tablet means loading your GPX again.
- **Elevation is smoothed** over 25 m either side of each point, gradients are measured
  over 100 m of road, and the result is clamped to 25%. Raw GPS elevation is noisy
  enough that the slope between two neighbouring points is mostly error — on a flat
  Berlin loop that read as a 23% cliff. Measuring over a fixed run costs you the
  sharpness of ramps shorter than 100 m: a 60 m wall at 10% arrives as 6%. For routes
  in Spain or England, the course tool below replaces GPS elevation with surveyed
  heights.

## Real road heights from LiDAR

GPS elevation is the weakest part of any GPX file. The course tool replaces it with
heights from airborne laser surveys, so a climb feels as steep as the road really is:

```sh
npm run course -- my-ride.gpx
```

It writes two files next to the GPX:

- **`my-ride.lidar.gpx`**: the same file with every `<ele>` taken from LiDAR. Times,
  heart rate and everything else stay as they were. Load it in the app like any route.
- **`my-ride.course.js`**: the road and a square of terrain around it, in the format
  [golden-hour-ride](https://github.com/jamiemarsland/golden-hour-ride)'s 3D renderer
  loads. The app's 3D view reads it: see below.

The data source is picked by where the route is:

| Area | Data | Licence |
| --- | --- | --- |
| Spain (checked on Mallorca) | IGN national terrain model, 5 m grid, from the PNOA LiDAR flights | CC BY 4.0 |
| England | Environment Agency LiDAR Composite DTM, 1 m | Open Government Licence v3.0 |

A GPX line can sit a few metres off the road, on the bank above it or the drop below.
So at every 5 m the tool looks up to 7 m either side for the flattest spot, since a
road is a level shelf in the slope, and only lets that spot drift sideways gradually,
since a road does not jump. Without that, in farmland the flattest spot hops onto a
field or a ditch beside the road and back. Then it smooths, as golden-hour-ride does.

**Jumps in the ground data are smoothed and listed.** A terrain model is bare ground:
under a bridge it shows the gorge, over a tunnel the hill, and beside a road on an
embankment a field metres lower. The tool spots these by a jump steeper than any road
climbs, lays a straight line across, and prints where, so you can check each on a map.

On a 72 km ride across the Mallorcan plain, the result agreed with the rider's own
altimeter to within one percentage point of gradient over 100 m (RMS), and put the
climbing at 798 m where the altimeter's summary said 797 m.

Worth knowing:

- **Your route's area reaches the data service.** The tool asks for the tiles along
  your route, so the service sees where you ride, though never the GPX itself. Tiles
  are cached under `.cache/course`, so running it again makes no requests.
- **Nothing it writes is committed.** `*.gpx` and `*.course.js` are ignored, like the
  route itself.
- **Needs Node 22.18 or newer**, which runs the TypeScript as it is. Behind an HTTPS
  proxy, set `NODE_USE_ENV_PROXY=1` so Node's fetch goes through it.
- **The England server sometimes stalls.** Requests hang and then go through on a
  retry, so the tool retries, and a run there can take some minutes.

## Regions and the route planner

A region is a road network with LiDAR heights on every road: the roads from
OpenStreetMap, the heights from the same terrain models as the course tool. It is the
groundwork for choosing left or right at a junction while riding, which is not built
yet. For now it plans routes:

```sh
npm run region -- islas-baleares-latest.osm.pbf --bbox 39.54,2.58,39.98,3.40 --name "Northern Mallorca" --out public/regions/mallorca-north.json
npm run plan -- --region public/regions/mallorca-north.json "Port de Sóller" "Sa Calobra" --loop --name "Sa Calobra"
npm run plan -- --region public/regions/mallorca-north.json --follow my-ride.gpx
```

**`region`** reads an OpenStreetMap extract (`.osm.pbf`, from Geofabrik for example)
and keeps the roads a road bike would ride: trunk roads down to unclassified lanes, and
cycleways. Motorways and anything marked no for bicycles stay out. It splits the roads
where they meet, makes each roundabout one junction, joins junctions a few metres apart,
drops short dead ends and bits that connect to nothing, and then looks up the heights
every 10 m the way the course tool does. Mapped bridges and tunnels are laid straight,
since the ground model shows the gorge or the hill instead, and every road meets the
others at a junction at one height. Towns, villages and the passes a road crosses
become places to plan with.

**`plan`** finds the shortest way along the roads from place to place (names ignore
accents and case: `soller` finds Sóller), never against a one-way street, and writes a
GPX with the region's heights and the 3D course for it. **`--follow`** rebuilds a ride
you recorded instead: the same junctions in the same order, along the region's roads
as long as they stay within 50 m of where you rode. Where you left them, on a footpath
or through an old town's lanes, your own recorded line stands in, with heights from the
terrain model, and the tool lists where. A dual carriageway is handled: the junctions of
the other side, which the GPS line also passes close to, are skipped.

On a 144 km ride over the north of Mallorca, the rebuilt route stayed within 46 m of the
recorded line, used the recorded line itself for 7 km of town centres and a coastal
path, and put the climbing at 1592 m where the rider's device said 1586 m.

Worth knowing:

- **The region file is public, the routes are not.** A region in `public/regions` is
  roads and heights only, and is served with the app. What `plan` writes is ignored by
  git like any other route.
- **Heights are as good as the course tool's.** On the region's passes they agree with
  the heights OpenStreetMap gives to within a few metres; where OpenStreetMap differs by
  more, the terrain model and a rider's barometer agreed with each other.
- **Roads © OpenStreetMap contributors**, under the
  [Open Database Licence](https://opendatacommons.org/licenses/odbl/1-0/). A region
  file and every GPX the planner writes carry that credit with the terrain model's.

## Riding in 3D

Once a route is chosen, **Show 3D view** puts the ride in a landscape:
[golden-hour-ride](https://github.com/jamiemarsland/golden-hour-ride)'s renderer, with
your speed, distance, power, cadence and gear. **Load 3D course** takes the
`my-ride.course.js` the course tool made from the same GPX, so you ride through the
real terrain of that route. Without one you get an invented valley.

The view follows the ride; it does not run one. The trainer, the virtual gears, holding
a power, workouts, the heart rate ceiling and the recording all stay with the app, so a
ride in 3D records and exports exactly like any other. Speed is the app's honest speed,
not a game's. Keys pressed while the view has the focus still shift and set the power,
and **Full screen** keeps the readout of power, speed, gradient, distance and gear.

Worth knowing:

- **It needs a graphics card worth the name.** The view shares the page with the ride
  engine. On a computer too slow to draw it, the engine waits, and the ride can lose
  distance. The view says so in red when that happens: hide it, or make the window
  smaller.
- **It is only loaded when opened.** Three.js and the textures (about 16 MB) are
  fetched the first time you show it; the app without it stays as small as before.
- **The landscape is still generic.** Real terrain, a real road and water at sea level,
  but golden-hour-ride's English meadow rather than the place itself: no buildings,
  trees or walls from the map yet.
- **Click the view once for sound.** The browser allows wind and tyre noise only after
  a click inside it.

## Self-hosting it

Once built, the app is 140 KB of static files, plus the 3D view fetched only when it is
opened — no Node at run time, no backend, no
database, nothing kept on the server. The browser does all the work, including the
Bluetooth. Hosting it just means you can open a bookmark and ride, with nothing
installed on the riding machine.

```sh
SITE_ADDRESS=192.168.1.50:8443 docker compose up -d --build
```

Set `SITE_ADDRESS` to the address you will actually type into the browser. The
certificate is issued for exactly that name, so `192.168.1.50:8443` and
`bikeathome.lan:8443` are not interchangeable.

### Trust the certificate — this step is not optional

**Web Bluetooth only works in a secure context.** `localhost` counts; a bare LAN address
over plain HTTP does not. Serve this over `http://192.168.1.50:8443` and the app will
load, look completely healthy, and simply never offer to pair your trainer. The failure
is a missing button, not an error message.

Caddy issues a certificate from its own local certificate authority. Trust that
authority once on each machine you ride from:

```sh
docker compose cp bikeathome:/data/caddy/pki/authorities/local/root.crt .
sudo security add-trusted-cert -d -k /Library/Keychains/System.keychain root.crt   # macOS
```

The `caddy-data` volume keeps that authority across restarts. Remove the volume and a
fresh root is minted, and every machine has to be told to trust it again.

Two ways to skip all of this:

- **Run the container on the machine you ride at.** `https://localhost:8443` needs no
  trust step at all, and even plain `http://localhost` would be a secure context. The
  TLS work only buys the ability to ride from a different machine than the host.
- **Use Tailscale.** `tailscale serve` issues a genuinely trusted certificate with no
  local CA to juggle.

### Hosted alternatives

The build is static files with relative asset paths, so it works from any host, at a
domain root or a subpath, with no configuration.

`.github/workflows/pages.yml` publishes to GitHub Pages on every push to `main`. Turn
Pages on first under **Settings → Pages → Source: GitHub Actions** — the workflow cannot
do it for you, because creating a Pages site needs repository-admin rights that
`GITHUB_TOKEN` does not have. Until you do, the deploy fails on a 404 with a green
build above it. Cloudflare Pages and Netlify work just as well; the build command is
`npm run build` and the output directory is `dist`.

## What is not here yet

Structured intervals, customisable gear ratios and a few smaller things are sketched in
[ROADMAP.md](ROADMAP.md), including which workout format is likely to win and why.

## Licence

MIT — see [LICENSE](LICENSE). Use it, change it, ship it. No warranty, and no
obligation on either side.

## Development

| | |
| --- | --- |
| `npm run dev` | dev server with hot reload |
| `npm run build` | production build into `dist/` |
| `npm test` | unit tests |
| `npm run check` | typecheck Svelte and TypeScript |
| `npm run course -- <route.gpx>` | LiDAR heights for a route, see above |
| `npm run region -- <extract.osm.pbf> --bbox ...` | a road network with heights, see above |
| `npm run plan -- --region <region.json> ...` | a route along a region's roads, see above |

No runtime dependencies in the app itself; the 3D view brings Three.js, bundled at build
time rather than fetched from a CDN. GPX parsing uses the browser's `DOMParser`, TCX is built with
template strings, the charts are hand-rolled SVG, and the Click's protobuf messages are
read by about twenty lines of varint decoder.

The physics, the route model, the TCX writer and both Bluetooth protocols are pure
functions with no I/O, and are tested as such — which matters because no test here can
reach a radio. The force model is cross-checked against an independently derived
closed-form solution, and the reference values are ones a rider would recognise: 250 W
gives 34.6 km/h on the flat, and coasting a 6% descent settles at 49.6 km/h.

## Credit

The course tool and the 3D view are the exception to what follows. The tool's National
Grid conversion, TIFF reader and road-height method, and the whole 3D renderer in
`src/ride3d`, come from [golden-hour-ride](https://github.com/jamiemarsland/golden-hour-ride)
(MIT, © 2026 Jamie Marsland), with its licence alongside them. Its textures are from
Poly Haven (CC0), and it runs on Three.js (MIT).

Otherwise no source code here is copied from another project; what was used is factual. FTMS is
an open Bluetooth SIG standard. The Zwift shifters' UUIDs, `RideOn` handshake and
message encoding come from the reverse-engineering published by
[zwiftplay](https://github.com/ajchellew/zwiftplay) (no declared licence),
[Zwift_click_handling](https://github.com/jat255/Zwift_click_handling) (MIT) and, for
the Zwift Ride's keypad bitmap,
[Zword](https://github.com/Fuenfachsen/Zword_ZwiftRide-to-BLE-Keyboard) (GPL-3.0) —
facts about a wire format, read rather than copied. The
"track resistance" force model follows the approach documented in
[SHIFTR](https://github.com/JuergenLeber/SHIFTR) (GPL-3.0); the formulas here were
derived and written independently from that description.

Not affiliated with Zwift or Wahoo.
