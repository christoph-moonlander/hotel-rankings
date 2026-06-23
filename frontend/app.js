/* ── Hotel Rankings · app.js ── */

(function () {
  'use strict';

  const CATEGORIES = [
    { key: 'ambiente',    label: 'Ambiente'     },
    { key: 'room',        label: 'Room'         },
    { key: 'dining',      label: 'Dining'       },
    { key: 'service',     label: 'Service'      },
    { key: 'spa_fitness', label: 'Spa / Fitness'},
    { key: 'quietness',   label: 'Quietness'    },
    { key: 'it_factor',   label: 'It-Factor'    },
  ];
  const MAX_SCORE = 70;
  const GEO_CACHE_KEY = 'hotel_geo_v2';

  let allHotels  = [];
  let map        = null;
  let infoWindow = null;
  let markers    = [];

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
    if (map) startGeocoding(allHotels);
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
    return allHotels.filter(h => {
      const s = parseFloat(h.final_score);
      return s >= min && s <= max;
    });
  }

  // ── Score color ────────────────────────────────────────────────────
  function scoreStyle(val, max) {
    const v = parseFloat(val);
    if (isNaN(v)) return '';
    const pct = v / max;
    if (pct >= 0.85) return 'color:#1a5c3a;font-weight:600';
    if (pct >= 0.70) return 'color:#2d8a5e;font-weight:600';
    if (pct >= 0.55) return 'color:#c9a84c;font-weight:600';
    if (pct >= 0.40) return 'color:#b05a1a';
    return 'color:#c0392b';
  }

  function scoreHex(score, max) {
    const pct = parseFloat(score) / max;
    if (isNaN(pct)) return '#aaa';
    if (pct >= 0.85) return '#1a5c3a';
    if (pct >= 0.70) return '#2d8a5e';
    if (pct >= 0.55) return '#c9a84c';
    if (pct >= 0.40) return '#b05a1a';
    return '#c0392b';
  }

  // ── Table ──────────────────────────────────────────────────────────
  function renderTable(hotels) {
    const wrap    = document.getElementById('table-wrap');
    const loading = document.getElementById('loading');
    const empty   = document.getElementById('empty-state');

    loading.style.display = 'none';

    if (!hotels.length) {
      wrap.style.display = 'none';
      empty.classList.add('visible');
      return;
    }

    empty.classList.remove('visible');
    wrap.style.display = 'block';

    const sorted = [...hotels].sort((a, b) => parseFloat(b.final_score) - parseFloat(a.final_score));

    const catHeaders = CATEGORIES.map(c => `<th class="col-score">${c.label}</th>`).join('');

    const rows = sorted.map((h, i) => {
      const final    = parseFloat(h.final_score);
      const finalStr = isNaN(final) ? '–' : final % 1 === 0 ? final.toFixed(0) : final.toFixed(1);
      const catCells = CATEGORIES.map(c => {
        const v = parseFloat(h[c.key]);
        const display = isNaN(v) ? '–' : v % 1 === 0 ? v.toFixed(0) : v.toFixed(1);
        return `<td class="col-score" style="${scoreStyle(v, 10)}">${display}</td>`;
      }).join('');
      return `<tr class="${i % 2 === 0 ? 'row-even' : 'row-odd'}">
        <td class="col-rank">${i + 1}</td>
        <td class="col-name"><span class="hotel-name">${escHtml(h.hotelname)}</span></td>
        <td class="col-location">${escHtml(h.ort || '–')}</td>
        <td class="col-location">${escHtml(h.land || '–')}</td>
        ${catCells}
        <td class="col-final" style="${scoreStyle(final, MAX_SCORE)}">${finalStr}</td>
      </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table id="hotel-table">
        <thead>
          <tr>
            <th class="col-rank">#</th>
            <th class="col-name">Hotel</th>
            <th class="col-location">Ort</th>
            <th class="col-location">Land</th>
            ${catHeaders}
            <th class="col-final">Score</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;
  }

  // ── Google Maps init (called by Maps JS API callback) ──────────────
  window.initMap = function () {
    const mapEl = document.getElementById('map');
    map = new google.maps.Map(mapEl, {
      zoom: 4,
      center: { lat: 47.5, lng: 13 },
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
      styles: [
        { featureType: 'poi',     stylers: [{ visibility: 'off' }] },
        { featureType: 'transit', stylers: [{ visibility: 'off' }] },
        { featureType: 'water',        elementType: 'geometry',   stylers: [{ color: '#d4e3ec' }] },
        { featureType: 'landscape',    elementType: 'geometry',   stylers: [{ color: '#f5f3ef' }] },
        { featureType: 'road',         elementType: 'geometry',   stylers: [{ color: '#ffffff' }] },
        { featureType: 'road',         elementType: 'geometry.stroke', stylers: [{ color: '#e0ddd8' }] },
        { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#c9c5be' }] },
        { featureType: 'all',          elementType: 'labels.text.fill', stylers: [{ color: '#555' }] },
      ],
    });
    infoWindow = new google.maps.InfoWindow();
    if (allHotels.length) startGeocoding(allHotels);
  };

  // ── Geocoding with localStorage cache ─────────────────────────────
  function geoCache() {
    try { return JSON.parse(localStorage.getItem(GEO_CACHE_KEY) || '{}'); } catch { return {}; }
  }
  function saveGeoCache(c) {
    try { localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(c)); } catch {}
  }

  async function startGeocoding(hotels) {
    const status  = document.getElementById('map-status');
    const cache   = geoCache();
    const geocoder = new google.maps.Geocoder();
    const bounds  = new google.maps.LatLngBounds();
    let placed = 0;
    const toGeocode = [];

    // First pass: place cached markers immediately
    hotels.forEach(h => {
      const key = `${h.ort},${h.land}`;
      if (cache[key]) {
        placeMarker(h, cache[key], bounds);
        placed++;
      } else {
        toGeocode.push(h);
      }
    });

    if (placed > 0 && toGeocode.length === 0) {
      if (placed > 1) map.fitBounds(bounds);
      status.textContent = '';
      return;
    }

    // Second pass: geocode missing addresses sequentially
    status.textContent = `Karte wird geladen… (${toGeocode.length} Adressen)`;

    for (let i = 0; i < toGeocode.length; i++) {
      const h   = toGeocode[i];
      const key = `${h.ort},${h.land}`;
      await new Promise(resolve => {
        geocoder.geocode({ address: `${h.ort}, ${h.land}` }, (results, stat) => {
          if (stat === 'OK' && results[0]) {
            const loc = results[0].geometry.location;
            const coords = { lat: loc.lat(), lng: loc.lng() };
            cache[key] = coords;
            placeMarker(h, coords, bounds);
            placed++;
          }
          resolve();
        });
      });
      // Small delay to stay under rate limit
      if (i < toGeocode.length - 1) await sleep(120);
      status.textContent = `Karte wird geladen… (${i + 1} / ${toGeocode.length})`;
    }

    saveGeoCache(cache);
    if (placed > 1) map.fitBounds(bounds);
    status.textContent = placed > 0 ? '' : 'Keine Koordinaten gefunden.';
  }

  function placeMarker(hotel, coords, bounds) {
    const score = parseFloat(hotel.final_score);
    const label = isNaN(score) ? '?' : score.toFixed(0);
    const color = scoreHex(score, MAX_SCORE);

    const marker = new google.maps.Marker({
      position: coords,
      map,
      title: hotel.hotelname,
      label: { text: label, color: '#fff', fontSize: '10px', fontWeight: '700', fontFamily: 'Inter, sans-serif' },
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 16,
        fillColor: color,
        fillOpacity: 1,
        strokeColor: '#fff',
        strokeWeight: 2,
      },
    });

    const final = parseFloat(hotel.final_score);
    marker.addListener('click', () => {
      infoWindow.setContent(`
        <div style="font-family:Inter,sans-serif;padding:4px 2px;min-width:160px;max-width:200px">
          <strong style="font-size:13px;display:block;margin-bottom:2px">${escHtml(hotel.hotelname)}</strong>
          <span style="color:#888;font-size:11px">${escHtml([hotel.ort, hotel.land].filter(Boolean).join(', '))}</span><br>
          <span style="color:${color};font-size:20px;font-weight:700;font-family:Georgia,serif">${isNaN(final) ? '–' : final.toFixed(1)}</span>
          <span style="color:#aaa;font-size:11px"> / ${MAX_SCORE}</span>
        </div>`);
      infoWindow.open(map, marker);
    });

    markers.push(marker);
    bounds.extend(coords);
  }

  function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  // ── Filter wiring ──────────────────────────────────────────────────
  document.querySelectorAll('.filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filtered = applyFilter(btn.dataset.filter);
      renderTable(filtered);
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
