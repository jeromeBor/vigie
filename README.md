# Vigie

A live fleet chart that keeps working offline. Ships move on an OpenLayers map as MQTT messages arrive, orders go back to them over the same broker, and zones drawn without a connection are sent when it returns.

*[Version française](README.fr.md)*

![Live chart: a diverted ship and two watched zones](docs/live.png)

![Alerts, with the night palette](docs/alerts-night.png)

This is a personal demo. The ships are fictional and simulated, and the code was written for this repository.

## Online demo

The link is in the "About" box of this repository. The demo is a static build hosted on GitHub Pages, so the ships, the MQTT broker and the API are simulated in the browser tab. Everything above them (stream, stores, chart, offline queue) is the same code as the full version below, which talks to a real broker over WebSocket.

## Run it

You need Node 22 (22.22.3 or later). Nothing else: the broker and the ship simulator are included.

```bash
npm install
npm run build
npm start        # http://localhost:3000
```

`npm run dev` starts the same thing with hot reload, without the service worker.

**To see the offline mode**, open the production build, wait a few seconds, then set the network to "Offline" in the browser's dev tools. Draw a zone, reload the page, and go back online.

## What is in it

| | |
|---|---|
| Nuxt 4, Vue 3, TypeScript | Client-rendered app, with a small REST API served by Nitro |
| Vuetify 4 | Interface, day and night themes |
| Pinia | Live state: positions, selection, alerts |
| TanStack Query | Server state: ship registry, zones, queue of unsent changes |
| MQTT.js, Aedes | Live positions, orders and their acknowledgements |
| OpenLayers | Chart, drawing, selection, planned courses |
| Workbox, IndexedDB | Offline app shell and offline data |
| Vitest, Cypress | Unit and component tests, end-to-end tests |

## How it fits together

```mermaid
flowchart LR
  sim[Ship simulator] <-->|state, command, ack| broker[MQTT broker]
  broker <-->|WebSocket| stream[Fleet stream]
  api[Nitro API] <-->|REST| query[TanStack Query]
  subgraph Browser
    stream --> pinia[Pinia]
    pinia --> map[OpenLayers chart]
    query --> map
    pinia <--> idb[(IndexedDB)]
    query <--> idb
    sw[Service worker] -. app shell, basemap .-> map
  end
```

```
app/services     MQTT stream, IndexedDB, chart layers: plain TypeScript, no Vue
app/models       One file per API resource: its routes, and the check of what they return
app/stores       Pinia
app/composables  TanStack Query composables, the only users of the models, and the MQTT wiring
app/helpers      Small pure functions: formatting, HTTP errors, projection
app/utils        Fleet rules and vocabulary: zone alerts, pending zones, labels, palette
app/demo         In-browser broker and API for the online demo
shared/          Zod contracts, topics, geometry and ship simulation, used on both sides
simulator/       MQTT broker and simulator process, run by Node 22 directly from TypeScript
```

## Choices worth explaining

**MQTT messages are batched.** The stream keeps the latest message of each ship and hands them over once per frame, so the number of renders does not depend on the number of messages. Positions sit in a shallow ref that is replaced once per batch. See [`fleetStream.ts`](app/services/fleetStream.ts).

**Nothing from the network is trusted.** Each message goes through a Zod schema. Malformed, late or duplicate ones are dropped. The models reject an API response that does not match its schema.

**Models describe the API, composables use it.** A model knows its routes and its data, and nothing about Vue or caching. Only the TanStack Query composables may import one, and ESLint enforces it. Models receive the function that sends requests, so the online demo swaps that function and keeps the same models. See [`app/models`](app/models).

**Orders are never queued offline; zones are.** An order sent an hour late would steer a ship on an outdated picture, so the button is disabled. A zone is still right later, so it waits.

**The offline queue is TanStack Query's own.** Unsent changes are stored in IndexedDB and resumed after a reload, in order. The client picks zone ids and the API uses `PUT`, so sending twice is harmless. What the user sees is the server's list with pending changes replayed on top, which leaves nothing to roll back. See [`useZones.ts`](app/composables/useZones.ts).

**One owner per kind of data.** The service worker caches files, IndexedDB holds data. API responses are not cached twice.

**The basemap is a local file.** It is cropped from Natural Earth, so the chart needs no tile server and is complete offline.

## Tests

```bash
npm test             # unit and component tests
npm run test:coverage
npm run build && npm run e2e
npm run lint && npm run typecheck
```

The Cypress suite runs against a real broker with the simulator turned off. The tests publish the ships' messages themselves, which makes every position predictable.

## Settings

| Variable | Default | |
|---|---|---|
| `FLEET_SIZE` | `60` | Number of ships, up to 10,000 |
| `TICK_MS` | `1000` | Time between two updates |
| `TIME_SCALE` | `240` | Simulated seconds per real second |
| `MQTT_PORT` | `9001` | Broker port |
| `NUXT_PUBLIC_MQTT_URL` | port 9001 of the current host | Broker URL, read at build time |

## Publishing the demo

Set the source to **GitHub Actions** in Settings > Pages. Every push to `main` that passes lint, types and unit tests then publishes the demo. To build it locally, run `npm run build:demo`: the result is in `.output/public`.

## Limits

- The broker and the API have no authentication. They are meant for a local demo.
- Alerts are computed in the browser, so they are only raised while the app is open.
- Ships are drawn on a 2D canvas. Beyond a few thousand, a WebGL layer would be the next step.

## Credits

Coastlines: [Natural Earth](https://www.naturalearthdata.com/), public domain. Typeface: [B612](https://b612-font.com/), SIL Open Font License. Code: [MIT](LICENSE).
