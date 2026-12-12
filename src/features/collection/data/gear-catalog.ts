import type { GearKind } from '@/services/api/gear';

/** A brand in the add-gear picker: its wordmark color and its well-known series for each kind of gear. */
export type GearBrand = { name: string; color: string; italic?: boolean; series: Partial<Record<GearKind, string[]>> };

/**
 * Brands sold in the US and their well-known series, for picking gear instead of typing it. Series names only, no
 * sizes or specs: the angler adds the size (7'0" ML, 2500...) in the spec field, and anything missing is typed by hand.
 * Accessories have no list (typed by hand). Static on purpose (about 30 brands): move it to the server once it needs updates without an app release, or
 * per-model specs.
 */
export const GEAR_BRANDS: GearBrand[] = [
  {
    name: 'Shimano',
    color: '#3d8bff',
    italic: true,
    series: {
      rod: ['Zodias', 'Expride', 'Curado', 'SLX', 'Sojourn', 'Clarus', 'Compre', 'Convergence', 'Solora'],
      reel: [
        'Stella',
        'Twin Power',
        'Vanford',
        'Stradic',
        'Miravel',
        'Nasci',
        'Sedona',
        'Sienna',
        'Sahara',
        'Metanium',
        'Chronarch',
        'Curado',
        'SLX',
        'Bantam',
        'Calcutta Conquest',
        'Tranx',
      ],
      line: ['Kairiki'],
    },
  },
  {
    name: 'Daiwa',
    color: '#ff3b45',
    italic: true,
    series: {
      rod: ['Steez', 'Tatula', 'Tatula Elite', 'Fuego', 'Procyon'],
      reel: [
        'Exist',
        'Certate',
        'Ballistic MQ',
        'BG MQ',
        'Fuego LT',
        'Legalis LT',
        'Revros LT',
        'Crossfire LT',
        'Steez',
        'Tatula',
        'Tatula SV',
        'Zillion',
        'Coastal',
        'Lexa',
        'Accudepth Plus',
      ],
      line: ['J-Braid', 'J-Fluoro', 'Samurai'],
    },
  },
  {
    name: 'Abu Garcia',
    color: '#ff4a4a',
    series: {
      rod: ['Veritas', 'Vendetta', 'Vengeance', 'Zenon', 'Fantasia', 'Ike'],
      reel: ['Black Max', 'Pro Max', 'Silver Max', 'Max X', 'Revo SX', 'Revo X', 'Revo STX', 'Revo Rocket', 'Revo Beast', 'Zenon', 'Ambassadeur'],
    },
  },
  {
    name: 'St. Croix',
    color: '#e8eef7',
    series: {
      rod: [
        'Triumph',
        'Premier',
        'Bass X',
        'Mojo Bass',
        'Avid',
        'Avid X',
        'Victory',
        'Legend Tournament Bass',
        'Legend Elite',
        'Eyecon',
        'Wild River',
        'Panfish Series',
        'Trout Series',
      ],
    },
  },
  { name: 'G. Loomis', color: '#d9b45c', series: { rod: ['E6X', 'IMX-PRO', 'GLX', 'NRX+'] } },
  { name: 'Lamiglas', color: '#e8eef7', series: { rod: ['X-11', 'Certified Pro'] } },
  { name: 'Ugly Stik', color: '#f5c518', series: { rod: ['GX2', 'Elite', 'Carbon'] } },
  {
    name: "Lew's",
    color: '#ff5a3c',
    series: { rod: ['Mach', 'KVD'], reel: ['Speed Spool', 'Mach', 'Custom Pro', 'Tournament MB'] },
  },
  { name: '13 Fishing', color: '#9fe7ff', series: { rod: ['Fate', 'Omen', 'Defy'], reel: ['Concept A', 'Concept Z', 'Inception'] } },
  {
    name: 'Okuma',
    color: '#ff8a3c',
    series: { rod: ['Celilo', 'SST', 'Guide Select'], reel: ['Ceymar', 'Inspira', 'ITX Carbon', 'Cold Water', 'Convector'] },
  },
  {
    name: 'PENN',
    color: '#ff4040',
    italic: true,
    series: {
      rod: ['Battalion', 'Carnage', 'Prevail'],
      reel: ['Battle', 'Spinfisher', 'Fierce', 'Clash', 'Slammer', 'Pursuit', 'Warfare', 'Squall'],
    },
  },
  {
    name: 'KastKing',
    color: '#4fc3ff',
    series: { rod: ['Perigee', 'Crixus', 'Speed Demon'], reel: ['Sharky', 'Megatron', 'Spartacus', 'Zephyr', 'Royale Legend'] },
  },
  {
    name: 'Berkley',
    color: '#ffd400',
    italic: true,
    series: {
      rod: ['Lightning Rod', 'Cherrywood'],
      line: ['Trilene XL', 'Trilene Big Game', 'Vanish', 'FireLine', 'x9 Braid', '100% Fluorocarbon'],
      lure: ['PowerBait Trout Dough', 'PowerBait MaxScent', 'Gulp!', 'Chigger Craw'],
    },
  },
  { name: 'Seaguar', color: '#ff4d6d', series: { line: ['InvizX', 'Red Label', 'Blue Label', 'AbrazX', 'Smackdown', 'Tatsu'] } },
  { name: 'Sufix', color: '#ffb000', series: { line: ['832 Advanced Superline', 'Siege', 'Elite', 'Advance Fluoro'] } },
  { name: 'PowerPro', color: '#e8eef7', series: { line: ['Spectra Braid', 'Super Slick V2'] } },
  { name: 'Maxima', color: '#7ddc6a', series: { line: ['Ultragreen', 'Chameleon'] } },
  { name: 'P-Line', color: '#4fa3ff', series: { line: ['CXX X-tra Strong', 'Floroclear'] } },
  {
    name: 'Rapala',
    color: '#e8eef7',
    series: { lure: ['Original Floater', 'X-Rap', 'Shad Rap', 'CountDown', 'Husky Jerk', 'DT Series', 'Jigging Rap'] },
  },
  {
    name: 'Strike King',
    color: '#ff5040',
    italic: true,
    series: { lure: ['KVD 1.5 Squarebill', 'Red Eye Shad', 'Rage Tail Craw', 'Tour Grade Spinnerbait'] },
  },
  { name: 'Mepps', color: '#ffd400', series: { lure: ['Aglia', 'Black Fury', 'Comet'] } },
  { name: 'Blue Fox', color: '#4fa3ff', series: { lure: ['Vibrax'] } },
  { name: "Worden's", color: '#ffb000', series: { lure: ['Rooster Tail', 'FlatFish', 'Spin-N-Glo'] } },
  { name: 'Luhr-Jensen', color: '#e8eef7', series: { lure: ['Kwikfish', 'Hot Shot', 'Krocodile'] } },
  { name: "Mack's Lure", color: '#ff7a3c', series: { lure: ['Wedding Ring', 'Smile Blade'] } },
  { name: 'Acme', color: '#d9b45c', series: { lure: ['Kastmaster', 'Little Cleo'] } },
  { name: 'Z-Man', color: '#9be15d', series: { lure: ['TRD', 'ChatterBait JackHammer', 'Slim SwimZ'] } },
  { name: 'Yamamoto', color: '#e8eef7', series: { lure: ['Senko'] } },
  { name: 'Zoom', color: '#ffd400', series: { lure: ['Trick Worm', 'Brush Hog', 'Super Fluke'] } },
  { name: 'Roboworm', color: '#e8eef7', series: { lure: ['Straight Tail Worm'] } },
  { name: 'Trout Magnet', color: '#ff7aa8', series: { lure: ['Trout Magnet'] } },
];
