import { useEffect, useId, useMemo, useState } from 'react';
import { Pune3DMap } from '../../components/Pune3DMap';
import { compassLabel } from '../../utils/osmRouting';
import { toClock } from './model';
import {
  EMPTY_CONTEXT, loadTrackingStopContext, publishedTrackingPath, servicesForTrackedBus,
  trackedArrivals, trackingStopDetails
} from './trackingData';
import TrackingWeather, { useTrackingWeather } from './TrackingWeather';
import { trackingCelestial } from '../../utils/trackingCelestial';
import './tracking.css';

function arrivalText(arrival, now) {
  const minutes = Math.ceil((arrival - now) / 60_000);
  return minutes <= 1 ? 'Due' : minutes + ' min';
}

export default function TrackingScreen({ bus, signal, services, loadingRoutes, reloadRoutes, now, userLocation, onLocate, onExit }) {
  const panelId = useId();
  const weather = useTrackingWeather(bus.coords);
  const [expanded, setExpanded] = useState(false);
  const [direction, setDirection] = useState('');
  const [selected, setSelected] = useState(null);
  const [mapTarget, setMapTarget] = useState(null);
  const [bearing, setBearing] = useState(bus.bearing);
  const [motionStatus, setMotionStatus] = useState('gps');
  const [shape, setShape] = useState(null);
  const [context, setContext] = useState(EMPTY_CONTEXT);
  const { matched, alternatives } = useMemo(
    () => servicesForTrackedBus(bus, services),
    [bus.workingCode, bus.routeNumber, services]
  );
  const service = matched || alternatives.find(({ key }) => key === direction) ||
    (alternatives.length === 1 ? alternatives[0] : null);
  const stops = useMemo(() => trackingStopDetails(service, context), [service, context]);
  const currentTime = Math.max(now, Date.now());
  const skyTime = Math.floor(currentTime / 30_000) * 30_000;
  const skyLng = Math.round(bus.coords[0] * 1000) / 1000;
  const skyLat = Math.round(bus.coords[1] * 1000) / 1000;
  const celestial = useMemo(() => trackingCelestial(skyTime, skyLng, skyLat), [skyTime, skyLng, skyLat]);
  const arrivals = trackedArrivals(bus, signal === 'live' ? matched : null, currentTime);
  const nextStop = stops.reduce((next, stop) => {
    const eta = arrivals.get(stop.stopIndex);
    return eta && (!next || eta < arrivals.get(next.stopIndex)) ? stop : next;
  }, null);
  const selectedStop = selected && selected.key === service?.key ? stops[selected.sequence] : null;
  const preview = selectedStop ?? nextStop;
  const previewArrival = preview && arrivals.get(preview.stopIndex);
  const coordinates = shape?.key === service?.key ? shape?.coordinates : null;
  const hasPath = Boolean(coordinates);
  const liveBuses = useMemo(() => [bus], [bus]);
  const route = useMemo(() => stops.length ? {
    stops, coordinates, selected: selectedStop?.sequence, next: nextStop?.sequence
  } : null, [stops, coordinates, selectedStop?.sequence, nextStop?.sequence]);

  useEffect(() => {
    if (!service) return undefined;
    let active = true;
    if (service.code) {
      publishedTrackingPath(service).then((line) => {
        if (active) setShape({ key: service.key, coordinates: line });
      });
      loadTrackingStopContext().then((data) => { if (active) setContext(data); });
    }
    return () => { active = false; };
  }, [service]);

  const selectStop = (sequence) => {
    const stop = stops[sequence];
    if (!stop) return;
    setSelected({ key: service.key, sequence });
    setMapTarget({ stop: stop.coords });
    setExpanded(true);
  };

  const showRoute = () => {
    setMapTarget({ overview: coordinates || stops.map((stop) => stop.coords) });
    setExpanded(false);
  };

  const head = Math.round(bus.bearing || 0);
  const gpsAge = Math.max(0, Math.floor((currentTime - bus.timestamp * 1000) / 1000));
  const gpsInterrupted = signal !== 'live';
  const locationStatus = signal === 'reconnecting' ? 'Reconnecting…' :
    signal === 'waiting' ? 'Waiting for bus GPS' : motionStatus === 'estimated' ? 'Estimated position' :
    motionStatus === 'stop' ? 'GPS near stop' : gpsAge > 180 ? 'Older GPS fix' : 'Live GPS';
  const equipment = [
    bus.busType === 'electric' ? 'Electric' : bus.busType === 'ac' ? 'AC bus' : 'Standard bus',
    bus.flags?.includes('a') && bus.busType !== 'ac' ? 'AC' : null,
    bus.flags?.includes('l') ? 'Low-floor' : null
  ].filter(Boolean).join(' · ');

  return (
    <div className="tracking-screen">
      <Pune3DMap liveBuses={liveBuses} trackedBusId={bus.id} trackingMode detailedStreets trackingPaused={gpsInterrupted}
        userLocation={userLocation} height="100%" onBearingChange={setBearing} onTrackedMotion={setMotionStatus}
        trackingRoute={route} trackingWeather={weather} trackingCelestial={celestial} trackingTarget={mapTarget} onSelectTrackedStop={selectStop} />

      <TrackingWeather weather={weather} night={celestial.sun.altitude <= -5} />

      <header className="tracking-topbar">
        <button type="button" className="track-circle-btn" onClick={onExit} aria-label="Exit live tracking">✕</button>
        <div className="tracking-title-pill tracking-route-title">
          <strong>Route {bus.routeNumber}</strong>
          <span>{service ? 'Towards ' + (service.to || stops.at(-1)?.name) : bus.vehicleLabel + ' · PMPML'}</span>
        </div>
        <button type="button" className="track-circle-btn" onClick={onLocate} aria-label="My location">◎</button>
      </header>

      {!expanded && <div className="tracking-gauges">
        <div className="compass-badge" title="Compass">
          <span className="compass-needle" style={{ transform: `rotate(${-bearing}deg)` }}>N▲</span>
        </div>
      </div>}

      <section className="tracking-bottom-card tracking-route-card" aria-label="Tracked bus details" data-expanded={expanded}>
        <div className="tracking-route-summary">
          <div className="tracking-route-kicker">
            <span role="status" className={`tag ${gpsInterrupted ? 'tag--soft' : 'tag--lime'}`}>{locationStatus}</span>
            <span>{gpsInterrupted ? 'Last GPS' : bus.vehicleLabel} · {gpsAge < 60 ? gpsAge + ' s' : Math.floor(gpsAge / 60) + ' min'} ago</span>
          </div>
          <div className="tracking-route-preview">
            <div>
              <small>{selectedStop ? 'Selected stop' : nextStop ? 'Next predicted stop' : 'PMPML ' + bus.routeNumber}</small>
              <strong>{preview?.name || (loadingRoutes ? 'Loading route and stops…' :
                service ? 'Live arrival unavailable' : 'Explore this bus route')}</strong>
            </div>
            {previewArrival && <span className="tracking-route-eta">{arrivalText(previewArrival, currentTime)}</span>}
          </div>
        </div>

        {expanded && <div id={panelId} className="tracking-route-scroll">
          {!matched && alternatives.length > 1 && (
            <label className="tracking-direction">
              <span>Choose a listed direction</span>
              <select value={direction} onChange={(event) => {
                setDirection(event.target.value); setSelected(null);
              }}>
                <option value="">Direction unavailable for this bus</option>
                {alternatives.map((item) => <option key={item.key} value={item.key}>
                  {item.from || item.stops[0].name} → {item.to || item.stops.at(-1).name}
                </option>)}
              </select>
            </label>
          )}

          {service && <>
            <section className="tracking-route-section">
              <div className="tracking-route-section-head">
                <h2>Route {service.number}</h2>
                <button type="button" className="tracking-route-secondary" onClick={showRoute}>Show full route</button>
              </div>
              <p>{service.from || stops[0]?.name} → {service.to || stops.at(-1)?.name}</p>
              <small>{stops.length} stops · {hasPath ? 'Published route path' : 'Path estimated from stops'}</small>
              {!matched && <small>Listed route · this bus’s direction is unavailable</small>}
            </section>

            {selectedStop && <section className="tracking-route-section tracking-selected-stop">
              <h2>{selectedStop.name}</h2>
              <p>{selectedStop.terminal ? 'Published bus terminus' : 'PMPML bus stop'}
                {selectedStop.terminal?.owner ? ' · ' + selectedStop.terminal.owner : ''}</p>
              <small>{previewArrival ? 'Live arrival at ' + toClock(previewArrival) : 'Live arrival unavailable for this stop'}</small>
              {!!selectedStop.routes.length && <small>Routes serving this stop · {selectedStop.routes.join(', ')}</small>}
            </section>}

            <section className="tracking-route-section">
              <h2>Stops in route order</h2>
              <ol className="tracking-stop-list">
                {stops.map((stop) => {
                  const arrival = arrivals.get(stop.stopIndex);
                  const isNext = stop.sequence === nextStop?.sequence;
                  const isSelected = stop.sequence === selectedStop?.sequence;
                  return <li key={stop.sequence}>
                    <button type="button" aria-pressed={isSelected} onClick={() => selectStop(stop.sequence)}>
                      <span className="tracking-stop-sequence" data-next={isNext}>{stop.sequence + 1}</span>
                      <span className="tracking-stop-name">
                        <strong>{stop.name}</strong>
                        {(isNext || stop.terminal) && <small>{isNext ? 'Next predicted stop' : 'Published terminus'}</small>}
                      </span>
                      {arrival && <span className="tracking-stop-eta">{arrivalText(arrival, currentTime)}</span>}
                    </button>
                  </li>;
                })}
              </ol>
            </section>
          </>}

          {!service && !loadingRoutes && alternatives.length === 0 && <section className="tracking-route-section">
            <p>No published stop list matched this live bus.</p>
            <button type="button" className="tracking-route-secondary" onClick={reloadRoutes}>Reload route data</button>
          </section>}

          <section className="tracking-route-section">
            <h2>Bus information</h2>
            <dl className="tracking-facts">
              <div><dt>Vehicle</dt><dd>{bus.vehicleLabel}</dd></div>
              <div><dt>Operator</dt><dd>{service?.operator || 'PMPML'}</dd></div>
              <div><dt>Type</dt><dd>{equipment}</dd></div>
              <div><dt>Heading</dt><dd>{compassLabel(bus.bearing)} · {head}°</dd></div>
              <div><dt>Last GPS fix</dt><dd>{toClock(bus.timestamp * 1000)} IST</dd></div>
              <div><dt>Speed</dt><dd>{bus.speedKmh == null ? 'Unavailable' : bus.speedKmh + ' km/h'}</dd></div>
              {service?.timing?.first && service?.timing?.last && (
                <div><dt>Scheduled hours</dt><dd>{service.timing.first}–{service.timing.last} IST</dd></div>
              )}
              {service?.timing?.freq && <div><dt>Scheduled frequency</dt><dd>{service.timing.freq}</dd></div>}
              {Number.isFinite(service?.timing?.trips) && <div><dt>Scheduled trips</dt><dd>{service.timing.trips}</dd></div>}
            </dl>
          </section>
          <p className="tracking-route-source">Route and arrival data · Reclaim City<br />
            Map data · <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a> ·{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>
          </p>
        </div>}

        <div className="tracking-route-actions">
          <button type="button" className="tracking-route-secondary" aria-expanded={expanded} aria-controls={expanded ? panelId : undefined}
            onClick={() => setExpanded((value) => !value)}>
            {expanded ? 'Hide route details' : stops.length ? `Route & stops · ${stops.length}` : 'Route & stops'}
          </button>
          <button type="button" className="green-cta-pill" onClick={onExit}>Done</button>
        </div>
      </section>
    </div>
  );
}
