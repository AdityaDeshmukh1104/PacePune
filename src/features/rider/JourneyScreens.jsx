import { useMemo, useState } from 'react';
import { BusIcon, NavArrowIcon } from '../../components/Icons.jsx';
import { Pune3DMap } from '../../components/Pune3DMap.jsx';
import { distanceKm } from '../../utils/osmRouting.js';
import { stopDepartures, toClock, toDate, tripKey } from './model.js';
import { Button, Empty, Panel, RiderPage, Row, Section, Toggle, fareDisplay } from './ui.jsx';

const stages = {
  walk: ['Walk to your stop', 'I’m at the stop'],
  board: ['Boarding', 'I’m on board'],
  ride: ['On board', 'Get ready to exit'],
  exit: ['Your stop is next', 'I’ve got off'],
  transfer: ['Transfer', 'I’m at the next stop'],
  last: ['Final walk', 'I’ve arrived']
};

function Journey({ app }) {
  const { rider, go, liveFeed, services, online, chooseJourneyBus, handleLocateMe } = app;
  const journey = rider.journey;
  const step = journey?.steps[journey.index];
  const segment = step?.segment;
  const mapRoute = useMemo(() => segment?.length ? { legs: segment } : null, [segment]);
  const [cancel, setCancel] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const selection = step?.bus ? journey?.buses?.[step.routeNumber] : null;
  const picked = liveFeed.vehicles.find(({ id }) => id === selection);
  const boarding = step?.boarding;
  const arrivals = useMemo(() => boarding ? stopDepartures(boarding, liveFeed.vehicles, services) : [], [boarding, liveFeed.vehicles, services]);
  const nearBuses = useMemo(() => {
    if (!step?.bus || !step.routeNumber) return [];
    const stop = step.boarding?.coords || step.segment?.[0]?.coords?.[0];
    if (!stop) return [];
    return liveFeed.vehicles.filter(({ routeNumber, coords }) => routeNumber === step.routeNumber && distanceKm(stop, coords) <= 4)
      .map((bus) => ({ ...bus, km: distanceKm(stop, bus.coords), eta: arrivals.find(({ id }) => id === bus.id)?.arrival }))
      .sort((a, b) => (a.eta || Infinity) - (b.eta || Infinity) || a.km - b.km).slice(0, 6);
  }, [step, liveFeed.vehicles, arrivals]);
  if (!journey || !step) return <RiderPage title="Journey in progress" back={() => go('hub')}><Empty title="No journey in progress">
    <Button onClick={() => go('planner')}>Trip planner</Button></Empty></RiderPage>;
  const [label, action] = stages[step.kind];
  const next = journey.index === journey.steps.length - 1 ? 'I’ve arrived' : action;
  const elapsed = Math.max(0, Math.floor((app.now - journey.startedAt) / 60_000));
  const activeTicket = rider.tickets.find((ticket) => ticket.expiresAt > app.now &&
    ticket.trip.from.id === journey.trip.from.id && ticket.trip.to.id === journey.trip.to.id);
  const share = async () => {
    const text = 'Pace Pune · ' + journey.trip.from.name + ' → ' + journey.trip.to.name + '\n' + step.title + ' · ' + (step.detail || '');
    try {
      if (navigator.share) await navigator.share({ title: 'My Pace Pune journey', text });
      else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setShareStatus('Journey details copied.');
      } else setShareStatus(text);
    } catch (error) {
      if (error.name !== 'AbortError') setShareStatus(text);
    }
  };
  return <RiderPage title={step.title} subtitle={step.detail} back={() => go('hub')}
    action={<><button className="rider-link" type="button" onClick={share}>Share journey</button>
      <button className="rider-link" type="button" onClick={() => setCancel(!cancel)}>End journey</button></>}
    footer={<Button onClick={app.advanceJourney}>{next}</Button>}>
    {cancel && <Panel className="rider-padded rider-space"><h2>End this journey?</h2>
      <p className="rider-meta">Your current progress will be cleared.</p>
      <div className="rider-stack"><Button onClick={app.cancelJourney}>End journey now</Button><Button secondary onClick={() => setCancel(false)}>Keep travelling</Button></div>
    </Panel>}
    <div className="rider-split"><span className="rider-badge">{label}</span><span className="rider-meta">{elapsed} min elapsed</span></div>
    <div className="rider-progress" aria-label={'Step ' + (journey.index + 1) + ' of ' + journey.steps.length}>
      {journey.steps.map((item, index) => <span key={index} className={index < journey.index ? 'is-done' : index === journey.index ? 'is-current' : ''} />)}
    </div>
    {online && mapRoute && <div className="rider-map"><Pune3DMap activeRoute={mapRoute} userLocation={app.userLocation} height="265px" compact /></div>}
    {!online && <p className="rider-callout">Offline. Follow the saved itinerary; live positions are unavailable.</p>}
    {app.notice && <p className="rider-callout" role="status">{app.notice}</p>}
    {shareStatus && <p className="rider-callout" role="status">{shareStatus}</p>}
    {step.kind === 'walk' || step.kind === 'last' ? <Panel>
      <Row title="Walking directions" detail={step.detail} icon={<NavArrowIcon size={18} />} />
      {rider.prefs.allowLocation && <Row title="Show my location" onClick={handleLocateMe} />}
    </Panel> : null}
    {step.kind === 'transfer' && <Panel className="rider-padded"><h2>Next connection</h2>
      <p className="rider-meta">{journey.steps[journey.index + 1]?.detail}</p></Panel>}
    {step.bus && (step.kind === 'board' || step.kind === 'ride') && <Section title={picked ? 'Selected live bus' : 'Choose the bus you are taking'}>
      <Panel>
        {picked ? <Row title={picked.vehicleLabel} detail={'Route ' + picked.routeNumber + ' · Live GPS'} icon={<BusIcon size={17} />}
          end={<button className="rider-link" type="button" onClick={() => chooseJourneyBus(step.routeNumber, null)}>Change</button>} />
          : nearBuses.length ? nearBuses.map((bus) => <Row key={bus.id} title={bus.vehicleLabel}
            detail={bus.eta ? 'Estimated at ' + toClock(bus.eta) : bus.km.toFixed(1) + ' km from boarding stop'}
            onClick={() => chooseJourneyBus(step.routeNumber, bus.id)} icon={<BusIcon size={17} />} />)
            : <Row title="No matching live bus nearby" detail="You can keep following your itinerary." />}
        {picked && <Row title="Track this bus" onClick={() => app.startBusTracking(picked, 'journey')} />}
      </Panel>
    </Section>}
    {(step.kind === 'ride' || step.kind === 'exit') && <Section title="On board"><Panel>
      <Toggle title="Get-off reminder" detail="Alerts when the selected bus is near your stop" checked={rider.prefs.getOff}
        onChange={(value) => app.preference('getOff', value)} />
      <Row title="Show my ticket" onClick={() => activeTicket ? app.openTicket(activeTicket.id, 'journey') : app.openWallet('journey')} />
    </Panel></Section>}
  </RiderPage>;
}

function Arrival({ app }) {
  const record = app.lastJourney;
  const saved = record && app.rider.routes.some((route) => tripKey(route) === tripKey(record.trip));
  return <RiderPage title="Journey complete" subtitle={record ? 'Arrived at ' + record.trip.to.name : 'You made it.'}
    back={() => app.go('hub')} footer={<Button onClick={() => app.go('home')}>Back to home</Button>}>
    <div className="rider-arrival"><Empty icon={<span aria-hidden="true">✓</span>} title="You made it." /></div>
    {record && <>
      <Panel>
        <Row title="Journey" detail={record.trip.from.name + ' → ' + record.trip.to.name} />
        <Row title="Travel time" detail={Math.max(0, Math.round((record.completedAt - record.startedAt) / 60_000)) + ' min'} />
        <Row title="Arrived" detail={toClock(record.completedAt)} />
      </Panel>
      <div className="rider-space rider-stack">
        <Button secondary onClick={() => app.toggleTrip(record.trip)}>{saved ? 'Remove saved route' : 'Save this route'}</Button>
        <Button secondary onClick={() => app.go('feedback')}>Rate your journey</Button>
      </div>
    </>}
  </RiderPage>;
}

function Feedback({ app }) {
  const [rating, setRating] = useState(app.lastJourney?.rating || 0);
  const [note, setNote] = useState(app.lastJourney?.note || '');
  return <RiderPage title="How was the ride?" subtitle="Your rating and note are saved with this trip on this device." back={() => app.go('arrival')}>
    <form className="rider-stack" onSubmit={(event) => { event.preventDefault(); if (rating) app.saveFeedback(rating, note); }}>
      <div className="rider-rating" role="group" aria-label="Journey rating">
        {[1, 2, 3, 4, 5].map((value) => <button type="button" className="rider-icon-button" key={value} aria-label={value + (value === 1 ? ' star' : ' stars')}
          aria-pressed={rating === value} onClick={() => setRating(value)}>{value <= rating ? '★' : '☆'}</button>)}
      </div>
      <label className="rider-field">Add a comment<textarea maxLength={350} value={note} onChange={(event) => setNote(event.target.value)} /></label>
      <Button type="submit" disabled={!rating}>Save feedback</Button>
      <Button secondary onClick={() => app.go('arrival')}>Skip</Button>
    </form>
  </RiderPage>;
}

function History({ app }) {
  return <RiderPage title="Journey history" subtitle="Revisit trips you completed on this device." back={() => app.go('profile')}>
    {!app.rider.history.length && <Empty title="No completed journeys yet"><p>Finished trips will appear here.</p></Empty>}
    <div className="rider-stack">{app.rider.history.map((entry) => <Panel key={entry.id}>
      <Row title={entry.trip.from.name + ' → ' + entry.trip.to.name} detail={toDate(entry.completedAt) + ' · ' + entry.trip.route.modeLabel}
        icon={<NavArrowIcon size={18} />} onClick={() => app.openSavedTrip(entry.trip, 'journey-history')} />
      <Row title={entry.rating ? 'Your rating · ' + entry.rating + '/5' : 'Trip details'} detail={entry.note || undefined}
        end={entry.trip.route.fareMin > 0 && Number.isFinite(entry.trip.route.fareMin) ? <span className="rider-badge">From {fareDisplay(entry.trip.route.fareMin)}</span> : undefined} />
    </Panel>)}</div>
  </RiderPage>;
}

export const journeyScreens = { journey: Journey, arrival: Arrival, feedback: Feedback, 'journey-history': History };
