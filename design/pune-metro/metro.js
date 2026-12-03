'use strict';

const stations = {
  ramwadi: { line: 'A', en: 'RAMWADI', mr: 'रामवाडी' },
  vanaz: { line: 'A', en: 'VANAZ', mr: 'वनाझ' },
  district: { line: 'A', en: 'DISTRICT COURT', mr: 'जिल्हा न्यायालय' },
  swargate: { line: 'P', en: 'SWARGATE', mr: 'स्वारगेट' },
  pcmc: { line: 'P', en: 'PCMC', mr: 'पिंपरी चिंचवड' }
};

const stage = document.getElementById('stage');
const train = document.getElementById('train');
const sceneLabel = document.getElementById('scene-label');
const destination = document.getElementById('destination');
const displayLanguage = document.getElementById('display-language');
const lineCode = document.getElementById('line-code');
const swatch = document.getElementById('line-swatch');
const displayGroup = document.getElementById('destination-text');
const stationName = document.getElementById('station-name');
const stationRepeat = document.getElementById('station-repeat');
const glass = document.getElementById('glass-hit');
const wiperTrail = document.getElementById('wiper-trail');
const swipeTrail = document.getElementById('swipe-trail');
const spray = document.getElementById('washer-spray');
const rain = document.getElementById('rain');
const wash = document.getElementById('wash');
const washLabel = wash.querySelector('span');
const washStatus = document.getElementById('washer-status');

const arms = [
  { node: document.getElementById('wiper-left'), x: 255, y: 363, angle: -76, direction: -1 },
  { node: document.getElementById('wiper-right'), x: 477, y: 363, angle: -104, direction: 1 }
];

let languageMode = 'auto';
let currentLanguage = 'en';
let boardTimer;
let wiperSpeed = 'off';
let wiperFrame = null;
let previousTime;
let wiperPhase = 0;
let clearedAngle = 0;
let washUntil = 0;
let washerTimer;
let activePointer = null;

function updateBoard() {
  const station = stations[destination.value];
  const label = station[currentLanguage];
  lineCode.textContent = station.line;
  const language = currentLanguage === 'mr' ? 'मराठी' : 'English';
  displayLanguage.textContent = language;
  displayLanguage.lang = currentLanguage;
  swatch.classList.toggle('is-purple', station.line === 'P');

  displayGroup.removeAttribute('class');
  stationName.setAttribute('lang', currentLanguage);
  stationName.removeAttribute('textLength');
  stationName.removeAttribute('lengthAdjust');
  stationName.textContent = label;

  const scrolling = stationName.getComputedTextLength() > 145;
  stationRepeat.setAttribute('lang', currentLanguage);
  stationRepeat.textContent = scrolling ? label : '';
  if (scrolling && matchMedia('(prefers-reduced-motion: reduce)').matches) {
    stationName.setAttribute('textLength', '145');
    stationName.setAttribute('lengthAdjust', 'spacingAndGlyphs');
  }
  requestAnimationFrame(() => {
    displayGroup.setAttribute('class', scrolling ? 'board-scroll' : 'board-enter');
  });
}

function resetBoard() {
  clearInterval(boardTimer);
  currentLanguage = languageMode === 'auto' ? 'en' : languageMode;
  updateBoard();

  if (languageMode === 'auto') {
    boardTimer = setInterval(() => {
      currentLanguage = currentLanguage === 'en' ? 'mr' : 'en';
      updateBoard();
    }, 7000);
  }
}

function clearedSector({ x, y, angle, direction }, sweep) {
  const radius = 123;
  const start = angle * Math.PI / 180;
  const end = (angle + direction * sweep) * Math.PI / 180;
  const startX = x + radius * Math.cos(start);
  const startY = y + radius * Math.sin(start);
  const endX = x + radius * Math.cos(end);
  const endY = y + radius * Math.sin(end);
  const clockwise = direction === 1 ? 1 : 0;
  return `M${x} ${y} L${startX} ${startY} A${radius} ${radius} 0 0 ${clockwise} ${endX} ${endY}Z`;
}

function animateWipers(time) {
  const elapsed = previousTime === undefined ? 0 : Math.min(time - previousTime, 60);
  previousTime = time;
  const washing = time < washUntil;
  const running = washing || wiperSpeed !== 'off';
  const duration = washing || wiperSpeed === 'high' ? 830 : 1550;
  const nextPhase = wiperPhase + elapsed / duration;
  wiperPhase = running ? nextPhase % 1 : Math.min(nextPhase, 1);
  const angle = 51 * (1 - Math.cos(wiperPhase * Math.PI * 2)) / 2;

  for (const { node, x, y, direction } of arms) {
    node.setAttribute('transform', `rotate(${angle * direction} ${x} ${y})`);
  }
  if (angle > clearedAngle) {
    clearedAngle = angle;
    wiperTrail.setAttribute('d', arms.map((arm) => clearedSector(arm, angle)).join(' '));
  }

  if (running || wiperPhase < 1) {
    wiperFrame = requestAnimationFrame(animateWipers);
  } else {
    previousTime = undefined;
    wiperFrame = null;
    wiperPhase = 0;
  }
}

function startWipers() {
  if (wiperFrame === null) wiperFrame = requestAnimationFrame(animateWipers);
}

function wetGlass() {
  clearedAngle = 0;
  wiperTrail.removeAttribute('d');
  swipeTrail.removeAttribute('d');
}

function scrub(event, startsStroke) {
  if (startsStroke) {
    if (activePointer !== null || !event.isPrimary || event.button !== 0) return;
    glass.setPointerCapture(event.pointerId);
    activePointer = event.pointerId;
  }
  if (event.pointerId !== activePointer) return;

  const matrix = train.getScreenCTM();
  if (!matrix) return;
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  const coordinates = `${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
  const path = swipeTrail.getAttribute('d') ?? '';
  swipeTrail.setAttribute('d', startsStroke ? `${path} M${coordinates} L${coordinates}` : `${path} L${coordinates}`);
}

glass.addEventListener('pointerdown', (event) => scrub(event, true));
glass.addEventListener('pointermove', (event) => scrub(event, false));
for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  glass.addEventListener(eventName, (event) => {
    if (event.pointerId === activePointer) activePointer = null;
  });
}

const setControl = {
  scene(value) {
    stage.dataset.scene = value;
    sceneLabel.textContent = value === 'tunnel' ? 'Tunnel' : 'Platform';
  },
  lights(value) {
    stage.dataset.lights = value;
  },
  wipers(value) {
    wiperSpeed = value;
    if (value !== 'off') startWipers();
  },
  language(value) {
    languageMode = value;
    resetBoard();
  }
};

for (const group of document.querySelectorAll('[data-control]')) {
  group.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-value]');
    if (!button) return;

    for (const candidate of group.querySelectorAll('button')) {
      candidate.setAttribute('aria-pressed', String(candidate === button));
    }
    setControl[group.dataset.control](button.dataset.value);
  });
}

rain.addEventListener('click', () => {
  const enabled = stage.dataset.rain !== 'true';
  stage.dataset.rain = String(enabled);
  rain.setAttribute('aria-pressed', String(enabled));
  wetGlass();
});

wash.addEventListener('click', () => {
  clearTimeout(washerTimer);
  wetGlass();
  washUntil = performance.now() + 3150;
  wash.classList.add('is-washing');
  washLabel.textContent = 'Washing…';
  washStatus.textContent = 'Washer running';
  spray.classList.remove('is-spraying');
  requestAnimationFrame(() => requestAnimationFrame(() => spray.classList.add('is-spraying')));
  startWipers();
  washerTimer = setTimeout(() => {
    wash.classList.remove('is-washing');
    spray.classList.remove('is-spraying');
    washLabel.textContent = 'Wash glass';
    washStatus.textContent = 'Windshield wash complete';
  }, 3150);
});

destination.addEventListener('change', resetBoard);
resetBoard();
