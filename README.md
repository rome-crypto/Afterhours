# Afterhours — a night out in Lower Manhattan

[Plan a night](https://rome-crypto.github.io/Afterhours/) · [Route tests](model.test.js) · [API tests](api.test.js)

Build a shared itinerary without a login. Find a stop on the map, compare walking time and cost, then reorder the night to avoid arriving after closing.

![Afterhours: three stops, walking route and per-person cost](preview.png)

**Demo data:** The ten venues, prices and hours are fictional. Street geometry is real. The route is an estimate, not pedestrian navigation or a live event listing.

## Try it

1. Clear the example and choose 20:00. Add Static Club, then Paper Moon from the venue list or map. On a phone, use **Map**, **Itinerary** and **Venues** to jump between sections.
2. The gallery closes before you can finish. Select **Optimize order** to visit it first. Check the wait before the club opens.
3. Use **Share night** or download the itinerary. A `+1` time belongs to the next day.

See the [night guide design notes](DESIGN.md) for the UI references and map hierarchy.

## Run locally

Use Node.js 22.13+ and npm.

```sh
npm ci
npm test
npm run build
npm start
```

Visit http://127.0.0.1:3000. Set `PORT` to run alongside another server. `npm run dev` starts the frontend alone. `npm run pages` tests and regenerates `docs/` for GitHub Pages.

## How it works

- **Map:** Leaflet renders local polylines without an external tile service. `roads.json` is a rounded subset of [NYC Open Data street centerlines](https://data.cityofnewyork.us/d/inkn-q76z) from Lower Manhattan, retrieved December 2026. Street-label anchors also come from these centerlines. Data source: City of New York, [terms of use](https://www.nyc.gov/home/terms-of-use.page).
- **Routing:** `model.js` builds a bidirectional graph and uses A* with local planar distances. Stops connect to nearby vertices. Each walking leg assumes 75 metres per minute. Street access restrictions, crossings, construction and traffic are not modeled.
- **Scheduling:** Times are minutes since local midnight, including values above 1440. The optimizer checks every order for up to six stops (720 permutations), penalizing closing conflicts first, then scoring finish time and walking minutes. Routes between stops are cached.
- **Persistence:** Save writes to local storage. GitHub Pages and Vite dev share a URL fragment. The loopback Node server stores immutable snapshots in SQLite (`DB_FILE`, default `projects.sqlite`). Anyone with the link can read the snapshot if they can reach the server.

`POST /api/projects` accepts e.g. `{"start":1200,"ids":[5,0]}`. `GET /api/projects/:id` returns the plan and recomputed summary. The API rejects invalid times, unknown or duplicate stops and oversized payloads. Tests use an in-memory database.
