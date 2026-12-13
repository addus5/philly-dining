import './styles.css';
import { app, trackEvent } from './firebase.js';
import {
  CUISINE_GROUPS,
  DEFAULT_WEIGHTS,
  GUIDE_LINKS,
  RESTAURANTS
} from './data/restaurants.js';

const L = window.L;

const STORAGE_WEIGHTS_KEY = 'philly_dining_weights_v2';
const STORAGE_THEME_KEY = 'philly_dining_theme_v1';
const STORAGE_SHORTLIST_KEY = 'philly_dining_shortlist_v1';

const PRICE_OPTIONS = ['$', '$$', '$$$', '$$$$'];
const LIST_FILTER_OPTIONS = [
  { key: 'eater38', label: 'Eater 38 (Oct 2026)', url: GUIDE_LINKS.eater38 },
  { key: 'm1', label: 'Michelin ★ 1 Star', url: GUIDE_LINKS.michelin },
  { key: 'msel', label: 'Michelin Selected', url: GUIDE_LINKS.michelin },
  { key: 'mbib', label: 'Michelin Bib Gourmand', url: GUIDE_LINKS.michelin },
  { key: 'phillyMag', label: 'Philly Mag 50 Best', url: GUIDE_LINKS.phillyMag },
  { key: 'jbWin', label: 'James Beard Winner (2026)', url: GUIDE_LINKS.jamesBeard },
  { key: 'jbFin', label: 'James Beard Finalist (2026)', url: GUIDE_LINKS.jamesBeard },
  { key: 'jbSemi', label: 'James Beard Semifinalist (2026)', url: GUIDE_LINKS.jamesBeard },
  { key: 'laban', label: 'Craig LaBan Top 10 (2026)', url: GUIDE_LINKS.craigLaban }
];

const allCuisines = Array.from(new Set(RESTAURANTS.map((r) => r.cuisine))).sort();
const allNeighborhoods = Array.from(new Set(RESTAURANTS.map((r) => r.neighborhood))).sort();

function loadStoredWeights() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_WEIGHTS_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      return { ...DEFAULT_WEIGHTS, ...saved };
    }
  } catch (_) {}
  return { ...DEFAULT_WEIGHTS };
}

function loadStoredShortlist() {
  const params = new URLSearchParams(window.location.search);
  const slParam = params.get('sl');
  if (slParam) {
    const validIds = new Set(RESTAURANTS.map((r) => r.id));
    return slParam
      .split(',')
      .map((s) => s.trim())
      .filter((id) => validIds.has(id))
      .slice(0, 10);
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_SHORTLIST_KEY) || '[]');
    if (Array.isArray(saved)) {
      const validIds = new Set(RESTAURANTS.map((r) => r.id));
      return saved.filter((id) => validIds.has(id)).slice(0, 10);
    }
  } catch (_) {}
  return [];
}

const state = {
  weights: loadStoredWeights(),
  scoreMin: 0,
  scoreMax: 24,
  selectedLists: new Set(LIST_FILTER_OPTIONS.map((o) => o.key)),
  tripleCrownOnly: false,
  selectedPrices: new Set(PRICE_OPTIONS),
  selectedCuisines: new Set(allCuisines),
  selectedNeighborhoods: new Set(allNeighborhoods),
  expandedCuisineGroups: new Set(),
  legendExpandedGroups: new Set(),
  legendIsolated: null, // { type: 'group' | 'cuisine', value: string } | null
  cuisineSearch: '',
  hoodSearch: '',
  listSearch: '',
  transitOnly: false,
  transitMaxMin: 10,
  userOrigin: null, // { lat, lng, label }
  pinMode: false,
  viewportBoundsOnly: false,
  viewMode: 'map',
  sortCol: 'rank',
  sortDir: 'asc',
  shortlist: loadStoredShortlist(),
  planDate: new URLSearchParams(window.location.search).get('d') || new Date().toISOString().slice(0, 10),
  planTime: new URLSearchParams(window.location.search).get('t') || '18:00',
  planParty: new URLSearchParams(window.location.search).get('p') || '4'
};

const OFM_STYLES = {
  dark: 'https://tiles.openfreemap.org/styles/dark',
  light: 'https://tiles.openfreemap.org/styles/liberty'
};

let scoredRestaurants = [];
let map = null;
let baseGlLayer = null;
let markerLayer = null;
let userPinMarker = null;
const markersById = new Map();

function getCurrentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

function resizeMap() {
  if (!map) return;
  map.invalidateSize();
  try {
    baseGlLayer?.getMaplibreMap?.()?.resize();
  } catch (_) {}
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function haversineMiles(lat1, lng1, lat2, lng2) {
  const R = 3958.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computePhillyMagPoints(rank, maxScore, step) {
  if (!rank || rank < 1 || rank > 50) return 0;
  const s = Math.max(1, Number(step) || 5);
  return Math.max(0, Number(maxScore) * (1 - Math.floor((rank - 1) / s) * (s / 50)));
}

function recomputeScores() {
  const w = state.weights;
  const list = RESTAURANTS.map((r) => {
    const breakdown = [];
    let score = 0;

    if (r.eater38) {
      const pts = Number(w.eater38) || 0;
      score += pts;
      breakdown.push({ label: 'Eater 38 (Oct 2026)', pts });
    }
    if (r.michelin === '1 Star') {
      const pts = Number(w.michelin1Star) || 0;
      score += pts;
      breakdown.push({ label: 'Michelin ★ 1 Star', pts });
    } else if (r.michelin === 'Selected') {
      const pts = Number(w.michelinSelected) || 0;
      score += pts;
      breakdown.push({ label: 'Michelin Selected', pts });
    } else if (r.michelin === 'Bib Gourmand') {
      const pts = Number(w.michelinBib) || 0;
      score += pts;
      breakdown.push({ label: 'Michelin Bib Gourmand', pts });
    }
    if (r.phillyMagRank) {
      const pts = Number(computePhillyMagPoints(r.phillyMagRank, w.phillyMagMax, w.phillyMagStep).toFixed(2));
      score += pts;
      breakdown.push({ label: `Philly Mag #${r.phillyMagRank}`, pts });
    }
    if (r.jamesBeard === 'Winner') {
      const pts = Number(w.jbWinner) || 0;
      score += pts;
      breakdown.push({ label: 'James Beard 2026 Winner', pts });
    } else if (r.jamesBeard === 'Finalist') {
      const pts = Number(w.jbFinalist) || 0;
      score += pts;
      breakdown.push({ label: 'James Beard 2026 Finalist', pts });
    } else if (r.jamesBeard === 'Semifinalist') {
      const pts = Number(w.jbSemifinalist) || 0;
      score += pts;
      breakdown.push({ label: 'James Beard 2026 Semifinalist', pts });
    }
    if (r.craigLaban) {
      const pts = Number(w.craigLaban) || 0;
      score += pts;
      breakdown.push({ label: 'Craig LaBan Top 10 (2026)', pts });
    }

    score = Math.round(score * 10) / 10;
    const listsCount =
      (r.eater38 ? 1 : 0) +
      (r.michelin ? 1 : 0) +
      (r.phillyMagRank ? 1 : 0) +
      (r.jamesBeard ? 1 : 0) +
      (r.craigLaban ? 1 : 0);
    const priceNum = r.price.length || 2;
    const distanceMi = state.userOrigin
      ? haversineMiles(state.userOrigin.lat, state.userOrigin.lng, r.lat, r.lng)
      : null;

    return {
      ...r,
      score,
      listsCount,
      breakdown,
      scorePerDollar: score / priceNum,
      distanceMi
    };
  });

  // Sort for competition ranking
  list.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.listsCount !== a.listsCount) return b.listsCount - a.listsCount;
    const ar = a.phillyMagRank || 999;
    const br = b.phillyMagRank || 999;
    if (ar !== br) return ar - br;
    return a.name.localeCompare(b.name);
  });

  let currentRank = 1;
  for (let i = 0; i < list.length; i++) {
    if (i > 0 && list[i].score < list[i - 1].score) {
      currentRank = i + 1;
    }
    list[i].rank = currentRank;
  }

  scoredRestaurants = list;

  // Update score slider bounds
  const maxPossible = Math.max(
    1,
    Math.ceil(
      (Number(w.eater38) +
        Math.max(Number(w.michelin1Star), Number(w.michelinSelected), Number(w.michelinBib)) +
        Number(w.phillyMagMax) +
        Math.max(Number(w.jbWinner), Number(w.jbFinalist), Number(w.jbSemifinalist)) +
        Number(w.craigLaban)) *
        2
    ) / 2
  );
  const minSlider = document.getElementById('score-min-slider');
  const maxSlider = document.getElementById('score-max-slider');
  const prevMaxAttr = Number(maxSlider.max);
  minSlider.max = String(maxPossible);
  maxSlider.max = String(maxPossible);
  if (state.scoreMax >= prevMaxAttr || state.scoreMax > maxPossible) {
    state.scoreMax = maxPossible;
    maxSlider.value = String(maxPossible);
  }
  if (state.scoreMin > state.scoreMax) {
    state.scoreMin = 0;
    minSlider.value = '0';
  }
  syncScoreSliderVisuals();
}

function matchesListFilter(r) {
  if (state.tripleCrownOnly && r.listsCount < 3) return false;
  const s = state.selectedLists;
  if (s.size === 0) return false;
  return (
    (s.has('eater38') && r.eater38) ||
    (s.has('m1') && r.michelin === '1 Star') ||
    (s.has('msel') && r.michelin === 'Selected') ||
    (s.has('mbib') && r.michelin === 'Bib Gourmand') ||
    (s.has('phillyMag') && Boolean(r.phillyMagRank)) ||
    (s.has('jbWin') && r.jamesBeard === 'Winner') ||
    (s.has('jbFin') && r.jamesBeard === 'Finalist') ||
    (s.has('jbSemi') && r.jamesBeard === 'Semifinalist') ||
    (s.has('laban') && r.craigLaban)
  );
}

function getFilteredRestaurants({ applyViewport = false, applyListSearch = false } = {}) {
  const bounds = applyViewport && state.viewportBoundsOnly && map ? map.getBounds() : null;
  const q = applyListSearch ? state.listSearch.trim().toLowerCase() : '';

  return scoredRestaurants.filter((r) => {
    if (r.score < state.scoreMin || r.score > state.scoreMax) return false;
    if (!matchesListFilter(r)) return false;
    if (!state.selectedPrices.has(r.price)) return false;
    if (!state.selectedCuisines.has(r.cuisine)) return false;
    if (!state.selectedNeighborhoods.has(r.neighborhood)) return false;
    if (state.transitOnly && r.transitWalkMin > state.transitMaxMin) return false;
    if (bounds && !bounds.contains([r.lat, r.lng])) return false;
    if (q) {
      const hay = `${r.name} ${r.cuisine} ${r.cuisineGroup} ${r.neighborhood} ${r.address}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function syncScoreSliderVisuals() {
  const minSlider = document.getElementById('score-min-slider');
  const maxSlider = document.getElementById('score-max-slider');
  const fill = document.getElementById('dual-range-fill');
  const maxVal = Number(maxSlider.max) || 15;
  const leftPct = (state.scoreMin / maxVal) * 100;
  const rightPct = (state.scoreMax / maxVal) * 100;
  fill.style.left = `${leftPct}%`;
  fill.style.width = `${Math.max(0, rightPct - leftPct)}%`;
  document.getElementById('score-min-val').textContent = state.scoreMin.toFixed(1);
  document.getElementById('score-max-val').textContent = state.scoreMax.toFixed(1);
  minSlider.value = String(state.scoreMin);
  maxSlider.value = String(state.scoreMax);
}

function buildPopupHtml(r) {
  const color = CUISINE_GROUPS[r.cuisineGroup]?.color || '#e07a4a';
  const inSl = state.shortlist.includes(r.id);
  const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${r.name}, ${r.address}`)}`;
  const websiteUrl = r.website || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name}, ${r.address}`)}`;
  const reserveUrl = `https://www.opentable.com/s?term=${encodeURIComponent(`${r.name} Philadelphia`)}&covers=${encodeURIComponent(state.planParty)}`;

  const scoreCells = [];
  if (r.eater38) {
    scoreCells.push(
      `<div class="score-cell"><span class="score-cell-label">Eater 38</span><a class="score-cell-val" href="${GUIDE_LINKS.eater38}" target="_blank" rel="noopener">Oct 2026</a></div>`
    );
  }
  if (r.michelin) {
    scoreCells.push(
      `<div class="score-cell"><span class="score-cell-label">Michelin</span><a class="score-cell-val" href="${GUIDE_LINKS.michelin}" target="_blank" rel="noopener">${escapeHtml(r.michelin)}</a></div>`
    );
  }
  if (r.phillyMagRank) {
    scoreCells.push(
      `<div class="score-cell"><span class="score-cell-label">Philly Mag 50</span><a class="score-cell-val" href="${GUIDE_LINKS.phillyMag}" target="_blank" rel="noopener">#${r.phillyMagRank}</a></div>`
    );
  }
  if (r.jamesBeard) {
    scoreCells.push(
      `<div class="score-cell"><span class="score-cell-label">James Beard '26</span><a class="score-cell-val" href="${GUIDE_LINKS.jamesBeard}" target="_blank" rel="noopener">${escapeHtml(r.jamesBeard)}</a></div>`
    );
  }
  if (r.craigLaban) {
    scoreCells.push(
      `<div class="score-cell"><span class="score-cell-label">Craig LaBan '26</span><a class="score-cell-val" href="${GUIDE_LINKS.craigLaban}" target="_blank" rel="noopener">Top 10</a></div>`
    );
  }
  scoreCells.push(
    `<div class="score-cell hi"><span class="score-cell-label">Meta-Rank</span><span class="score-cell-val">#${r.rank}</span></div>`
  );

  const bdRows = r.breakdown
    .map((b) => `<div class="bd-row"><span>${escapeHtml(b.label)}</span><strong>+${b.pts.toFixed(1)}</strong></div>`)
    .join('');

  return `
    <div class="popup-card">
      <h3 class="popup-name">${escapeHtml(r.name)}</h3>
      <p class="popup-address">${escapeHtml(r.address)}</p>
      <div class="popup-meta">
        <span class="popup-tag" style="border-left:3px solid ${color}">Cuisine: ${escapeHtml(r.cuisine)}</span>
        <span class="popup-tag">${escapeHtml(r.price)}</span>
        <span class="popup-tag">${escapeHtml(r.neighborhood)}</span>
      </div>
      ${r.description ? `<p class="popup-desc">${escapeHtml(r.description)}</p>` : ''}
      <div class="popup-locrow">
        🚇 ${escapeHtml(r.transitStation)} · ${r.transitWalkMin} min walk
        ${r.distanceMi !== null ? ` · <strong>${r.distanceMi.toFixed(2)} mi away</strong>` : ''}
      </div>
      <button class="sl-toggle ${inSl ? 'in-list' : ''}" data-sl-id="${escapeHtml(r.id)}" type="button">
        ${inSl ? '✓ In shortlist' : '＋ Add to shortlist'}
      </button>
      <p class="sl-hint">Compare up to 10 restaurants &amp; share the list with friends.</p>
      <div class="popup-actions">
        <a class="popup-action-btn" href="${dirUrl}" target="_blank" rel="noopener">Directions</a>
        <a class="popup-action-btn popup-action-primary" href="${escapeHtml(websiteUrl)}" target="_blank" rel="noopener">Website</a>
        <a class="popup-action-btn" href="${reserveUrl}" target="_blank" rel="noopener">Reserve</a>
      </div>
      <div class="popup-scores">${scoreCells.join('')}</div>
      <div class="popup-weighted">
        <span class="popup-weighted-label">Weighted Critic Score</span>
        <span class="popup-weighted-val">${r.score.toFixed(1)}</span>
      </div>
      <div class="popup-breakdown">${bdRows}</div>
      <button class="popup-calc-link" data-open-scoring="1" type="button">How is this calculated?</button>
    </div>
  `;
}

function updateViewportCount() {
  if (!map) return;
  const inBounds = getFilteredRestaurants({ applyViewport: false }).filter((r) =>
    map.getBounds().contains([r.lat, r.lng])
  );
  document.getElementById('viewport-count').textContent = String(inBounds.length);
}

function renderMapMarkers(filtered) {
  if (!markerLayer) return;
  markerLayer.clearLayers();
  markersById.clear();

  const maxScore = Math.max(1, ...scoredRestaurants.map((r) => r.score));
  const showPermanentLabels = map.getZoom() >= 16;

  for (const r of filtered) {
    const color = CUISINE_GROUPS[r.cuisineGroup]?.color || '#e07a4a';
    const radius = 6 + (r.score / maxScore) * 7.5;
    const marker = L.circleMarker([r.lat, r.lng], {
      radius,
      fillColor: color,
      color: 'rgba(255,255,255,0.92)',
      weight: 1,
      opacity: 1,
      fillOpacity: 0.95
    });

    marker.bindTooltip(`${r.name} — ${r.score.toFixed(1)} pts`, {
      direction: 'top',
      offset: [0, -radius],
      permanent: showPermanentLabels,
      className: showPermanentLabels ? 'pin-label' : ''
    });

    marker.bindPopup(() => buildPopupHtml(r), {
      maxWidth: 320,
      autoPan: true,
      autoPanPaddingTopLeft: [18, 18],
      autoPanPaddingBottomRight: [18, 18]
    });
    marker.addTo(markerLayer);
    markersById.set(r.id, marker);
  }
  updateViewportCount();
}

function renderListTable(filtered) {
  const cols = [
    { key: 'sl', label: '＋', sortable: false },
    { key: 'rank', label: 'Meta-Rank' },
    { key: 'name', label: 'Restaurant' },
    { key: 'cuisineGroup', label: 'Cuisine Group' },
    { key: 'cuisine', label: 'Cuisine' },
    { key: 'price', label: 'Price' },
    { key: 'neighborhood', label: 'Neighborhood' },
    { key: 'distanceMi', label: 'Distance' },
    { key: 'eater38', label: 'Eater 38' },
    { key: 'michelin', label: 'Michelin' },
    { key: 'phillyMagRank', label: 'Philly Mag 50' },
    { key: 'jamesBeard', label: "James Beard '26" },
    { key: 'craigLaban', label: "Craig LaBan '26" },
    { key: 'score', label: 'Score' },
    { key: 'scorePerDollar', label: 'Score/$' }
  ];

  const thead = document.getElementById('list-table-head');
  thead.innerHTML = cols
    .map((c) => {
      const arrow = c.sortable === false ? '' : state.sortCol === c.key ? (state.sortDir === 'asc' ? ' ▲' : ' ▼') : '';
      return `<th data-sort="${c.sortable === false ? '' : c.key}">${c.label}${arrow}</th>`;
    })
    .join('');

  const sorted = [...filtered].sort((a, b) => {
    const dir = state.sortDir === 'asc' ? 1 : -1;
    const k = state.sortCol;
    if (k === 'rank' || k === 'score' || k === 'scorePerDollar') {
      return ((a[k] ?? 0) - (b[k] ?? 0)) * dir;
    }
    if (k === 'phillyMagRank') {
      return ((a.phillyMagRank ?? 999) - (b.phillyMagRank ?? 999)) * dir;
    }
    if (k === 'distanceMi') {
      return ((a.distanceMi ?? 9999) - (b.distanceMi ?? 9999)) * dir;
    }
    if (k === 'eater38' || k === 'craigLaban') {
      return (Number(a[k]) - Number(b[k])) * dir;
    }
    if (k === 'jamesBeard') {
      const jbOrder = { Winner: 3, Finalist: 2, Semifinalist: 1 };
      return ((jbOrder[a.jamesBeard] || 0) - (jbOrder[b.jamesBeard] || 0)) * dir;
    }
    if (k === 'price') {
      return (a.price.length - b.price.length) * dir;
    }
    return String(a[k] ?? '').localeCompare(String(b[k] ?? '')) * dir;
  });

  document.getElementById('list-count-text').textContent = `${sorted.length} of ${scoredRestaurants.length} restaurants shown`;
  document.getElementById('shortlist-all-n').textContent = String(Math.min(10, sorted.length));
  document.getElementById('map-area-chip').classList.toggle('hidden', !state.viewportBoundsOnly);

  const tbody = document.getElementById('list-table-body');
  tbody.innerHTML = sorted
    .map((r) => {
      const color = CUISINE_GROUPS[r.cuisineGroup]?.color || '#e07a4a';
      const inSl = state.shortlist.includes(r.id);
      return `
        <tr data-open-id="${escapeHtml(r.id)}">
          <td><button class="row-sl-btn ${inSl ? 'in-list' : ''}" data-sl-id="${escapeHtml(r.id)}" type="button">${inSl ? '✓' : '＋'}</button></td>
          <td class="num-cell">#${r.rank}</td>
          <td><span class="cg-dot" style="background:${color};margin-right:6px;"></span><strong>${escapeHtml(r.name)}</strong></td>
          <td style="color:${color};font-weight:600;">${escapeHtml(r.cuisineGroup)}</td>
          <td>${escapeHtml(r.cuisine)}</td>
          <td>${escapeHtml(r.price)}</td>
          <td>${escapeHtml(r.neighborhood)}</td>
          <td class="num-cell">${r.distanceMi !== null ? `${r.distanceMi.toFixed(2)} mi` : '–'}</td>
          <td>${r.eater38 ? 'Yes' : '–'}</td>
          <td>${r.michelin ? escapeHtml(r.michelin) : '–'}</td>
          <td class="num-cell">${r.phillyMagRank ? `#${r.phillyMagRank}` : '–'}</td>
          <td>${r.jamesBeard ? escapeHtml(r.jamesBeard) : '–'}</td>
          <td>${r.craigLaban ? 'Top 10' : '–'}</td>
          <td class="num-cell score-cell-strong">${r.score.toFixed(1)}</td>
          <td class="num-cell">${r.scorePerDollar.toFixed(2)}</td>
        </tr>
      `;
    })
    .join('');
}

function renderSidebarFilters() {
  // Critic lists
  const listCounts = {
    eater38: scoredRestaurants.filter((r) => r.eater38).length,
    m1: scoredRestaurants.filter((r) => r.michelin === '1 Star').length,
    msel: scoredRestaurants.filter((r) => r.michelin === 'Selected').length,
    mbib: scoredRestaurants.filter((r) => r.michelin === 'Bib Gourmand').length,
    phillyMag: scoredRestaurants.filter((r) => Boolean(r.phillyMagRank)).length,
    jbWin: scoredRestaurants.filter((r) => r.jamesBeard === 'Winner').length,
    jbFin: scoredRestaurants.filter((r) => r.jamesBeard === 'Finalist').length,
    jbSemi: scoredRestaurants.filter((r) => r.jamesBeard === 'Semifinalist').length,
    laban: scoredRestaurants.filter((r) => r.craigLaban).length
  };
  document.getElementById('triple-crown-count').textContent = String(
    scoredRestaurants.filter((r) => r.listsCount >= 3).length
  );

  document.getElementById('critic-lists-container').innerHTML = LIST_FILTER_OPTIONS.map((opt) => {
    const checked = state.selectedLists.has(opt.key) ? 'checked' : '';
    return `
      <div class="filter-row">
        <label class="check-row">
          <input type="checkbox" data-list-key="${opt.key}" ${checked} />
          <span class="check-label">${opt.label}</span>
        </label>
        <div class="row-right">
          <a class="ext-link" href="${opt.url}" target="_blank" rel="noopener">Link</a>
          <button class="only-btn" data-list-only="${opt.key}" type="button">Only</button>
          <span class="count-badge">${listCounts[opt.key]}</span>
        </div>
      </div>
    `;
  }).join('');

  // Price
  document.getElementById('price-filter-container').innerHTML = PRICE_OPTIONS.map((p) => {
    const cnt = scoredRestaurants.filter((r) => r.price === p).length;
    const checked = state.selectedPrices.has(p) ? 'checked' : '';
    return `
      <div class="filter-row">
        <label class="check-row">
          <input type="checkbox" data-price="${p}" ${checked} />
          <span class="check-label">${p}</span>
        </label>
        <div class="row-right">
          <button class="only-btn" data-price-only="${p}" type="button">Only</button>
          <span class="count-badge">${cnt}</span>
        </div>
      </div>
    `;
  }).join('');

  // Cuisine groups & cuisines
  document.getElementById('cuisine-section-label').textContent = `Cuisine · ${allCuisines.length}`;
  const cq = state.cuisineSearch.trim().toLowerCase();
  const groupHtml = Object.keys(CUISINE_GROUPS)
    .map((group) => {
      const groupCuisines = Array.from(
        new Set(scoredRestaurants.filter((r) => r.cuisineGroup === group).map((r) => r.cuisine))
      ).sort();
      const matchingCuisines = cq
        ? groupCuisines.filter((c) => c.toLowerCase().includes(cq) || group.toLowerCase().includes(cq))
        : groupCuisines;
      if (matchingCuisines.length === 0) return '';

      const groupCount = scoredRestaurants.filter((r) => r.cuisineGroup === group).length;
      const allChecked = groupCuisines.every((c) => state.selectedCuisines.has(c));
      const someChecked = groupCuisines.some((c) => state.selectedCuisines.has(c));
      const isExpanded = Boolean(cq) || state.expandedCuisineGroups.has(group);
      const color = CUISINE_GROUPS[group].color;

      const subHtml = isExpanded
        ? `<div class="cuisine-sublist">${matchingCuisines
            .map((c) => {
              const cnt = scoredRestaurants.filter((r) => r.cuisine === c).length;
              return `
                <div class="filter-row">
                  <label class="check-row">
                    <input type="checkbox" data-cuisine="${escapeHtml(c)}" ${state.selectedCuisines.has(c) ? 'checked' : ''} />
                    <span class="check-label">${escapeHtml(c)}</span>
                  </label>
                  <div class="row-right">
                    <button class="only-btn" data-cuisine-only="${escapeHtml(c)}" type="button">Only</button>
                    <span class="count-badge">${cnt}</span>
                  </div>
                </div>
              `;
            })
            .join('')}</div>`
        : '';

      return `
        <div>
          <div class="cuisine-group-header filter-row">
            <div class="check-row">
              <button class="cg-expand" data-cg-expand="${escapeHtml(group)}" type="button">${isExpanded ? '▾' : '►'}</button>
              <input type="checkbox" data-cg-check="${escapeHtml(group)}" ${allChecked ? 'checked' : ''} data-indeterminate="${!allChecked && someChecked}" />
              <span class="cg-dot" style="background:${color}"></span>
              <span class="check-label">${escapeHtml(group)}</span>
            </div>
            <div class="row-right">
              <button class="only-btn" data-cg-only="${escapeHtml(group)}" type="button">Only</button>
              <span class="count-badge">${groupCount}</span>
            </div>
          </div>
          ${subHtml}
        </div>
      `;
    })
    .join('');

  const cContainer = document.getElementById('cuisine-filter-container');
  cContainer.innerHTML = groupHtml;
  cContainer.querySelectorAll('input[data-indeterminate="true"]').forEach((el) => {
    el.indeterminate = true;
  });

  // Neighborhoods
  document.getElementById('hood-section-label').textContent = `Neighborhood · ${allNeighborhoods.length}`;
  const hq = state.hoodSearch.trim().toLowerCase();
  const visibleHoods = hq
    ? allNeighborhoods.filter((h) => h.toLowerCase().includes(hq))
    : allNeighborhoods;

  document.getElementById('hood-filter-container').innerHTML = visibleHoods
    .map((h) => {
      const cnt = scoredRestaurants.filter((r) => r.neighborhood === h).length;
      return `
        <div class="filter-row">
          <label class="check-row">
            <input type="checkbox" data-hood="${escapeHtml(h)}" ${state.selectedNeighborhoods.has(h) ? 'checked' : ''} />
            <span class="check-label">${escapeHtml(h)}</span>
          </label>
          <div class="row-right">
            <button class="only-btn" data-hood-only="${escapeHtml(h)}" type="button">Only</button>
            <span class="count-badge">${cnt}</span>
          </div>
        </div>
      `;
    })
    .join('');
}

function renderLegend() {
  document.getElementById('legend-clear-btn').classList.toggle('hidden', !state.legendIsolated);
  const itemsEl = document.getElementById('legend-items');

  itemsEl.innerHTML = Object.keys(CUISINE_GROUPS)
    .map((group) => {
      const color = CUISINE_GROUPS[group].color;
      const expanded = state.legendExpandedGroups.has(group);
      const isGroupActive =
        state.legendIsolated?.type === 'group' && state.legendIsolated?.value === group;
      const cuisines = Array.from(
        new Set(scoredRestaurants.filter((r) => r.cuisineGroup === group).map((r) => r.cuisine))
      ).sort();

      const subHtml = expanded
        ? `<div class="legend-subitems">${cuisines
            .map((c) => {
              const active =
                state.legendIsolated?.type === 'cuisine' && state.legendIsolated?.value === c;
              return `<div class="legend-row ${active ? 'active' : ''}" data-legend-cuisine="${escapeHtml(c)}">${escapeHtml(c)}</div>`;
            })
            .join('')}</div>`
        : '';

      return `
        <div>
          <div class="legend-row ${isGroupActive ? 'active' : ''}" data-legend-group="${escapeHtml(group)}">
            <button class="cg-expand" data-legend-expand="${escapeHtml(group)}" type="button">${expanded ? '▾' : '►'}</button>
            <span class="cg-dot" style="background:${color}"></span>
            <span class="check-label">${escapeHtml(group)}</span>
          </div>
          ${subHtml}
        </div>
      `;
    })
    .join('');
}

function syncShortlistUi() {
  try {
    localStorage.setItem(STORAGE_SHORTLIST_KEY, JSON.stringify(state.shortlist));
  } catch (_) {}
  const pill = document.getElementById('sl-pill');
  const count = state.shortlist.length;
  pill.classList.toggle('hidden', count === 0);
  document.getElementById('sl-pill-text').textContent = `Shortlist ${count}/10`;
  document.getElementById('sl-modal-count').textContent = `${count}/10`;

  document.querySelectorAll('[data-sl-id]').forEach((btn) => {
    const id = btn.getAttribute('data-sl-id');
    const inList = state.shortlist.includes(id);
    btn.classList.toggle('in-list', inList);
    if (btn.classList.contains('sl-toggle')) {
      btn.textContent = inList ? '✓ In shortlist' : '＋ Add to shortlist';
    } else if (btn.classList.contains('row-sl-btn')) {
      btn.textContent = inList ? '✓' : '＋';
    }
  });
}

function toggleShortlist(id) {
  const idx = state.shortlist.indexOf(id);
  if (idx >= 0) {
    state.shortlist.splice(idx, 1);
  } else {
    if (state.shortlist.length >= 10) {
      alert('Your shortlist can hold up to 10 restaurants.');
      return;
    }
    state.shortlist.push(id);
  }
  syncShortlistUi();
  trackEvent('shortlist_update', { count: state.shortlist.length });
}

function renderShortlistModal() {
  document.getElementById('sl-date').value = state.planDate;
  document.getElementById('sl-time').value = state.planTime;
  document.getElementById('sl-party').value = state.planParty;

  const container = document.getElementById('sl-items-container');
  if (state.shortlist.length === 0) {
    container.innerHTML = `<p class="modal-intro">No restaurants in your shortlist yet. Click any restaurant on the map or table to add up to 10 spots.</p>`;
    return;
  }

  const dtParam = `${state.planDate}T${state.planTime}:00`;
  container.innerHTML = state.shortlist
    .map((id) => scoredRestaurants.find((r) => r.id === id))
    .filter(Boolean)
    .map((r) => {
      const reserveUrl = `https://www.opentable.com/s?term=${encodeURIComponent(`${r.name} Philadelphia`)}&covers=${encodeURIComponent(state.planParty)}&dateTime=${encodeURIComponent(dtParam)}`;
      const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${r.name}, ${r.address}`)}`;
      const siteUrl = r.website || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.name}, ${r.address}`)}`;
      return `
        <div class="sl-item-card">
          <div>
            <div class="sl-item-title">#${r.rank} · ${escapeHtml(r.name)} (${r.score.toFixed(1)} pts)</div>
            <div class="sl-item-meta">${escapeHtml(r.cuisine)} · ${escapeHtml(r.price)} · ${escapeHtml(r.neighborhood)}</div>
          </div>
          <div class="sl-item-actions">
            <a class="popup-action-btn" style="padding:0 9px;" href="${dirUrl}" target="_blank" rel="noopener">Directions</a>
            <a class="popup-action-btn popup-action-primary" style="padding:0 9px;" href="${escapeHtml(siteUrl)}" target="_blank" rel="noopener">Website</a>
            <a class="popup-action-btn" style="padding:0 9px;" href="${reserveUrl}" target="_blank" rel="noopener">Reserve</a>
            <button class="row-sl-btn" data-sl-remove="${escapeHtml(r.id)}" type="button" title="Remove">×</button>
          </div>
        </div>
      `;
    })
    .join('');
}

function refreshAll() {
  const mapFiltered = getFilteredRestaurants({ applyViewport: false, applyListSearch: false });
  const listFiltered = getFilteredRestaurants({ applyViewport: true, applyListSearch: true });

  document.getElementById('status-count').textContent = `${mapFiltered.length} restaurants`;
  renderMapMarkers(mapFiltered);
  renderListTable(listFiltered);
}

function setTheme(theme) {
  if (theme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
    document.getElementById('theme-icon').textContent = '🌙';
  } else {
    document.documentElement.removeAttribute('data-theme');
    document.getElementById('theme-icon').textContent = '☀️';
  }
  try {
    const glMap = baseGlLayer?.getMaplibreMap?.();
    if (glMap) glMap.setStyle(OFM_STYLES[theme === 'light' ? 'light' : 'dark']);
  } catch (_) {}
  try {
    localStorage.setItem(STORAGE_THEME_KEY, theme);
  } catch (_) {}
}

function setUserOrigin(lat, lng, label) {
  state.userOrigin = { lat, lng, label };
  if (userPinMarker) {
    map.removeLayer(userPinMarker);
  }
  userPinMarker = L.marker([lat, lng], { draggable: true }).addTo(map);
  userPinMarker.bindTooltip(label, { direction: 'top' });
  userPinMarker.on('dragend', () => {
    const pos = userPinMarker.getLatLng();
    state.userOrigin = { lat: pos.lat, lng: pos.lng, label: 'Pinned location' };
    document.getElementById('loc-status').textContent = `Pinned: ${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)}`;
    recomputeScores();
    refreshAll();
  });
  document.getElementById('clear-loc-btn').classList.remove('hidden');
  const st = document.getElementById('loc-status');
  st.classList.remove('hidden');
  st.textContent = label;
  recomputeScores();
  refreshAll();
}

function initMap() {
  map = L.map('map', { zoomControl: true }).setView([39.948, -75.162], 13);

  baseGlLayer = L.maplibreGL({
    style: OFM_STYLES[getCurrentTheme()],
    attribution:
      '&copy; <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> &copy; <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  }).addTo(map);

  markerLayer = L.layerGroup().addTo(map);

  let lastShowLabels = map.getZoom() >= 16;
  map.on('moveend', updateViewportCount);
  map.on('zoomend', () => {
    const showLabels = map.getZoom() >= 16;
    if (showLabels !== lastShowLabels) {
      lastShowLabels = showLabels;
      refreshAll();
    }
  });
}

function initModals() {
  // Time & party dropdowns
  const timeSelect = document.getElementById('sl-time');
  for (let h = 11; h <= 22; h++) {
    for (const m of ['00', '30']) {
      if (h === 22 && m === '30') continue;
      const val = `${String(h).padStart(2, '0')}:${m}`;
      const hr12 = h > 12 ? h - 12 : h;
      const ampm = h >= 12 ? 'PM' : 'AM';
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = `${hr12}:${m} ${ampm}`;
      timeSelect.appendChild(opt);
    }
  }
  const partySelect = document.getElementById('sl-party');
  for (let p = 1; p <= 10; p++) {
    const opt = document.createElement('option');
    opt.value = String(p);
    opt.textContent = p === 1 ? '1 person' : `${p} people`;
    partySelect.appendChild(opt);
  }
}

function wireEvents() {
  // Theme toggle
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    setTheme(isLight ? 'dark' : 'light');
  });

  // View toggle
  document.getElementById('view-toggle').addEventListener('click', () => {
    state.viewMode = state.viewMode === 'map' ? 'list' : 'map';
    const isList = state.viewMode === 'list';
    document.getElementById('map-section').classList.toggle('hidden', isList);
    document.getElementById('list-section').classList.toggle('hidden', !isList);
    document.getElementById('view-toggle-icon').textContent = isList ? '🗺' : '☰';
    document.getElementById('view-toggle-label').textContent = isList ? 'Map View' : 'List View';
    if (!isList && map) {
      setTimeout(() => resizeMap(), 50);
    }
    trackEvent('view_toggle', { mode: state.viewMode });
  });

  // Viewport list shortcut
  document.getElementById('viewport-list-btn').addEventListener('click', () => {
    state.viewportBoundsOnly = true;
    state.viewMode = 'list';
    document.getElementById('map-section').classList.add('hidden');
    document.getElementById('list-section').classList.remove('hidden');
    document.getElementById('view-toggle-icon').textContent = '🗺';
    document.getElementById('view-toggle-label').textContent = 'Map View';
    refreshAll();
  });

  document.getElementById('map-area-chip-clear').addEventListener('click', () => {
    state.viewportBoundsOnly = false;
    refreshAll();
  });

  // Sidebar collapse/expand
  document.getElementById('sidebar-close').addEventListener('click', () => {
    document.getElementById('sidebar').classList.add('collapsed');
    document.getElementById('sidebar-reopen').classList.remove('hidden');
    setTimeout(() => resizeMap(), 220);
  });

  document.getElementById('sidebar-reopen').addEventListener('click', () => {
    document.getElementById('sidebar').classList.remove('collapsed');
    document.getElementById('sidebar-reopen').classList.add('hidden');
    setTimeout(() => resizeMap(), 220);
  });

  document.getElementById('sidebar-expand-mobile').addEventListener('click', (e) => {
    const sb = document.getElementById('sidebar');
    sb.classList.toggle('mobile-full');
    e.target.textContent = sb.classList.contains('mobile-full') ? 'Compact' : 'Expand';
    setTimeout(() => resizeMap(), 200);
  });

  // Scoring weights accordion & sliders
  document.getElementById('weights-toggle').addEventListener('click', () => {
    const panel = document.getElementById('weights-panel');
    const isHidden = panel.classList.toggle('hidden');
    document.getElementById('weights-caret').textContent = isHidden ? '►' : '▾';
  });

  const weightBindings = [
    ['w-eater38', 'w-val-eater38', 'eater38'],
    ['w-m1', 'w-val-m1', 'michelin1Star'],
    ['w-msel', 'w-val-msel', 'michelinSelected'],
    ['w-mbib', 'w-val-mbib', 'michelinBib'],
    ['w-pmmax', 'w-val-pmmax', 'phillyMagMax'],
    ['w-pmstep', 'w-val-pmstep', 'phillyMagStep'],
    ['w-jbwin', 'w-val-jbwin', 'jbWinner'],
    ['w-jbfin', 'w-val-jbfin', 'jbFinalist'],
    ['w-jbsemi', 'w-val-jbsemi', 'jbSemifinalist'],
    ['w-laban', 'w-val-laban', 'craigLaban']
  ];

  const syncWeightInputs = () => {
    for (const [inpId, valId, key] of weightBindings) {
      document.getElementById(inpId).value = String(state.weights[key]);
      document.getElementById(valId).textContent = String(state.weights[key]);
    }
  };
  syncWeightInputs();

  for (const [inpId, valId, key] of weightBindings) {
    document.getElementById(inpId).addEventListener('input', (e) => {
      const val = Number(e.target.value);
      state.weights[key] = val;
      document.getElementById(valId).textContent = String(val);
      try {
        localStorage.setItem(STORAGE_WEIGHTS_KEY, JSON.stringify(state.weights));
      } catch (_) {}
      recomputeScores();
      refreshAll();
    });
  }

  document.getElementById('reset-weights-btn').addEventListener('click', () => {
    state.weights = { ...DEFAULT_WEIGHTS };
    try {
      localStorage.removeItem(STORAGE_WEIGHTS_KEY);
    } catch (_) {}
    syncWeightInputs();
    recomputeScores();
    refreshAll();
  });

  // Dual score slider
  document.getElementById('score-min-slider').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    state.scoreMin = Math.min(val, state.scoreMax);
    syncScoreSliderVisuals();
    refreshAll();
  });
  document.getElementById('score-max-slider').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    state.scoreMax = Math.max(val, state.scoreMin);
    syncScoreSliderVisuals();
    refreshAll();
  });

  // Location & transit
  document.getElementById('loc-gps-btn').addEventListener('click', () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserOrigin(pos.coords.latitude, pos.coords.longitude, 'Your current location');
        map.setView([pos.coords.latitude, pos.coords.longitude], 14);
      },
      () => alert('Unable to retrieve your location.')
    );
  });

  document.getElementById('loc-addr-btn').addEventListener('click', () => {
    document.getElementById('loc-addr-box').classList.toggle('hidden');
  });

  const geocodeUserAddress = async () => {
    const q = document.getElementById('loc-addr-input').value.trim();
    if (!q) return;
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(`${q}, Philadelphia, PA`)}`;
    try {
      const res = await fetch(url);
      const data = await res.json();
      if (data && data[0]) {
        const lat = Number(data[0].lat);
        const lng = Number(data[0].lon);
        setUserOrigin(lat, lng, `Address: ${q}`);
        map.setView([lat, lng], 14);
      } else {
        alert('Address not found near Philadelphia.');
      }
    } catch (_) {
      alert('Unable to geocode address right now.');
    }
  };
  document.getElementById('loc-addr-go').addEventListener('click', geocodeUserAddress);
  document.getElementById('loc-addr-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') geocodeUserAddress();
  });

  document.getElementById('loc-pin-btn').addEventListener('click', () => {
    const c = map.getCenter();
    setUserOrigin(c.lat, c.lng, 'Pinned location (drag to move)');
  });

  document.getElementById('clear-loc-btn').addEventListener('click', () => {
    state.userOrigin = null;
    if (userPinMarker) {
      map.removeLayer(userPinMarker);
      userPinMarker = null;
    }
    document.getElementById('clear-loc-btn').classList.add('hidden');
    document.getElementById('loc-status').classList.add('hidden');
    recomputeScores();
    refreshAll();
  });

  document.getElementById('transit-filter-cb').addEventListener('change', (e) => {
    state.transitOnly = e.target.checked;
    refreshAll();
  });
  document.getElementById('transit-min-slider').addEventListener('input', (e) => {
    state.transitMaxMin = Number(e.target.value);
    document.getElementById('transit-min-label').textContent = String(state.transitMaxMin);
    if (state.transitOnly) refreshAll();
  });

  // Critic Lists delegation
  document.getElementById('lists-all-btn').addEventListener('click', () => {
    state.selectedLists = new Set(LIST_FILTER_OPTIONS.map((o) => o.key));
    renderSidebarFilters();
    refreshAll();
  });
  document.getElementById('lists-none-btn').addEventListener('click', () => {
    state.selectedLists.clear();
    renderSidebarFilters();
    refreshAll();
  });
  document.getElementById('triple-crown-cb').addEventListener('change', (e) => {
    state.tripleCrownOnly = e.target.checked;
    refreshAll();
  });
  document.getElementById('critic-lists-container').addEventListener('click', (e) => {
    const onlyBtn = e.target.closest('[data-list-only]');
    if (onlyBtn) {
      state.selectedLists = new Set([onlyBtn.getAttribute('data-list-only')]);
      renderSidebarFilters();
      refreshAll();
    }
  });
  document.getElementById('critic-lists-container').addEventListener('change', (e) => {
    const key = e.target.getAttribute('data-list-key');
    if (!key) return;
    if (e.target.checked) state.selectedLists.add(key);
    else state.selectedLists.delete(key);
    refreshAll();
  });

  // Price delegation
  document.getElementById('price-all-btn').addEventListener('click', () => {
    state.selectedPrices = new Set(PRICE_OPTIONS);
    renderSidebarFilters();
    refreshAll();
  });
  document.getElementById('price-none-btn').addEventListener('click', () => {
    state.selectedPrices.clear();
    renderSidebarFilters();
    refreshAll();
  });
  document.getElementById('price-filter-container').addEventListener('click', (e) => {
    const onlyBtn = e.target.closest('[data-price-only]');
    if (onlyBtn) {
      state.selectedPrices = new Set([onlyBtn.getAttribute('data-price-only')]);
      renderSidebarFilters();
      refreshAll();
    }
  });
  document.getElementById('price-filter-container').addEventListener('change', (e) => {
    const p = e.target.getAttribute('data-price');
    if (!p) return;
    if (e.target.checked) state.selectedPrices.add(p);
    else state.selectedPrices.delete(p);
    refreshAll();
  });

  // Cuisine controls
  document.getElementById('cuisine-all-btn').addEventListener('click', () => {
    state.selectedCuisines = new Set(allCuisines);
    state.legendIsolated = null;
    renderSidebarFilters();
    renderLegend();
    refreshAll();
  });
  document.getElementById('cuisine-none-btn').addEventListener('click', () => {
    state.selectedCuisines.clear();
    state.legendIsolated = null;
    renderSidebarFilters();
    renderLegend();
    refreshAll();
  });
  document.getElementById('cuisine-collapse-btn').addEventListener('click', (e) => {
    if (state.expandedCuisineGroups.size > 0) {
      state.expandedCuisineGroups.clear();
      e.target.textContent = 'Expand';
    } else {
      Object.keys(CUISINE_GROUPS).forEach((g) => state.expandedCuisineGroups.add(g));
      e.target.textContent = 'Collapse';
    }
    renderSidebarFilters();
  });
  document.getElementById('cuisine-search').addEventListener('input', (e) => {
    state.cuisineSearch = e.target.value;
    document.getElementById('cuisine-search-clear').classList.toggle('hidden', !state.cuisineSearch);
    renderSidebarFilters();
  });
  document.getElementById('cuisine-search-clear').addEventListener('click', () => {
    state.cuisineSearch = '';
    document.getElementById('cuisine-search').value = '';
    document.getElementById('cuisine-search-clear').classList.add('hidden');
    renderSidebarFilters();
  });

  document.getElementById('cuisine-filter-container').addEventListener('click', (e) => {
    const expBtn = e.target.closest('[data-cg-expand]');
    if (expBtn) {
      const g = expBtn.getAttribute('data-cg-expand');
      if (state.expandedCuisineGroups.has(g)) state.expandedCuisineGroups.delete(g);
      else state.expandedCuisineGroups.add(g);
      renderSidebarFilters();
      return;
    }
    const cgOnly = e.target.closest('[data-cg-only]');
    if (cgOnly) {
      const g = cgOnly.getAttribute('data-cg-only');
      state.selectedCuisines = new Set(
        scoredRestaurants.filter((r) => r.cuisineGroup === g).map((r) => r.cuisine)
      );
      state.legendIsolated = { type: 'group', value: g };
      renderSidebarFilters();
      renderLegend();
      refreshAll();
      return;
    }
    const cOnly = e.target.closest('[data-cuisine-only]');
    if (cOnly) {
      const c = cOnly.getAttribute('data-cuisine-only');
      state.selectedCuisines = new Set([c]);
      state.legendIsolated = { type: 'cuisine', value: c };
      renderSidebarFilters();
      renderLegend();
      refreshAll();
    }
  });
  document.getElementById('cuisine-filter-container').addEventListener('change', (e) => {
    const cg = e.target.getAttribute('data-cg-check');
    if (cg) {
      const groupCuisines = scoredRestaurants.filter((r) => r.cuisineGroup === cg).map((r) => r.cuisine);
      groupCuisines.forEach((c) => {
        if (e.target.checked) state.selectedCuisines.add(c);
        else state.selectedCuisines.delete(c);
      });
      state.legendIsolated = null;
      renderSidebarFilters();
      renderLegend();
      refreshAll();
      return;
    }
    const c = e.target.getAttribute('data-cuisine');
    if (c) {
      if (e.target.checked) state.selectedCuisines.add(c);
      else state.selectedCuisines.delete(c);
      state.legendIsolated = null;
      renderSidebarFilters();
      renderLegend();
      refreshAll();
    }
  });

  // Neighborhood controls
  document.getElementById('hood-all-btn').addEventListener('click', () => {
    state.selectedNeighborhoods = new Set(allNeighborhoods);
    renderSidebarFilters();
    refreshAll();
  });
  document.getElementById('hood-none-btn').addEventListener('click', () => {
    state.selectedNeighborhoods.clear();
    renderSidebarFilters();
    refreshAll();
  });
  document.getElementById('hood-search').addEventListener('input', (e) => {
    state.hoodSearch = e.target.value;
    document.getElementById('hood-search-clear').classList.toggle('hidden', !state.hoodSearch);
    renderSidebarFilters();
  });
  document.getElementById('hood-search-clear').addEventListener('click', () => {
    state.hoodSearch = '';
    document.getElementById('hood-search').value = '';
    document.getElementById('hood-search-clear').classList.add('hidden');
    renderSidebarFilters();
  });
  document.getElementById('hood-filter-container').addEventListener('click', (e) => {
    const hOnly = e.target.closest('[data-hood-only]');
    if (hOnly) {
      state.selectedNeighborhoods = new Set([hOnly.getAttribute('data-hood-only')]);
      renderSidebarFilters();
      refreshAll();
    }
  });
  document.getElementById('hood-filter-container').addEventListener('change', (e) => {
    const h = e.target.getAttribute('data-hood');
    if (!h) return;
    if (e.target.checked) state.selectedNeighborhoods.add(h);
    else state.selectedNeighborhoods.delete(h);
    refreshAll();
  });

  // Legend interactions
  document.getElementById('legend-toggle-btn').addEventListener('click', (e) => {
    const body = document.getElementById('legend-body');
    const hidden = body.classList.toggle('hidden');
    e.target.textContent = hidden ? '▸' : '▾';
  });
  document.getElementById('legend-clear-btn').addEventListener('click', () => {
    state.legendIsolated = null;
    state.selectedCuisines = new Set(allCuisines);
    renderSidebarFilters();
    renderLegend();
    refreshAll();
  });
  document.getElementById('legend-items').addEventListener('click', (e) => {
    const expBtn = e.target.closest('[data-legend-expand]');
    if (expBtn) {
      e.stopPropagation();
      const g = expBtn.getAttribute('data-legend-expand');
      if (state.legendExpandedGroups.has(g)) state.legendExpandedGroups.delete(g);
      else state.legendExpandedGroups.add(g);
      renderLegend();
      return;
    }
    const cRow = e.target.closest('[data-legend-cuisine]');
    if (cRow) {
      const c = cRow.getAttribute('data-legend-cuisine');
      if (state.legendIsolated?.type === 'cuisine' && state.legendIsolated.value === c) {
        state.legendIsolated = null;
        state.selectedCuisines = new Set(allCuisines);
      } else {
        state.legendIsolated = { type: 'cuisine', value: c };
        state.selectedCuisines = new Set([c]);
      }
      renderSidebarFilters();
      renderLegend();
      refreshAll();
      return;
    }
    const gRow = e.target.closest('[data-legend-group]');
    if (gRow) {
      const g = gRow.getAttribute('data-legend-group');
      if (state.legendIsolated?.type === 'group' && state.legendIsolated.value === g) {
        state.legendIsolated = null;
        state.selectedCuisines = new Set(allCuisines);
      } else {
        state.legendIsolated = { type: 'group', value: g };
        state.selectedCuisines = new Set(
          scoredRestaurants.filter((r) => r.cuisineGroup === g).map((r) => r.cuisine)
        );
      }
      renderSidebarFilters();
      renderLegend();
      refreshAll();
    }
  });

  // Reset All Filters
  document.getElementById('reset-all-btn').addEventListener('click', () => {
    state.scoreMin = 0;
    state.scoreMax = Number(document.getElementById('score-max-slider').max);
    state.selectedLists = new Set(LIST_FILTER_OPTIONS.map((o) => o.key));
    state.tripleCrownOnly = false;
    document.getElementById('triple-crown-cb').checked = false;
    state.selectedPrices = new Set(PRICE_OPTIONS);
    state.selectedCuisines = new Set(allCuisines);
    state.selectedNeighborhoods = new Set(allNeighborhoods);
    state.legendIsolated = null;
    state.transitOnly = false;
    document.getElementById('transit-filter-cb').checked = false;
    state.viewportBoundsOnly = false;
    state.cuisineSearch = '';
    state.hoodSearch = '';
    state.listSearch = '';
    document.getElementById('cuisine-search').value = '';
    document.getElementById('hood-search').value = '';
    document.getElementById('list-search').value = '';
    syncScoreSliderVisuals();
    renderSidebarFilters();
    renderLegend();
    refreshAll();
  });

  // List search & sort & click-to-open
  document.getElementById('list-search').addEventListener('input', (e) => {
    state.listSearch = e.target.value;
    document.getElementById('list-search-clear').classList.toggle('hidden', !state.listSearch);
    renderListTable(getFilteredRestaurants({ applyViewport: true, applyListSearch: true }));
  });
  document.getElementById('list-search-clear').addEventListener('click', () => {
    state.listSearch = '';
    document.getElementById('list-search').value = '';
    document.getElementById('list-search-clear').classList.add('hidden');
    renderListTable(getFilteredRestaurants({ applyViewport: true, applyListSearch: true }));
  });

  document.getElementById('list-table-head').addEventListener('click', (e) => {
    const th = e.target.closest('th');
    const col = th?.getAttribute('data-sort');
    if (!col) return;
    if (state.sortCol === col) {
      state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      state.sortCol = col;
      state.sortDir = col === 'score' || col === 'scorePerDollar' || col === 'eater38' ? 'desc' : 'asc';
    }
    renderListTable(getFilteredRestaurants({ applyViewport: true, applyListSearch: true }));
  });

  document.getElementById('list-table-body').addEventListener('click', (e) => {
    const slBtn = e.target.closest('[data-sl-id]');
    if (slBtn) {
      e.stopPropagation();
      toggleShortlist(slBtn.getAttribute('data-sl-id'));
      return;
    }
    const row = e.target.closest('tr[data-open-id]');
    if (!row) return;
    const id = row.getAttribute('data-open-id');
    const r = scoredRestaurants.find((x) => x.id === id);
    if (!r) return;

    state.viewMode = 'map';
    document.getElementById('map-section').classList.remove('hidden');
    document.getElementById('list-section').classList.add('hidden');
    document.getElementById('view-toggle-icon').textContent = '☰';
    document.getElementById('view-toggle-label').textContent = 'List View';
    setTimeout(() => {
      resizeMap();
      map.setView([r.lat, r.lng], 15, { animate: false });
      const marker = markersById.get(r.id);
      if (marker) marker.openPopup();
    }, 60);
  });

  document.getElementById('shortlist-all-btn').addEventListener('click', () => {
    const visible = getFilteredRestaurants({ applyViewport: true, applyListSearch: true });
    for (const r of visible) {
      if (state.shortlist.length >= 10) break;
      if (!state.shortlist.includes(r.id)) state.shortlist.push(r.id);
    }
    syncShortlistUi();
  });

  // Popup global click delegation
  document.addEventListener('click', (e) => {
    const slBtn = e.target.closest('.popup-card [data-sl-id]');
    if (slBtn) {
      toggleShortlist(slBtn.getAttribute('data-sl-id'));
    }
    const openScoring = e.target.closest('[data-open-scoring]');
    if (openScoring) {
      document.getElementById('score-modal-overlay').classList.remove('hidden');
    }
  });

  // Scoring Modal
  const openScoreModal = () => document.getElementById('score-modal-overlay').classList.remove('hidden');
  document.getElementById('scoring-info-btn').addEventListener('click', openScoreModal);
  document.getElementById('weights-help-btn').addEventListener('click', openScoreModal);
  document.getElementById('score-help-btn').addEventListener('click', openScoreModal);
  document.getElementById('score-modal-close').addEventListener('click', () => {
    document.getElementById('score-modal-overlay').classList.add('hidden');
  });
  document.getElementById('score-modal-overlay').addEventListener('click', (e) => {
    if (e.target.id === 'score-modal-overlay') e.target.classList.add('hidden');
  });

  // Shortlist Modal
  document.getElementById('sl-pill').addEventListener('click', () => {
    renderShortlistModal();
    document.getElementById('shortlist-modal-overlay').classList.remove('hidden');
  });
  const closeSlModal = () => document.getElementById('shortlist-modal-overlay').classList.add('hidden');
  document.getElementById('sl-modal-close').addEventListener('click', closeSlModal);
  document.getElementById('sl-done-btn').addEventListener('click', closeSlModal);
  document.getElementById('shortlist-modal-overlay').addEventListener('click', (e) => {
    if (e.target.id === 'shortlist-modal-overlay') closeSlModal();
  });

  document.getElementById('sl-date').addEventListener('change', (e) => {
    state.planDate = e.target.value;
    renderShortlistModal();
  });
  document.getElementById('sl-time').addEventListener('change', (e) => {
    state.planTime = e.target.value;
    renderShortlistModal();
  });
  document.getElementById('sl-party').addEventListener('change', (e) => {
    state.planParty = e.target.value;
    renderShortlistModal();
  });

  document.getElementById('sl-items-container').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-sl-remove]');
    if (rm) {
      toggleShortlist(rm.getAttribute('data-sl-remove'));
      renderShortlistModal();
    }
  });

  document.getElementById('sl-clear-btn').addEventListener('click', () => {
    state.shortlist = [];
    syncShortlistUi();
    renderShortlistModal();
  });

  document.getElementById('sl-view-map-btn').addEventListener('click', () => {
    closeSlModal();
    state.viewMode = 'map';
    document.getElementById('map-section').classList.remove('hidden');
    document.getElementById('list-section').classList.add('hidden');
    const pts = state.shortlist
      .map((id) => scoredRestaurants.find((r) => r.id === id))
      .filter(Boolean)
      .map((r) => [r.lat, r.lng]);
    if (pts.length > 0 && map) {
      resizeMap();
      map.fitBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 15 });
    }
  });

  document.getElementById('sl-copy-link-btn').addEventListener('click', async (e) => {
    const u = new URL(window.location.href);
    u.searchParams.set('sl', state.shortlist.join(','));
    u.searchParams.set('d', state.planDate);
    u.searchParams.set('t', state.planTime);
    u.searchParams.set('p', state.planParty);
    try {
      await navigator.clipboard.writeText(u.toString());
      e.target.textContent = 'Copied!';
      setTimeout(() => (e.target.textContent = 'Copy share link'), 1800);
    } catch (_) {
      prompt('Copy share link:', u.toString());
    }
  });
}

function bootstrap() {
  try {
    const savedTheme = localStorage.getItem(STORAGE_THEME_KEY);
    if (savedTheme === 'light') setTheme('light');
  } catch (_) {}

  window.__PHILLY_FIREBASE_PROJECT__ = app.options.projectId;

  initModals();
  initMap();
  recomputeScores();
  renderSidebarFilters();
  renderLegend();
  wireEvents();
  refreshAll();
  syncShortlistUi();
  trackEvent('page_view', { project: app.options.projectId, restaurants: scoredRestaurants.length });
}

bootstrap();
