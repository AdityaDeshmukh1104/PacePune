import { useEffect, useState } from 'react';
import BusFront from './BusFront';
import { BusCab, BusIcon, useCabSettings } from './BusCab';
import { useWiperClock } from './useWindshield';

export default function BusFrontView() {
  const cab = useCabSettings();
  const [wipers, setWipers] = useState('off');
  const wiperClock = useWiperClock({ wipers, washCount: cab.artwork.washCount });

  useEffect(() => {
    const title = document.title;
    document.title = 'PMPML Electric | PacePune';
    return () => { document.title = title; };
  }, []);

  return (
    <div className="bus-exhibit">
      <header className="bus-header">
        <a className="bus-wordmark" href="./" aria-label="PacePune home">
          <span className="bus-wordmark-icon"><BusIcon name="bus" size={19} /></span>
          <span>Pace<span>Pune</span></span>
        </a>
        <a className="bus-back-link" href="./">Transit planner</a>
      </header>

      <main className="bus-main">
        <div className="bus-intro">
          <div className="bus-kicker"><span /> Pune · Electric fleet</div>
          <h1>PMPML <em>Electric.</em></h1>
          <p>Step up to the front of Pune’s electric city bus.</p>
        </div>

        <div className="bus-layout">
          <figure className="bus-stage" data-lighting={cab.lighting} data-headlights={cab.headlights} data-rain={cab.rain}>
            <div className="bus-stage-grid" aria-hidden="true" />
            <div className="bus-stage-rain" aria-hidden="true" />
            <div className="bus-stage-top" aria-hidden="true">
              <span><i /> Front elevation</span>
              <span className="bus-stage-type">Olectra</span>
            </div>
            <BusFront {...cab.artwork} wiperClock={wiperClock} />
            <figcaption className="bus-stage-caption">
              <BusIcon name="hand" size={16} /> <span>Drag across the windshield to clean it</span>
            </figcaption>
          </figure>

          <BusCab cab={cab} wipers={wipers} onWipersChange={setWipers} />
        </div>
      </main>
    </div>
  );
}
