/* ── Hotel Rankings · app.js ── */

(function () {
  'use strict';

  const CATEGORIES = [
    { key: 'ambiente',   label: 'Ambiente'    },
    { key: 'room',       label: 'Room'        },
    { key: 'dining',     label: 'Dining'      },
    { key: 'service',    label: 'Service'     },
    { key: 'spa_fitness',label: 'Spa / Fitness'},
    { key: 'quietness',  label: 'Quietness'   },
    { key: 'it_factor',  label: 'It-Factor'   },
  ];
  const MAX_SCORE = 70; // 7 categories × 10

  // ── State ──────────────────────────────────────────────────────────
  let allHotels = [];

  // ── Fetch ──────────────────────────────────────────────────────────
  async function loadHotels() {
    try {
      const res = await fetch(window.API_URL);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      // Filter out empty rows (no hotelname)
      allHotels = data.filter(h => h.hotelname && h.hotelname.trim() !== '');
    } catch (e) {
      document.getElementById('loading').textContent = 'Daten konnten nicht geladen werden.';
      console.error('Hotels fetch error:', e);
      return;
    }

    updateStats(allHotels);
    renderCards(allHotels);
  }

  // ── Stats ──────────────────────────────────────────────────────────
  function updateStats(hotels) {
    document.getElementById('stat-count').textContent = hotels.length;

    const scores = hotels.map(h => parseFloat(h.final_score)).filter(v => !isNaN(v));
    const avg = scores.length
      ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)
      : '–';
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

  // ── Score → stars (out of 70) ──────────────────────────────────────
  function toStars(score) {
    const n = parseFloat(score);
    if (isNaN(n)) return '';
    const pct = n / MAX_SCORE;
    const filled = Math.round(pct * 5);
    return '★'.repeat(Math.max(0, filled)) + '☆'.repeat(Math.max(0, 5 - filled));
  }

  // ── Score color class ──────────────────────────────────────────────
  function scoreColorClass(score) {
    const s = parseFloat(score);
    if (s >= 55) return 'text-emerald-700';
    if (s >= 45) return 'text-emerald-500';
    if (s >= 35) return 'text-amber-500';
    return 'text-red-500';
  }

  // ── Mini progress bar for category ────────────────────────────────
  function categoryBar(val) {
    const v = parseFloat(val);
    const pct = isNaN(v) ? 0 : Math.min(100, (v / 10) * 100);
    const color = v >= 8 ? '#2d6a4f' : v >= 6 ? '#52b788' : v >= 4 ? '#c9a84c' : '#c0392b';
    return `
      <div class="bar-track">
        <div class="bar-fill" style="width:${pct}%;background:${color}"></div>
      </div>`;
  }

  // ── Cards ──────────────────────────────────────────────────────────
  function renderCards(hotels) {
    const grid    = document.getElementById('hotel-grid');
    const loading = document.getElementById('loading');
    const empty   = document.getElementById('empty-state');

    loading.style.display = 'none';

    if (!hotels.length) {
      grid.style.display = 'none';
      empty.classList.add('visible');
      return;
    }

    empty.classList.remove('visible');
    grid.style.display = 'grid';

    const sorted = [...hotels].sort((a, b) => parseFloat(b.final_score) - parseFloat(a.final_score));

    grid.innerHTML = sorted.map((h, i) => {
      const score    = parseFloat(h.final_score);
      const scoreStr = isNaN(score) ? '–' : score.toFixed(1);
      const stars    = toStars(score);
      const colorCls = scoreColorClass(score);

      const categoryRows = CATEGORIES.map(cat => {
        const val = h[cat.key];
        const num = parseFloat(val);
        const display = isNaN(num) ? '–' : num % 1 === 0 ? num.toFixed(0) : num.toFixed(1);
        return `
          <div class="cat-row">
            <span class="cat-label">${cat.label}</span>
            ${categoryBar(val)}
            <span class="cat-value">${display}</span>
          </div>`;
      }).join('');

      return `
        <article class="hotel-card bg-white" style="animation-delay:${i * 30}ms">
          <div class="p-6">
            <!-- Header -->
            <div class="flex items-start justify-between gap-4 mb-4">
              <div class="min-w-0">
                <h2 class="font-semibold text-gray-900 text-base leading-snug">${escHtml(h.hotelname)}</h2>
                <p class="text-sm text-gray-400 mt-0.5">${escHtml([h.ort, h.land].filter(Boolean).join(', ') || '–')}</p>
              </div>
              <div class="text-right flex-shrink-0">
                <span class="score-badge ${colorCls}">${scoreStr}</span>
                <p class="text-xs text-gray-400 mt-0.5">/ ${MAX_SCORE}</p>
              </div>
            </div>

            <!-- Stars -->
            <p class="stars text-sm mb-5">${stars}</p>

            <!-- Category breakdown -->
            <div class="category-grid">
              ${categoryRows}
            </div>
          </div>
        </article>`;
    }).join('');
  }

  // ── Filter wiring ──────────────────────────────────────────────────
  document.querySelectorAll('.filter-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filtered = applyFilter(btn.dataset.filter);
      renderCards(filtered);
    });
  });

  // ── Helpers ────────────────────────────────────────────────────────
  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ── Init ───────────────────────────────────────────────────────────
  loadHotels();
})();
