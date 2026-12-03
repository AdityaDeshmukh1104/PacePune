import { useEffect, useMemo, useState } from 'react';
import {
  AutoIcon,
  BackIcon,
  BusIcon,
  CrowdIcon,
  CycleIcon,
  ExploreIcon,
  MetroIcon,
  NavArrowIcon,
  RefreshIcon,
  SavedIcon,
  SwapIcon,
  TripsIcon,
  WalkIcon
} from './components/Icons';
import { Pune3DMap } from './components/Pune3DMap';
import {
  CROWD_LINES,
  LAST_MILE_OPTIONS,
  PLACES
} from './data/puneTransitData';
import HomeBusHero from './features/bus-front/HomeBusHero';
import { accountScreens } from './features/rider/AccountScreens';
import { exploreScreens } from './features/rider/ExploreScreens';
import { journeyScreens } from './features/rider/JourneyScreens';
import { ticketScreens } from './features/rider/TicketScreens';
import { buildPlans, makeTrip, toClock, tripKey } from './features/rider/model';
import { useRiderWorkspace } from './features/rider/useRiderWorkspace';
import TrackingScreen from './features/rider/TrackingScreen';
import { Button, Empty, Language, RiderPage } from './features/rider/ui';
import './features/rider/rider.css';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  distanceKm,
  fetchLivePmpmlBuses
} from './utils/osmRouting';

const BAR_COLORS = {
  Low: '#1E7A5E',
  Moderate: '#D9A05B',
  High: '#7662A8'
};

function TicketIcon({ size = 19 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8z" />
      <line x1="9" y1="6" x2="9" y2="18" strokeDasharray="2 2" />
    </svg>
  );
}

function MenuLinesIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="12" x2="15" y2="12" />
      <line x1="4" y1="17" x2="18" y2="17" />
    </svg>
  );
}

const riderScreens = { ...accountScreens, ...exploreScreens, ...journeyScreens, ...ticketScreens };

export default function App() {
  const [screen, setScreen] = useState('home');
  const [modeFilter, setModeFilter] = useState('all');
  const [homeCity3D, setHomeCity3D] = useState(false);
  const [busTypeFilter, setBusTypeFilter] = useState('all');
  const [selectedStop, setSelectedStop] = useState(null);
  const [trackedBusId, setTrackedBusId] = useState(null);
  const [trackingBack, setTrackingBack] = useState('home');
  const [liveFeed, setLiveFeed] = useState({
    ok: false,
    loading: true,
    source: 'connecting',
    vehicles: [],
    totalCount: 0,
    feedTime: 0,
    error: ''
  });
  const [feedRetryNonce, setFeedRetryNonce] = useState(0);

  const [fromId, setFromId] = useState('shivajinagar');
  const [toId, setToId] = useState('eon');
  const [sortBy, setSortBy] = useState('best');
  const [selectedRouteId, setSelectedRouteId] = useState('metro-auto');
  const [selectedLastMileId, setSelectedLastMileId] = useState('auto');
  const [appliedLastMile, setAppliedLastMile] = useState(null);
  const [crowdLineId, setCrowdLineId] = useState('aqua-ramwadi');
  const [crowdDepIdx, setCrowdDepIdx] = useState(0);

  const { canInstall, promptInstall } = usePWAInstall();
  const fromPlace = PLACES.find((p) => p.id === fromId) || PLACES[0];
  const toPlace = PLACES.find((p) => p.id === toId) || PLACES[1];
  const workspace = useRiderWorkspace({
    screen, setScreen, liveFeed, homeFrom: fromPlace, homeTo: toPlace,
    retryLive: () => setFeedRetryNonce((n) => n + 1)
  });
  const { go, userLocation, handleLocateMe, routeFrom, routeTo, services, rider } = workspace;

  // Live PMPML GTFS-RT polling every 2 seconds (zero simulation)
  useEffect(() => {
    let active = true;
    let inFlight = false;

    async function refreshLive() {
      if (inFlight) return;
      inFlight = true;
      try {
        const res = await fetchLivePmpmlBuses();
        if (active) setLiveFeed({ ...res, loading: false });
      } finally {
        inFlight = false;
      }
    }

    refreshLive();
    const timer = setInterval(refreshLive, 2000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [feedRetryNonce]);

  const filteredBuses = useMemo(() => {
    const list = liveFeed.vehicles.filter((b) =>
      busTypeFilter === 'all' ? true : (b.busType || 'normal') === busTypeFilter
    );
    if (userLocation) {
      return [...list].sort((a, b) => distanceKm(userLocation, a.coords) - distanceKm(userLocation, b.coords));
    }
    return list;
  }, [liveFeed.vehicles, busTypeFilter, userLocation]);

  const trackedBus = useMemo(
    () => liveFeed.vehicles.find((b) => b.id === trackedBusId) || null,
    [liveFeed.vehicles, trackedBusId]
  );

  const planning = screen === 'routes' || screen === 'details' || screen === 'lastmile';
  const plans = useMemo(() => planning ? buildPlans(routeFrom, routeTo, services) : [], [routeFrom, routeTo, services, planning]);
  const sortedRoutes = useMemo(() => {
    if (sortBy === 'fastest') return [...plans].sort((a, b) => a.durationMin - b.durationMin);
    if (sortBy === 'fare') return [...plans].sort((a, b) => (a.fareMin ?? Infinity) - (b.fareMin ?? Infinity));
    if (sortBy === 'walk') return [...plans].sort((a, b) => a.walkMin - b.walkMin);
    return plans;
  }, [plans, sortBy]);

  const baseRoute = workspace.openTrip?.route || plans.find((r) => r.id === selectedRouteId) || sortedRoutes[0];
  const activeRoute = useMemo(() => {
    if (!baseRoute || appliedLastMile?.routeId !== baseRoute.id || workspace.openTrip) return baseRoute;
    const option = appliedLastMile.option;
    const leg = baseRoute.legs.find((item) => item.isLastMile);
    if (!leg || leg.mode === option.id) return baseRoute;
    const prior = LAST_MILE_OPTIONS.find(({ id }) => id === leg.mode);
    const minutes = Number.parseInt(option.duration, 10);
    const durationMin = baseRoute.durationMin + minutes - Number.parseInt(prior?.duration || '0', 10);
    return {
      ...baseRoute, durationMin, fareText: 'Check operator fare', fareMin: null,
      modeLabel: 'Metro + ' + option.name,
      legs: baseRoute.legs.map((item) => item === leg ? {
        ...item, mode: option.id, title: option.name, detail: option.pickupNote, coords: option.coords,
        minutes, routeNumber: option.id === 'bus' ? '167' : undefined
      } : item)
    };
  }, [baseRoute, appliedLastMile, workspace.openTrip]);
  const activeLastMile = LAST_MILE_OPTIONS.find((l) => l.id === selectedLastMileId) || LAST_MILE_OPTIONS[0];
  const activeTrip = activeRoute && makeTrip(activeRoute, routeFrom, routeTo);
  const savedTrip = activeTrip && rider.routes.some((trip) => tripKey(trip) === tripKey(activeTrip));
  const activeCrowdLine = CROWD_LINES.find((c) => c.id === crowdLineId) || CROWD_LINES[0];
  const activeDep = activeCrowdLine.departures[crowdDepIdx] || activeCrowdLine.departures[0];

  const swapLocations = () => {
    setFromId(toId);
    setToId(fromId);
  };

  const startBusTracking = (bus, back = screen === 'tracking' ? trackingBack : 'home') => {
    setTrackedBusId(bus.id);
    setSelectedStop(null);
    setTrackingBack(back);
    go('tracking');
  };

  const exitBusTracking = () => {
    setTrackedBusId(null);
    go(trackingBack);
  };

  const showFloatingNav = screen === 'home' || screen === 'crowd';
  const RiderScreen = riderScreens[screen];
  const { largerText, contrast, reducedMotion, language } = rider.prefs;
  const riderClasses = [largerText && 'rider-a11y-large', contrast && 'rider-a11y-contrast',
    reducedMotion && 'rider-reduced-motion'].filter(Boolean).join(' ');

  return (
    <div className={'mobile-host ' + riderClasses}>
      <div className="phone-hardware" aria-hidden="true">
        <span className="phone-camera" />
        <span className="phone-key phone-key--mute" />
        <span className="phone-key phone-key--volume-up" />
        <span className="phone-key phone-key--volume-down" />
        <span className="phone-key phone-key--power" />
      </div>
      <div className="app-frame">
        {screen === 'tracking' && trackedBus && (
          <TrackingScreen key={trackedBus.id} bus={trackedBus} services={services}
            loadingRoutes={workspace.loadingCatalogue} reloadRoutes={workspace.refreshCatalogue}
            now={workspace.now} userLocation={userLocation} onLocate={handleLocateMe} onExit={exitBusTracking} />
        )}

        {screen === 'tracking' && !trackedBus && (
          <RiderPage title="Live bus unavailable" subtitle="This bus is no longer reporting GPS." back={exitBusTracking}>
            <Button onClick={workspace.retryLive}>Try again</Button>
          </RiderPage>
        )}

        {/* HOME SCREEN */}
        {screen === 'home' && (
          <div className="home-screen">
            <header className="home-topbar">
              <button
                type="button"
                className="menu-btn"
                onClick={() => go('hub')}
                aria-label="Rider menu"
              >
                <MenuLinesIcon size={21} />
              </button>
              {canInstall ? (
                <button type="button" className="green-cta-pill" onClick={promptInstall}>
                  Install Pace
                </button>
              ) : (
                <button type="button" className="avatar-circle" onClick={() => go('profile')} title="Profile">
                  AM
                </button>
              )}
            </header>

            <HomeBusHero />

            <section className="green-route-card" aria-label="Quick trip planner">
              <div className="green-card-grid">
                <div className="green-card-stops">
                  <div className="green-stop-row">
                    <div className="green-dot-col" aria-hidden="true">
                      <span className="green-ring" />
                      <span className="green-dashed" />
                    </div>
                    <div className="green-field">
                      <span className="green-field__label">From</span>
                      <select className="green-select" value={fromId} onChange={(e) => setFromId(e.target.value)} aria-label="Origin">
                        {PLACES.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="green-divider" />
                  <div className="green-stop-row">
                    <div className="green-dot-col" aria-hidden="true">
                      <span className="green-ring green-ring--filled" />
                    </div>
                    <div className="green-field">
                      <span className="green-field__label">To</span>
                      <select className="green-select" value={toId} onChange={(e) => setToId(e.target.value)} aria-label="Destination">
                        {PLACES.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
                <button type="button" className="green-swap-btn" onClick={swapLocations} title="Swap stops" aria-label="Swap stops">
                  <SwapIcon size={17} />
                </button>
              </div>

              <div className="green-card-footer">
                <span className="green-status-text">
                  <span className={`live-dot ${liveFeed.ok && liveFeed.totalCount > 0 ? '' : 'live-dot--off'}`} />
                  {liveFeed.loading ? 'Connecting live...' : liveFeed.ok ? `${liveFeed.totalCount} live buses` : 'Live feed offline'}
                </span>
                <button type="button" className="green-cta-pill" onClick={() => setScreen('routes')}>Find routes →</button>
              </div>
            </section>

            <div className="home-map-card">
              <div className="map-floating-pills" role="group" aria-label="Map filters">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'metro', label: 'Metro' },
                  { id: 'bus', label: 'Bus' },
                  { id: 'electric', label: 'EV' },
                  { id: 'ac', label: 'AC' }
                ].map(({ id, label }) => {
                  const isBusType = id === 'electric' || id === 'ac';
                  const active = isBusType ? busTypeFilter === id : modeFilter === id && busTypeFilter === 'all';
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`glass-pill ${active ? 'glass-pill--active' : ''}`}
                      aria-pressed={active}
                      onClick={() => {
                        setModeFilter(isBusType ? 'bus' : id);
                        setBusTypeFilter(isBusType && !active ? id : 'all');
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <Pune3DMap
                city3D={homeCity3D}
                onCity3DChange={setHomeCity3D}
                modeFilter={modeFilter}
                liveBuses={filteredBuses}
                trackedBusId={trackedBusId}
                userLocation={userLocation}
                height="100%"
                onSelectStop={setSelectedStop}
                onSelectBus={startBusTracking}
              />

              {selectedStop && (
                <div className="map-error-pill" style={{ color: '#111C18', borderColor: '#d4e2d8' }}>
                  <div>
                    <strong>{selectedStop.name}</strong>
                    <div style={{ fontSize: '0.7rem', color: '#62706B' }}>
                      {selectedStop.type}
                      {selectedStop.nextMin ? ` · Next in ${selectedStop.nextMin} min` : ''}
                    </div>
                  </div>
                  <button type="button" className="green-cta-pill" style={{ padding: '5px 10px' }} onClick={() => setSelectedStop(null)}>Done</button>
                </div>
              )}

              {!selectedStop && !liveFeed.loading && liveFeed.error && (
                <div className="map-error-pill">
                  <span style={{ lineHeight: 1.3 }}>{liveFeed.error}</span>
                  <button type="button" className="green-cta-pill" style={{ padding: '5px 11px', flexShrink: 0 }} onClick={() => setFeedRetryNonce((n) => n + 1)}>
                    Retry
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ROUTE OPTIONS SCREEN */}
        {screen === 'routes' && (
          <>
            <div className="screen-scroll screen-scroll--cta">
              <header className="sub-header">
                <div className="sub-header__left">
                  <button type="button" className="icon-btn" onClick={() => go(workspace.resultBack)}>
                    <BackIcon size={17} />
                  </button>
                  <strong>Route options</strong>
                </div>
                <select
                  aria-label="Sort routes"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  style={{ border: 'none', background: 'transparent', fontSize: '0.8rem', fontWeight: 600, color: '#144538' }}
                >
                  <option value="best">Best route</option>
                  <option value="fastest">Fastest</option>
                  <option value="fare">Lowest fare</option>
                  <option value="walk">Least walking</option>
                </select>
              </header>

              <p className="page-sub" style={{ marginTop: '2px' }}>
                {routeFrom.name} → {routeTo.name} · Leave now
              </p>

              <div className="route-list">
                {!sortedRoutes.length && <Empty title="No supported routes found">
                  <p>{routeFrom.id === routeTo.id ? 'Choose a different destination.' : 'Try a nearby stop or a different pair of places.'}</p>
                </Empty>}
                {sortedRoutes.map((route) => {
                  const selected = route.id === activeRoute?.id;
                  return (
                    <button
                      key={route.id}
                      type="button"
                      className={`route-card ${selected ? 'route-card--selected' : ''}`}
                      onClick={() => { workspace.clearOpenTrip(); setSelectedRouteId(route.id); setAppliedLastMile(null); }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontSize: '1.32rem', fontWeight: 800 }}>
                          {route.durationMin} <span style={{ fontSize: '0.84rem', fontWeight: 500 }}>min</span>
                        </div>
                        {route.badge && (
                          <span className={`tag ${route.badgeType === 'lime' ? 'tag--lime' : 'tag--soft'}`}>
                            {route.badge}
                          </span>
                        )}
                      </div>
                      <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: '#62706B' }}>
                        Est. arrival {toClock(workspace.now + route.durationMin * 60_000)} · {route.fareText} · {route.summary}
                      </p>
                      <div className="leg-chips">
                        {route.chips.map((c, idx) => (
                          <span key={idx} className={`leg-chip leg-chip--${c.type}`}>
                            {c.type === 'walk' && <WalkIcon size={13} />}
                            {['aqua', 'purple'].includes(c.type) && <MetroIcon size={13} />}
                            {c.type === 'bus' && <BusIcon size={13} />}
                            {c.type === 'auto' && <AutoIcon size={13} />}
                            {c.type === 'cycle' && <CycleIcon size={13} />}
                            {c.label}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sticky-cta">
              <button type="button" className="primary-btn" disabled={!activeRoute} onClick={() => { workspace.clearOpenTrip(); go('details'); }}>
                View selected route →
              </button>
            </div>
          </>
        )}

        {/* TRIP DETAILS SCREEN */}
        {screen === 'details' && activeRoute && (
          <>
            <div className="screen-scroll screen-scroll--cta">
              <div className="trip-hero">
                <header className="sub-header">
                  <div className="sub-header__left">
                    <button type="button" className="icon-btn icon-btn--dark" aria-label="Back" onClick={() => {
                      workspace.clearOpenTrip();
                      go(workspace.openTrip ? workspace.tripBack : 'routes');
                    }}>
                      <BackIcon size={17} />
                    </button>
                    <strong>Trip details</strong>
                  </div>
                  <button type="button" className="icon-btn icon-btn--dark" onClick={() => workspace.toggleTrip(activeTrip)}
                    aria-label={savedTrip ? 'Remove saved route' : 'Save route'} aria-pressed={Boolean(savedTrip)}>
                    <SavedIcon size={17} />
                  </button>
                </header>

                <div style={{ padding: '4px 18px 0' }}>
                  <span className="tag tag--lime">{activeRoute.modeLabel}</span>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '10px' }}>
                    <div style={{ fontSize: '2.2rem', fontWeight: 800, lineHeight: 1 }}>
                      {activeRoute.durationMin} <span style={{ fontSize: '1rem', fontWeight: 500 }}>min</span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong style={{ display: 'block', fontSize: '1.05rem' }}>{activeRoute.fareText}</strong>
                      <span style={{ fontSize: '0.72rem', opacity: 0.78 }}>Estimated fare</span>
                    </div>
                  </div>
                  <p style={{ margin: '8px 0 0', fontSize: '0.82rem', opacity: 0.86 }}>
                    {routeFrom.name} to {routeTo.name} · Est. arrival {toClock(workspace.now + activeRoute.durationMin * 60_000)}
                  </p>
                </div>
              </div>

              <div style={{ padding: '14px 18px 0' }}>
                <div style={{ borderRadius: '20px', overflow: 'hidden', border: '1px solid var(--border)' }}>
                  <Pune3DMap activeRoute={activeRoute} height="190px" compact />
                </div>
              </div>

              <div className="timeline">
                {activeRoute.legs.map((leg, idx) => (
                  <div
                    key={idx}
                    className={`timeline-item ${leg.isLastMile && !workspace.openTrip ? 'timeline-item--clickable' : ''}`}
                    onClick={() => { if (leg.isLastMile && !workspace.openTrip) { setSelectedLastMileId(leg.mode); go('lastmile'); } }}
                  >
                    <div className="timeline-icon">
                      {leg.mode === 'walk' && <WalkIcon size={16} />}
                      {['aqua', 'purple'].includes(leg.mode) && <MetroIcon size={16} />}
                      {leg.mode === 'bus' && <BusIcon size={16} />}
                      {leg.mode === 'auto' && <AutoIcon size={16} />}
                      {leg.mode === 'cycle' && <CycleIcon size={16} />}
                      {leg.mode === 'arrive' && <NavArrowIcon size={15} />}
                    </div>
                    <div style={{ flex: 1 }}>
                      <p style={{ margin: 0, fontSize: '0.88rem', fontWeight: 700 }}>
                        {leg.title} {leg.isLastMile && !workspace.openTrip ? '›' : ''}
                      </p>
                      <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: '#62706B' }}>{leg.detail}</p>
                    </div>
                    <span className="section-meta">{leg.minutes ? leg.minutes + ' min' : ''}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="sticky-cta trip-actions">
              <Button secondary onClick={() => workspace.beginTicket(activeTrip, 'details')}>Buy a ticket</Button>
              <button type="button" className="primary-btn" onClick={() => {
                if (rider.journey) go('journey');
                else workspace.startJourney(activeTrip);
              }}>{rider.journey ? 'Resume journey' : 'Start journey'}</button>
            </div>
          </>
        )}

        {/* LAST MILE SCREEN */}
        {screen === 'lastmile' && (
          <>
            <div className="screen-scroll screen-scroll--cta">
              <header className="sub-header">
                <div className="sub-header__left">
                  <button type="button" className="icon-btn" onClick={() => setScreen('details')}>
                    <BackIcon size={17} />
                  </button>
                  <strong>Last mile</strong>
                </div>
                <span className="section-meta">{activeLastMile.distance}</span>
              </header>
              <p className="page-sub">Ramwadi Metro → EON IT Park</p>

              <div style={{ padding: '0 18px 14px' }}>
                <div style={{ borderRadius: '20px', overflow: 'hidden', border: '1px solid var(--border)' }}>
                  <Pune3DMap lastMileOption={activeLastMile} height="205px" compact />
                </div>
              </div>

              <div className="route-list">
                {LAST_MILE_OPTIONS.map((opt) => {
                  const selected = opt.id === selectedLastMileId;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`route-card ${selected ? 'route-card--selected' : ''}`}
                      onClick={() => setSelectedLastMileId(opt.id)}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div className="timeline-icon">
                          {opt.id === 'auto' && <AutoIcon size={16} />}
                          {opt.id === 'bus' && <BusIcon size={16} />}
                          {opt.id === 'cycle' && <CycleIcon size={16} />}
                          {opt.id === 'walk' && <WalkIcon size={16} />}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{opt.name}</div>
                          <div className="section-meta">{opt.detail}</div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{opt.duration}</div>
                        <div className="section-meta">{opt.fare}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sticky-cta">
              <button type="button" className="primary-btn" onClick={() => {
                setAppliedLastMile({ routeId: baseRoute?.id, option: activeLastMile });
                go('details');
              }}>
                Use {activeLastMile.name}
              </button>
            </div>
          </>
        )}

        {RiderScreen && (
          <Language.Provider value={language}>
            <RiderScreen key={screen} app={{ ...workspace, startBusTracking }} />
          </Language.Provider>
        )}

        {/* CROWD INSIGHTS SCREEN */}
        {screen === 'crowd' && (
          <div className="screen-scroll">
            <header className="sub-header">
              <div className="sub-header__left">
                <button type="button" className="icon-btn" onClick={() => go('home')}>
                  <BackIcon size={17} />
                </button>
                <strong>Crowd insights</strong>
              </div>
              <button type="button" className="icon-btn" onClick={() => setCrowdDepIdx(0)} title="Refresh">
                <RefreshIcon size={16} />
              </button>
            </header>

            <div style={{ padding: '4px 18px 0' }}>
              <select
                value={crowdLineId}
                onChange={(e) => {
                  setCrowdLineId(e.target.value);
                  setCrowdDepIdx(0);
                }}
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: '14px',
                  border: '1px solid var(--border)',
                  background: '#fff',
                  fontSize: '0.88rem',
                  fontWeight: 600
                }}
              >
                {CROWD_LINES.map((line) => (
                  <option key={line.id} value={line.id}>
                    {line.lineName} · {line.direction}
                  </option>
                ))}
              </select>
            </div>

            <div className="crowd-hero">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', opacity: 0.85 }}>
                <span>{activeCrowdLine.stationName} · {activeDep.time}</span>
                <span className="tag tag--lime">Estimate</span>
              </div>
              <h2 style={{ margin: '8px 0 4px', fontSize: '1.3rem' }}>{activeDep.level} crowd expected</h2>
              <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.82 }}>{activeDep.note}</p>
            </div>

            <div className="chart-card">
              <div className="section-head">
                <h2 className="section-title">By departure</h2>
                <span className="section-meta">Weekdays</span>
              </div>
              <div className="bars">
                {activeCrowdLine.departures.map((dep, idx) => (
                  <button
                    key={dep.time}
                    type="button"
                    className={`bar-col ${idx === crowdDepIdx ? 'bar-col--selected' : ''}`}
                    onClick={() => setCrowdDepIdx(idx)}
                  >
                    <span className="bar-fill" style={{ height: `${dep.height}%`, background: BAR_COLORS[dep.level] }} />
                    <span className="section-meta" style={{ fontSize: '0.68rem' }}>{dep.time}</span>
                  </button>
                ))}
              </div>
            </div>

            <section className="section">
              <div className="section-head">
                <h2 className="section-title">By station</h2>
              </div>
              <div className="departure-list">
                {activeCrowdLine.stations.map((st) => (
                  <div key={st.name} className="departure-row">
                    <strong>{st.name}</strong>
                    <span className={`crowd-pill crowd-pill--${st.level}`}>{st.level}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* FLOATING CAPSULE NAVBAR (hidden during full-screen bus tracking) */}
        {showFloatingNav && (
          <div className="floating-nav-wrap">
            <nav className="floating-nav" aria-label="Main navigation">
              <button
                type="button"
                className={`fnav-btn ${screen === 'home' ? 'fnav-btn--active' : ''}`}
                onClick={() => go('home')}
              >
                <ExploreIcon size={19} />
                {screen === 'home' && <span>Home</span>}
              </button>
              <button
                type="button"
                className={`fnav-btn ${screen === 'routes' ? 'fnav-btn--active' : ''}`}
                onClick={() => go('planner')}
                aria-label="Trip planner"
              >
                <TripsIcon size={19} />
                {screen === 'routes' && <span>Trips</span>}
              </button>
              <button
                type="button"
                className={`fnav-btn ${screen === 'pass' ? 'fnav-btn--active' : ''}`}
                onClick={() => go('pass')}
                aria-label="Your tickets"
              >
                <TicketIcon size={19} />
                {screen === 'pass' && <span>Pass</span>}
              </button>
              <button
                type="button"
                className={`fnav-btn ${screen === 'crowd' ? 'fnav-btn--active' : ''}`}
                onClick={() => go('crowd')}
                aria-label="Crowd insights"
              >
                <CrowdIcon size={19} />
                {screen === 'crowd' && <span>Crowd</span>}
              </button>
            </nav>
          </div>
        )}
      </div>
    </div>
  );
}
