import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { distanceKm } from '../../utils/osmRouting.js';
import {
  availablePlaces, demoTicket, journeySteps, loadCatalogue, localServices, makeId, makeTrip,
  readRider, saveRider, storeCatalogue, tripKey
} from './model.js';

export function useRiderWorkspace({ screen, setScreen, liveFeed, homeFrom, homeTo, retryLive }) {
  const [rider, change] = useState(readRider);
  const [catalogue, setCatalogue] = useState({ services: localServices, source: 'bundled', files: null });
  const catalogueRequest = useRef(null);
  const [loadingCatalogue, setLoadingCatalogue] = useState(false);
  const attemptedCatalogue = useRef(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [now, setNow] = useState(Date.now);
  const [userLocation, setUserLocation] = useState(null);
  const [notice, setNotice] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [planner, setPlanner] = useState({ from: homeFrom, to: homeTo });
  const [planned, setPlanned] = useState(null);
  const [openTrip, setOpenTrip] = useState(null);
  const [tripBack, setTripBack] = useState('routes');
  const [resultBack, setResultBack] = useState('home');
  const [searchPurpose, setSearchPurpose] = useState('to');
  const [savedTab, setSavedTab] = useState('Routes');
  const [selection, setSelection] = useState({});
  const [draft, setDraft] = useState({ fare: 'single', quantity: 1 });
  const [checkoutMethod, setCheckoutMethod] = useState(rider.paymentMethod);
  const [walletBack, setWalletBack] = useState('home');
  const [walletTab, setWalletTab] = useState('Active');
  const [lastJourneyId, setLastJourneyId] = useState(null);
  const notified = useRef(new Set());
  const lastFeedStatus = useRef(null);
  const checkoutReference = useRef(null);

  const go = useCallback((next) => {
    if (next === 'home') {
      setPlanned(null);
      setOpenTrip(null);
      setResultBack('home');
      setWalletBack('home');
    }
    if (next === 'planner') setOpenTrip(null);
    setScreen(next);
    window.scrollTo(0, 0);
  }, [setScreen]);

  const refreshCatalogue = useCallback(() => {
    if (!catalogueRequest.current) {
      setLoadingCatalogue(true);
      catalogueRequest.current = loadCatalogue().then((data) => {
        setCatalogue(data);
        return data;
      }).finally(() => {
        catalogueRequest.current = null;
        setLoadingCatalogue(false);
      });
    }
    return catalogueRequest.current;
  }, []);

  useEffect(() => {
    if (screen === 'home' || attemptedCatalogue.current) return;
    attemptedCatalogue.current = true;
    refreshCatalogue();
  }, [screen, refreshCatalogue]);

  useEffect(() => { saveRider(rider); }, [rider]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    const tick = setInterval(() => setNow(Date.now()), 15_000);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      clearInterval(tick);
    };
  }, []);

  useEffect(() => { setPlanner({ from: homeFrom, to: homeTo }); }, [homeFrom, homeTo]);

  const places = useMemo(() => availablePlaces(catalogue.services), [catalogue.services]);

  const preference = (key, value) => {
    if (key === 'allowLocation' && !value) setUserLocation(null);
    change((state) => ({
      ...state, prefs: { ...state.prefs, [key]: value },
      ...(key === 'rememberSearches' && !value ? { recent: [] } : {})
    }));
  };

  const handleLocateMe = useCallback((force) => new Promise((resolve) => {
    if ((force !== true && !rider.prefs.allowLocation) || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const position = [coords.longitude, coords.latitude];
      setUserLocation(position);
      if (force === true) change((state) => ({ ...state, prefs: { ...state.prefs, allowLocation: true } }));
      resolve(position);
    }, () => resolve(null), { enableHighAccuracy: true, timeout: 6000 });
  }), [rider.prefs.allowLocation]);

  const showStop = useCallback((stop, back = 'live-map') => {
    setSelection((current) => ({ ...current, stop, stopBack: back }));
    go('stop');
  }, [go]);

  const showBus = useCallback((bus, back = 'live-map') => {
    setSelection((current) => ({ ...current, bus, busBack: back }));
    go('bus-details');
  }, [go]);

  const showTimetable = useCallback((number, back = 'hub') => {
    setSelection((current) => ({ ...current, timetableNumber: number, timetableBack: back }));
    go('timetable');
  }, [go]);

  const openSearch = (purpose) => {
    setSearchPurpose(purpose);
    go('search');
  };

  const toggleTrip = (trip) => {
    const key = tripKey(trip);
    change((state) => ({ ...state, routes: state.routes.some((item) => tripKey(item) === key)
      ? state.routes.filter((item) => tripKey(item) !== key) : [trip, ...state.routes] }));
  };

  const togglePlace = (place) => {
    change((state) => ({ ...state, places: state.places.some(({ id }) => id === place.id)
      ? state.places.filter(({ id }) => id !== place.id) : [place, ...state.places] }));
  };

  const choosePlace = (place) => {
    if (!place?.coords) return;
    const normalized = { ...place, id: place.id || place.coords.join(','), area: place.area || place.type || '' };
    if (rider.prefs.rememberSearches) change((state) => ({
      ...state, recent: [normalized, ...state.recent.filter(({ id }) => id !== normalized.id)].slice(0, 8)
    }));
    if (searchPurpose === 'save') {
      change((state) => state.places.some(({ id }) => id === normalized.id)
        ? state : { ...state, places: [normalized, ...state.places] });
      go('saved');
    } else if (searchPurpose === 'stop') showStop(normalized, 'live-map');
    else {
      setPlanner((current) => ({ ...current, [searchPurpose]: normalized }));
      go('planner');
    }
  };

  const startFromStop = (stop) => {
    if (!stop?.coords) return;
    setPlanner((current) => ({ ...current, from: stop }));
    go('planner');
  };

  const executePlan = () => {
    setOpenTrip(null);
    setPlanned(planner);
    setResultBack('planner');
    go('routes');
  };

  const openSavedTrip = (trip, back = 'saved') => {
    setTripBack(back);
    setOpenTrip(trip);
    setPlanned({ from: trip.from, to: trip.to });
    setResultBack('planner');
    go('details');
  };

  const startJourney = (trip) => {
    const steps = journeySteps(trip.route, trip.to);
    if (!steps.length) return;
    change((state) => ({
      ...state, journey: { id: makeId(), trip, steps, index: 0, buses: {}, startedAt: Date.now() }
    }));
    setNotice('');
    setNow(Date.now());
    go('journey');
  };

  const chooseJourneyBus = (routeNumber, id) => {
    setNotice('');
    change((state) => state.journey ? {
      ...state, journey: { ...state.journey, buses: { ...state.journey.buses, [routeNumber]: id } }
    } : state);
  };

  const advanceJourney = () => {
    const journey = rider.journey;
    if (!journey) return;
    setNotice('');
    if (journey.index + 1 === journey.steps.length) {
      const record = { id: journey.id, trip: journey.trip, startedAt: journey.startedAt, completedAt: Date.now() };
      setLastJourneyId(record.id);
      change((state) => state.journey?.id !== journey.id ? state : {
        ...state, journey: null, history: [record, ...state.history].slice(0, 100)
      });
      go('arrival');
    } else {
      change((state) => state.journey?.id === journey.id && state.journey.index === journey.index ? {
        ...state, journey: { ...state.journey, index: state.journey.index + 1 }
      } : state);
    }
  };

  const cancelJourney = () => {
    change((state) => ({ ...state, journey: null }));
    setNotice('');
    go('hub');
  };

  const saveFeedback = (rating, note) => {
    change((state) => ({
      ...state, history: state.history.map((record) => record.id === lastJourneyId ? { ...record, rating, note: note.trim() } : record)
    }));
    go('arrival');
  };

  const beginTicket = (trip, from = 'pass') => {
    const chosen = trip?.route ? trip : rider.journey?.trip || openTrip || makeTrip({}, planned?.from || homeFrom, planned?.to || homeTo);
    setSelection((current) => ({ ...current, fareBack: from, ticketTrip: { from: chosen.from, to: chosen.to } }));
    setDraft({ fare: 'single', quantity: 1 });
    setCheckoutMethod(rider.paymentMethod);
    checkoutReference.current = null;
    go('fare');
  };

  const openTicket = (id, back = 'pass', next = 'ticket') => {
    setSelection((current) => ({ ...current, ticketId: id, ticketBack: back }));
    go(next);
  };

  const openWallet = (back = 'home') => {
    setWalletBack(back);
    setWalletTab('Active');
    go('pass');
  };

  const ticketTrip = selection.ticketTrip || { from: homeFrom, to: homeTo };
  const completeCheckout = () => {
    const ticket = checkoutReference.current ??= demoTicket(draft, ticketTrip, checkoutMethod);
    change((state) => state.tickets.some(({ id }) => id === ticket.id)
      ? state : { ...state, tickets: [ticket, ...state.tickets].slice(0, 100) });
    setNow(Date.now());
    setWalletTab('Active');
    openTicket(ticket.id, 'pass');
  };

  const issueCode = (mobile) => {
    const value = new Uint32Array(1);
    crypto.getRandomValues(value);
    setChallenge({ mobile, code: String(value[0] % 1_000_000).padStart(6, '0'), expires: Date.now() + 300_000 });
    go('verify');
  };

  const finishOnboarding = (profile) => {
    if (profile) change((state) => ({ ...state, profile }));
    setChallenge(null);
    go('permissions');
  };

  const prepareOffline = async () => {
    const latest = await refreshCatalogue();
    const ok = latest.source === 'live' && await storeCatalogue(latest.files);
    if (ok) change((state) => ({
      ...state, offline: { at: Date.now(), count: latest.services.filter((service) => service.mode === 'bus').length }
    }));
    return ok;
  };

  useEffect(() => {
    const notify = (key, message) => {
      if (notified.current.has(key)) return;
      notified.current.add(key);
      setNotice(message);
      if (globalThis.Notification?.permission === 'granted') {
        navigator.serviceWorker?.getRegistration().then((registration) => {
          if (registration?.active) return registration.showNotification('Pace Pune', { body: message, tag: key });
          return new Notification('Pace Pune', { body: message, tag: key });
        }).catch(() => {});
      }
    };
    const step = rider.journey?.steps[rider.journey.index];
    const bus = step?.bus && liveFeed.vehicles.find(({ id }) => id === rider.journey.buses[step.routeNumber]);
    if (bus && step.kind === 'board' && rider.prefs.approaching) {
      const point = step.boarding?.coords || step.segment?.[0]?.coords?.[0];
      if (point && distanceKm(point, bus.coords) < .38) {
        notify(rider.journey.id + ':board:' + rider.journey.index, 'Route ' + bus.routeNumber + ' is near your boarding stop.');
      }
    }
    if (bus && step.kind === 'ride' && rider.prefs.getOff) {
      const point = step.alighting?.coords || step.segment?.[0]?.coords?.at(-1);
      const prior = step.stops?.at(-2)?.coords;
      if (point && (distanceKm(point, bus.coords) < .48 || (prior && distanceKm(prior, bus.coords) < .11))) {
        notify(rider.journey.id + ':exit:' + rider.journey.index, 'Get ready to exit at ' + (step.alighting?.name || 'the end of this leg') + '.');
      }
    }
    if (!liveFeed.loading && lastFeedStatus.current !== liveFeed.ok) {
      if (lastFeedStatus.current === true && rider.prefs.alerts) notify('gps-offline:' + now, 'PMPML live GPS is temporarily unavailable.');
      lastFeedStatus.current = liveFeed.ok;
    }
    if (rider.prefs.ticketReminders) {
      for (const ticket of rider.tickets) {
        if (ticket.expiresAt > now && ticket.expiresAt - now < 300_000) {
          notify(ticket.id, 'A demo ticket expires in less than five minutes.');
        }
      }
    }
  }, [rider.journey, rider.prefs, rider.tickets, liveFeed, now]);

  const routeFrom = planned?.from || homeFrom;
  const routeTo = planned?.to || homeTo;
  const lastJourney = rider.history.find(({ id }) => id === lastJourneyId);
  return {
    rider, change, go, preference, places, services: catalogue.services, catalogueSource: catalogue.source, loadingCatalogue, planner, setPlanner,
    routeFrom, routeTo, openTrip, tripBack, resultBack, clearOpenTrip: () => setOpenTrip(null), openSavedTrip, executePlan,
    searchPurpose, openSearch, choosePlace, showStop, showBus, showTimetable, startFromStop,
    focusStop: selection.stop, stopBack: selection.stopBack || 'live-map',
    focusBus: selection.bus, busBack: selection.busBack || 'live-map',
    timetableNumber: selection.timetableNumber || '', timetableBack: selection.timetableBack || 'hub',
    toggleTrip, togglePlace, savedTab, setSavedTab,
    online, now, userLocation, handleLocateMe, liveFeed, retryLive, refreshCatalogue, prepareOffline, notice,
    startJourney, chooseJourneyBus, advanceJourney, cancelJourney, lastJourney, saveFeedback,
    challenge, issueCode, finishOnboarding,
    ticketId: selection.ticketId, ticketBack: selection.ticketBack || 'pass', fareBack: selection.fareBack || 'pass',
    ticketTrip, draft, setDraft, checkoutMethod, setCheckoutMethod, beginTicket, completeCheckout, openTicket, openWallet, walletBack, walletTab, setWalletTab
  };
}
