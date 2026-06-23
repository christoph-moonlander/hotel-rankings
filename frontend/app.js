/* ── Hotel Rankings · app.js ── */

(function () {
  'use strict';

  const CATEGORIES = [
    { key: 'ambiente',    label: 'Ambiente' },
    { key: 'room',        label: 'Room'     },
    { key: 'dining',      label: 'Dining'   },
    { key: 'service',     label: 'Service'  },
    { key: 'spa_fitness', label: 'Spa'      },
    { key: 'quietness',   label: 'Quiet.'   },
    { key: 'it_factor',   label: 'It-Factor'},
  ];
  const MAX_SCORE   = 70;
  const GEO_CACHE_KEY = 'hotel_geo_v3';

  let allHotels = [];
  let leafletMap = null;
  let markerLayer = null;

  // ── Fetch ──────────────────────────────────────────────────────────
  async function loadHotels() {
    try {
      const res = await fetch(window.API_URL);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      allHotels = data.filter(h => h.hotelname && h.hotelname.trim() !== '');
    } catch (e) {
      document.getElementById('loading').textContent = 'Daten konnten nicht geladen werden.';
      console.error('Hotels fetch error:', e);
      return;
    }
    updateStats(allHotels);
    renderTable(allHotels);
    initMap();
    startGeocoding(allHotels);
  }

  // ── Stats ──────────────────────────────────────────────────────────
  function updateStats(hotels) {
    document.getElementById('stat-count').textContent = hotels.length;
    const scores = hotels.map(h => parseFloat(h.final_score)).filter(v => !isNaN(v));
    const avg = scores.length
      ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '–';
    document.getElementById('stat-avg').textContent = avg;
    const countries = new Set(hotels.map(h => h.land).filter(Boolean));
    document.getElementById('stat-countries').textContent = countries.size;
  }

  // ── Filter ─────────────────────────────────────────────────────────
  function applyFilter(value) {
    if (value === 'all') return allHotels;
    if (value === 'below35') return allHotels.filter(h => parseFloat(h.final_score) <= 34);
    const min = parseInt(value, 10);
    const max = min === 55 ? MAX_SCORE : min + 9;
    return allHotels.filter(h => { const s = parseFloat(h.final_score); return s >= min && s <= max; });
  }

  // ── Score helpers ──────────────────────────────────────────────────
  function scoreStyle(val, max) {
    const pct = parseFloat(val) / max;
    if (isNaN(pct)) return '';
    if (pct >= 0.85) return 'color:#1a5c3a;font-weight:600';
    if (pct >= 0.70) return 'color:#2d8a5e;font-weight:600';
    if (pct >= 0.55) return 'color:#c9a84c;font-weight:600';
    if (pct >= 0.40) return 'color:#b05a1a';
    return 'color:#c0392b';
  }

  function scoreHex(score) {
    const pct = parseFloat(score) / MAX_SCORE;
    if (isNaN(pct)) return '#aaa';
    if (pct >= 0.85) return '#1a5c3a';
    if (pct >= 0.70) return '#2d8a5e';
    if (pct >= 0.55) return '#c9a84c';
    if (pct >= 0.40) return '#b05a1a';
    return '#c0392b';
  }

  // ── Render (dispatches to table + cards) ──────────────────────────
  function renderTable(hotels) {
    const wrap    = document.getElementById('table-wrap');
    const cards   = document.getElementById('cards-wrap');
    const loading = document.getElementById('loading');
    const empty   = document.getElementById('empty-state');

    loading.style.display = 'none';

    if (!hotels.length) {
      wrap.style.display = 'none';
      cards.style.display = 'none';
      empty.classList.add('visible');
      return;
    }

    empty.classList.remove('visible');
    wrap.style.display = 'block';
    cards.style.display = 'block';

    const sorted = [...hotels].sort((a, b) => parseFloat(b.final_score) - parseFloat(a.final_score));

    // ── Desktop: Table ────────────────────────────────────────────────
    const catHeaders = CATEGORIES.map(c => `<th class="col-score">${c.label}</th>`).join('');
    const rows = sorted.map((h, i) => {
      const final      = parseFloat(h.final_score);
      const finalStr   = isNaN(final) ? '–' : final.toFixed(1);
      const finalColor = scoreHex(final);
      const catCells   = CATEGORIES.map(c => {
        const v = parseFloat(h[c.key]);
        return `<td class="col-score" style="${scoreStyle(v, 10)}">${isNaN(v) ? '–' : v.toFixed(1)}</td>`;
      }).join('');
      const ort = h.ort ? `<span class="hotel-location">${escHtml(h.ort)}</span>` : '';
      return `<tr class="${i % 2 === 0 ? 'row-even' : 'row-odd'}">
        <td class="col-rank">${i + 1}</td>
        <td class="col-name"><span class="hotel-name">${escHtml(h.hotelname)}</span>${ort}</td>
        ${catCells}
        <td class="col-final"><span class="score-badge-cell" style="background:${finalColor}">${finalStr}</span></td>
      </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table id="hotel-table">
        <thead><tr>
          <th class="col-rank">#</th>
          <th class="col-name">Hotel</th>
          ${catHeaders}
          <th class="col-final">Score</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>`;

    // ── Mobile: Cards ─────────────────────────────────────────────────
    cards.innerHTML = sorted.map((h, i) => {
      const final      = parseFloat(h.final_score);
      const finalStr   = isNaN(final) ? '–' : final.toFixed(1);
      const finalColor = scoreHex(final);
      const catGrid    = CATEGORIES.map(c => {
        const v = parseFloat(h[c.key]);
        const d = isNaN(v) ? '–' : v.toFixed(1);
        return `<div class="mcard-cat">
          <span class="mcard-cat-label">${c.label}</span>
          <span class="mcard-cat-val" style="${scoreStyle(v, 10)}">${d}</span>
        </div>`;
      }).join('');

      return `<div class="mcard">
        <div class="mcard-header">
          <div class="mcard-rank">${i + 1}</div>
          <div class="mcard-info">
            <span class="mcard-name">${escHtml(h.hotelname)}</span>
            ${h.ort ? `<span class="mcard-loc">${escHtml(h.ort)}${h.land ? ', ' + escHtml(h.land) : ''}</span>` : ''}
          </div>
          <span class="score-badge-cell" style="background:${finalColor};font-size:0.9rem;padding:5px 10px">${finalStr}</span>
        </div>
        <div class="mcard-cats">${catGrid}</div>
      </div>`;
    }).join('');
  }

  // ── Leaflet map ────────────────────────────────────────────────────
  function initMap() {
    leafletMap = L.map('map', { zoomControl: true }).setView([47.5, 13], 4);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(leafletMap);

    markerLayer = L.layerGroup().addTo(leafletMap);
  }

  function addLeafletMarker(hotel, lat, lng) {
    const score    = parseFloat(hotel.final_score);
    const label    = isNaN(score) ? '?' : score.toFixed(0);
    const color    = scoreHex(score);
    const finalStr = isNaN(score) ? '–' : score.toFixed(1);

    const icon = L.divIcon({
      className: '',
      html: `<div class="map-pin" style="background:${color}">${label}</div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      popupAnchor: [0, -20],
    });

    const popup = `
      <div class="map-popup">
        <strong>${escHtml(hotel.hotelname)}</strong>
        <span class="map-popup-loc">${escHtml([hotel.ort, hotel.land].filter(Boolean).join(', '))}</span>
        <span class="map-popup-score" style="color:${color}">${finalStr} <small>/ ${MAX_SCORE}</small></span>
      </div>`;

    L.marker([lat, lng], { icon }).bindPopup(popup).addTo(markerLayer);
  }

  // ── Geocoding via Nominatim (OpenStreetMap, free) ─────────────────
  function geoCache() {
    try { return JSON.parse(localStorage.getItem(GEO_CACHE_KEY) || '{}'); } catch { return {}; }
  }
  function saveGeoCache(c) {
    try { localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(c)); } catch {}
  }

  async function startGeocoding(hotels) {
    const status = document.getElementById('map-status');
    const cache  = geoCache();
    const bounds = [];
    const toGeocode = [];

    // Place already-cached markers immediately
    hotels.forEach(h => {
      const key = `${h.ort}|${h.land}`;
      if (cache[key]) {
        addLeafletMarker(h, cache[key].lat, cache[key].lng);
        bounds.push([cache[key].lat, cache[key].lng]);
      } else {
        toGeocode.push(h);
      }
    });

    if (toGeocode.length === 0) {
      fitBounds(bounds);
      status.textContent = '';
      return;
    }

    status.textContent = `Karte wird geladen… (${toGeocode.length} Adressen)`;

    for (let i = 0; i < toGeocode.length; i++) {
      const h   = toGeocode[i];
      const key = `${h.ort}|${h.land}`;
      const query = encodeURIComponent(`${h.ort}, ${h.land}`);

      try {
        const res  = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1`,
          { headers: { 'Accept-Language': 'de', 'User-Agent': 'hotel-rankings/1.0' } }
        );
        const data = await res.json();
        if (data && data[0]) {
          const lat = parseFloat(data[0].lat);
          const lng = parseFloat(data[0].lon);
          cache[key] = { lat, lng };
          addLeafletMarker(h, lat, lng);
          bounds.push([lat, lng]);
        }
      } catch (e) { /* skip on network error */ }

      status.textContent = `Karte wird geladen… (${i + 1} / ${toGeocode.length})`;

      // Nominatim erlaubt max. 1 Request/Sekunde
      if (i < toGeocode.length - 1) await sleep(1100);
    }

    saveGeoCache(cache);
    fitBounds(bounds);
    status.textContent = '';
  }

  function fitBounds(bounds) {
    if (bounds.length > 1) leafletMap.fitBounds(bounds, { padding: [30, 30] });
    else if (bounds.length === 1) leafletMap.setView(bounds[0], 10);
  }

  function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  // ── Filter wiring ──────────────────────────────────────────────────
  document.querySelectorAll('.filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderTable(applyFilter(btn.dataset.filter));
    });
  });

  // ── Helpers ────────────────────────────────────────────────────────
  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  loadHotels();
})();
