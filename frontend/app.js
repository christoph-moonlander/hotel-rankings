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

  let allHotels = [];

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

  // ── Score cell color ───────────────────────────────────────────────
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

  // ── Table ──────────────────────────────────────────────────────────
  function renderTable(hotels) {
    const wrap   = document.getElementById('table-wrap');
    const loading = document.getElementById('loading');
    const empty  = document.getElementById('empty-state');

    loading.style.display = 'none';

    if (!hotels.length) {
      wrap.style.display = 'none';
      empty.classList.add('visible');
      return;
    }

    empty.classList.remove('visible');
    wrap.style.display = 'block';

    const sorted = [...hotels].sort((a, b) => parseFloat(b.final_score) - parseFloat(a.final_score));

    const catHeaders = CATEGORIES.map(c =>
      `<th class="col-score">${c.label}</th>`
    ).join('');

    const rows = sorted.map((h, i) => {
      const final = parseFloat(h.final_score);
      const finalStr = isNaN(final) ? '–' : final % 1 === 0 ? final.toFixed(0) : final.toFixed(1);

      const catCells = CATEGORIES.map(c => {
        const v = parseFloat(h[c.key]);
        const display = isNaN(v) ? '–' : v % 1 === 0 ? v.toFixed(0) : v.toFixed(1);
        return `<td class="col-score" style="${scoreStyle(v, 10)}">${display}</td>`;
      }).join('');

      const rowClass = i % 2 === 0 ? 'row-even' : 'row-odd';

      return `<tr class="${rowClass}">
        <td class="col-rank">${i + 1}</td>
        <td class="col-name">
          <span class="hotel-name">${escHtml(h.hotelname)}</span>
        </td>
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
