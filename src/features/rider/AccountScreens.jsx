import { useState } from 'react';
import { BusIcon, CrowdIcon, ExploreIcon, SavedIcon, TripsIcon } from '../../components/Icons.jsx';
import { METRO_INFO, OFFICIAL_TICKETS, toDate, tripKey } from './model.js';
import { Button, Empty, Panel, RiderPage, Row, Section, Tabs, Toggle, downloadText } from './ui.jsx';

const languages = [['en', 'English'], ['hi', 'हिन्दी'], ['mr', 'मराठी']];
const languageName = (key) => languages.find(([id]) => id === key)?.[1] || 'English';

function Hub({ app }) {
  const { go, rider } = app;
  return <RiderPage title="Explore Pace Pune" subtitle="Plan, track and manage your rides." back={() => go('home')}>
    {app.notice && <p className="rider-callout" role="status">{app.notice}</p>}
    {rider.journey && <Panel className="rider-padded rider-space">
      <h2>{rider.journey.trip.to.name}</h2><Button onClick={() => go('journey')}>Resume journey</Button>
    </Panel>}
    <Section title="Travel"><Panel>
      <Row title="Trip planner" detail="Search origins and destinations" icon={<TripsIcon />} onClick={() => go('planner')} />
      <Row title="Live map" detail="Buses, stops and stations" icon={<ExploreIcon />} onClick={() => go('live-map')} />
      <Row title="Bus timetable" icon={<BusIcon />} onClick={() => app.showTimetable('', 'hub')} />
      <Row title="Service alerts" icon={<CrowdIcon />} onClick={() => go('alerts')} />
      <Row title="Crowd insights" icon={<CrowdIcon />} onClick={() => go('crowd')} />
    </Panel></Section>
    <Section title="Your account"><Panel>
      <Row title="Saved" detail="Favourite routes and stops" icon={<SavedIcon />} onClick={() => go('saved')} />
      <Row title="Your tickets" onClick={() => go('pass')} />
      <Row title="Profile" detail={rider.profile?.name || 'Guest rider'} onClick={() => go('profile')} />
      <Row title="Settings" onClick={() => go('settings')} />
    </Panel></Section>
  </RiderPage>;
}

function Welcome({ app }) {
  return <RiderPage title="Welcome to Pace Pune" subtitle="Your buses, metro and everyday routes in one place."
    back={() => app.go('profile')} footer={<><Button onClick={() => app.go('sign-in')}>Get started</Button>
      <Button secondary onClick={() => app.finishOnboarding(null)}>Continue as guest</Button></>}>
    <Panel className="rider-welcome"><ExploreIcon size={35} /><h2>Move through Pune.</h2>
      <p>Find a stop, plan a journey and see which buses are on the map.</p></Panel>
  </RiderPage>;
}

function SignIn({ app }) {
  const [mobile, setMobile] = useState(app.challenge?.mobile || '');
  const valid = /^[6-9]\d{9}$/.test(mobile);
  return <RiderPage title="Mobile sign-in" back={() => app.go('welcome')}>
    <form className="rider-stack" onSubmit={(event) => { event.preventDefault(); if (valid) app.issueCode(mobile); }}>
      <label className="rider-field">Indian mobile number (+91)
        <input type="tel" autoComplete="tel-national" inputMode="numeric" placeholder="10-digit number"
          value={mobile} onChange={(event) => setMobile(event.target.value.replace(/\D/g, '').slice(0, 10))} />
      </label>
      <p className="rider-callout">On-device preview. A sample code appears on the next screen. No SMS is sent.</p>
      <Button type="submit" disabled={!valid}>Generate demo code</Button>
    </form>
  </RiderPage>;
}

function Verify({ app }) {
  const challenge = app.challenge;
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  return <RiderPage title="Verify your number" subtitle={challenge ? '+91 ••••• ' + challenge.mobile.slice(-5) : 'Start again to generate a code.'}
    back={() => app.go('sign-in')}>
    {challenge && <form className="rider-stack" onSubmit={(event) => {
      event.preventDefault();
      if (Date.now() > challenge.expires) return setError('This code expired. Generate a new code.');
      if (code !== challenge.code) return setError('The code does not match.');
      app.finishOnboarding({ name: '', email: '', phone: challenge.mobile, demo: true });
    }}>
      <p className="rider-callout">Demo code <strong>{challenge.code}</strong> · Expires in 5 minutes.</p>
      <label className="rider-field">Six-digit code<input inputMode="numeric" autoComplete="off" maxLength={6}
        value={code} onChange={(event) => { setError(''); setCode(event.target.value.replace(/\D/g, '').slice(0, 6)); }} /></label>
      {error && <p className="rider-callout rider-error" role="alert">{error}</p>}
      <Button type="submit" disabled={code.length !== 6}>Verify and continue</Button>
      <Button secondary onClick={() => { app.issueCode(challenge.mobile); setCode(''); setError(''); }}>Generate a new code</Button>
    </form>}
  </RiderPage>;
}

function Permissions({ app }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  return <RiderPage title="Find stops near you" subtitle="Location helps sort nearby stops and show your position on the map."
    back={() => app.go('profile')} footer={<>
      <Button disabled={busy} onClick={async () => {
        setBusy(true);
        const location = await app.handleLocateMe(true);
        setBusy(false);
        if (location) app.go('nearby');
        else setMessage('Location is unavailable. You can still search by stop name.');
      }}>Allow location</Button>
      <Button secondary onClick={() => app.go('profile')}>Maybe later</Button>
    </>}>
    <Empty icon={<ExploreIcon size={30} />} title="Your location stays on this device">
      <p>Change location access any time in Privacy.</p>
    </Empty>
    {message && <p role="status" className="rider-callout">{message}</p>}
  </RiderPage>;
}

function Profile({ app }) {
  const { rider, go, change } = app;
  const name = rider.profile?.name || (rider.profile ? 'Pace Pune rider' : 'Guest rider');
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  return <RiderPage title="Profile" back={() => go('hub')} action={<Button secondary onClick={() => go('settings')}>Settings</Button>}>
    <Panel className="rider-padded">
      <div className="rider-split"><div><h2>{name}</h2><small className="rider-meta">
        {rider.profile?.phone ? '+91 ••••• ' + rider.profile.phone.slice(-5) + ' · Local demo profile' : 'On this device'}
      </small></div><span className="rider-profile-badge">{rider.profile?.photo ? <img src={rider.profile.photo} alt="" /> : initials}</span></div>
      <div className="rider-space">
        <Button secondary onClick={() => go(rider.profile ? 'edit-profile' : 'welcome')}>{rider.profile ? 'Edit profile' : 'Sign in or get started'}</Button>
      </div>
    </Panel>
    <Section title="Account"><Panel>
      <Row title="Journey history" onClick={() => go('journey-history')} />
      <Row title="Saved" onClick={() => go('saved')} />
      <Row title="Payment methods" onClick={() => go('payment-methods')} />
      <Row title="Help centre" onClick={() => go('help')} />
      {rider.profile && <Row title="Sign out of this profile" onClick={() => change((state) => ({ ...state, profile: null }))} />}
    </Panel></Section>
  </RiderPage>;
}

function EditProfile({ app }) {
  const [name, setName] = useState(app.rider.profile?.name || '');
  const [email, setEmail] = useState(app.rider.profile?.email || '');
  const [photo, setPhoto] = useState(app.rider.profile?.photo || '');
  const [photoError, setPhotoError] = useState('');
  async function addPhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const side = Math.min(image.naturalHeight, image.naturalWidth);
      const canvas = document.createElement('canvas');
      canvas.width = 144;
      canvas.height = 144;
      canvas.getContext('2d').drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 144, 144);
      setPhoto(canvas.toDataURL('image/jpeg', .83));
    } catch {
      setPhotoError('Choose a supported image file.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return <RiderPage title="Edit profile" subtitle="Your changes are stored on this device." back={() => app.go('profile')}>
    <form className="rider-stack" onSubmit={(event) => {
      event.preventDefault();
      if (!name.trim()) return;
      app.change((state) => ({ ...state, profile: { ...state.profile, name: name.trim(), email: email.trim(), photo } }));
      app.go('profile');
    }}>
      <div className="rider-split">
        <span className="rider-profile-badge">{photo ? <img src={photo} alt="Profile photo preview" /> : name.slice(0, 1).toUpperCase() || 'P'}</span>
        <button className="rider-link" type="button" onClick={() => setPhoto('')} disabled={!photo}>Remove photo</button>
      </div>
      <label className="rider-field">Change profile photo<input type="file" accept="image/*" onChange={addPhoto} /></label>
      {photoError && <p role="alert" className="rider-callout rider-error">{photoError}</p>}
      <label className="rider-field">Full name<input required autoComplete="name" maxLength={70} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label className="rider-field">Email address<input type="email" autoComplete="email" maxLength={120} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      {app.rider.profile?.phone && <p className="rider-callout">Mobile +91 ••••• {app.rider.profile.phone.slice(-5)}</p>}
      <Button type="submit">Save changes</Button>
    </form>
  </RiderPage>;
}

function Saved({ app }) {
  const { savedTab: tab, setSavedTab: setTab } = app;
  const { rider, go, openSearch, openSavedTrip, toggleTrip, togglePlace, showStop } = app;
  const list = tab === 'Routes' ? rider.routes : rider.places;
  return <RiderPage title="Saved" subtitle="Keep your everyday routes and stops handy." back={() => go('hub')}>
    <Tabs items={['Routes', 'Places']} value={tab} onChange={setTab} label="Saved items" />
    {!list.length && <Empty title={tab === 'Routes' ? 'No saved routes yet' : 'No saved places yet'}>
      <p>{tab === 'Routes' ? 'Save a trip from its details page to find it here.' : 'Search for a place or save a stop from its details.'}</p>
    </Empty>}
    <div className="rider-stack rider-space">
      {tab === 'Routes' ? rider.routes.map((trip) => <Panel key={tripKey(trip)} className="rider-padded">
        <div className="rider-split"><div><h2>{trip.from.name} → {trip.to.name}</h2><small className="rider-meta">{trip.route.modeLabel} · {trip.route.durationMin} min</small></div>
          <button type="button" className="rider-icon-button" aria-label="Remove saved route" onClick={() => toggleTrip(trip)}><SavedIcon size={18} /></button></div>
        <div className="rider-space"><Button secondary onClick={() => openSavedTrip(trip)}>Open route</Button></div>
      </Panel>) : rider.places.map((place) => <Panel key={place.id}><Row title={place.name} detail={place.area || place.type} onClick={() => showStop(place, 'saved')}
        end={<span className="rider-chev" aria-hidden="true">›</span>} />
        <button className="rider-link rider-remove" type="button" onClick={() => togglePlace(place)}>Remove</button></Panel>)}
      <Button secondary onClick={() => tab === 'Routes' ? go('planner') : openSearch('save')}>{tab === 'Routes' ? 'Explore routes' : 'Add a place'}</Button>
    </div>
  </RiderPage>;
}

function Settings({ app }) {
  const { go, rider } = app;
  return <RiderPage title="Settings" subtitle="Choose how Pace Pune works for you." back={() => go('hub')}>
    <Section title="Preferences"><Panel>
      <Row title="Language" detail={languageName(rider.prefs.language)} onClick={() => go('language')} />
      <Row title="Notifications" detail="Journey reminders and service updates" onClick={() => go('notifications')} />
      <Row title="Accessibility" detail="Text, contrast and motion" onClick={() => go('accessibility')} />
      <Row title="Offline data" detail="Saved itineraries and downloaded bus schedules" onClick={() => go('offline-data')} />
    </Panel></Section>
    <Section title="Account and support"><Panel>
      <Row title="Profile" onClick={() => go('profile')} />
      <Row title="Privacy" detail="Location and local data" onClick={() => go('privacy')} />
      <Row title="Help centre" onClick={() => go('help')} />
    </Panel></Section>
  </RiderPage>;
}

function Notifications({ app }) {
  const [permission, setPermission] = useState(globalThis.Notification?.permission || 'unsupported');
  const { go, rider, preference } = app;
  return <RiderPage title="Notifications" subtitle="Journey and feed notifications are checked while Pace Pune is open." back={() => go('settings')}>
    <Section title="Journey reminders"><Panel>
      <Toggle title="Bus approaching" detail="After you select a live bus for this trip" checked={rider.prefs.approaching} onChange={(value) => preference('approaching', value)} />
      <Toggle title="Get-off reminders" detail="Near your selected alighting stop" checked={rider.prefs.getOff} onChange={(value) => preference('getOff', value)} />
    </Panel></Section>
    <Section title="Other updates"><Panel>
      <Toggle title="Service alerts" detail="Changes to the live GPS feed" checked={rider.prefs.alerts} onChange={(value) => preference('alerts', value)} />
      <Toggle title="Ticket expiry" detail="Reminders for demo tickets" checked={rider.prefs.ticketReminders} onChange={(value) => preference('ticketReminders', value)} />
    </Panel></Section>
    <div className="rider-space">
      {permission === 'default'
        ? <Button secondary onClick={async () => {
          try { setPermission(await Notification.requestPermission()); } catch { setPermission('unsupported'); }
        }}>Enable device notifications</Button>
        : <p className="rider-callout">{permission === 'granted' ? 'Device notifications enabled.' : 'In-app reminders are available on this device.'}</p>}
    </div>
  </RiderPage>;
}

function Accessibility({ app }) {
  return <RiderPage title="Accessibility" subtitle="Display and animation options for rider screens." back={() => app.go('settings')}>
    <Panel>
      <Toggle title="Larger text" detail="Increase text size in lists and controls" checked={app.rider.prefs.largerText} onChange={(value) => app.preference('largerText', value)} />
      <Toggle title="Higher contrast" detail="Increase contrast in menus and cards" checked={app.rider.prefs.contrast} onChange={(value) => app.preference('contrast', value)} />
      <Toggle title="Reduce motion" detail="Turn off ticket and arrival animations" checked={app.rider.prefs.reducedMotion} onChange={(value) => app.preference('reducedMotion', value)} />
    </Panel>
  </RiderPage>;
}

function LanguageSelect({ app }) {
  const [selection, setSelection] = useState(app.rider.prefs.language);
  return <RiderPage title="App language" subtitle="Choose the language for rider navigation and common actions." back={() => app.go('settings')}
    footer={<Button onClick={() => { app.preference('language', selection); app.go('settings'); }}>Apply language</Button>}>
    <Panel>{languages.map(([id, label]) => <label key={id} className="rider-row">
      <span className="rider-row-label"><strong lang={id}>{label}</strong></span>
      <input className="rider-row-selection" type="radio" name="language" checked={selection === id} onChange={() => setSelection(id)} />
    </label>)}</Panel>
  </RiderPage>;
}

function Privacy({ app }) {
  const { go, rider, preference } = app;
  return <RiderPage title="Privacy" subtitle="Control location, search history and your local profile." back={() => go('settings')}>
    <Panel>
      <Toggle title="Use location in rider screens" checked={rider.prefs.allowLocation} onChange={(value) => preference('allowLocation', value)} />
      <Toggle title="Remember recent searches" checked={rider.prefs.rememberSearches} onChange={(value) => preference('rememberSearches', value)} />
      <Row title="Clear recent searches" detail={rider.recent.length + ' stored places'} onClick={() => app.change((state) => ({ ...state, recent: [] }))} />
      <Row title="Export account data" detail="Download data saved in this browser" onClick={() => downloadText('pace-pune-data.json', JSON.stringify(rider, null, 2), 'application/json')} />
    </Panel>
  </RiderPage>;
}

function Offline({ app, status }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const { rider, go } = app;
  return <RiderPage title={status ? 'Live data unavailable' : 'Offline data'} subtitle="Saved itineraries remain available on this device."
    back={() => go(status ? 'live-map' : 'settings')}>
    <Panel>
      <Row title="Saved routes" detail={rider.routes.length + ' on this device'} onClick={() => go('saved')} />
      <Row title="Bus schedules" detail={rider.offline ? 'Updated ' + toDate(rider.offline.at) + ' · ' + rider.offline.count + ' directions' : 'Download the latest bus stops and timings'} />
    </Panel>
    <div className="rider-space rider-stack">
      {status && <Button onClick={async () => { await app.refreshCatalogue(); app.retryLive(); go('live-map'); }}>Try again</Button>}
      <Button secondary={status} disabled={busy} onClick={async () => {
        setBusy(true);
        const saved = await app.prepareOffline();
        setBusy(false);
        setMessage(saved ? 'Offline schedules are ready.' : 'Download unavailable. Reconnect to the network and try again.');
      }}>{busy ? 'Downloading…' : rider.offline ? 'Update downloads' : 'Download schedules'}</Button>
    </div>
    <p className="rider-callout" role="status">{message || 'Live GPS and map tiles require a connection.'}</p>
  </RiderPage>;
}

const helpTopics = [
  ['Tickets and refunds', 'Pace Pune’s demo tickets never charge you. Contact the operator for a real fare or refund.'],
  ['Live maps and arrivals', 'GPS comes from Reclaim City. Some buses or stops have no current ETA. Timetable hours are estimates.'],
  ['Planning a journey', 'Choose two stops, open a route, then start the journey. Advance each step as you travel.'],
  ['Offline journeys', 'Save routes and download bus schedules before losing your connection.'],
  ['Accessibility', 'Open Settings to change contrast, text size, and animations on rider screens.']
];

function Help({ app }) {
  const [filter, setFilter] = useState('');
  const items = helpTopics.filter(([title, answer]) => (title + answer).toLowerCase().includes(filter.toLowerCase()));
  return <RiderPage title="Help centre" back={() => app.go('settings')}>
    <label className="rider-field">Search help<input type="search" placeholder="Tickets, maps, journeys…" value={filter} onChange={(event) => setFilter(event.target.value)} /></label>
    <Section title="Help topics"><Panel>
      {items.map(([title, answer]) => <details key={title} className="rider-padded"><summary>{title}</summary><p className="rider-meta">{answer}</p></details>)}
      {!items.length && <Row title="No matching help topics" />}
    </Panel></Section>
    <Section title="Contact a transit operator"><Panel>
      <a className="rider-row rider-link" href={OFFICIAL_TICKETS} target="_blank" rel="noreferrer">Apli PMPML ↗</a>
      <a className="rider-row rider-link" href={METRO_INFO} target="_blank" rel="noreferrer">Pune Metro ↗</a>
    </Panel></Section>
  </RiderPage>;
}

export const accountScreens = {
  hub: Hub, welcome: Welcome, 'sign-in': SignIn, verify: Verify, permissions: Permissions,
  profile: Profile, 'edit-profile': EditProfile, saved: Saved, settings: Settings, language: LanguageSelect,
  notifications: Notifications, accessibility: Accessibility, privacy: Privacy, 'offline-data': Offline,
  'offline-status': (props) => <Offline {...props} status />, help: Help
};
