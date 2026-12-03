import { useEffect, useRef } from 'react';
import metroDemo from '../../../design/pune-metro/index.html?raw';
import { useWindshield } from './useWindshield';

export const METRO_DESTINATIONS = [
  { id: 'ramwadi', name: 'Ramwadi', line: 'A', en: 'RAMWADI', mr: 'रामवाडी' },
  { id: 'vanaz', name: 'Vanaz', line: 'A', en: 'VANAZ', mr: 'वनाझ' },
  { id: 'district', name: 'District Court', line: 'A', en: 'DISTRICT COURT', mr: 'जिल्हा न्यायालय' },
  { id: 'swargate', name: 'Swargate', line: 'P', en: 'SWARGATE', mr: 'स्वारगेट' },
  { id: 'pcmc', name: 'PCMC', line: 'P', en: 'PCMC', mr: 'पिंपरी चिंचवड' }
];

const BLADES = [
  { x: 255, y: 363, origin: -76, radius: 123, sweep: -51 },
  { x: 477, y: 363, origin: -104, radius: 123, sweep: 51 }
];

const svg = new DOMParser().parseFromString(metroDemo, 'text/html').getElementById('train');
svg.querySelectorAll(':scope > g:not(.rail-vehicle)').forEach((element) => element.remove());
const reflectedLight = svg.querySelector('use[href="#light-module"]');
const reflectedHousing = svg.querySelector('#light-module').cloneNode(true);
reflectedHousing.removeAttribute('id');
reflectedHousing.setAttribute('transform', reflectedLight.getAttribute('transform'));
reflectedLight.replaceWith(reflectedHousing);
svg.setAttribute('viewBox', '176 44 380 566');
svg.setAttribute('class', 'home-metro-art');
svg.querySelector('.rail-vehicle > path[fill="url(#bodySteel)"]').setAttribute('data-vehicle-hit', '');
svg.querySelector('#glass-hit').setAttribute('data-glass-hit', '');
svg.querySelector('#wiper-trail').setAttribute('data-wiper-trail', '');
svg.querySelector('#swipe-trail').setAttribute('data-swipe-trail', '');
svg.querySelectorAll('#wiper-left, #wiper-right').forEach((node) => node.setAttribute('data-wiper', ''));
const artwork = {
  __html: svg.outerHTML.replace(/(id="|href="#|url\(#|aria-labelledby=")([\w-]+)/g, '$1home-metro-$2')
};

export default function HomeMetroFront({ route, language, rain, washCount, wiperClock }) {
  const root = useRef(null);

  useWindshield(root, BLADES, { rain, washCount, wiperClock });

  useEffect(() => {
    const station = root.current.querySelector('#home-metro-station-name');
    const nextStation = root.current.querySelector('#home-metro-station-repeat');
    const board = root.current.querySelector('#home-metro-destination-text');
    root.current.querySelector('#home-metro-line-code').textContent = route.line;

    station.setAttribute('lang', language);
    station.textContent = route[language];
    station.removeAttribute('textLength');
    station.removeAttribute('lengthAdjust');
    const scroll = station.getComputedTextLength() > 145;
    nextStation.textContent = scroll ? station.textContent : '';
    nextStation.setAttribute('lang', language);
    board.classList.toggle('home-metro-scroll', scroll);

    if (scroll && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      station.setAttribute('textLength', '145');
      station.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }
  }, [route, language]);

  useEffect(() => {
    if (!washCount) return undefined;
    const spray = root.current.querySelector('#home-metro-washer-spray');
    spray.classList.remove('home-metro-spray');
    const frame = requestAnimationFrame(() => spray.classList.add('home-metro-spray'));
    return () => cancelAnimationFrame(frame);
  }, [washCount]);

  return <span className="home-metro-artwork" ref={root} dangerouslySetInnerHTML={artwork} />;
}
