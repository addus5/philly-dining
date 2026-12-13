import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const baseJsonPath = path.join(__dirname, 'restaurants_base.json');
const outJsPath = path.join(rootDir, 'src', 'data', 'restaurants.js');

const CUISINE_GROUPS = {
  American: { color: '#e07a4a', label: 'American' },
  'Italian & Pizza': { color: '#c8a42a', label: 'Italian & Pizza' },
  'East Asian': { color: '#d94a4a', label: 'East Asian' },
  'South & SE Asian': { color: '#9955cc', label: 'South & SE Asian' },
  'Latin American': { color: '#4ab84a', label: 'Latin American' },
  'European & Mediterranean': { color: '#4a7ed9', label: 'European & Mediterranean' },
  'Middle Eastern': { color: '#2aaa88', label: 'Middle Eastern' },
  African: { color: '#8ab82a', label: 'African' }
};

function getCuisineGroup(cuisine) {
  const map = {
    'Contemporary American': 'American',
    'New American': 'American',
    'New American / Tavern': 'American',
    'New American / Italian-ish': 'American',
    'Creative / New American': 'American',
    'Modern American / Bistro': 'American',
    'American / Sandwiches': 'American',
    'American / Cheesesteaks': 'American',
    'American / Pizza': 'American',
    'American Diner': 'American',
    American: 'American',
    Steakhouse: 'American',
    'Sandwiches / Charcuterie': 'American',
    Deli: 'American',
    Seafood: 'American',
    'Seafood / American': 'American',
    'Contemporary / Seafood': 'American',
    Southern: 'American',
    'Vegan / Plant-Based': 'American',
    'Vegan / Vegetarian': 'American',

    Italian: 'Italian & Pizza',
    'Contemporary Italian': 'Italian & Pizza',
    'Regional Italian': 'Italian & Pizza',
    'Sicilian / Italian': 'Italian & Pizza',
    'Italian-American': 'Italian & Pizza',
    'Modern Italian / Mediterranean': 'Italian & Pizza',
    Pizza: 'Italian & Pizza',
    'Pizza / Cheesesteaks': 'Italian & Pizza',
    'Italian / Bakery & Cafe': 'Italian & Pizza',

    'Japanese / Sushi & Izakaya': 'East Asian',
    'Japanese / Sushi': 'East Asian',
    'Japanese / Cocktail Bar': 'East Asian',
    Chinese: 'East Asian',
    'Chinese / Shanghainese': 'East Asian',
    'Korean BBQ': 'East Asian',
    Tibetan: 'East Asian',

    'Southern Thai': 'South & SE Asian',
    Cambodian: 'South & SE Asian',
    Filipino: 'South & SE Asian',
    Indonesian: 'South & SE Asian',
    Vietnamese: 'South & SE Asian',
    'Lao / Southeast Asian Seafood': 'South & SE Asian',

    Mexican: 'Latin American',
    'Latin American': 'Latin American',

    French: 'European & Mediterranean',
    'Contemporary French': 'European & Mediterranean',
    'Modern French': 'European & Mediterranean',
    'Contemporary / European': 'European & Mediterranean',
    Mediterranean: 'European & Mediterranean',
    'Corsican / Mediterranean': 'European & Mediterranean',
    Polish: 'European & Mediterranean',
    Georgian: 'European & Mediterranean',

    Israeli: 'Middle Eastern',
    'Israeli / Middle Eastern': 'Middle Eastern',
    Lebanese: 'Middle Eastern',

    'African Diaspora / American': 'African',
    Ethiopian: 'African'
  };
  if (!map[cuisine]) {
    throw new Error(`Unmapped cuisine: ${cuisine}`);
  }
  return map[cuisine];
}

// Major SEPTA MFL / BSL / Trolley / Regional Rail & PATCO stations
const TRANSIT_STATIONS = [
  { name: '30th Street Station (SEPTA)', lat: 39.9557, lng: -75.1820 },
  { name: 'Suburban Station (Regional Rail)', lat: 39.9539, lng: -75.1677 },
  { name: '15th St / City Hall (MFL/BSL)', lat: 39.9525, lng: -75.1636 },
  { name: '13th St (MFL)', lat: 39.9521, lng: -75.1618 },
  { name: '11th St / Jefferson (MFL/RR)', lat: 39.9518, lng: -75.1583 },
  { name: '8th St (MFL/PATCO)', lat: 39.9513, lng: -75.1536 },
  { name: '5th St / Independence Hall (MFL)', lat: 39.9508, lng: -75.1490 },
  { name: '2nd St (MFL)', lat: 39.9502, lng: -75.1439 },
  { name: 'Spring Garden (MFL)', lat: 39.9606, lng: -75.1404 },
  { name: 'Girard (MFL)', lat: 39.9693, lng: -75.1361 },
  { name: 'Berks (MFL)', lat: 39.9788, lng: -75.1338 },
  { name: 'York-Dauphin (MFL)', lat: 39.9839, lng: -75.1322 },
  { name: 'Huntingdon (MFL)', lat: 39.9889, lng: -75.1304 },
  { name: 'Race-Vine (BSL)', lat: 39.9577, lng: -75.1604 },
  { name: 'Spring Garden (BSL)', lat: 39.9620, lng: -75.1597 },
  { name: 'Fairmount (BSL)', lat: 39.9669, lng: -75.1589 },
  { name: 'Girard (BSL)', lat: 39.9718, lng: -75.1582 },
  { name: 'Olney Transportation Ctr (BSL)', lat: 40.0394, lng: -75.1449 },
  { name: 'Walnut-Locust (BSL)', lat: 39.9488, lng: -75.1645 },
  { name: 'Lombard-South (BSL)', lat: 39.9438, lng: -75.1653 },
  { name: 'Ellsworth-Federal (BSL)', lat: 39.9367, lng: -75.1665 },
  { name: 'Tasker-Morris (BSL)', lat: 39.9298, lng: -75.1676 },
  { name: 'Snyder (BSL)', lat: 39.9241, lng: -75.1685 },
  { name: 'Oregon (BSL)', lat: 39.9168, lng: -75.1697 },
  { name: '15-16th & Locust (PATCO)', lat: 39.9484, lng: -75.1672 },
  { name: '12-13th & Locust (PATCO)', lat: 39.9478, lng: -75.1618 },
  { name: '9-10th & Locust (PATCO)', lat: 39.9473, lng: -75.1569 },
  { name: '40th St (MFL)', lat: 39.9572, lng: -75.2019 },
  { name: '45th & Baltimore (Trolley 34)', lat: 39.9491, lng: -75.2127 },
  { name: 'Wissahickon (Regional Rail)', lat: 40.0168, lng: -75.2102 },
  { name: 'Ivy Ridge (Regional Rail)', lat: 40.0321, lng: -75.2248 },
  { name: 'Collingswood (PATCO)', lat: 39.9146, lng: -75.0644 },
  { name: 'Haddonfield (PATCO)', lat: 39.8973, lng: -75.0372 },
  { name: 'Woodcrest (PATCO)', lat: 39.8705, lng: -75.0110 },
  { name: 'Ashland (PATCO)', lat: 39.8588, lng: -75.0094 },
  { name: 'Ambler (Regional Rail)', lat: 40.1538, lng: -75.2241 },
  { name: 'Bala (Regional Rail)', lat: 40.0014, lng: -75.2283 },
  { name: 'Cynwyd (Regional Rail)', lat: 40.0063, lng: -75.2316 },
  { name: 'Philmont (Regional Rail)', lat: 40.1180, lng: -75.0419 }
];

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function nearestTransit(lat, lng) {
  let best = null;
  let bestMeters = Infinity;
  for (const st of TRANSIT_STATIONS) {
    const m = haversineMeters(lat, lng, st.lat, st.lng);
    if (m < bestMeters) {
      bestMeters = m;
      best = st;
    }
  }
  const walkMin = Math.max(1, Math.round((bestMeters * 1.3) / 80));
  return { station: best.name, walkMin };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isValidPhillyArea(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 39.82 && lat <= 40.25 && lng >= -75.35 && lng <= -74.92;
}

async function queryCensus(addr) {
  const url = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${encodeURIComponent(addr)}&benchmark=Public_AR_Current&format=json`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const json = await res.json();
  const match = json?.result?.addressMatches?.[0];
  if (!match) return null;
  const lat = Number(match.coordinates.y);
  const lng = Number(match.coordinates.x);
  return isValidPhillyArea(lat, lng) ? { lat, lng, source: 'census' } : null;
}

async function queryNominatim(addr) {
  await sleep(1100);
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(addr)}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'PhillyDiningLists/1.0 (https://philly-dining.web.app)' }
  });
  if (!res.ok) return null;
  const arr = await res.json();
  if (!Array.isArray(arr) || !arr[0]) return null;
  const lat = Number(arr[0].lat);
  const lng = Number(arr[0].lon);
  return isValidPhillyArea(lat, lng) ? { lat, lng, source: 'nominatim' } : null;
}

function buildVariants(addr) {
  const cleaned = addr
    .replace(/,\s*(Ste|Suite|Door)\s+[^,]+/gi, '')
    .replace(/,\s*\d+(st|nd|rd|th)\s+Fl(oor)?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  const expanded = cleaned
    .replace(/\bSt\.\s/gi, 'Saint ')
    .replace(/\bPl\b/gi, 'Place')
    .replace(/\bCt\b/gi, 'Court')
    .replace(/\bN\s/g, 'North ')
    .replace(/\bS\s/g, 'South ')
    .replace(/\bE\s/g, 'East ')
    .replace(/\bW\s/g, 'West ');
  return Array.from(new Set([addr, cleaned, expanded]));
}

async function geocodeAddress(name, addr) {
  const variants = buildVariants(addr);
  for (const v of variants) {
    try {
      const hit = await queryCensus(v);
      if (hit) return hit;
    } catch (_) {}
  }
  for (const v of variants) {
    try {
      const hit = await queryNominatim(v);
      if (hit) return hit;
    } catch (_) {}
  }
  throw new Error(`Failed to geocode ${name}: ${addr}`);
}

async function main() {
  const raw = JSON.parse(await fs.readFile(baseJsonPath, 'utf8'));

  // Reuse cached coordinates/transit from existing restaurants.js when address matches
  const existingCache = new Map();
  try {
    const existingMod = await import(`file://${outJsPath.replace(/\\/g, '/')}?t=${Date.now()}`);
    if (Array.isArray(existingMod.RESTAURANTS)) {
      for (const item of existingMod.RESTAURANTS) {
        if (item?.id && item?.address && isValidPhillyArea(item.lat, item.lng)) {
          existingCache.set(item.id, item);
        }
      }
    }
  } catch (_) {}

  const enriched = [];

  for (let i = 0; i < raw.length; i++) {
    const r = raw[i];
    const cached = existingCache.get(r.id);
    let lat, lng, transitStation, transitWalkMin, source;

    if (cached && cached.address === r.address && cached.transitStation && cached.transitWalkMin) {
      lat = cached.lat;
      lng = cached.lng;
      transitStation = cached.transitStation;
      transitWalkMin = cached.transitWalkMin;
      source = 'cache';
    } else {
      const geo = await geocodeAddress(r.name, r.address);
      const transit = nearestTransit(geo.lat, geo.lng);
      lat = Number(geo.lat.toFixed(6));
      lng = Number(geo.lng.toFixed(6));
      transitStation = transit.station;
      transitWalkMin = transit.walkMin;
      source = geo.source;
    }

    const cuisineGroup = getCuisineGroup(r.cuisine);

    enriched.push({
      id: r.id,
      name: r.name,
      cuisine: r.cuisine,
      cuisineGroup,
      price: r.price,
      neighborhood: r.neighborhood,
      eater38: Boolean(r.eater38),
      michelin: r.michelin,
      phillyMagRank: r.phillyMagRank,
      jamesBeard: r.jamesBeard || null,
      craigLaban: Boolean(r.craigLaban),
      address: r.address,
      website: r.website,
      description: r.description,
      lat,
      lng,
      transitStation,
      transitWalkMin
    });

    console.log(`[${i + 1}/${raw.length}] ${r.name} -> (${lat.toFixed(5)}, ${lng.toFixed(5)}) via ${source}`);
  }

  // Offset co-located Almanac marker slightly north of Ogawa so both are individually clickable
  const ogawa = enriched.find((x) => x.id === 'ogawa');
  const almanac = enriched.find((x) => x.id === 'almanac');
  if (ogawa && almanac && Math.abs(ogawa.lat - almanac.lat) < 0.00005 && Math.abs(ogawa.lng - almanac.lng) < 0.00005) {
    almanac.lat = Number((almanac.lat + 0.0001).toFixed(6));
  }

  const fileContent = `// Auto-generated from Philadelphia_Restaurant_Rankings_2026.xlsx + geocoded coordinates
export const DEFAULT_WEIGHTS = {
  eater38: 5,
  michelin1Star: 5,
  michelinSelected: 3,
  michelinBib: 2,
  phillyMagMax: 5,
  phillyMagStep: 5,
  jbWinner: 5,
  jbFinalist: 3,
  jbSemifinalist: 1.5,
  craigLaban: 4
};

export const GUIDE_LINKS = {
  eater38: 'https://philly.eater.com/maps/best-philadelphia-restaurants-38-map-philly',
  michelin: 'https://guide.michelin.com/us/en/pennsylvania/philadelphia_2942787/restaurants',
  phillyMag: 'https://www.phillymag.com/restaurants/50-best-restaurants/',
  jamesBeard: 'https://www.jamesbeard.org/awards',
  craigLaban: 'https://www.inquirer.com/food/craig-laban/'
};

export const CUISINE_GROUPS = ${JSON.stringify(CUISINE_GROUPS, null, 2)};

export const RESTAURANTS = ${JSON.stringify(enriched, null, 2)};
`;

  await fs.mkdir(path.dirname(outJsPath), { recursive: true });
  await fs.writeFile(outJsPath, fileContent, 'utf8');
  console.log(`Wrote ${enriched.length} restaurants to ${outJsPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
