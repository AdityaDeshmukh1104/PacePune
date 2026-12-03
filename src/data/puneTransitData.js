export const PUNE_CENTER = [73.878, 18.535];

export const AQUA_LINE = {
  id: 'aqua',
  code: 'AQ',
  name: 'Aqua Line',
  color: '#0F8B8D',
  stations: [
    { id: 'vanaz', name: 'Vanaz', coords: [73.8049, 18.5106], crowd: 'Low', nextMin: 5 },
    { id: 'anand-nagar', name: 'Anand Nagar', coords: [73.8161, 18.5112], crowd: 'Low', nextMin: 6 },
    { id: 'nal-stop', name: 'Nal Stop', coords: [73.8315, 18.5089], crowd: 'Moderate', nextMin: 4 },
    { id: 'garware', name: 'Garware College', coords: [73.8398, 18.5119], crowd: 'Moderate', nextMin: 5 },
    { id: 'deccan', name: 'Deccan Gymkhana', coords: [73.8442, 18.5158], crowd: 'Moderate', nextMin: 3 },
    { id: 'pmc', name: 'PMC', coords: [73.8531, 18.5236], crowd: 'Low', nextMin: 4 },
    { id: 'district-court', name: 'District Court', coords: [73.8567, 18.5293], crowd: 'Low', nextMin: 4, interchange: true },
    { id: 'pune-station', name: 'Pune Station', coords: [73.8744, 18.5289], crowd: 'High', nextMin: 3 },
    { id: 'ruby-hall', name: 'Ruby Hall Clinic', coords: [73.8778, 18.5334], crowd: 'Moderate', nextMin: 5 },
    { id: 'bund-garden', name: 'Bund Garden', coords: [73.8842, 18.5387], crowd: 'Low', nextMin: 6 },
    { id: 'yerawada', name: 'Yerawada', coords: [73.8907, 18.5469], crowd: 'Moderate', nextMin: 4 },
    { id: 'kalyani-nagar', name: 'Kalyani Nagar', coords: [73.9022, 18.5484], crowd: 'Moderate', nextMin: 6 },
    { id: 'ramwadi', name: 'Ramwadi', coords: [73.9136, 18.5529], crowd: 'Low', nextMin: 5 }
  ]
};

export const PURPLE_LINE = {
  id: 'purple',
  code: 'PU',
  name: 'Purple Line',
  color: '#6B4C9A',
  stations: [
    { id: 'pcmc', name: 'PCMC', coords: [73.8012, 18.6279], crowd: 'Moderate', nextMin: 7 },
    { id: 'kasarwadi', name: 'Kasarwadi', coords: [73.8227, 18.5982], crowd: 'Moderate', nextMin: 6 },
    { id: 'dapodi', name: 'Dapodi', coords: [73.8327, 18.5784], crowd: 'Low', nextMin: 5 },
    { id: 'khadki', name: 'Khadki', coords: [73.8407, 18.5594], crowd: 'Low', nextMin: 6 },
    { id: 'range-hill', name: 'Range Hill', coords: [73.8424, 18.5446], crowd: 'Low', nextMin: 4 },
    { id: 'shivajinagar', name: 'Shivajinagar', coords: [73.8475, 18.5322], crowd: 'Moderate', nextMin: 4 },
    { id: 'district-court-p', name: 'District Court', coords: [73.8567, 18.5293], crowd: 'Low', nextMin: 7, interchange: true },
    { id: 'kasba-peth', name: 'Kasba Peth', coords: [73.8562, 18.5212], crowd: 'Low', nextMin: 5 },
    { id: 'mandai', name: 'Mandai', coords: [73.8563, 18.5126], crowd: 'High', nextMin: 6 },
    { id: 'swargate', name: 'Swargate', coords: [73.8584, 18.5018], crowd: 'High', nextMin: 4 }
  ]
};

export const BUS_ROUTES = [
  {
    id: 'bus-165',
    number: '165',
    name: 'PMPML 165 · Shivajinagar – EON IT Park',
    color: '#2B6CB0',
    frequency: 'Every 12 min',
    stops: [
      { id: 'b-shivajinagar', name: 'Shivajinagar Bus Stand', coords: [73.8484, 18.5314], routes: ['165', '158', '2'], nextMin: 6 },
      { id: 'b-pune-stn', name: 'Pune Station Depot', coords: [73.8732, 18.5276], routes: ['165', '149'], nextMin: 5 },
      { id: 'b-koregaon', name: 'Koregaon Park Lane 5', coords: [73.8935, 18.5362], routes: ['165'], nextMin: 8 },
      { id: 'b-kalyani', name: 'Kalyani Nagar Bridge', coords: [73.9045, 18.5471], routes: ['165', '167'], nextMin: 4 },
      { id: 'b-kharadi-bypass', name: 'Kharadi Bypass', coords: [73.9412, 18.5535], routes: ['165', '167', '149'], nextMin: 7 },
      { id: 'b-eon', name: 'EON IT Park Gate', coords: [73.9516, 18.5515], routes: ['165', '167'], nextMin: 9 }
    ]
  },
  {
    id: 'bus-167',
    number: '167',
    name: 'PMPML 167 · Ramwadi – Nagar Rd – EON IT Park',
    color: '#3182CE',
    frequency: 'Every 10 min',
    stops: [
      { id: 'b-ramwadi', name: 'Ramwadi Metro Gate 1', coords: [73.9144, 18.5531], routes: ['167', '158'], nextMin: 4 },
      { id: 'b-phoenix', name: 'Viman Nagar / Phoenix', coords: [73.9171, 18.5621], routes: ['167', '158'], nextMin: 6 },
      { id: 'b-chandan', name: 'Chandan Nagar Stop', coords: [73.9318, 18.5542], routes: ['167', '165', '149'], nextMin: 5 },
      { id: 'b-kharadi', name: 'Kharadi Bypass', coords: [73.9412, 18.5535], routes: ['167', '165'], nextMin: 7 },
      { id: 'b-eon-2', name: 'EON IT Park Gate', coords: [73.9516, 18.5515], routes: ['167', '165'], nextMin: 9 }
    ]
  },
  {
    id: 'bus-158',
    number: '158',
    name: 'PMPML 158 · PMC Bhavan – Yerawada – Viman Nagar',
    color: '#1D4ED8',
    frequency: 'Every 10 min',
    stops: [
      { id: 'b-pmc', name: 'PMC Bhavan Bus Depot', coords: [73.8535, 18.5238], routes: ['158', '100'], nextMin: 3 },
      { id: 'b-dc-bus', name: 'District Court Gate', coords: [73.8562, 18.5291], routes: ['158', '165'], nextMin: 5 },
      { id: 'b-yerawada', name: 'Yerawada Post Office', coords: [73.8895, 18.5462], routes: ['158', '149'], nextMin: 6 },
      { id: 'b-ramwadi-2', name: 'Ramwadi Metro Stop', coords: [73.9144, 18.5531], routes: ['158', '167'], nextMin: 4 },
      { id: 'b-viman', name: 'Viman Nagar Chowk', coords: [73.9143, 18.5679], routes: ['158'], nextMin: 7 }
    ]
  },
  {
    id: 'bus-149',
    number: '149',
    name: 'PMPML 149 · Pune Station – Bund Garden – Kharadi',
    color: '#0284C7',
    frequency: 'Every 15 min',
    stops: [
      { id: 'b-ps-149', name: 'Pune Station Stand', coords: [73.8732, 18.5276], routes: ['149', '165'], nextMin: 4 },
      { id: 'b-bg-149', name: 'Bund Garden Stop', coords: [73.8838, 18.5382], routes: ['149'], nextMin: 6 },
      { id: 'b-yr-149', name: 'Yerawada Mental Corner', coords: [73.8895, 18.5462], routes: ['149', '158'], nextMin: 8 },
      { id: 'b-cn-149', name: 'Chandan Nagar', coords: [73.9318, 18.5542], routes: ['149', '167'], nextMin: 5 },
      { id: 'b-kb-149', name: 'Kharadi Bypass', coords: [73.9412, 18.5535], routes: ['149', '165'], nextMin: 7 }
    ]
  },
  {
    id: 'bus-2',
    number: '2',
    name: 'PMPML 2 · Swargate – Deccan – Shivajinagar',
    color: '#0369A1',
    frequency: 'Every 8 min',
    stops: [
      { id: 'b-swargate', name: 'Swargate Bus Stand', coords: [73.8588, 18.5015], routes: ['2'], nextMin: 3 },
      { id: 'b-mandai', name: 'Mandai Chowk', coords: [73.8560, 18.5125], routes: ['2'], nextMin: 5 },
      { id: 'b-deccan', name: 'Deccan Gymkhana Stand', coords: [73.8418, 18.5159], routes: ['2', '100'], nextMin: 4 },
      { id: 'b-fc', name: 'FC Road / Goodluck', coords: [73.8414, 18.5196], routes: ['2'], nextMin: 6 },
      { id: 'b-shiv', name: 'Shivajinagar Bus Stand', coords: [73.8484, 18.5314], routes: ['2', '165'], nextMin: 4 }
    ]
  },
  {
    id: 'bus-100',
    number: '100',
    name: 'PMPML 100 · PMC – Shivajinagar – Baner – Hinjewadi',
    color: '#2563EB',
    frequency: 'Every 12 min',
    stops: [
      { id: 'b-pmc-100', name: 'PMC Bhavan', coords: [73.8535, 18.5238], routes: ['100', '158'], nextMin: 5 },
      { id: 'b-shiv-100', name: 'Shivajinagar', coords: [73.8475, 18.5322], routes: ['100', '165'], nextMin: 6 },
      { id: 'b-univ', name: 'Pune University Gate', coords: [73.8285, 18.5430], routes: ['100'], nextMin: 7 },
      { id: 'b-baner', name: 'Baner Phata', coords: [73.8065, 18.5592], routes: ['100'], nextMin: 9 },
      { id: 'b-hinj', name: 'Hinjewadi Phase 1', coords: [73.7389, 18.5913], routes: ['100'], nextMin: 12 }
    ]
  }
];

export const CYCLE_DOCKS = [
  { id: 'c-dc', name: 'District Court Cycle Dock', coords: [73.8559, 18.5288], bikes: 11 },
  { id: 'c-kp', name: 'Koregaon Park Dock', coords: [73.8925, 18.5378], bikes: 8 },
  { id: 'c-ramwadi', name: 'Ramwadi Metro Exit Dock', coords: [73.9142, 18.5522], bikes: 14 },
  { id: 'c-eon', name: 'EON Free Zone Dock', coords: [73.9502, 18.5519], bikes: 9 }
];

export const PLACES = [
  { id: 'shivajinagar', name: 'Shivajinagar', area: 'Central Pune', coords: [73.8475, 18.5322] },
  { id: 'eon', name: 'EON IT Park', area: 'Kharadi', coords: [73.9516, 18.5515] },
  { id: 'district-court', name: 'District Court', area: 'Interchange', coords: [73.8567, 18.5293] },
  { id: 'ramwadi', name: 'Ramwadi Metro', area: 'Nagar Road', coords: [73.9136, 18.5529] },
  { id: 'pune-station', name: 'Pune Station', area: 'Camp', coords: [73.8744, 18.5289] },
  { id: 'kalyani-nagar', name: 'Kalyani Nagar', area: 'East Pune', coords: [73.9022, 18.5484] },
  { id: 'deccan', name: 'Deccan Gymkhana', area: 'JM Road', coords: [73.8442, 18.5158] },
  { id: 'swargate', name: 'Swargate', area: 'South Pune', coords: [73.8584, 18.5018] },
  { id: 'pcmc', name: 'PCMC', area: 'Pimpri-Chinchwad', coords: [73.8012, 18.6279] }
];

export const ROUTE_OPTIONS = [
  {
    id: 'metro-auto',
    durationMin: 42,
    arriveTime: '09:24',
    fareText: '₹75–95',
    fareMin: 75,
    walkMin: 8,
    badge: 'Fastest',
    badgeType: 'lime',
    modeLabel: 'Metro + auto',
    summary: '1 transfer · Low crowd expected',
    crowdLabel: 'Aqua Line · Low crowd expected',
    chips: [
      { type: 'walk', label: '8m' },
      { type: 'aqua', label: 'Aqua' },
      { type: 'auto', label: '10m' }
    ],
    legs: [
      {
        mode: 'walk',
        title: 'Walk to District Court',
        detail: '650 m · enter from the Shivajinagar side',
        time: '08:42',
        coords: [[73.8475, 18.5322], [73.8521, 18.5309], [73.8567, 18.5293]]
      },
      {
        mode: 'aqua',
        title: 'Aqua Line to Ramwadi',
        detail: 'Board at District Court · 4 min planned wait',
        time: '08:54',
        coords: [
          [73.8567, 18.5293],
          [73.8744, 18.5289],
          [73.8778, 18.5334],
          [73.8842, 18.5387],
          [73.8907, 18.5469],
          [73.9022, 18.5484],
          [73.9136, 18.5529]
        ]
      },
      {
        mode: 'auto',
        title: 'Auto from Ramwadi',
        detail: 'Exit at Gate 1 · pickup on Nagar Road',
        time: '09:14',
        isLastMile: true,
        coords: [[73.9136, 18.5529], [73.9245, 18.5546], [73.9318, 18.5542], [73.9412, 18.5535], [73.9516, 18.5515]]
      },
      {
        mode: 'arrive',
        title: 'Arrive at EON IT Park',
        detail: 'Kharadi · drop-off near the main gate',
        time: '09:24'
      }
    ]
  },
  {
    id: 'metro-bus',
    durationMin: 54,
    arriveTime: '09:36',
    fareText: '₹25–35',
    fareMin: 25,
    walkMin: 13,
    badge: 'Lowest fare',
    badgeType: 'soft',
    modeLabel: 'Metro + bus',
    summary: '1 transfer · More walking',
    crowdLabel: 'Aqua Line · Low crowd expected',
    chips: [
      { type: 'walk', label: '8m' },
      { type: 'aqua', label: 'Aqua' },
      { type: 'bus', label: '167' },
      { type: 'walk', label: '5m' }
    ],
    legs: [
      {
        mode: 'walk',
        title: 'Walk to District Court',
        detail: '650 m · enter from the Shivajinagar side',
        time: '08:42',
        coords: [[73.8475, 18.5322], [73.8521, 18.5309], [73.8567, 18.5293]]
      },
      {
        mode: 'aqua',
        title: 'Aqua Line to Ramwadi',
        detail: 'Board at District Court · 6 stops',
        time: '08:54',
        coords: [
          [73.8567, 18.5293],
          [73.8744, 18.5289],
          [73.8842, 18.5387],
          [73.8907, 18.5469],
          [73.9022, 18.5484],
          [73.9136, 18.5529]
        ]
      },
      {
        mode: 'bus',
        title: 'PMPML 167 from Ramwadi',
        detail: 'Board on Nagar Road · 4 stops to Kharadi',
        time: '09:16',
        isLastMile: true,
        coords: [[73.9136, 18.5529], [73.9171, 18.5621], [73.9318, 18.5542], [73.9412, 18.5535], [73.9516, 18.5515]]
      },
      {
        mode: 'arrive',
        title: 'Arrive at EON IT Park',
        detail: '5 min walk from Kharadi gate stop',
        time: '09:36'
      }
    ]
  },
  {
    id: 'direct-bus',
    durationMin: 59,
    arriveTime: '09:41',
    fareText: '₹30–40',
    fareMin: 30,
    walkMin: 13,
    badge: null,
    modeLabel: 'Direct bus',
    summary: 'Direct bus · Moderate crowd',
    crowdLabel: 'PMPML 165 · Moderate crowd',
    chips: [
      { type: 'walk', label: '6m' },
      { type: 'bus', label: '165' },
      { type: 'walk', label: '7m' }
    ],
    legs: [
      {
        mode: 'walk',
        title: 'Walk to Shivajinagar Stand',
        detail: '450 m · platform 4 towards Kharadi',
        time: '08:42',
        coords: [[73.8475, 18.5322], [73.8484, 18.5314]]
      },
      {
        mode: 'bus',
        title: 'PMPML 165 Direct',
        detail: 'Via Pune Station, Koregaon Park & Kalyani Nagar',
        time: '08:48',
        coords: [
          [73.8484, 18.5314],
          [73.8732, 18.5276],
          [73.8935, 18.5362],
          [73.9045, 18.5471],
          [73.9412, 18.5535],
          [73.9516, 18.5515]
        ]
      },
      {
        mode: 'arrive',
        title: 'Arrive at EON IT Park',
        detail: 'Drop-off at EON IT Park Main Bus Stop',
        time: '09:41'
      }
    ]
  },
  {
    id: 'metro-cycle',
    durationMin: 48,
    arriveTime: '09:30',
    fareText: '₹45–65',
    fareMin: 45,
    walkMin: 8,
    badge: null,
    modeLabel: 'Metro + cycle',
    summary: '1 transfer · Cycle for the final leg',
    crowdLabel: 'Aqua Line · Low crowd expected',
    chips: [
      { type: 'walk', label: '8m' },
      { type: 'aqua', label: 'Aqua' },
      { type: 'cycle', label: '17m' }
    ],
    legs: [
      {
        mode: 'walk',
        title: 'Walk to District Court',
        detail: '650 m · enter from the Shivajinagar side',
        time: '08:42',
        coords: [[73.8475, 18.5322], [73.8567, 18.5293]]
      },
      {
        mode: 'aqua',
        title: 'Aqua Line to Ramwadi',
        detail: 'Board at District Court · 4 min wait',
        time: '08:54',
        coords: [
          [73.8567, 18.5293],
          [73.8744, 18.5289],
          [73.8842, 18.5387],
          [73.8907, 18.5469],
          [73.9022, 18.5484],
          [73.9136, 18.5529]
        ]
      },
      {
        mode: 'cycle',
        title: 'Shared cycle from Ramwadi',
        detail: 'Dock near metro exit · 3.2 km bike path',
        time: '09:13',
        isLastMile: true,
        coords: [[73.9136, 18.5529], [73.9278, 18.5539], [73.9412, 18.5531], [73.9516, 18.5515]]
      },
      {
        mode: 'arrive',
        title: 'Arrive at EON IT Park',
        detail: 'Return bike at EON Free Zone dock',
        time: '09:30'
      }
    ]
  }
];

export const LAST_MILE_OPTIONS = [
  {
    id: 'auto',
    name: 'Auto rickshaw',
    detail: 'Pickup at Gate 1',
    duration: '10 min',
    fare: '₹55–75',
    distance: '3.2 km',
    color: '#D97706',
    pickupNote: 'Walk 40 m out of Ramwadi Metro Gate 1 to the dedicated auto bay on Nagar Road.',
    coords: [[73.9136, 18.5529], [73.9245, 18.5546], [73.9318, 18.5542], [73.9412, 18.5535], [73.9516, 18.5515]]
  },
  {
    id: 'bus',
    name: 'PMPML 167',
    detail: 'Board on Nagar Road',
    duration: '18 min',
    fare: '₹10–15',
    distance: '3.6 km',
    color: '#2B6CB0',
    pickupNote: 'Cross to the eastbound Nagar Road PMPML shelter; Bus 167 arrives every 10 minutes.',
    coords: [[73.9136, 18.5529], [73.9171, 18.5621], [73.9318, 18.5542], [73.9412, 18.5535], [73.9516, 18.5515]]
  },
  {
    id: 'cycle',
    name: 'Shared cycle',
    detail: 'Dock near the metro exit',
    duration: '17 min',
    fare: '₹25–45',
    distance: '3.2 km',
    color: '#0F8B8D',
    pickupNote: '14 cycles available at Ramwadi Metro Exit Dock; drop off at EON Free Zone Dock.',
    coords: [[73.9136, 18.5529], [73.9278, 18.5539], [73.9412, 18.5531], [73.9516, 18.5515]]
  },
  {
    id: 'walk',
    name: 'Walk',
    detail: 'via Nagar Road and EON Free Zone',
    duration: '42 min',
    fare: 'Free',
    distance: '3.1 km',
    color: '#153E35',
    pickupNote: 'Follow the shaded footpath along Nagar Road towards Chandan Nagar and turn right into EON Free Zone.',
    coords: [[73.9136, 18.5529], [73.9318, 18.5536], [73.9455, 18.5522], [73.9516, 18.5515]]
  }
];

export const CROWD_LINES = [
  {
    id: 'aqua-ramwadi',
    lineName: 'Aqua Line',
    direction: 'Towards Ramwadi',
    color: '#0F8B8D',
    stationName: 'District Court',
    departures: [
      { time: '08:54', level: 'Low', height: 42, note: 'Usually more room than the next departures.' },
      { time: '09:00', level: 'Moderate', height: 64, note: 'Seats fill quickly after Pune Station.' },
      { time: '09:06', level: 'High', height: 92, note: 'Peak office rush — standing room mainly.' },
      { time: '09:12', level: 'Moderate', height: 78, note: 'Busy boarding at District Court & Ruby Hall.' },
      { time: '09:18', level: 'Low', height: 54, note: 'Comfortable standing and some seats available.' },
      { time: '09:24', level: 'Low', height: 38, note: 'Light crowd expected across most coaches.' }
    ],
    stations: [
      { name: 'District Court', level: 'Low' },
      { name: 'Yerawada', level: 'Moderate' },
      { name: 'Kalyani Nagar', level: 'Moderate' },
      { name: 'Ramwadi', level: 'Low' }
    ]
  },
  {
    id: 'purple-pcmc',
    lineName: 'Purple Line',
    direction: 'Towards PCMC',
    color: '#6B4C9A',
    stationName: 'District Court',
    departures: [
      { time: '08:57', level: 'Moderate', height: 62, note: 'Steady commuter flow towards Shivajinagar.' },
      { time: '09:05', level: 'High', height: 88, note: 'Peak train — consider waiting 7 minutes.' },
      { time: '09:12', level: 'Moderate', height: 68, note: 'Moderate crowd easing after Dapodi.' },
      { time: '09:19', level: 'Low', height: 46, note: 'Good seating availability in rear coaches.' },
      { time: '09:26', level: 'Low', height: 40, note: 'Light crowd expected along the corridor.' },
      { time: '09:33', level: 'Low', height: 34, note: 'Quiet off-peak departure.' }
    ],
    stations: [
      { name: 'District Court', level: 'Low' },
      { name: 'Shivajinagar', level: 'Moderate' },
      { name: 'Dapodi', level: 'Low' },
      { name: 'PCMC', level: 'Moderate' }
    ]
  },
  {
    id: 'aqua-vanaz',
    lineName: 'Aqua Line',
    direction: 'Towards Vanaz',
    color: '#0F8B8D',
    stationName: 'District Court',
    departures: [
      { time: '08:55', level: 'Low', height: 38, note: 'Plenty of seats heading towards Deccan & Kothrud.' },
      { time: '09:02', level: 'Low', height: 45, note: 'Comfortable ride through Garware & Nal Stop.' },
      { time: '09:09', level: 'Moderate', height: 66, note: 'Student rush near Garware College.' },
      { time: '09:16', level: 'Moderate', height: 60, note: 'Moderate boarding at PMC and Deccan.' },
      { time: '09:23', level: 'Low', height: 42, note: 'Light crowd expected.' },
      { time: '09:30', level: 'Low', height: 35, note: 'Very light crowd expected.' }
    ],
    stations: [
      { name: 'District Court', level: 'Low' },
      { name: 'Deccan Gymkhana', level: 'Moderate' },
      { name: 'Nal Stop', level: 'Moderate' },
      { name: 'Vanaz', level: 'Low' }
    ]
  }
];
