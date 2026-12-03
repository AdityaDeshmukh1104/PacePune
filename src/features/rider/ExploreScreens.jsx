import { useCallback, useMemo, useState } from 'react';
import { BusIcon, ExploreIcon, MetroIcon, SavedIcon, TripsIcon } from '../../components/Icons.jsx';
import { Pune3DMap } from '../../components/Pune3DMap.jsx';
import { compassLabel, distanceKm } from '../../utils/osmRouting.js';
import { METRO_INFO, OFFICIAL_TICKETS, normalizeSearch, stopDepartures, toClock } from './model.js';
import { Button, Empty, Panel, RiderPage, Row, Section, Tabs, modeIcon, useText } from './ui.jsx';

function endpointLabel(endpoint) {
  return endpoint === 'from' ? 'From' : 'To';
}

function Planner({ app }) {
  const t = useText();
  const { go, planner, openSearch, executePlan } = app;
  return <RiderPage title="Trip planner" subtitle="Choose where you want to start and end." back={() => go('hub')}
    footer={<Button onClick={executePlan} disabled={planner.from.id === planner.to.id}>Find routes</Button>}>
    <Panel className="rider-ticket-head">
      <Row title={planner.from.name} detail={t('From')} icon={<ExploreIcon size={17} />} onClick={() => openSearch('from')} />
      <Row title={planner.to.name} detail={t('To')} icon={<TripsIcon size={17} />} onClick={() => openSearch('to')} />
    </Panel>
    <div className="rider-space"><Button secondary onClick={() => app.setPlanner({ from: planner.to, to: planner.from })}>Swap stops</Button></div>
    {planner.from.id === planner.to.id && <p className="rider-callout">Choose two different stops.</p>}
    {app.rider.places.length > 0 && <Section title="Saved places"><Panel>{app.rider.places.map((place) =>
      <Row key={place.id} title={place.name} detail={place.area} icon={<SavedIcon size={16} />}
        onClick={() => app.setPlanner({ ...planner, to: place })} />)}</Panel></Section>}
  </RiderPage>;
}

function Search({ app }) {
  const [query, setQuery] = useState('');
  const t = useText();
  const { searchPurpose, go, places, rider, choosePlace } = app;
  const q = normalizeSearch(query);
  const found = q ? places.filter((place) => normalizeSearch(place.name + ' ' + place.area).includes(q)).slice(0, 18) : [];
  const purposeLabel = searchPurpose === 'save' ? 'Save a place' : searchPurpose === 'stop' ? 'Find a stop' : 'Choose a stop';
  const back = searchPurpose === 'save' ? 'saved' : searchPurpose === 'stop' ? 'live-map' : 'planner';
  return <RiderPage title={purposeLabel} subtitle={['from', 'to'].includes(searchPurpose) ? t(endpointLabel(searchPurpose)) : undefined}
    back={() => go(back)} footer={<Button secondary onClick={() => go('pick-map')}>Choose on map</Button>}>
    <label className="rider-field">{t('Search')}<input type="search" placeholder="Place or station name"
      value={query} onChange={(event) => setQuery(event.target.value)} /></label>
    {q && !found.length && <Empty icon={<ExploreIcon />} title="No matches found">
      <p>Try a nearby landmark, a stop name or another spelling.</p>
    </Empty>}
    <Section title={q ? 'Search results' : rider.recent.length ? 'Recent places' : 'Popular places'}>
      <Panel>{(q ? found : rider.recent.length ? rider.recent : places.slice(0, 6)).map((place) => (
        <Row key={place.id} title={place.name} detail={place.area} icon={place.type === 'Bus stop' ? <BusIcon size={17} /> : <ExploreIcon size={17} />}
          onClick={() => choosePlace(place)} />
      ))}</Panel>
    </Section>
  </RiderPage>;
}

function LiveMap({ app, picking }) {
  const [filter, setFilter] = useState('All');
  const [choice, setChoice] = useState(null);
  const { go, liveFeed, userLocation, showStop, showBus, choosePlace, online, openSearch } = app;
  const onStop = useCallback((stop) => picking ? setChoice(stop) : showStop(stop, 'live-map'), [picking, showStop]);
  const onBus = useCallback((bus) => showBus(bus, 'live-map'), [showBus]);
  const busMode = filter === 'EV' ? 'electric' : filter === 'AC' ? 'ac' : null;
  const buses = useMemo(() => busMode ? liveFeed.vehicles.filter((bus) => bus.busType === busMode) : liveFeed.vehicles, [busMode, liveFeed.vehicles]);
  const mode = ['All','Metro','Bus'].includes(filter) ? filter.toLowerCase() : 'bus';
  return <RiderPage title={picking ? 'Choose on map' : 'Live map'} back={() => go(picking ? 'search' : 'hub')}>
    <div className="rider-map rider-map--large"><Pune3DMap height="min(53dvh, 450px)" modeFilter={mode}
      liveBuses={buses} userLocation={userLocation} onSelectStop={onStop} onSelectBus={picking ? undefined : onBus} /></div>
    <Tabs items={['All', 'Metro', 'Bus', 'EV', 'AC']} value={filter} onChange={setFilter} label="Map filters" />
    {picking ? <Section title="Selected stop">
      {choice ? <Panel><Row title={choice.name} detail={choice.type} />
        <div className="rider-padded"><Button onClick={() => choosePlace(choice)}>Use this stop</Button></div></Panel>
        : <p className="rider-meta">Tap a station or stop on the map.</p>}
    </Section> : <>
      {!online || (!liveFeed.ok && !liveFeed.loading) ? <p className="rider-callout">
        Live GPS is unavailable. <button type="button" className="rider-link" onClick={() => go('offline-status')}>View offline options</button>
      </p> : <p className="rider-meta">{liveFeed.loading ? 'Connecting to live bus data…' : liveFeed.totalCount + ' buses reporting GPS'}</p>}
      <Panel>
        <Row title="Nearby stops" detail="Browse station and stop details" icon={<ExploreIcon size={18} />} onClick={() => go('nearby')} />
        <Row title="Search" detail="Find a named stop or station" icon={<BusIcon size={18} />} onClick={() => openSearch('stop')} />
      </Panel>
      {!!buses.length && <Section title="Live buses"><Panel>
        {buses.slice(0, 4).map((bus) => <Row key={bus.id} title={'Route ' + bus.routeNumber} detail={bus.vehicleLabel}
          icon={<BusIcon size={17} />} onClick={() => showBus(bus, 'live-map')} />)}
      </Panel></Section>}
    </>}
  </RiderPage>;
}

function Nearby({ app }) {
  const { go, userLocation, services, showStop, handleLocateMe, rider } = app;
  const list = useMemo(() => {
    const indexed = new Map();
    for (const service of services) for (const stop of service.stops) {
      if (!indexed.has(stop.id)) indexed.set(stop.id, { ...stop, type: service.mode === 'bus' ? 'Bus stop' : 'Metro station' });
    }
    const items = [...indexed.values()];
    return userLocation ? items.map((stop) => ({ ...stop, km: distanceKm(userLocation, stop.coords) }))
      .sort((a, b) => a.km - b.km).slice(0, 16) : items.slice(0, 12);
  }, [services, userLocation]);
  return <RiderPage title="Nearby stops" subtitle={userLocation ? 'Sorted by distance from you.' : 'Browse stops, or use your location to find the nearest ones.'}
    back={() => go('live-map')}>
    {!userLocation && rider.prefs.allowLocation && <Button secondary onClick={handleLocateMe}>Use my location</Button>}
    <Section title="Stops and stations"><Panel>{list.map((stop) =>
      <Row key={stop.id} title={stop.name} detail={stop.type} icon={modeIcon(stop.type === 'Bus stop' ? 'bus' : 'metro')}
        end={stop.km != null ? <small className="rider-meta">{stop.km.toFixed(1)} km</small> : undefined}
        onClick={() => showStop(stop, 'nearby')} />)}</Panel></Section>
  </RiderPage>;
}

function StopDetails({ app }) {
  const { focusStop: stop, services, liveFeed, go, showBus, showTimetable, rider, togglePlace, startFromStop } = app;
  const departures = useMemo(() => stop ? stopDepartures(stop, liveFeed.vehicles, services) : [], [stop, liveFeed.vehicles, services]);
  const matched = useMemo(() => services.filter((service) =>
    stop && service.stops.some((item) => item.id === stop.id || (stop.coords && distanceKm(item.coords, stop.coords) < .065))
  ), [stop, services]);
  const focusRoute = useMemo(() => {
    if (!stop?.coords || !matched.length) return null;
    const service = matched.find((item) => stop.type?.includes('Metro') ? item.mode !== 'bus' : item.mode === 'bus') || matched[0];
    const index = service.stops.findIndex((item) => item.id === stop.id || distanceKm(item.coords, stop.coords) < .065);
    const next = service.stops[index + 1] || service.stops[index - 1];
    return next && index >= 0 ? { legs: [{ mode: service.mode, coords: [stop.coords, next.coords] }] } : null;
  }, [stop, matched]);
  if (!stop) return <RiderPage title="Stop details" back={() => go('live-map')}><Empty title="Select a stop on the map" /></RiderPage>;
  const metro = stop.type ? stop.type.includes('Metro') : matched.some(({ mode }) => mode !== 'bus');
  const unique = [...new Map(matched.filter(({ mode }) => metro ? mode !== 'bus' : mode === 'bus')
    .map((service) => [service.number, service])).values()].slice(0, 12);
  const saved = rider.places.some(({ id }) => id === stop.id);
  return <RiderPage title={stop.name} subtitle={metro ? 'Pune Metro station' : stop.type || 'PMPML bus stop'}
    action={<button type="button" className="rider-icon-button" aria-label={saved ? 'Remove saved stop' : 'Save stop'}
      aria-pressed={saved} onClick={() => togglePlace(stop)}><SavedIcon size={18} /></button>}
    back={() => go(app.stopBack)} footer={<Button onClick={() => startFromStop(stop)}>Plan from this stop</Button>}>
    {focusRoute && app.online && <div className="rider-map"><Pune3DMap activeRoute={focusRoute} height="190px" compact /></div>}
    {metro ? <Section title="Lines and timings"><Panel>
      {unique.map((service) => <Row key={service.key} title={service.number} detail={'Towards ' + service.stops.at(-1).name} icon={<MetroIcon size={18} />} />)}
      <a className="rider-row rider-link" href={METRO_INFO} target="_blank" rel="noreferrer">Open Pune Metro for fares and train timings ↗</a>
    </Panel></Section> : <>
      <Section title="Live departures">
        {departures.length ? <Panel>{departures.slice(0, 10).map((bus) =>
          <Row key={bus.id} title={'Route ' + bus.routeNumber} detail={'Towards ' + bus.destination}
            icon={<BusIcon size={17} />} end={<span className="rider-badge">{Math.max(0, Math.ceil((bus.arrival - Date.now()) / 60_000))} min</span>}
            onClick={() => showBus(bus, 'stop')} />)}</Panel>
          : <p className="rider-callout">No live arrival estimates for this stop right now.</p>}
      </Section>
      <Section title="Bus routes"><Panel>{unique.length ? unique.map((service) =>
        <Row key={service.key} title={'Route ' + service.number} detail={service.to || service.stops.at(-1).name}
          icon={<BusIcon size={17} />} onClick={() => showTimetable(service.number, 'stop')} />)
        : <Row title="Browse timetables" onClick={() => showTimetable('', 'stop')} />}</Panel></Section>
    </>}
  </RiderPage>;
}

function BusDetails({ app }) {
  const { focusBus: original, go, liveFeed, startBusTracking, showTimetable, services } = app;
  const current = liveFeed.vehicles.find(({ id }) => id === original?.id);
  const bus = current || original;
  if (!bus) return <RiderPage title="Bus details" back={() => go('live-map')}><Empty title="Select a bus on the map" /></RiderPage>;
  const working = services.find((service) => service.code === bus.workingCode && service.directionIndex === 0);
  const upcoming = bus.stopEtas?.filter(([, eta]) => eta * 1000 >= Date.now())
    .map(([index, eta]) => ({ stop: working?.stops.find(({ stopIndex }) => stopIndex === index), eta })).filter(({ stop }) => stop) || [];
  return <RiderPage title={'Route ' + bus.routeNumber} subtitle={bus.vehicleLabel + (working?.to ? ' · Towards ' + working.to : '')}
    back={() => go(app.busBack)} footer={<Button disabled={!current} onClick={() => startBusTracking(bus, 'bus-details')}>Track this bus</Button>}>
    <div className="rider-map"><Pune3DMap modeFilter="bus" liveBuses={current ? [bus] : []} trackedBusId={current?.id} trackingMode={Boolean(current)} height="260px" compact /></div>
    <Panel>
      <Row title={current ? 'Live GPS' : 'Last known GPS'} detail={'Position at ' + toClock(bus.timestamp * 1000)} icon={<BusIcon size={18} />} />
      <Row title="Heading" detail={compassLabel(bus.bearing) + ' · ' + bus.bearing + '°'} />
      <Row title="Speed" detail={bus.speedKmh == null ? 'Unavailable in this feed' : bus.speedKmh + ' km/h'} />
    </Panel>
    {current && upcoming.length > 0 && <Section title="Upcoming stops"><Panel>{upcoming.slice(0, 5).map(({ stop, eta }) =>
      <Row key={stop.id + eta} title={stop.name} end={<span className="rider-badge">{toClock(eta * 1000)}</span>} />)}</Panel></Section>}
    <div className="rider-space"><Button secondary onClick={() => showTimetable(bus.routeNumber, 'bus-details')}>Bus timetable</Button></div>
  </RiderPage>;
}

function Timetable({ app }) {
  const [filter, setFilter] = useState(app.timetableNumber);
  const [workingKey, setWorkingKey] = useState('');
  const matches = useMemo(() => {
    const target = normalizeSearch(filter);
    const results = app.services.filter((service) => service.mode === 'bus' &&
      (!target || normalizeSearch(service.number).startsWith(target)));
    if (!target) return [...new Map(results.map((service) => [service.number, service])).values()]
      .sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true })).slice(0, 28);
    const exact = results.filter((service) => normalizeSearch(service.number) === target);
    return (exact.length ? exact : results).slice(0, 30);
  }, [filter, app.services]);
  const working = matches.find(({ key }) => workingKey === key) ||
    (matches.length && matches.every(({ number }) => number === matches[0].number) ? matches[0] : null);
  const timing = working?.timing;
  return <RiderPage title="Bus timetable" subtitle="Published route patterns and scheduled operating hours."
    back={() => app.go(app.timetableBack)}>
    <label className="rider-field">Route number<input type="search" value={filter} placeholder="Search e.g. 165"
      onChange={(event) => { setFilter(event.target.value); setWorkingKey(''); }} /></label>
    {!matches.length && <Empty icon={<BusIcon />} title="No matching routes"><p>Try a different route number.</p></Empty>}
    {matches.length > 0 && <Section title="Direction"><label className="rider-field"><span className="rider-sr">Direction</span>
      <select value={working?.key || ''} onChange={(event) => setWorkingKey(event.target.value)}>
        <option value="">Choose a route and direction</option>
        {matches.map((service) => <option key={service.key} value={service.key}>{service.number} · {service.from || service.stops[0].name} → {service.to || service.stops.at(-1).name}</option>)}
      </select></label></Section>}
    {working && <>
      <Section title="Schedule"><Panel>{timing ? <>
        <Row title="First and last departure" detail={(timing.first || '—') + '–' + (timing.last || '—') + ' IST'} />
        <Row title="Scheduled frequency" detail={timing.freq || 'Varies'} />
        <Row title="Scheduled trips" detail={String(timing.trips ?? 'Unavailable')} />
      </> : <Row title="Schedule unavailable" detail="The stop list is available. Check the operator for current hours." />}</Panel></Section>
      <Section title="Stops"><Panel>{working.stops.map((stop, index) => <Row key={stop.id + index} title={stop.name} end={<span className="rider-meta">{index + 1}</span>}
        onClick={() => app.showStop({ ...stop, type: 'PMPML bus stop' }, 'timetable')} />)}</Panel></Section>
    </>}
  </RiderPage>;
}

function Alerts({ app }) {
  const [filter, setFilter] = useState('All services');
  const routeNumbers = app.rider.routes.flatMap(({ route }) => route.legs.filter((leg) => leg.mode === 'bus').map((leg) => leg.routeNumber || leg.title.match(/\b\d+\b/)?.[0])).filter(Boolean);
  const routesReporting = new Set(app.liveFeed.vehicles.map(({ routeNumber }) => routeNumber));
  return <RiderPage title="Service alerts" subtitle="GPS feed health and official operator notices." back={() => app.go('hub')}>
    <Tabs items={['All services', 'My routes']} value={filter} onChange={setFilter} label="Service alerts filter" />
    <Section title="Live feed"><Panel>
      <Row title={app.liveFeed.loading ? 'Connecting to PMPML' : app.liveFeed.ok ? 'PMPML live GPS available' : 'Live GPS unavailable'}
        detail={app.liveFeed.ok ? app.liveFeed.totalCount + ' buses reporting' : 'Check the operator for service status.'} icon={<BusIcon size={18} />} />
      {filter === 'My routes' && (routeNumbers.length ? [...new Set(routeNumbers)].map((number) =>
        <Row key={number} title={'Route ' + number} detail={routesReporting.has(number) ? 'A bus is reporting GPS' : 'No GPS for this route right now'} />)
        : <Row title="No followed routes" detail="Save routes from trip details to see their GPS availability." />)}
    </Panel></Section>
    <Section title="Operator notices"><Panel>
      <a className="rider-row rider-link" href={OFFICIAL_TICKETS} target="_blank" rel="noreferrer">PMPML official app ↗</a>
      <a className="rider-row rider-link" href={METRO_INFO} target="_blank" rel="noreferrer">Pune Metro official updates ↗</a>
    </Panel></Section>
  </RiderPage>;
}

export const exploreScreens = {
  planner: Planner, search: Search, 'live-map': LiveMap, 'pick-map': (props) => <LiveMap {...props} picking />,
  nearby: Nearby, stop: StopDetails, 'bus-details': BusDetails, timetable: Timetable, alerts: Alerts
};
