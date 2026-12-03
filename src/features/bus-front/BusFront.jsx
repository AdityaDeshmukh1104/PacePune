import { useId, useRef } from 'react';
import { useWindshield } from './useWindshield';

const GLASS = 'M142 174 H480 L487 288 Q487 312 456 324 Q406 338 311 338 Q213 338 166 324 Q135 312 135 288Z';
const PIVOTS = [[277, 320], [441, 320]];
const BLADES = PIVOTS.map(([x, y]) => ({ x, y, origin: 173, radius: 124, sweep: 112 }));
const DROPS = Array.from({ length: 144 }, (_, index) => ({
  x: 131 + (index * 191.79) % 359,
  y: 170 + (index * 41.83) % 167,
  radius: 0.56 + (index * 0.37) % 1.44,
  opacity: 0.24 + (index * 0.17) % 0.58
}));

export default function BusFront({ night, rain, washCount, wiperClock, route, language, compact = false }) {
  const prefix = useId();
  const id = (name) => `${prefix}-${name}`;
  const ref = (name) => `url(#${id(name)})`;
  const svg = useRef(null);
  const destination = route[language];
  const marquee = language === 'en' && destination.length > 15;
  const languageTag = language === 'mr' ? 'mr' : 'en';

  useWindshield(svg, BLADES, { rain, washCount, wiperClock });

  return (
    <svg ref={svg} className="bus-art" viewBox={compact ? "48 24 526 542" : "0 0 622 602"} xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby={id('title')}>
      <title id={id('title')}>Straight-on illustration of a white and green PMPML Olectra electric bus</title>
      <defs>
        <linearGradient id={id('shell')} x2="1" y2=".13" gradientUnits="objectBoundingBox">
          <stop stopColor="#828f90" /><stop offset=".047" stopColor="#c7d0cc" /><stop offset=".16" stopColor="#f3f6ee" />
          <stop offset=".44" stopColor="#e5eae2" /><stop offset=".69" stopColor="#f6f7ef" />
          <stop offset=".89" stopColor="#d4ddd7" /><stop offset="1" stopColor="#879794" />
        </linearGradient>
        <linearGradient id={id('roof')} x2=".13" y2="1">
          <stop stopColor="#f8faf0" /><stop offset=".55" stopColor="#d4dfd7" /><stop offset="1" stopColor="#778982" />
        </linearGradient>
        <linearGradient id={id('green')} x2=".10" y2="1">
          <stop stopColor="#97d25c" /><stop offset=".28" stopColor="#61ad39" /><stop offset="1" stopColor="#24632a" />
        </linearGradient>
        <linearGradient id={id('fascia')} x2=".08" y2="1">
          <stop stopColor="#1c2626" /><stop offset=".49" stopColor="#222a29" /><stop offset=".72" stopColor="#141b1d" /><stop offset="1" stopColor="#080f11" />
        </linearGradient>
        <linearGradient id={id('glass')} x2=".18" y2="1">
          <stop stopColor="#57777a" /><stop offset=".28" stopColor="#334c51" /><stop offset=".67" stopColor="#294044" /><stop offset="1" stopColor="#192b2e" />
        </linearGradient>
        <linearGradient id={id('glassReflect')} x2=".28" y2="1">
          <stop stopColor="#c1e4d7" stopOpacity=".43" /><stop offset=".48" stopColor="#afd0c6" stopOpacity=".14" /><stop offset="1" stopColor="#b9ded4" stopOpacity=".03" />
        </linearGradient>
        <linearGradient id={id('bumper')} x2=".05" y2="1">
          <stop stopColor="#a5b1ac" /><stop offset=".24" stopColor="#e5eae1" /><stop offset=".74" stopColor="#e1e7df" /><stop offset="1" stopColor="#a8b5ae" />
        </linearGradient>
        <linearGradient id={id('metal')} x2=".24" y2="1">
          <stop stopColor="#120f11" /><stop offset=".3" stopColor="#909b97" /><stop offset=".48" stopColor="#eef1e9" />
          <stop offset=".67" stopColor="#4d6262" /><stop offset="1" stopColor="#0a1014" />
        </linearGradient>
        <linearGradient id={id('tire')} x2="1" y2=".1">
          <stop stopColor="#070c0b" /><stop offset=".23" stopColor="#212726" /><stop offset=".74" stopColor="#101717" /><stop offset="1" stopColor="#060807" />
        </linearGradient>
        <linearGradient id={id('lampPod')} x2=".24" y2="1">
          <stop stopColor="#4b5554" /><stop offset=".38" stopColor="#1a2425" /><stop offset="1" stopColor="#0b1114" />
        </linearGradient>
        <radialGradient id={id('lens')} cx=".38" cy=".35" r=".72">
          <stop stopColor="#f1f4db" /><stop offset=".29" stopColor="#9bb9b3" /><stop offset=".52" stopColor="#506c77" />
          <stop offset=".7" stopColor="#2c414b" /><stop offset="1" stopColor="#0f191f" />
        </radialGradient>
        <radialGradient id={id('aura')}>
          <stop stopColor="#f8ffe6" stopOpacity=".9" /><stop offset=".18" stopColor="#eaffbd" stopOpacity=".62" />
          <stop offset=".51" stopColor="#d8ff91" stopOpacity=".20" /><stop offset="1" stopColor="#d8ff91" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('floorLight')} cx=".51" cy=".17" r=".64">
          <stop stopColor="#f0ffd7" stopOpacity=".53" /><stop offset=".37" stopColor="#d9fcb4" stopOpacity=".21" /><stop offset="1" stopColor="#d9fcb4" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('mirror')} x2=".26" y2="1">
          <stop stopColor="#75878a" /><stop offset=".26" stopColor="#35464b" /><stop offset="1" stopColor="#141f25" />
        </linearGradient>
        <radialGradient id={id('shadow')}>
          <stop stopColor="#050807" stopOpacity=".92" /><stop offset=".63" stopColor="#050807" stopOpacity=".59" /><stop offset="1" stopColor="#050807" stopOpacity="0" />
        </radialGradient>
        <pattern id={id('matrix')} width="2.85" height="2.85" patternUnits="userSpaceOnUse">
          <circle cx="1.425" cy="1.425" r=".93" fill="#fff" />
        </pattern>
        <pattern id={id('floorRib')} width="7" height="4" patternUnits="userSpaceOnUse">
          <path d="M1 2H5" stroke="#62726c" strokeWidth=".7" opacity=".58" />
        </pattern>
        <mask id={id('pixels')} maskUnits="userSpaceOnUse" x="149" y="98" width="324" height="54">
          <rect x="149" y="98" width="324" height="54" fill={ref('matrix')} />
        </mask>
        <mask id={id('clean')} maskUnits="userSpaceOnUse" x="129" y="166" width="363" height="176">
          <rect x="129" y="166" width="363" height="176" fill="white" />
          <path data-wiper-trail="" fill="black" />
          <path data-swipe-trail="" fill="none" stroke="black" strokeWidth="37" strokeLinecap="round" strokeLinejoin="round" />
        </mask>
        <clipPath id={id('windscreen')}><path d={GLASS} /></clipPath>
        <clipPath id={id('boardWindow')}><rect x="221" y="104" width="237" height="42" rx="2" /></clipPath>
      </defs>

      <ellipse cx="311" cy="546" rx="250" ry="38" fill={ref('shadow')} />
      <g className="bus-floor-light" fill={ref('floorLight')}>
        <path d="M159 476 Q197 469 213 492 L294 592 H27Z" />
        <path d="M463 476 Q425 469 409 492 L328 592 H595Z" />
      </g>

      <g stroke="#141d1b" strokeWidth="2">
        {[131, 427].map((x) => (
          <g key={x} transform={`translate(${x} 0)`}>
            <rect x="0" y="457" width="64" height="89" rx="12" fill={ref('tire')} />
            <path d="M9 496V534m7-34v39m40-43v39m-7-35v39" fill="none" stroke="#303a38" strokeWidth="1.6" opacity=".65" />
            <path d="M19 536h25" stroke="#141b18" strokeWidth="2" strokeDasharray="2 3" />
          </g>
        ))}
        <path d="M184 498H438L423 530Q311 538 199 530Z" fill="#0c1314" />
      </g>

      <g strokeLinejoin="round">
        <path d="M139 102H100Q80 101 73 119L66 150H78L85 125Q88 113 101 113H137Z" fill={ref('mirror')} stroke="#101918" strokeWidth="2.5" />
        <path d="M483 102H522Q542 101 549 119L556 150H544L537 125Q534 113 521 113H485Z" fill={ref('mirror')} stroke="#101918" strokeWidth="2.5" />
        <path d="M125 104H101Q81 104 75 123M497 104H521Q541 104 547 123" fill="none" stroke="#8a9a91" strokeOpacity=".65" />
        <g fill={ref('mirror')} stroke="#101918" strokeWidth="3">
          <path d="M61 143L77 140Q84 140 84 148V205Q84 212 77 212L63 209Q58 207 58 200V152Q58 146 61 143Z" />
          <path d="M561 143L545 140Q538 140 538 148V205Q538 212 545 212L559 209Q564 207 564 200V152Q564 146 561 143Z" />
        </g>
        <path d="M64 151V201L77 204V148ZM558 151V201L545 204V148Z" fill={ref('glass')} stroke="#81928f" strokeWidth=".9" />
        <path d="M66 154L76 151V164L66 169ZM556 154L546 151V164L556 169Z" fill="#b3d0c7" opacity=".3" />
      </g>

      <path data-vehicle-hit="" d="M159 75L168 52Q172 43 184 41Q233 32 311 33Q389 32 438 41Q450 43 454 52L463 75Z" fill={ref('roof')} stroke="#52615a" strokeWidth="1.7" />
      <path d="M187 41L181 63M232 37L227 61M286 34L283 58M336 34L339 58M390 37L395 61M435 41L441 63" fill="none" stroke="#7d8b84" opacity=".62" />
      <path d="M177 52Q230 42 311 43Q392 42 444 52M164 67Q217 57 311 57Q405 57 458 67" fill="none" stroke="#f3f6ed" strokeWidth="1.4" opacity=".8" />

      <path className="bus-paint" data-vehicle-hit="" d="M154 70Q178 61 311 61Q444 61 468 70Q488 77 495 111L507 299L505 465Q503 499 489 517Q483 524 468 525H154Q139 524 133 517Q119 499 117 465L115 299L127 111Q134 77 154 70Z" fill={ref('shell')} stroke="#536661" strokeWidth="2" />
      <path d="M142 83Q166 65 311 66Q456 65 480 83L485 95Q442 79 311 80Q180 79 137 95Z" fill={ref('green')} stroke="#49694c" />
      <path d="M151 81Q177 69 311 69Q445 69 471 81" fill="none" stroke="#b8e28b" strokeOpacity=".8" strokeWidth="1.2" />
      <path d="M130 122L119 311V452M492 122L503 311V452" fill="none" stroke="#fcfff1" strokeOpacity=".61" strokeWidth="2.1" />
      <path d="M151 87Q189 79 311 79Q433 79 471 87Q483 91 486 112L495 293Q496 330 478 359Q462 389 438 394Q399 403 311 403Q223 403 184 394Q160 389 144 359Q126 330 127 293L136 112Q139 91 151 87Z" fill={ref('fascia')} stroke="#51615e" strokeWidth="1.4" />
      <path d="M155 89Q201 82 311 82Q421 82 467 89Q478 92 481 106" fill="none" stroke="#c4d1c4" strokeOpacity=".24" strokeWidth="1.2" />
      <path d="M140 155L137 169H485L482 155Z" fill="#33413e" stroke="#111a19" />
      <path d="M145 168H477" stroke="#8eaaa0" strokeOpacity=".33" />

      <rect x="148" y="97" width="326" height="55" rx="6" fill="#070a08" stroke="#4b5446" strokeWidth="1.5" />
      <rect x="153" y="102" width="316" height="45" rx="3" fill="#18170d" stroke="#211f14" />
      <rect x="153" y="102" width="316" height="45" rx="3" fill="#a97725" mask={ref('pixels')} opacity=".18" />
      <path d="M214 106V143" stroke="#785925" strokeOpacity=".8" />
      <g className="bus-board-led" mask={ref('pixels')} fill="#ffb846">
        <text x="183" y="137" textAnchor="middle" className="bus-led-number">{route.number}</text>
        <g clipPath={ref('boardWindow')}>
          <g key={`${route.number}-${language}`} className={marquee ? 'bus-led-marquee' : 'bus-led-transition'}>
            <text x="225" y="134" lang={languageTag} textLength={marquee ? 237 : undefined} lengthAdjust={marquee ? 'spacingAndGlyphs' : undefined} className={`bus-led-destination bus-led-destination--${language}`}>
              {destination}
            </text>
            {marquee && <text x="492" y="134" textLength="237" lengthAdjust="spacingAndGlyphs" className="bus-led-destination" aria-hidden="true">{destination}</text>}
          </g>
        </g>
      </g>
      <path d="M154 104H466" stroke="#ffe9ad" strokeOpacity=".13" />

      <path d={GLASS} fill={ref('glass')} stroke="#0b1519" strokeWidth="3" />
      <g clipPath={ref('windscreen')}>
        <rect x="133" y="173" width="358" height="169" fill={night ? '#061618' : '#365652'} opacity={night ? '.45' : '.15'} />
        <path d="M162 177L178 306H444L461 177Z" fill="#1b2e31" opacity=".56" />
        <path d="M190 182H443L426 243H205Z" fill="#2d4549" opacity=".75" />
        <path d="M199 185H441M207 241H430M245 187V239M359 187V239" stroke="#809994" strokeWidth="2.2" opacity=".32" />
        <path d="M184 178L199 293M453 178L436 293M223 179L231 279M412 179L400 276" fill="none" stroke="#adc3a7" strokeWidth="3" opacity=".43" />
        <path d="M183 180L198 292M454 180L437 292" fill="none" stroke="#d3c58c" strokeWidth="1" opacity=".48" />
        <path d="M305 175V183Q305 186 300 187H283V198Q283 201 286 201H324Q327 201 327 198V189Q327 186 322 186H314V175" fill="#1a292a" stroke="#71847e" strokeWidth="1" />
        <path d="M156 294L171 264Q174 260 195 260H217Q225 260 230 277L239 304M380 305L394 260Q397 253 403 253H428Q436 253 439 261L446 300" fill="#283b3d" stroke="#557071" strokeWidth="2" />
        <path d="M389 293C390 277 435 270 448 279C458 286 432 299 401 299Z" fill="#101c1f" stroke="#839792" strokeWidth="2" />
        <path d="M423 287L427 313M411 288L398 286M423 289L443 286" fill="none" stroke="#697e7b" strokeWidth="2.6" />
        <path d="M130 296Q203 285 274 300Q311 306 348 300Q418 285 493 296L494 338H128Z" fill="#182627" />
        <path d="M148 297Q222 290 275 303Q311 310 348 303Q404 291 474 297" fill="none" stroke="#a1b2a9" opacity=".36" />
        <path d="M365 297V289H391V297Z" fill="#10413e" stroke="#2b6560" />
        <path d="M155 179H212L176 326H137ZM222 177H242L203 333H184ZM284 177H309L274 337H249ZM454 178H487V265L466 328H415Z" fill={ref('glassReflect')} opacity={night ? '.48' : '.72'} />
        <path d="M156 179H475M143 188L139 286Q139 305 158 315M479 188L483 286Q483 305 464 315" fill="none" stroke="#c8e4d9" strokeOpacity=".42" strokeWidth="1.2" />
        <path d="M135 225Q236 198 487 215M138 231Q256 206 486 221" fill="none" stroke="#b0cfc8" strokeWidth="1.2" opacity=".14" />
        <g mask={ref('clean')} className={`bus-glass-drops${rain ? ' bus-glass-drops--rain' : ''}`}>
          {DROPS.map(({ x, y, radius, opacity }, index) => (
            <g key={index} opacity={opacity}>
              <ellipse cx={x} cy={y} rx={radius * .73} ry={radius * 1.27} fill="#a9c9c4" stroke="#203839" strokeWidth=".45" />
              {index % 3 === 0 && <path d={`M${x} ${y - 2}l-1 5`} stroke="#c7e9de" strokeWidth=".58" />}
            </g>
          ))}
        </g>
        {washCount > 0 && (
          <g key={washCount} className="bus-washer-spray" fill="none" stroke="#d3ece6" strokeLinecap="round">
            <path d="M224 327Q230 267 184 221M224 327Q240 263 235 207M224 327Q257 278 274 246M398 327Q392 267 438 221M398 327Q382 263 387 207M398 327Q365 278 348 246" strokeWidth="2" strokeDasharray="1 8" />
            <path d="M222 325Q235 268 223 219M400 325Q387 268 399 219" strokeWidth="2.5" strokeDasharray="1 12" />
          </g>
        )}
        {PIVOTS.map(([x, y]) => (
          <g key={x} data-wiper="">
            <path d={`M${x} ${y}l-32 3l-55 6`} fill="none" stroke="#101819" strokeWidth="4" strokeLinecap="round" />
            <path d={`M${x - 1} ${y - 1}l-30 3l-55 6`} fill="none" stroke="#718280" strokeWidth=".7" />
            <path d={`M${x - 53} ${y + 5}l-68 9`} fill="none" stroke="#0a1113" strokeWidth="6.4" strokeLinecap="round" />
            <path d={`M${x - 54} ${y + 4}l-66 9`} fill="none" stroke="#899593" strokeWidth="1" strokeLinecap="round" />
          </g>
        ))}
      </g>
      {PIVOTS.map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" fill="#121b1b" stroke="#697a75" />)}
      <path className="bus-windshield-hit" data-glass-hit="" d={GLASS} fill="transparent" />

      <path d="M137 325Q156 351 311 351Q466 351 485 325L482 338Q452 363 311 363Q170 363 140 338Z" fill={ref('green')} />
      <path d="M140 331Q171 355 311 356Q451 355 482 331" fill="none" stroke="#8bce5c" strokeOpacity=".62" />
      <path d="M153 352Q184 379 311 380Q438 379 469 352" fill="none" stroke="#52635c" strokeOpacity=".65" />
      <text x="311" y="371" textAnchor="middle" className="bus-pmpml" fill="#eff3e7">PMPML</text>
      <text x="311" y="392" textAnchor="middle" className="bus-olectra" fill="#a6b3ac">Olectra</text>

      <path className="bus-paint" d="M118 417Q123 399 146 398Q165 397 181 409L219 444Q231 456 253 457H369Q391 456 403 444L441 409Q457 397 476 398Q499 399 504 417L500 480Q495 513 480 520H142Q127 513 122 480Z" fill={ref('bumper')} stroke="#778a80" strokeWidth="1.3" />
      <path d="M120 418Q133 399 151 403Q166 403 179 415L213 446Q222 458 236 460M502 418Q489 399 471 403Q456 403 443 415L409 446Q400 458 386 460" fill="none" stroke="#f8fbeb" strokeOpacity=".83" strokeWidth="1.9" />
      <path d="M193 411Q238 418 311 418Q384 418 429 411L397 441Q390 447 379 447H243Q232 447 225 441Z" fill={ref('shell')} className="bus-paint" stroke="#a5b0a6" strokeWidth="1.2" />
      <path d="M201 415Q243 423 311 423Q379 423 421 415" fill="none" stroke="#fffdf0" opacity=".7" />
      <ellipse cx="311" cy="435" rx="10.5" ry="5.5" fill="#203849" stroke="#527083" strokeWidth="1" />
      <path d="M306 437L312 431L311 434H315L309 439L310 436Z" fill="#76c6ce" />

      {[false, true].map((flipped) => (
        <g key={String(flipped)} transform={flipped ? 'translate(622 0) scale(-1 1)' : undefined}>
          <path d="M131 417Q133 405 148 408Q162 409 175 424L211 478Q217 488 208 490L168 487Q157 486 150 474L133 438Q129 427 131 417Z" fill={ref('lampPod')} stroke="#62716c" strokeWidth="1.5" />
          <path d="M134 420Q137 409 148 412Q161 413 171 427L203 475" fill="none" stroke="#91a39a" strokeWidth="1.1" opacity=".65" />
          <path d="M137 425Q139 418 147 422" fill="none" stroke="#e0a448" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M144 436Q147 431 153 434L183 474Q185 478 181 481" fill="none" stroke="#1d2b2a" strokeWidth="9" strokeLinecap="round" />
          {[[153, 438, 10], [169, 457, 9], [186, 476, 8]].map(([x, y, r]) => (
            <g key={x}>
              <circle cx={x} cy={y} r={r} fill={ref('metal')} stroke="#0a1113" strokeWidth="1.25" />
              <circle cx={x} cy={y} r={r - 2.2} fill={ref('lens')} />
              <path d={`M${x - 4} ${y - 1}q3 -4 7 -2m-5 5l2 1`} fill="none" stroke="#d8e6d8" strokeOpacity=".65" strokeLinecap="round" strokeWidth=".7" />
              <circle className="bus-headlight-core" cx={x} cy={y} r={r - 4} fill={x === 153 ? '#f6ffe1' : '#d5ebd4'} />
              <circle className="bus-headlight-halo" cx={x} cy={y} r={x === 153 ? 37 : 22} fill={ref('aura')} />
            </g>
          ))}
          <path d="M131 488L153 489L156 498L137 497Z" fill="#45272a" stroke="#768580" />
          <path d="M135 492L152 493" stroke="#dc7d58" strokeWidth="1.1" opacity=".8" />
          <path d="M141 511H183" stroke="#87988d" strokeWidth="1.2" />
          <circle cx="160" cy="499" r="1.1" fill="#657b71" />
        </g>
      ))}

      <path d="M218 474Q219 467 228 467H394Q403 467 404 474L400 496Q398 501 391 501H231Q224 501 222 496Z" fill="#14201f" stroke="#97a79d" strokeWidth="1.3" />
      <path d="M228 471H394L390 497H232Z" fill={ref('floorRib')} />
      <path d="M229 475H393M229 492H393" stroke="#7b8c81" strokeOpacity=".42" />
      <path d="M139 504Q195 508 238 507H384Q427 508 483 504L477 516H145Z" fill={ref('shell')} className="bus-paint" stroke="#adb9ad" />
      <path d="M286 503H336V524H286Z" fill={ref('green')} stroke="#416e43" strokeWidth=".75" />
      <path d="M288 505H334" stroke="#aed384" opacity=".72" />
      <path d="M156 522H281M341 522H466" stroke="#53695e" strokeWidth="1.1" />
      <text x="311" y="517" textAnchor="middle" className="bus-plate" fill="#ecf1d9">PUNE</text>
    </svg>
  );
}
