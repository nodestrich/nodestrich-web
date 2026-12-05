(function () {
  'use strict';

  const SATS_PER_BTC = 100000000;
  const STORAGE_KEY = 'nodestrich.converter';
  const COMMON = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'CHF', 'JPY', 'BRL', 'MXN', 'ARS', 'NGN', 'INR', 'ZAR'];
  const DAY = 86400;
  const RANGES = { '1d': DAY, '1w': 7 * DAY, '1m': 30 * DAY, '1y': 365 * DAY, '5y': 5 * 365 * DAY, all: Infinity };
  const AGO = { '1m': [0, 1], '1y': [1, 0], '4y': [4, 0], '10y': [10, 0] };
  const W = 1000;
  const H = 240;
  const PAD_TOP = 14;
  const PAD_BOTTOM = 10;

  document.addEventListener('DOMContentLoaded', () => {
    const root = document.querySelector('[data-xconv]');
    if (root) setup(root);
    const slim = document.querySelector('[data-xconv-slim]');
    if (slim) setupSlim(slim);
  });

  // Homepage glance strip: price, sats per local unit, 24h change and sparkline. No inputs.
  function setupSlim(root) {
    const $ = (sel) => root.querySelector(sel);
    const el = {
      price: $('[data-xconv-slim-price]'),
      sats: $('[data-xconv-slim-sats]'),
      change: $('[data-xconv-slim-change]'),
      spark: $('[data-xconv-slim-spark]'),
    };
    let currency = readSaved().currency || 'USD';
    let live = null;
    let hourly = null;

    async function loadRates() {
      try {
        const res = await fetch('/api/btc-rates');
        if (!res.ok) return;
        const data = await res.json();
        if (!data.rates[currency]) currency = 'USD';
        live = data.rates[currency];
        render();
      } catch {}
    }

    async function loadHourly() {
      try {
        const res = await fetch(`/api/btc-history?currency=${encodeURIComponent(currency)}&span=hourly`);
        if (!res.ok) return;
        hourly = (await res.json()).hourly || null;
        render();
      } catch {}
    }

    function render() {
      if (!live) return;
      let unit = 1;
      while ((SATS_PER_BTC / live) * unit < 100 && unit < 1e9) unit *= 10;
      el.price.textContent = formatFiat(live, currency);
      el.sats.textContent = `${formatSats((SATS_PER_BTC / live) * unit)} / ${formatFiat(unit, currency, 0)}`;

      if (!hourly || hourly.length < 2) return;
      const now = Date.now() / 1000;
      const day = hourly.filter((p) => now - p[0] <= DAY + 1800);
      if (day.length < 2) return;
      const change = ((live - day[0][1]) / day[0][1]) * 100;
      el.change.textContent = formatPercent(change);
      el.change.className = change >= 0 ? 'is-up' : 'is-down';

      const values = [...day.map((p) => p[1]), live];
      const min = Math.min(...values);
      const max = Math.max(...values);
      const span = max - min || 1;
      el.spark.setAttribute('d', values.map((v, i) => {
        const x = (i / (values.length - 1)) * 84;
        const y = 23 - ((v - min) / span) * 20;
        return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(''));
      root.classList.toggle('is-down', change < 0);
    }

    loadRates();
    loadHourly();
    setInterval(() => { if (!document.hidden) loadRates(); }, 60000);
    setInterval(() => { if (!document.hidden) loadHourly(); }, 600000);
  }

  function setup(root) {
    const $ = (sel) => root.querySelector(sel);
    const el = {
      price: $('[data-xconv-price]'),
      travel: $('[data-xconv-travel]'),
      date: $('[data-xconv-date]'),
      fiat: $('[data-xconv-fiat]'),
      btc: $('[data-xconv-btc]'),
      currency: $('[data-xconv-currency]'),
      compare: $('[data-xconv-compare]'),
      chart: $('[data-xconv-chart]'),
      area: $('[data-xconv-area]'),
      line: $('[data-xconv-line]'),
      marker: $('[data-xconv-marker]'),
      axisY: $('[data-xconv-axis-y]'),
      axisX: $('[data-xconv-axis-x]'),
      hover: $('[data-xconv-hover]'),
      tip: $('[data-xconv-tip]'),
      empty: $('[data-xconv-chart-empty]'),
      chartLabel: $('[data-xconv-chart-label]'),
      currencyCode: $('[data-xconv-currency-code]'),
      hint: $('[data-xconv-hint]'),
      approx: $('[data-xconv-approx]'),
    };

    const saved = readSaved();
    const state = {
      rates: null,
      names: {},
      currency: saved.currency || 'USD',
      unit: saved.unit === 'BTC' ? 'BTC' : 'SAT',
      mode: 'live',
      date: null, // YYYY-MM-DD in travel mode
      range: '1y',
      scale: saved.scale === 'log' || saved.scale === 'linear' ? saved.scale : null, // null = auto
      history: {}, // currency -> { daily, hourly, approximate }
      sats: null,
      driver: 'fiat', // which field the user last typed in
      fiatAmount: null, // starts at a round local amount once rates load (see starterAmount)
      edited: false, // true once the user types an amount
      plot: null,
    };

    // The /tools widget has only the fields; the full page adds Time Travel and the chart.
    const full = Boolean(el.chart);
    if (full) el.date.max = isoDate(new Date());

    // Untouched converters show 1 unit of the local currency, or 10, 100, ... where 1 buys under 100 sats.
    function starterAmount() {
      const live = livePrice();
      let unit = 1;
      while (live && (SATS_PER_BTC / live) * unit < 100 && unit < 1e9) unit *= 10;
      return unit;
    }

    function applyStarterAmount() {
      if (state.edited || !livePrice()) return;
      state.driver = 'fiat';
      state.fiatAmount = starterAmount();
    }

    // ---------- Data ----------

    async function loadRates() {
      try {
        const res = await fetch('/api/btc-rates');
        if (!res.ok) throw new Error('rates');
        const data = await res.json();
        state.rates = data.rates;
        state.names = data.names || {};
        if (!state.rates[state.currency]) state.currency = 'USD';
        fillCurrencies();
        applyStarterAmount();
        render();
      } catch {
        el.price.textContent = 'Live price unavailable. Sats and BTC still convert.';
      }
    }

    async function loadHistory(currency) {
      if (state.history[currency]) return state.history[currency];
      const res = await fetch(`/api/btc-history?currency=${encodeURIComponent(currency)}`);
      if (!res.ok) throw new Error('history');
      const data = await res.json();
      state.history[currency] = data;
      return data;
    }

    function fillCurrencies() {
      const codes = Object.keys(state.rates);
      const label = (code) => `${code} · ${state.names[code] || code}`;
      const common = COMMON.filter((c) => state.rates[c]);
      const rest = codes.filter((c) => !common.includes(c)).sort();
      el.currency.innerHTML =
        `<optgroup label="Popular">${common.map((c) => `<option value="${c}">${escapeHtml(label(c))}</option>`).join('')}</optgroup>` +
        `<optgroup label="All currencies">${rest.map((c) => `<option value="${c}">${escapeHtml(label(c))}</option>`).join('')}</optgroup>`;
      el.currency.value = state.currency;
    }

    // ---------- Price helpers ----------

    function livePrice() {
      return state.rates ? state.rates[state.currency] : null;
    }

    function historicPrice() {
      const hist = state.history[state.currency];
      if (!hist || !state.date) return null;
      const target = Date.parse(`${state.date}T00:00:00Z`) / 1000;
      return nearest(hist.daily, target);
    }

    function activePrice() {
      if (state.mode === 'travel') {
        const point = historicPrice();
        return point ? point[1] : null;
      }
      return livePrice();
    }

    // ---------- Rendering ----------

    function render() {
      renderPriceLine();
      renderFields();
      if (full) {
        renderCompare();
        renderChart();
      }
    }

    function renderPriceLine() {
      el.currencyCode.textContent = state.currency;
      const live = livePrice();
      if (!live) return;
      const unit = starterAmount();
      const satsPerUnit = (SATS_PER_BTC / live) * unit;
      const unitLabel = formatFiat(unit, state.currency, 0);
      el.price.innerHTML =
        `1 BTC = <strong>${escapeHtml(formatFiat(live, state.currency))}</strong>` +
        ` <span class="xconv-dotsep">·</span> ${escapeHtml(formatSats(satsPerUnit))} sats per ${escapeHtml(unitLabel)}`;
    }

    function renderFields() {
      const price = activePrice();
      if (state.driver === 'fiat') {
        if (document.activeElement !== el.fiat) el.fiat.value = state.fiatAmount === null ? '' : formatPlain(state.fiatAmount, 2);
        if (price && state.fiatAmount !== null) {
          state.sats = Math.round((state.fiatAmount / price) * SATS_PER_BTC);
          el.btc.value = formatBtcField(state.sats);
        } else {
          el.btc.value = '';
        }
      } else {
        if (document.activeElement !== el.btc) el.btc.value = state.sats === null ? '' : formatBtcField(state.sats);
        el.fiat.value = price && state.sats !== null ? formatPlain((state.sats / SATS_PER_BTC) * price, 2) : '';
      }
      el.fiat.placeholder = price ? '0.00' : '—';
      el.btc.placeholder = state.unit === 'SAT' ? '100,000' : '0.001';
    }

    function renderCompare() {
      if (!full) return;
      const point = state.mode === 'travel' ? historicPrice() : null;
      const live = livePrice();
      if (!point || !live || !state.sats) {
        el.compare.hidden = true;
        return;
      }
      // When the fiat amount was typed (or is the starter amount), show it exactly rather than the sats round-trip.
      const thenValue = state.driver === 'fiat' && state.fiatAmount !== null
        ? state.fiatAmount
        : (state.sats / SATS_PER_BTC) * point[1];
      const nowValue = (state.sats / SATS_PER_BTC) * live;
      const change = ((live - point[1]) / point[1]) * 100;
      const up = change >= 0;
      const when = formatDate(point[0], { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
      const amount = state.unit === 'SAT' ? `${formatSats(state.sats)} sats` : `${formatBtc(state.sats)} BTC`;
      el.compare.hidden = false;
      el.compare.innerHTML = `
        <div class="xconv-compare-col">
          <span class="muted small">${escapeHtml(when)}</span>
          <strong>${escapeHtml(formatFiat(thenValue, state.currency))}</strong>
          <span class="muted small">1 BTC = ${escapeHtml(formatFiat(point[1], state.currency))}</span>
        </div>
        <div class="xconv-compare-change ${up ? 'is-up' : 'is-down'}">${up ? '▲' : '▼'} ${escapeHtml(formatPercent(change))}</div>
        <div class="xconv-compare-col">
          <span class="muted small">Today</span>
          <strong>${escapeHtml(formatFiat(nowValue, state.currency))}</strong>
          <span class="muted small">same ${escapeHtml(amount)}</span>
        </div>`;
    }

    async function renderChart() {
      const currency = state.currency;
      let hist;
      try {
        hist = await loadHistory(currency);
      } catch {
        el.empty.hidden = false;
        el.empty.textContent = 'Price history unavailable right now.';
        return;
      }
      if (currency !== state.currency) return;
      if (state.mode === 'travel') {
        // Travel prices come from this history, so refresh what depends on it.
        renderFields();
        renderCompare();
      }

      el.approx.hidden = !hist.approximate;
      const now = Date.now() / 1000;
      const span = RANGES[state.range];
      const source = span <= 7 * DAY ? hist.hourly : hist.daily;
      const points = source.filter((p) => now - p[0] <= span);
      const marker = state.mode === 'travel' ? historicPrice() : null;
      if (points.length < 2) {
        el.empty.hidden = false;
        el.empty.textContent = 'Not enough price history for this range.';
        el.line.setAttribute('d', '');
        el.area.setAttribute('d', '');
        return;
      }
      el.empty.hidden = true;

      // Auto picks log once the visible range spans more than a 50x move; a clicked choice overrides it.
      const autoLog = Math.max(...points.map((p) => p[1])) / Math.max(Math.min(...points.map((p) => p[1])), 1e-9) > 50;
      const logScale = state.scale ? state.scale === 'log' : autoLog;
      root.querySelectorAll('[data-xconv-scale]').forEach((b) => {
        const on = (b.dataset.xconvScale === 'log') === logScale;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      const ys = points.map((p) => (logScale ? Math.log10(p[1]) : p[1]));
      let min = Math.min(...ys);
      let max = Math.max(...ys);
      if (min === max) { min -= 1; max += 1; }
      const t0 = points[0][0];
      const t1 = points[points.length - 1][0];
      const x = (t) => ((t - t0) / (t1 - t0)) * W;
      const y = (v) => PAD_TOP + (1 - ((logScale ? Math.log10(v) : v) - min) / (max - min)) * (H - PAD_TOP - PAD_BOTTOM);

      const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
      el.line.setAttribute('d', d);
      el.area.setAttribute('d', `${d}L${W},${H}L0,${H}Z`);
      state.plot = { points, x, y, t0, t1 };

      // Y axis: low / mid / high labels
      const labelAt = (frac) => {
        const v = min + (max - min) * frac;
        return logScale ? 10 ** v : v;
      };
      el.axisY.innerHTML = [1, 0.5, 0].map((f) => {
        const top = PAD_TOP + (1 - f) * (H - PAD_TOP - PAD_BOTTOM);
        return `<span style="top:${(top / H) * 100}%">${escapeHtml(formatFiatShort(labelAt(f), state.currency))}</span>`;
      }).join('');

      // X axis: start / middle / end dates
      const shortSpan = t1 - t0 <= 2 * DAY;
      const fmt = shortSpan
        ? { hour: 'numeric', minute: '2-digit' }
        : t1 - t0 <= 400 * DAY ? { month: 'short', day: 'numeric', timeZone: 'UTC' } : { month: 'short', year: 'numeric', timeZone: 'UTC' };
      el.axisX.innerHTML = [t0, (t0 + t1) / 2, t1].map((t) => `<span>${escapeHtml(formatDate(t, fmt))}</span>`).join('');

      const change = ((points[points.length - 1][1] - points[0][1]) / points[0][1]) * 100;
      el.chartLabel.innerHTML = `BTC / ${escapeHtml(state.currency)} <span class="${change >= 0 ? 'is-up' : 'is-down'}">${escapeHtml(formatPercent(change))}</span>`;

      if (marker && marker[0] >= t0) {
        const mx = x(marker[0]);
        el.marker.setAttribute('x1', mx);
        el.marker.setAttribute('x2', mx);
        el.marker.removeAttribute('hidden');
      } else {
        el.marker.setAttribute('hidden', '');
      }
    }

    // ---------- Chart interaction ----------

    function pointAtEvent(event) {
      if (!state.plot) return null;
      const rect = el.chart.getBoundingClientRect();
      const frac = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      const t = state.plot.t0 + frac * (state.plot.t1 - state.plot.t0);
      return nearest(state.plot.points, t);
    }

    if (full) el.chart.addEventListener('pointermove', (event) => {
      const p = pointAtEvent(event);
      if (!p) return;
      const { x, y } = state.plot;
      el.hover.hidden = false;
      el.hover.style.left = `${(x(p[0]) / W) * 100}%`;
      el.hover.style.setProperty('--dot-top', `${(y(p[1]) / H) * 100}%`);
      el.hover.classList.toggle('is-flipped', x(p[0]) / W > 0.7);
      const span = state.plot.t1 - state.plot.t0;
      const fmt = span <= 8 * DAY
        ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }
        : { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' };
      el.tip.innerHTML = `<strong>${escapeHtml(formatFiat(p[1], state.currency))}</strong><span>${escapeHtml(formatDate(p[0], fmt))}</span>`;
    });
    if (full) {
      el.chart.addEventListener('pointerleave', () => { el.hover.hidden = true; });
      el.chart.addEventListener('click', (event) => {
        const p = pointAtEvent(event);
        if (!p) return;
        setDate(new Date(p[0] * 1000).toISOString().slice(0, 10));
      });
    }

    // ---------- Inputs ----------

    el.fiat.addEventListener('input', () => {
      const value = parseNumber(el.fiat.value);
      state.driver = 'fiat';
      state.edited = true;
      state.fiatAmount = value;
      if (value === null) state.sats = null;
      renderFields();
      renderCompare();
    });

    el.btc.addEventListener('input', () => {
      const value = parseNumber(el.btc.value);
      state.driver = 'btc';
      state.edited = true;
      state.sats = value === null ? null : Math.round(state.unit === 'SAT' ? value : value * SATS_PER_BTC);
      renderFields();
      renderCompare();
    });

    [el.fiat, el.btc].forEach((input) => {
      input.addEventListener('blur', renderFields);
      input.addEventListener('focus', () => input.select());
    });

    el.currency.addEventListener('change', () => {
      state.currency = el.currency.value;
      save();
      applyStarterAmount();
      render();
    });

    root.querySelectorAll('[data-xconv-unit]').forEach((button) => {
      button.addEventListener('click', () => {
        state.unit = button.dataset.xconvUnit;
        root.querySelectorAll('[data-xconv-unit]').forEach((b) => {
          const on = b === button;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-checked', String(on));
        });
        if (state.driver === 'fiat') state.driver = 'btc';
        save();
        el.btc.value = state.sats === null ? '' : formatBtcField(state.sats);
        renderFields();
        renderCompare();
      });
      const on = button.dataset.xconvUnit === state.unit;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-checked', String(on));
    });

    root.querySelectorAll('[data-xconv-mode]').forEach((button) => {
      button.addEventListener('click', () => setMode(button.dataset.xconvMode));
    });

    root.querySelectorAll('[data-xconv-scale]').forEach((button) => {
      button.addEventListener('click', () => {
        state.scale = button.dataset.xconvScale;
        save();
        renderChart();
      });
    });

    root.querySelectorAll('[data-xconv-range]').forEach((button) => {
      button.addEventListener('click', () => {
        state.range = button.dataset.xconvRange;
        setTabs('[data-xconv-range]', state.range, 'xconvRange');
        renderChart();
      });
    });

    root.querySelectorAll('[data-xconv-ago]').forEach((button) => {
      button.addEventListener('click', () => {
        const [years, months] = AGO[button.dataset.xconvAgo];
        const d = new Date();
        d.setFullYear(d.getFullYear() - years, d.getMonth() - months);
        setDate(isoDate(d));
      });
    });

    if (full) {
      el.date.addEventListener('change', () => {
        if (el.date.value) setDate(el.date.value);
      });
    }

    root.querySelectorAll('[data-xconv-copy]').forEach((button) => {
      button.addEventListener('click', async () => {
        const input = button.dataset.xconvCopy === 'fiat' ? el.fiat : el.btc;
        if (!input.value) return;
        try {
          await navigator.clipboard.writeText(input.value.replace(/,/g, ''));
          button.classList.add('is-done');
          button.title = 'Copied';
          setTimeout(() => { button.classList.remove('is-done'); button.title = 'Copy'; }, 1400);
        } catch {}
      });
    });

    function setMode(mode) {
      state.mode = mode;
      setTabs('[data-xconv-mode]', mode, 'xconvMode');
      el.travel.hidden = mode !== 'travel';
      el.hint.hidden = false;
      if (mode === 'travel' && !state.date) {
        const d = new Date();
        d.setFullYear(d.getFullYear() - 1);
        state.date = isoDate(d);
        el.date.value = state.date;
      }
      if (mode === 'travel') coverDate();
      loadHistory(state.currency).then(render, render);
    }

    function setDate(iso) {
      const min = el.date.min;
      const max = el.date.max;
      state.date = iso < min ? min : iso > max ? max : iso;
      el.date.value = state.date;
      coverDate();
      if (state.mode !== 'travel') setMode('travel');
      else render();
    }

    // Widen the chart range so the travel date is on screen (never narrows it).
    function coverDate() {
      const age = Date.now() / 1000 - Date.parse(`${state.date}T00:00:00Z`) / 1000;
      if (age < RANGES[state.range] * 0.97) return;
      state.range = Object.keys(RANGES).find((key) => age < RANGES[key] * 0.97) || 'all';
      setTabs('[data-xconv-range]', state.range, 'xconvRange');
    }

    function setTabs(selector, value, key) {
      root.querySelectorAll(selector).forEach((b) => {
        const on = b.dataset[key] === value;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', String(on));
      });
    }

    function formatBtcField(sats) {
      return state.unit === 'SAT' ? formatSats(sats) : formatBtc(sats);
    }

    function save() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ currency: state.currency, unit: state.unit, scale: state.scale })); } catch {}
    }

    // ---------- Boot ----------
    renderFields();
    loadRates();
    if (full) renderChart();
    setInterval(() => {
      if (!document.hidden) loadRates();
    }, 60000);
  }

  // ---------- Pure helpers ----------

  function readSaved() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch { return {}; }
  }

  function nearest(points, t) {
    if (!points.length) return null;
    let lo = 0;
    let hi = points.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (points[mid][0] <= t) lo = mid; else hi = mid;
    }
    return Math.abs(points[lo][0] - t) <= Math.abs(points[hi][0] - t) ? points[lo] : points[hi];
  }

  function parseNumber(raw) {
    const cleaned = String(raw).replace(/[^0-9.]/g, '');
    if (!cleaned || cleaned === '.') return null;
    const value = Number(cleaned);
    return Number.isFinite(value) ? value : null;
  }

  function isoDate(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function formatDate(seconds, options) {
    return new Date(seconds * 1000).toLocaleString('en-US', options);
  }

  function formatFiat(value, currency, digits) {
    const decimals = digits ?? (value >= 1000 ? 0 : value >= 0.995 ? 2 : 4);
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency', currency, minimumFractionDigits: decimals, maximumFractionDigits: decimals,
      }).format(value);
    } catch {
      return `${value.toFixed(decimals)} ${currency}`;
    }
  }

  function formatFiatShort(value, currency) {
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency', currency, notation: 'compact', maximumFractionDigits: value < 1 ? 3 : 1,
      }).format(value);
    } catch {
      return `${Math.round(value)} ${currency}`;
    }
  }

  function formatPlain(value, decimals) {
    return value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }

  function formatSats(sats) {
    return Math.round(sats).toLocaleString('en-US');
  }

  function formatBtc(sats) {
    return (sats / SATS_PER_BTC).toFixed(8).replace(/\.?0+$/, '') || '0';
  }

  function formatPercent(change) {
    const abs = Math.abs(change);
    const digits = abs >= 100 ? 0 : 1;
    return `${change >= 0 ? '+' : '−'}${abs.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
})();
