// === CSV Parser ===
function parseCSV(text) {
  const rows = [];
  let i = 0;
  while (i < text.length) {
    const row = [];
    while (i < text.length) {
      if (text[i] === '"') {
        i++; // skip opening quote
        let field = '';
        while (i < text.length) {
          if (text[i] === '"') {
            if (text[i + 1] === '"') {
              field += '"';
              i += 2;
            } else {
              i++; // skip closing quote
              break;
            }
          } else {
            field += text[i++];
          }
        }
        row.push(field);
        if (i < text.length && text[i] === ',') i++;
        else if (i < text.length && (text[i] === '\n' || text[i] === '\r')) {
          if (text[i] === '\r' && text[i + 1] === '\n') i += 2; else i++;
          break;
        }
      } else {
        let field = '';
        while (i < text.length && text[i] !== ',' && text[i] !== '\n' && text[i] !== '\r') {
          field += text[i++];
        }
        row.push(field);
        if (i < text.length && text[i] === ',') i++;
        else {
          if (i < text.length && text[i] === '\r' && text[i + 1] === '\n') i += 2;
          else if (i < text.length) i++;
          break;
        }
      }
    }
    if (row.length > 1 || (row.length === 1 && row[0] !== '')) rows.push(row);
  }
  return rows;
}

function csvToObjects(text) {
  const rows = parseCSV(text);
  const headers = rows[0];
  const keyMap = {
    'name': 'name', 'sourcer': 'sourcer', 'brand': 'sourcer', 'type': 'type', 'origin': 'origin',
    'theme': 'theme', 'daytime': 'daytime', 'temp': 'temp', 'brew': 'brew',
    'quantity': 'quantity', 'repurchase?': 'repurchase', 'collection': 'collection',
    'since': 'since', 'description': 'description', 'additives': 'additives',
    'aroma notes': 'aromaNotes'
  };
  return rows.slice(1).map((row, idx) => {
    const obj = { id: idx };
    headers.forEach((h, i) => {
      obj[keyMap[h.trim().toLowerCase()] || h.trim()] = (row[i] || '').trim();
    });
    for (const f of ['quantity', 'daytime', 'collection']) {
      if (obj[f]) obj[f] = obj[f].charAt(0).toUpperCase() + obj[f].slice(1).toLowerCase();
    }
    obj.slug = slugify(obj.name);
    return obj;
  });
}

function slugify(s) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// === Micro-Typesetting Helpers ===
function escapeHTML(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function typeset(str) {
  if (!str) return '';
  return String(str)
    .replace(/\u00a0/g, ' ')
    .replace(/(\d+)\s*℃/g, '$1\u202f°C')
    .replace(/\.\.\./g, '…')
    .replace(/\s+--\s+/g, ' — ')
    .replace(/--/g, '—')
    .replace(/ - /g, ' — ')
    .replace(/(^|[\s(\[—–])"/g, '$1“')
    .replace(/"/g, '”')
    .replace(/(^|[\s(\[—–])'/g, '$1‘')
    .replace(/'/g, '’');
}

function formatTemp(str) {
  if (!str) return '';
  return typeset(str).replace(/(\d+)\s*°\s*C/g, '$1\u202f°C');
}

function sentencePreview(str, limit) {
  const flat = String(str).replace(/\r?\n+/g, ' ').trim();
  if (flat.length <= limit) return null;
  const slice = flat.slice(0, limit);
  const matches = [...slice.matchAll(/[.!?](?:\s|$)/g)];
  const cut = matches.length && matches[matches.length - 1].index >= 180
    ? matches[matches.length - 1].index + 1
    : slice.lastIndexOf(' ');
  return cut > 0 ? flat.slice(0, cut).trim() : slice.trim();
}

function proseHTML(str, { foldLimit = 0, expanded = false } = {}) {
  if (!str) return '';
  if (foldLimit && !expanded) {
    const preview = sentencePreview(str, foldLimit);
    if (preview) {
      return `<div class="tea-prose"><p>${escapeHTML(typeset(preview))}<button type="button" class="prose-toggle" data-action="expand">Read full note</button></p></div>`;
    }
  }
  const paragraphs = String(str)
    .split(/\r?\n+/)
    .map(p => p.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) return '';
  const showCollapse = foldLimit && expanded && sentencePreview(str, foldLimit);
  return `<div class="tea-prose">${paragraphs.map((p, idx) => {
    const toggle = showCollapse && idx === paragraphs.length - 1
      ? '<button type="button" class="prose-toggle" data-action="collapse">Show less</button>'
      : '';
    return `<p>${escapeHTML(typeset(p))}${toggle}</p>`;
  }).join('')}</div>`;
}

// === Data ===
const resp = await fetch('teas.csv');
const teas = csvToObjects(await resp.text());

function findBySlug(slug) {
  return teas.find(t => t.slug === slug);
}

// === Seeded PRNG ===
function mulberry32(seed) {
  return function() {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(31, h) + str.charCodeAt(i) | 0;
  }
  return h;
}

let seededRandom = null;

function resetRNG() {
  const date = new Date().toISOString().slice(0, 10);
  const tod = getTimeOfDay();
  const xmas = document.getElementById('toggle-christmas').checked;
  const spec = document.getElementById('toggle-specials').checked;
  seededRandom = mulberry32(hashString(`${date}-${tod}-${xmas}-${spec}`));
}

// === Helpers ===
const isChristmas = t => (t.theme || '').toLowerCase().includes('christmas');
const isSpecials = t => (t.theme || '').toLowerCase().startsWith('specials');
const isInStock = t => t.quantity !== 'Empty';

const inStockCount = teas.filter(isInStock).length;
document.getElementById('nav-tea-count').textContent = `(${inStockCount})`;

function getTimeOfDay() {
  const h = new Date().getHours();
  if (h < 11) return 'Morning';
  if (h < 17) return 'Day';
  return 'Evening';
}

function getTimePeriodPhrase() {
  const h = new Date().getHours();
  if (h < 11) return 'this morning';
  if (h < 17) return 'this afternoon';
  return 'this evening';
}

function badgeColor(type) {
  const t = (type || '').toLowerCase();
  if (t.includes('matcha')) return 'var(--badge-matcha)';
  if (t.includes('black') || t.includes('red')) return 'var(--badge-black)';
  if (t.includes('green')) return 'var(--badge-green)';
  if (t.includes('oolong') || t.includes('blue')) return 'var(--badge-oolong)';
  if (t.includes('white')) return 'var(--badge-white)';
  if (t.includes('infusion')) return 'var(--badge-infusion)';
  if (t.includes('yellow')) return 'var(--badge-yellow)';
  return 'var(--accent)';
}

function shortType(type) {
  return (type || '').split(' ')[0];
}

// Maps teas to their labeled shelves on the 3-tier living-room trolley:
// Top: Maté (left) · Rooibos (center) · Infusion (right)
// Middle: Black tea (full)
// Bottom: Oolong (left) · Green tea (center) · White tea (right)
function trolleyLocation(tea) {
  const type = (tea.type || '').toLowerCase();
  const theme = (tea.theme || '').toLowerCase();
  const name = (tea.name || '').toLowerCase();

  if (type.includes('black') || type.includes('red')) {
    return { tier: 1, slot: 'full', label: 'Middle shelf' };
  }
  if (type.includes('oolong') || type.includes('blue')) {
    return { tier: 2, slot: 'left', label: 'Bottom · Left' };
  }
  if (type.includes('green')) {
    return { tier: 2, slot: 'center', label: 'Bottom · Center' };
  }
  if (type.includes('white')) {
    return { tier: 2, slot: 'right', label: 'Bottom · Right' };
  }
  if (type.includes('infusion')) {
    if (theme.includes('maté') || theme.includes('mate')) {
      return { tier: 0, slot: 'left', label: 'Top · Left' };
    }
    if (theme.includes('rooibos') || name.includes('rooibos')) {
      return { tier: 0, slot: 'center', label: 'Top · Center' };
    }
    return { tier: 0, slot: 'right', label: 'Top · Right' };
  }
  return null;
}

function trolleyMarkSVG(loc) {
  const ys = [3, 7.5, 12];
  const y = ys[loc.tier];
  const segments = {
    full: [3, 19],
    left: [3, 8.2],
    center: [8.4, 13.6],
    right: [13.8, 19],
  };
  const [x1, x2] = segments[loc.slot];
  return `<svg class="trolley-svg" viewBox="0 0 22 15" width="20" height="14" aria-hidden="true">
    <path d="M2 1.5v12M20 1.5v12M2 3h18M2 7.5h18M2 12h18" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"/>
    <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`;
}

function quantityDots(q) {
  const counts = { 'Full': 4, 'Half': 2, 'Quarter': 1, 'Empty': 0 };
  const filled = counts[q] ?? 0;
  return Array.from({ length: 4 }, (_, i) =>
    `<span class="quantity-dot${i >= filled ? ' empty' : ''}"></span>`
  ).join('');
}

function validOrigin(t) {
  const o = t.origin;
  return o && o !== '/' && o !== 'n.a.' ? o : '';
}

function parseBrewMinutes(str) {
  if (!str) return null;
  const m = str.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

function parseAromaNotes(str) {
  if (!str) return [];
  return str
    .split(',')
    .map(s => s.replace(/\u00a0/g, ' ').trim())
    .filter(Boolean)
    .map(s => s.toLowerCase());
}

function aromaNotesHTML(str) {
  const notes = parseAromaNotes(str);
  if (notes.length === 0) return '';
  const formatted = notes.join(', ');
  const titled = formatted.charAt(0).toUpperCase() + formatted.slice(1);
  return `<p class="tea-notes-line"><span class="label-sc">Tasting notes</span><em>${escapeHTML(titled)}</em></p>`;
}

function additivesHTML(str) {
  if (!str) return '';
  return `<p class="tea-additives"><span class="label-sc">Blended with</span>${escapeHTML(typeset(str))}</p>`;
}

function teaDetailsHTML(t, { interactiveTimer = false, showTheme = true, showSince = false } = {}) {
  const mins = parseBrewMinutes(t.brew);
  const brewLabel = typeset(t.brew);
  let brewMarkup = escapeHTML(brewLabel);
  if (interactiveTimer && mins !== null) {
    brewMarkup = `<span class="brew-timer" role="button" tabindex="0" data-minutes="${mins}" data-original="${escapeHTML(brewLabel)}" aria-label="Begin ${mins}-minute steep timer"><span class="brew-timer-value">${escapeHTML(brewLabel)}</span><span class="brew-timer-hint">steep</span></span>`;
  }

  const loc = trolleyLocation(t);

  return `<dl class="tea-details">
    ${t.temp ? `<div><dt>Water</dt><dd>${escapeHTML(formatTemp(t.temp))}</dd></div>` : ''}
    ${t.brew ? `<div><dt>Infusion</dt><dd>${brewMarkup}</dd></div>` : ''}
    ${t.quantity ? `<div><dt>Tin</dt><dd><span class="quantity-wrap"><span class="quantity-dots" aria-hidden="true">${quantityDots(t.quantity)}</span><span class="quantity-text">${escapeHTML(t.quantity)}</span></span></dd></div>` : ''}
    ${loc ? `<div><dt>Trolley</dt><dd><span class="trolley-loc">${trolleyMarkSVG(loc)}<span class="trolley-label">${escapeHTML(loc.label)}</span></span></dd></div>` : ''}
    ${showSince && t.since ? `<div><dt>In trolley</dt><dd>Since ${escapeHTML(t.since)}</dd></div>` : ''}
    ${showTheme && t.theme ? `<div><dt>Edition</dt><dd>${escapeHTML(typeset(t.theme))}</dd></div>` : ''}
  </dl>`;
}

function teaWeight(t) {
  let w = 1;
  const c = (t.collection || '').toLowerCase();
  if (c.includes('testing')) w += 3;
  else if (c.includes('range')) w += 2;
  else if (c.includes('core')) w += 1;
  if (t.quantity === 'Full') w += 1;
  return w;
}

function weightedRandom(arr) {
  const total = arr.reduce((s, t) => s + teaWeight(t), 0);
  let r = seededRandom() * total;
  for (const t of arr) {
    r -= teaWeight(t);
    if (r <= 0) return t;
  }
  return arr[arr.length - 1];
}

// === Brew Timer ===
let brewTimerInterval = null;
let brewTimerDone = false;

function clearBrewTimer() {
  if (brewTimerInterval) {
    clearInterval(brewTimerInterval);
    brewTimerInterval = null;
  }
  brewTimerDone = false;
}

function toggleBrewTimer(el) {
  const valEl = el.querySelector('.brew-timer-value') || el;

  if (brewTimerDone) {
    brewTimerDone = false;
    valEl.textContent = el.dataset.original;
    el.classList.remove('active', 'done');
    el.style.removeProperty('--timer-progress');
    return;
  }

  if (brewTimerInterval) {
    clearBrewTimer();
    valEl.textContent = el.dataset.original;
    el.classList.remove('active', 'done');
    el.style.removeProperty('--timer-progress');
    return;
  }

  const totalSeconds = parseInt(el.dataset.minutes, 10) * 60;
  const endTime = Date.now() + totalSeconds * 1000;
  el.classList.add('active');

  function update() {
    const remaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
    const progress = Math.min(1, (totalSeconds - remaining) / totalSeconds);
    el.style.setProperty('--timer-progress', progress.toFixed(4));

    if (remaining <= 0) {
      clearInterval(brewTimerInterval);
      brewTimerInterval = null;
      brewTimerDone = true;
      el.classList.add('done');
      valEl.textContent = 'Ready to pour';
    } else {
      const m = Math.floor(remaining / 60);
      const s = remaining % 60;
      valEl.textContent = `${m}:${s.toString().padStart(2, '0')}`;
    }
  }
  update();

  brewTimerInterval = setInterval(update, 1000);
}

const featuredCardEl = document.getElementById('featured-card');
featuredCardEl.addEventListener('click', e => {
  const proseBtn = e.target.closest('.prose-toggle');
  if (proseBtn && currentFeatured) {
    const expand = proseBtn.dataset.action === 'expand';
    const proseEl = featuredCardEl.querySelector('.tea-prose');
    if (proseEl) {
      const limit = currentFeatured.additives ? 330 : 430;
      proseEl.outerHTML = proseHTML(currentFeatured.description, { foldLimit: limit, expanded: expand });
    }
    return;
  }
  const el = e.target.closest('.brew-timer[data-minutes]');
  if (!el) return;
  toggleBrewTimer(el);
});
featuredCardEl.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = e.target.closest('.brew-timer[data-minutes]');
  if (!el) return;
  e.preventDefault();
  toggleBrewTimer(el);
});

// === Recommend View ===
const shownSet = new Set();
let currentFeatured = null;
let currentView = 'recommend';
let xmasAutoEnabled = false;

function getEligible() {
  const tod = getTimeOfDay();
  const showXmas = document.getElementById('toggle-christmas').checked;
  const showSpec = document.getElementById('toggle-specials').checked;
  return teas.filter(t => {
    if (!isInStock(t)) return false;
    if (t.daytime && t.daytime !== 'Day' && t.daytime !== tod) return false;
    if (isChristmas(t) && !showXmas) return false;
    if (isSpecials(t) && !showSpec) return false;
    return true;
  });
}

function renderFeaturedCard(tea) {
  clearBrewTimer();
  const card = document.getElementById('featured-card');
  if (!tea) {
    card.style.removeProperty('--tea-color');
    card.innerHTML = '<p class="empty-msg">No teas are suited to this hour under the current selection.</p>';
    return;
  }

  const origin = validOrigin(tea);
  const color = badgeColor(tea.type);
  card.style.setProperty('--tea-color', color);

  const metaPieces = [
    `<span class="tea-type-tag">${escapeHTML(tea.type)}</span>`
  ];
  if (origin) metaPieces.push(`<span class="tea-origin">${escapeHTML(origin)}</span>`);
  if (tea.sourcer) metaPieces.push(`<span class="tea-sourcer">${escapeHTML(typeset(tea.sourcer))}</span>`);
  if (tea.theme) metaPieces.push(`<span class="tea-theme-label">${escapeHTML(typeset(tea.theme))}</span>`);
  if (tea.since) metaPieces.push(`<span class="tea-since">since ${escapeHTML(tea.since)}</span>`);

  card.innerHTML = `
    <div class="folio-body">
      <div class="tea-meta">${metaPieces.join('<span class="meta-sep" aria-hidden="true">·</span>')}</div>
      <h1 class="tea-name">${escapeHTML(typeset(tea.name))}</h1>
      ${proseHTML(tea.description, { foldLimit: tea.additives ? 330 : 430 })}
      ${aromaNotesHTML(tea.aromaNotes)}
      ${additivesHTML(tea.additives)}
    </div>
    ${teaDetailsHTML(tea, { interactiveTimer: true, showTheme: false, showSince: false })}
  `;
}

function renderAlternatives(eligible, featured) {
  const heading = document.getElementById('alternatives-heading');
  const countEl = document.getElementById('alternatives-count');
  const ledger = document.getElementById('alternatives');

  heading.textContent = `Also suited for ${getTimePeriodPhrase()}`;

  if (eligible.length === 0) {
    heading.hidden = true;
    countEl.textContent = '';
    ledger.innerHTML = '';
    return;
  }

  heading.hidden = false;
  countEl.textContent = `${eligible.length} ${eligible.length === 1 ? 'tea' : 'teas'}`;
  ledger.innerHTML = eligible.map(t => {
    const isSelected = t.id === featured?.id;
    const origin = validOrigin(t);
    const notes = parseAromaNotes(t.aromaNotes).slice(0, 3).join(', ');

    return `
      <button type="button" class="alt-row${isSelected ? ' alt-selected' : ''}" data-id="${t.id}" style="--tea-color:${badgeColor(t.type)}">
        <span class="alt-marker" aria-hidden="true">${isSelected ? '✦' : '<span class="tea-swatch"></span>'}</span>
        <span class="alt-main">
          <span class="alt-name">${escapeHTML(typeset(t.name))}</span>
          <span class="alt-origin">${escapeHTML(origin || t.sourcer || shortType(t.type))}</span>
        </span>
        <span class="alt-right">
          ${notes ? `<span class="alt-notes">${escapeHTML(notes)}</span>` : ''}
          ${t.brew ? `<span class="alt-brew">${escapeHTML(typeset(t.brew))}</span>` : ''}
        </span>
      </button>
    `;
  }).join('');
}

// Update only the two affected rows instead of repopulating the whole alternatives list
function updateSelectedAlternative(teaId) {
  const ledger = document.getElementById('alternatives');
  const prev = ledger.querySelector('.alt-row.alt-selected');
  if (prev) {
    prev.classList.remove('alt-selected');
    const prevMarker = prev.querySelector('.alt-marker');
    if (prevMarker) prevMarker.innerHTML = '<span class="tea-swatch"></span>';
  }
  const next = ledger.querySelector(`.alt-row[data-id="${teaId}"]`);
  if (next) {
    next.classList.add('alt-selected');
    const nextMarker = next.querySelector('.alt-marker');
    if (nextMarker) nextMarker.textContent = '✦';
  }
}

function promoteToFeatured(tea, { scrollIfNeeded = false } = {}) {
  const cardTopBefore = featuredCardEl.getBoundingClientRect().top;
  currentFeatured = tea;
  shownSet.add(tea.id);
  renderFeaturedCard(tea);
  updateSelectedAlternative(tea.id);
  setHash({ view: 'recommend', tea: tea.slug }, true);
  if (scrollIfNeeded && cardTopBefore < 56) {
    window.scrollTo(0, 0);
  }
}

function clearRecommend() {
  renderFeaturedCard(null);
  document.getElementById('alternatives-heading').hidden = true;
  document.getElementById('alternatives-count').textContent = '';
  document.getElementById('alternatives').innerHTML = '';
}

function suggestAnother() {
  const eligible = getEligible();
  const unseen = eligible.filter(t => !shownSet.has(t.id));
  if (unseen.length === 0) {
    shownSet.clear();
    if (currentFeatured) shownSet.add(currentFeatured.id);
    resetRNG();
  }
  const pool = unseen.length > 0 ? unseen : eligible.filter(t => t.id !== currentFeatured?.id);
  const finalPool = pool.length > 0 ? pool : eligible;
  if (finalPool.length === 0) {
    clearRecommend();
    return;
  }
  const pick = weightedRandom(finalPool);
  promoteToFeatured(pick, { scrollIfNeeded: false });
}

function initRecommend(tea) {
  if (!xmasAutoEnabled && new Date().getMonth() === 11) {
    document.getElementById('toggle-christmas').checked = true;
    xmasAutoEnabled = true;
  }
  shownSet.clear();
  resetRNG();
  if (tea) {
    currentFeatured = tea;
    shownSet.add(tea.id);
    renderFeaturedCard(tea);
    renderAlternatives(getEligible(), tea);
    setHash({ view: 'recommend', tea: tea.slug });
  } else {
    const eligible = getEligible();
    if (eligible.length === 0) {
      clearRecommend();
    } else {
      const pick = weightedRandom(eligible);
      currentFeatured = pick;
      shownSet.add(pick.id);
      renderFeaturedCard(pick);
      renderAlternatives(eligible, pick);
      setHash({ view: 'recommend', tea: pick.slug });
    }
  }
}

document.getElementById('suggest-btn').addEventListener('click', suggestAnother);

function onToggleChange() {
  shownSet.clear();
  if (currentFeatured) shownSet.add(currentFeatured.id);
  resetRNG();
  renderAlternatives(getEligible(), currentFeatured);
}
document.getElementById('toggle-christmas').addEventListener('change', onToggleChange);
document.getElementById('toggle-specials').addEventListener('change', onToggleChange);

document.getElementById('alternatives').addEventListener('click', e => {
  const row = e.target.closest('.alt-row');
  if (!row) return;
  const tea = teas.find(t => t.id === Number(row.dataset.id));
  if (tea) promoteToFeatured(tea, { scrollIfNeeded: true });
});

// === Browse View ===
const filterEls = {
  daytime: document.getElementById('filter-daytime'),
  type: document.getElementById('filter-type'),
  origin: document.getElementById('filter-origin'),
  christmas: document.getElementById('browse-christmas'),
  specials: document.getElementById('browse-specials'),
  search: document.getElementById('filter-search'),
};

const types = [...new Set(teas.map(t => t.type).filter(Boolean))].sort();
types.forEach(t => {
  const o = document.createElement('option');
  o.value = t;
  o.textContent = t;
  filterEls.type.appendChild(o);
});

const origins = [...new Set(teas.map(t => validOrigin(t)).filter(Boolean))].sort();
origins.forEach(o => {
  const opt = document.createElement('option');
  opt.value = o;
  opt.textContent = o;
  filterEls.origin.appendChild(opt);
});

function parseHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  return {
    view: p.get('view') === 'browse' ? 'browse' : 'recommend',
    tea: p.get('tea') || null,
    daytime: p.get('daytime') || 'All',
    type: p.get('type') || 'All',
    origin: p.get('origin') || 'All',
    christmas: p.get('christmas') === '1',
    specials: p.get('specials') === '1',
  };
}

function setHash(r, push = false) {
  const p = new URLSearchParams();
  if (r.view === 'browse') {
    p.set('view', 'browse');
    if (r.daytime !== 'All') p.set('daytime', r.daytime);
    if (r.type !== 'All') p.set('type', r.type);
    if (r.origin !== 'All') p.set('origin', r.origin);
    if (r.christmas) p.set('christmas', '1');
    if (r.specials) p.set('specials', '1');
  } else if (r.tea) {
    p.set('tea', r.tea);
  }
  const hash = '#' + p.toString();
  if (push) history.pushState(null, '', hash);
  else history.replaceState(null, '', hash);
}

function applyFiltersToUI(f) {
  filterEls.daytime.value = f.daytime;
  filterEls.type.value = f.type;
  filterEls.origin.value = f.origin;
  filterEls.christmas.checked = f.christmas;
  filterEls.specials.checked = f.specials;
}

function readFiltersFromUI() {
  return {
    daytime: filterEls.daytime.value,
    type: filterEls.type.value,
    origin: filterEls.origin.value,
    christmas: filterEls.christmas.checked,
    specials: filterEls.specials.checked,
    search: (filterEls.search.value || '').trim().toLowerCase(),
  };
}

function matchesSearch(t, q) {
  if (!q) return true;
  const loc = trolleyLocation(t);
  const hay = `${t.name} ${t.sourcer} ${t.origin} ${t.type} ${t.aromaNotes} ${t.additives} ${t.theme} ${t.description} ${loc ? loc.label : ''}`.toLowerCase();
  return hay.includes(q);
}

function getFilteredTeas(f, exclude) {
  return teas.filter(t => {
    if (exclude !== 'daytime' && f.daytime !== 'All' && t.daytime && t.daytime !== 'Day' && t.daytime !== f.daytime) return false;
    if (exclude !== 'type' && f.type !== 'All' && t.type !== f.type) return false;
    if (exclude !== 'origin' && f.origin !== 'All' && t.origin !== f.origin) return false;
    if (isChristmas(t) && !f.christmas) return false;
    if (isSpecials(t) && !f.specials) return false;
    if (!isInStock(t)) return false;
    if (exclude !== 'search' && !matchesSearch(t, f.search)) return false;
    return true;
  });
}

function updateSelectOptions(select, available) {
  let needsReset = false;
  for (const opt of select.options) {
    if (opt.value === 'All') continue;
    const hidden = !available.has(opt.value);
    opt.hidden = hidden;
    opt.disabled = hidden;
    if (hidden && opt.selected) needsReset = true;
  }
  if (needsReset) select.value = 'All';
}

const expandedBrowseIds = new Set();

function renderBrowse() {
  const f = readFiltersFromUI();

  const daytimeAvailable = new Set(getFilteredTeas(f, 'daytime').map(t => t.daytime).filter(Boolean));
  const typeAvailable = new Set(getFilteredTeas(f, 'type').map(t => t.type));
  const originAvailable = new Set(getFilteredTeas(f, 'origin').map(t => validOrigin(t)).filter(Boolean));

  updateSelectOptions(filterEls.daytime, daytimeAvailable);
  updateSelectOptions(filterEls.type, typeAvailable);
  updateSelectOptions(filterEls.origin, originAvailable);

  const updatedF = readFiltersFromUI();
  setHash({ view: 'browse', ...updatedF });

  const filtered = getFilteredTeas(updatedF);
  const hasActiveFilter = updatedF.daytime !== 'All' || updatedF.type !== 'All' || updatedF.origin !== 'All' || updatedF.christmas || updatedF.specials || Boolean(updatedF.search);

  const resetBtn = document.getElementById('browse-reset');
  resetBtn.classList.toggle('is-hidden', !hasActiveFilter);
  resetBtn.tabIndex = hasActiveFilter ? 0 : -1;
  resetBtn.setAttribute('aria-hidden', String(!hasActiveFilter));

  const countEl = document.getElementById('browse-count');
  countEl.textContent = filtered.length === inStockCount
    ? `${inStockCount} teas on the trolley`
    : `Showing ${filtered.length} of ${inStockCount} in-stock teas`;

  const ledger = document.getElementById('browse-grid');
  const emptyMsg = document.getElementById('browse-empty');

  if (filtered.length === 0) {
    ledger.innerHTML = '';
    emptyMsg.hidden = false;
    return;
  }
  emptyMsg.hidden = true;

  ledger.innerHTML = filtered.map(t => {
    const origin = validOrigin(t);
    const oos = !isInStock(t) ? ' out-of-stock' : '';
    const isExpanded = expandedBrowseIds.has(t.id);
    return `
      <article class="browse-entry${oos}${isExpanded ? ' expanded' : ''}" data-id="${t.id}" style="--tea-color:${badgeColor(t.type)}">
        <button type="button" class="browse-entry-header" aria-expanded="${isExpanded}">
          <span class="be-swatch-col" aria-hidden="true"><span class="tea-swatch"></span></span>
          <span class="be-main">
            <span class="be-name">${escapeHTML(typeset(t.name))}</span>
            ${t.sourcer ? `<span class="be-brand">${escapeHTML(typeset(t.sourcer))}</span>` : ''}
          </span>
          <span class="be-right">
            <span class="be-meta">
              <span class="be-type">${escapeHTML(shortType(t.type))}</span>
              ${origin ? `<span class="meta-sep" aria-hidden="true">·</span><span class="be-origin">${escapeHTML(origin)}</span>` : ''}
            </span>
            <span class="quantity-dots" title="${escapeHTML(t.quantity)}" aria-hidden="true">${quantityDots(t.quantity)}</span>
            <span class="be-toggle" aria-hidden="true">${isExpanded ? '−' : '+'}</span>
          </span>
        </button>
        <div class="browse-entry-detail">
          ${proseHTML(t.description)}
          ${aromaNotesHTML(t.aromaNotes)}
          ${additivesHTML(t.additives)}
          ${teaDetailsHTML(t, { interactiveTimer: false, showTheme: true, showSince: true })}
          <button type="button" class="steep-link" data-steep-id="${t.id}">Prepare this tea →</button>
        </div>
      </article>`;
  }).join('');
}

document.getElementById('browse-grid').addEventListener('click', e => {
  const steepBtn = e.target.closest('.steep-link');
  if (steepBtn) {
    const tea = teas.find(t => t.id === Number(steepBtn.dataset.steepId));
    if (tea) {
      const route = { view: 'recommend', tea: tea.slug };
      setHash(route, true);
      navigate(route);
      window.scrollTo(0, 0);
    }
    return;
  }

  const headerBtn = e.target.closest('.browse-entry-header');
  if (!headerBtn) return;
  const entry = headerBtn.closest('.browse-entry');
  const id = Number(entry.dataset.id);
  const expanded = entry.classList.toggle('expanded');
  if (expanded) expandedBrowseIds.add(id);
  else expandedBrowseIds.delete(id);
  headerBtn.setAttribute('aria-expanded', String(expanded));
  const toggleIcon = headerBtn.querySelector('.be-toggle');
  if (toggleIcon) toggleIcon.textContent = expanded ? '−' : '+';
});

document.querySelectorAll('#browse .filters select, #browse .filters input').forEach(el => {
  el.addEventListener('change', renderBrowse);
});

filterEls.search.addEventListener('input', renderBrowse);

document.getElementById('browse-reset').addEventListener('click', () => {
  applyFiltersToUI({ daytime: 'All', type: 'All', origin: 'All', christmas: false, specials: false });
  filterEls.search.value = '';
  renderBrowse();
});

// === Navigation ===
function navigate(route) {
  currentView = route.view;
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`.nav-btn[data-view="${route.view}"]`).classList.add('active');
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(route.view).classList.add('active');

  if (route.view === 'browse') {
    applyFiltersToUI(route);
    renderBrowse();
  } else {
    const tea = route.tea && findBySlug(route.tea);
    if (tea || !currentFeatured) initRecommend(tea || undefined);
  }
}

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const route = { view: btn.dataset.view };
    if (route.view === 'browse') Object.assign(route, readFiltersFromUI());
    setHash(route, true);
    navigate(route);
  });
});

document.getElementById('brand-link').addEventListener('click', e => {
  e.preventDefault();
  const route = { view: 'recommend', tea: currentFeatured?.slug || null };
  setHash(route, true);
  navigate(route);
});

window.addEventListener('popstate', () => navigate(parseHash()));

// === Init ===
navigate(parseHash());
