# PacePune rider app handoff

**Project snapshot · 3 December 2026**  
**Audience · Antigravity build agent and admin dashboard implementer**

PacePune is a mobile-first commuter app for Pune. Riders can look up Pune Metro stations and PMPML bus stops, plan a trip, view live PMPML bus locations and available arrivals, and follow the legs of a journey. It runs as a React web app, can be installed as a Progressive Web App, and has Android packaging configured through Capacitor.

The rider checkout is a frontend prototype with working integrations for PMPML data and maps. The same interface also includes demo ticketing, device-local profiles, and sample crowd estimates. The admin dashboard is a new product surface. Its first job is to give operators visibility into the data the rider app already relies on and a way to publish service notices once a backend exists.

## 1. Rider experience

| Area | What a rider can do today | Data and behavior |
| --- | --- | --- |
| **Home** | Pick an origin and destination, swap them, see the current count of buses reporting through the feed, and open route results. The default example is Shivajinagar to EON IT Park. | The quick selectors use a bundled list of places. The live count comes from the PMPML vehicle snapshot. |
| **Trip planner and search** | Search named places, bus stops, and stations, or choose on the map. Open nearby stops with optional device location. Recent searches can be disabled or cleared. | The full planner combines bundled places and Metro stations with upstream PMPML stop data when available. |
| **Route options and details** | Compare direct trips and trips with one transfer. Sort by best, fastest, fare, or least walking. View the map, leg timeline, estimated arrival, and fare information. Save the route or start a journey. | The planner runs locally. It uses stop proximity and estimated travel times. The default corridor also includes bundled example itineraries. Generic transit plans can say “Check operator fare” when the app has no fare value. |
| **Last mile** | Compare auto, cycle, and walking alternatives on itineraries that expose a last-mile leg, then apply one to the trip. | The options and pricing are bundled estimates. Road geometry may be snapped by OSRM. |
| **Map and live tracking** | View Metro lines, stops, and live PMPML buses. Filter the home map by All, Metro, Bus, EV, or AC. Tap a live bus to follow it in a 3D view with heading and a forward camera. | PMPML locations are live when the feed is healthy. Aqua and Purple line paths are reference geometry. Bus type is estimated from upstream metadata, route labels, and registration patterns. The current bus decoder leaves speed unavailable. |
| **Stop details and timetable** | Inspect serving routes, available live departures, and published bus schedules by route and direction. Bus details can show upcoming stops and estimated times. Metro stations link to operator information on timings and fares. | Live bus ETAs depend on upstream predictions and a successful stop match. Scheduled operating hours and frequency come from the timetable catalogue. Some map preview badges use bundled sample times. |
| **Guided journey** | Start, resume, share, or end a trip. Follow walking, boarding, riding, exit, transfer, and last-mile steps. Choose a reporting bus for a bus leg and open tracking. | Steps advance manually. A selected reporting bus can trigger boarding or exit proximity reminders. The app checks reminders while it is open and can show device notifications when permitted. |
| **Arrival, history, and feedback** | Finish a journey, revisit prior trips, save a route, and leave a rating and note. | History and feedback stay on the device. A dashboard cannot retrieve existing entries from a central store. |
| **Tickets and passes** | Try a single ride or day pass, select passenger count, choose a demo UPI or card preference, and preview checkout, retries, a wallet, QR, and receipt. | Demo single ride is ₹20 and demo day pass is ₹70. Each QR contains a demo ticket reference. Checkout collects zero money and asks for zero payment details. For real travel the wallet points riders to the operator. |
| **Profile and settings** | Continue as a guest, try local phone-code onboarding, edit a profile, save places and routes, select a language, adjust text size, contrast, and motion, manage local data, and open help. | The phone code is generated on the device for the demo. English, Hindi, and Marathi cover common navigation and actions. Translation coverage varies by screen. |
| **Alerts and crowd insights** | View feed health, check whether saved bus routes have reporting vehicles, open operator notice links, and browse crowd estimates by line and departure. | Alerts currently surface GPS availability and operator links. Crowd cards use bundled sample data. There is no alert publishing or occupancy ingestion service in the checkout. |
| **Vehicle artwork** | Tap either vehicle on the home screen to open its controls. Toggle its lights and rain, use its washer, choose its destination, or drag across its windshield. Wipers run in sync, and the illustrated Metro sits above fading rails. | Both vehicle displays are decorative demos with their own settings. Their destination boards and controls have no effect on live vehicles or operations. |

### Main navigation

- The home shortcut bar provides **Home**, **Trip planner**, **Your tickets**, and **Crowd insights**.
- The menu opens a rider hub with planner, live map, timetable, alerts, crowd insights, saved items, tickets, profile, and settings.
- A useful demo starts with **Home → Find routes → Trip details → Start journey**. Use **Menu → Live map → Nearby stops → Stop details** to show departures and **Your tickets → Buy a ticket** to show demo checkout.

## 2. Data and integration boundaries

### Live PMPML fleet

The frontend reads Reclaim City vehicle snapshots through `fetchPmpmlJson()`. In web development, Vite proxies `/api/gtfs/*` to the maps origin. The Android native wrapper uses Capacitor HTTP to reach the upstream service directly. A hosted web deployment should provide a same-origin proxy or an equivalent API for the rider frontend.

| Data | Browser path | Used by |
| --- | --- | --- |
| Vehicle snapshot | `/api/gtfs/pmpml/live/vehicles.json` | Reporting-vehicle count, live map, follow-bus view, feed health, stop ETAs |
| Route catalogue | `/api/gtfs/pmpml/data/route_stops.json` | Search, trip planning, route directions, stops, and timetable |
| Timetable catalogue | `/api/gtfs/pmpml/data/timings.json` | Route number lookup, scheduled hours, frequency, and trip counts |

The rider shell attempts a vehicle refresh every **2 seconds** and skips overlapping requests. The upstream data may update on a different cadence. The decoder checks location bounds, record timestamps, snapshot freshness, and payload shape. A snapshot older than **180 seconds** is considered stale. If the snapshot contains vehicles, at least one GPS fix also has to pass a recency check. Preserve vehicle-level timestamps because a healthy snapshot may still include individual older positions.

Normalized vehicle fields include `id` and `vehicleLabel` (registration), `routeNumber`, `workingCode`, `busType`, `coords`, `bearing`, `speedKmh`, `timestamp`, `source`, and `stopEtas`. Coordinates are ordered `[longitude, latitude]`. Snapshot, vehicle, and normalized stop ETA timestamps are Unix seconds. Riders see dates and clocks formatted in Indian Standard Time.

The adapter joins route codes to public route numbers using the timings catalogue. ETA matching uses a working code and upstream stop index, with stop ID, name, and proximity checks. The current ETA lookup selects the first direction record for that working code when building the lookup. Carry the route code, direction, and stop sequence independently in any admin data model.

The live count is the number of decoded vehicles reported by the upstream snapshot. On failure the app provides an error and retry state and clears the live list. A feed outage should never be displayed as proof that every vehicle is off the road.

### Metro, routing, and map services

- The repository includes the Pune Metro **Aqua** and **Purple** lines, station coordinates, selected PMPML corridors, example trips, cycle docks, last-mile estimates, and crowd scenarios.
- MapLibre GL renders an OpenFreeMap vector basemap and local map styles. OpenStreetMap Overpass supplies Metro track geometry when available. OSRM supplies road geometry for map overlays with fallback paths when routing fails. These map integrations support visualization and routing geometry.
- The browser-side planner looks for nearby boarding and alighting stops and nearby transfer connections. It returns up to five generated transit options, may include a nearby walking option, and adds the example routes for the default trip. Travel times remain estimates.
- Live Metro train positions, train occupancy, and operator fare APIs are future integrations. The current Metro station screens link to operator information.

### Local persistence and offline behavior

- `localStorage` key `pacepune-rider-v1` stores the local profile, rider preferences, saved stops/routes, recent searches, demo tickets, journey state, journey history and feedback, payment preference, and a record of offline downloads.
- The service worker caches the application shell. Riders can explicitly download PMPML route stops and timings into the Cache API under `pacepune-transit-data-v1`. The catalogue loader tries upstream data, downloaded data, then bundled data.
- Offline access covers saved/local trip information and downloaded catalogue data. Live vehicle positions and ETAs require connectivity. External tile availability depends on the network.
- Location is requested through browser geolocation with permission controls. Screens can export rider data from the current browser. The checkout has no central rider database, account sync, SMS provider, payment processing, push subscription backend, or fleet write API.

## 3. Repository map

Paths here are relative to the PacePune folder.

| File | Role |
| --- | --- |
| [src/App.jsx](src/App.jsx) | Rider shell, screen switching, live fleet polling, home map, route results and details, tracking, crowd screen |
| [src/features/rider/ExploreScreens.jsx](src/features/rider/ExploreScreens.jsx) | Planner, search, nearby stops, map picking, bus and stop details, timetables, alerts |
| [src/features/rider/JourneyScreens.jsx](src/features/rider/JourneyScreens.jsx) | Guided journeys, arrival, history, feedback |
| [src/features/rider/TicketScreens.jsx](src/features/rider/TicketScreens.jsx) | Demo products, checkout, wallet, ticket QR, receipts and payment preferences |
| [src/features/rider/AccountScreens.jsx](src/features/rider/AccountScreens.jsx) | Rider hub, local onboarding/profile, saved items, settings, offline data, privacy, help |
| [src/features/rider/useRiderWorkspace.js](src/features/rider/useRiderWorkspace.js) | Rider state, navigation helpers, persistence, journey and notification actions |
| [src/features/rider/model.js](src/features/rider/model.js) | Data models, catalogue loading, planning, live departure matching, demo ticket generation |
| [src/utils/pmpmlClient.js](src/utils/pmpmlClient.js) and [src/utils/osmRouting.js](src/utils/osmRouting.js) | Native/web data fetching, feed normalization and freshness, distance, road and rail geometry |
| [src/components/Pune3DMap.jsx](src/components/Pune3DMap.jsx) and [src/data/paceMapStyle.js](src/data/paceMapStyle.js) | Map rendering, markers, geometry and bus-follow camera |
| [src/data/puneTransitData.js](src/data/puneTransitData.js) | Bundled transit reference data and demo scenarios |
| [src/features/bus-front/HomeBusHero.jsx](src/features/bus-front/HomeBusHero.jsx) | Home bus/Metro artwork and per-vehicle controls |
| [public/sw.js](public/sw.js), [vite.config.js](vite.config.js), and [capacitor.config.json](capacitor.config.json) | Service worker, web development proxy, Android wrapper configuration |

**Stack** · React 18, Vite 6, MapLibre GL 4, JavaScript/JSX, CSS, QRCode, Capacitor 6, and GitHub Actions for Android APK builds.

```bash
npm install
npm run dev
npm run build
```

Development runs on `http://localhost:5173`. The production bundle goes into `dist/`. This snapshot was checked against the source and a successful production build. The build emitted Vite’s main-bundle size warning. The review covered code and build output, with live availability dependent on the external services.

## 4. Admin dashboard scope for Antigravity

Build a separate, desktop-oriented operations interface around the existing rider app. Ship **Overview**, **Live Fleet**, **Routes and Stops**, and **Service Notices** first.

| Admin module | First version | Integration design |
| --- | --- | --- |
| **Overview** | Show reporting vehicle count, feed status and last successful snapshot. Summarize route coverage and list stale or unavailable sources. | Derive counts from normalized fleet and catalogue data. Treat “no current data” as a separate state from zero reporting vehicles. |
| **Live Fleet** | Pair a map with a searchable table. Filter by route and reported or inferred vehicle type. Open a vehicle to inspect registration, route code, heading, last fix, and available stop predictions. | Use the current feed as read-only. Show feed age and vehicle age separately. Keep speed blank when the feed does not provide it. |
| **Routes and Stops** | Browse route numbers, directions, ordered stops, operating hours, frequency, and available stop IDs. Show whether catalogue data is upstream, cached, or unavailable. | Keep upstream records read-only initially. Store any future local overrides separately with source and update time. |
| **Service Notices** | Draft, preview, publish, schedule, expire, or archive notices. Target an operator, a line, a route, a direction, or a stop. Include severity, affected service, effective window, and bilingual fields when needed. | This is a new write workflow. Protect staff actions with admin authentication and authorization. Give the rider app a public read endpoint for published, currently effective notices. Wire that data into its existing Alerts screen before counting rider delivery as complete. |

### Suggested contracts for new work

These are proposed shapes. The existing rider app uses the upstream proxy paths documented above.

- **Fleet read model** — snapshot timestamp, last successful fetch, source, status, reporting count, fetch error, and normalized vehicles. Include the original GPS timestamp for each vehicle.
- **Catalogue read model** — operator, route ID, public route number, direction ID, ordered stop IDs, stop coordinates, timings, source, and version or fetch time.
- **Notice record** — ID, severity, lifecycle state, operator, optional line/route/stop targets, title and body, start/end timestamps, public link if supplied, author, and audit timestamps.
- **Access** — separate staff identities from riders. A read-only observer can view data. Publishing and administrative settings require authorized staff. Record notice publish, edit, archive, and expiry actions.
- **Future modules** — add verified crowd reporting, rider support, journey analytics, and ticket operations when their shared data sources exist. Device-local profile, feedback, and demo checkout records should never be counted as production accounts, submissions, tickets, or revenue.

### MVP acceptance checks

1. A healthy PMPML snapshot shows actual reporting vehicles, the timestamp, and provenance.
2. The dashboard distinguishes healthy, empty, stale, and failed responses. Route catalogue views remain usable during a vehicle-feed outage.
3. A staff user can find a route by public number, select its direction, and verify stop order and timetable details.
4. An authorized user can publish a targeted notice with an effective window. The rider app can retrieve it, and the notice disappears from the public active list after expiry.
5. Users without publish permission cannot change notices. The audit history records successful staff changes.
6. Missing speed, unpublished fare data, and unconfigured integrations appear as unavailable. Demonstration fixtures are labeled in the UI.

## 5. Prompt to paste into Antigravity

> Build the admin dashboard for the PacePune rider app described in this handoff. In the existing project, read the files listed in the repository map before choosing an architecture. Create a separate desktop-first admin surface. Keep the current mobile rider flows working.
>
> Implement Overview, Live Fleet, Routes and Stops, and Service Notices. Use the current PMPML Reclaim City snapshot and route catalogue through a shared read adapter. Show reporting counts, feed freshness, individual vehicle GPS freshness, route directions, ordered stops, and published timetable details. Handle empty, stale, and unavailable data explicitly. Use compact tables and a map for fleet inspection.
>
> Service notices are a new backend capability. Implement protected staff create, preview, publish, schedule, expire, and archive actions. Expose active notices to the rider app through a public read endpoint, with route and stop targeting. Add audit timestamps and staff permissions. Use the rider Alerts screen as the first integration point.
>
> The rider app is React/Vite with MapLibre, a PWA service worker, and a Capacitor Android wrapper. Its current rider account, ticket QR, checkout, crowd figures, and local feedback are demo or device-local features. Keep those limitations visible in the dashboard. Include build and verification steps and document where real upstream data is available and where new integrations are required.
