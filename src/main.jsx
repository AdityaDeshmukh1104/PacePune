import { lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import './phone-frame.css';
import './home.css';
import { registerServiceWorker } from './registerSW.js';

const BusFrontView = lazy(() => import('./features/bus-front/BusFrontView.jsx'));

function Root() {
  const [swStatus, setSwStatus] = useState('initializing');

  useEffect(() => {
    registerServiceWorker(setSwStatus);
  }, []);

  if (new URLSearchParams(window.location.search).get('view') === 'bus') {
    return <Suspense fallback={<p role="status">Loading bus view…</p>}><BusFrontView /></Suspense>;
  }

  return <App swStatus={swStatus} />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
  </StrictMode>
);
