(function () {
  'use strict';

  const MEMPOOL_API = 'https://mempool.space/api';
  const MEMPOOL_WS = 'wss://mempool.space/api/v1/ws';
  const BLOCKSTREAM_FEES_URL = 'https://blockstream.info/api/fee-estimates';
  const BLOCK_CAPACITY_VBS = 1000000 / 600; // ~1,666.67 vB/s
  const MAX_PROJECTED = 8; // mempool.space returns up to 8 projected blocks
  const MAX_CONFIRMED = 15; // /v1/blocks returns the latest 15
  // Matches the CSS breakpoint where the projected and confirmed strips stack vertically.
  const STACKED_QUERY = window.matchMedia('(max-width: 960px)');

  const FEE_LEVELS = [
    0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30, 40, 50, 60, 70, 80, 90, 100,
    125, 150, 175, 200, 250, 300, 350, 400, 500, 600, 700, 800, 900, 1000,
    1200, 1400, 1600, 1800, 2000,
  ];

  // Piecewise breakpoints matching the 5 SVG arc segments (each 20% of the semicircle)
  const FEE_ZONES = [
    { key: 'ultra', label: 'Ultra Low', min: 0, max: 2, color: '#16c784', hint: 'Ideal window for UTXO consolidation & channel opens.' },
    { key: 'low', label: 'Low', min: 2, max: 8, color: '#93d900', hint: 'Cheap on-chain confirmations with light block competition.' },
    { key: 'moderate', label: 'Moderate', min: 8, max: 20, color: '#f3d42f', hint: 'Normal block demand; standard fee targets clear reliably.' },
    { key: 'elevated', label: 'Elevated', min: 20, max: 50, color: '#ea8c00', hint: 'Busy mempool; batch outputs or wait for a quieter window.' },
    { key: 'congested', label: 'Congested', min: 50, max: Infinity, color: '#ea3943', hint: 'Fee spike underway; prefer Lightning or non-urgent queues.' },
  ];

  const DEPTH_BANDS = [
    { key: 'b0', label: '< 1 sat/vB', min: 0, max: 1, color: '#3b82f6' },
    { key: 'b1', label: '1–2 sat/vB', min: 1, max: 2, color: '#06b6d4' },
    { key: 'b2', label: '2–5 sat/vB', min: 2, max: 5, color: '#16c784' },
    { key: 'b3', label: '5–10 sat/vB', min: 5, max: 10, color: '#93d900' },
    { key: 'b4', label: '10–20 sat/vB', min: 10, max: 20, color: '#f3d42f' },
    { key: 'b5', label: '20–50 sat/vB', min: 20, max: 50, color: '#ea8c00' },
    { key: 'b6', label: '50+ sat/vB', min: 50, max: Infinity, color: '#ea3943' },
  ];

  const FEE_SERIES_DEFS = [
    { key: 'nextMed', label: 'Next-Block Fee (sat/vB)', color: '#f3d42f', gradient: true, axis: 'left', kind: 'line', width: 2.5 },
    { key: 'halfHour', label: 'Medium ~30m (sat/vB)', color: '#a78bfa', axis: 'left', kind: 'line', width: 1.5, dash: [5, 4] },
    { key: 'backlogVmb', label: 'Mempool Backlog (vMB)', color: '#38bdf8', axis: 'right', kind: 'line', width: 1.7 },
    { key: 'vbytesPerSec', label: 'Tx Inflow Volume (vB/s)', color: 'rgba(148, 163, 184, 0.55)', axis: 'vol', kind: 'bar' },
  ];

  const BLOCK_SERIES_DEFS = [
    { key: 'p90', label: '90th Percentile', color: '#ea3943', axis: 'left', kind: 'line', width: 1.5, dash: [4, 4] },
    { key: 'p75', label: '75th Percentile', color: '#ea8c00', axis: 'left', kind: 'line', width: 1.7 },
    { key: 'p50', label: 'Block Median (P50)', color: '#f3d42f', gradient: true, axis: 'left', kind: 'line', width: 2.4 },
    { key: 'p25', label: '25th Percentile', color: '#38bdf8', axis: 'left', kind: 'line', width: 1.6 },
    { key: 'p10', label: '10th Percentile', color: '#16c784', axis: 'left', kind: 'line', width: 1.4, dash: [3, 3] },
  ];

  const PERIOD_CONFIG = {
    '2h': { statsEndpoint: '2h', blocksEndpoint: '24h', windowSec: 2 * 3600, label: 'Past 2 Hours' },
    '24h': { statsEndpoint: '24h', blocksEndpoint: '24h', windowSec: 24 * 3600, label: 'Past 24 Hours' },
    '3d': { statsEndpoint: '1w', blocksEndpoint: '3d', windowSec: 3 * 86400, label: 'Past 3 Days' },
    '1w': { statsEndpoint: '1w', blocksEndpoint: '1w', windowSec: 7 * 86400, label: 'Past 7 Days' },
    '1m': { statsEndpoint: '1m', blocksEndpoint: '1m', windowSec: 30 * 86400, label: 'Past 30 Days' },
    '3m': { statsEndpoint: '3m', blocksEndpoint: '3m', windowSec: 90 * 86400, label: 'Past 3 Months' },
    '1y': { statsEndpoint: '1y', blocksEndpoint: '1y', windowSec: 365 * 86400, label: 'Past Year' },
  };

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-mempool-visualizer]').forEach((root) => {
      initMempoolVisualizer(root);
    });
    document.querySelectorAll('[data-mempool-compact]').forEach((root) => {
      initMempoolMini(root, false);
    });
    document.querySelectorAll('[data-mempool-slim]').forEach((root) => {
      initMempoolMini(root, true);
    });
  });

  function initMempoolVisualizer(root) {
    const state = {
      period: '24h',
      mode: 'fees', // 'fees' | 'depth' | 'blocks'
      scale: 'linear', // 'linear' | 'log'
      vbytes: 141,
      btcPriceUsd: null,
      fees: null,
      mempool: null,
      mempoolBlocks: [],
      confirmedBlocks: [],
      difficulty: null,
      blockstreamFees: null,
      inflowVbs: null,
      lastUpdated: null,
      wsConnected: false,
      ws: null,
      wsRetryMs: 2000,
      historyCache: {},
      hiddenSeries: new Set(),
      hoverIndex: null,
      selectedBlock: null,
      lastTipHeight: null,
      justMinedHeight: null,
      blockAdvanceTimer: null,
      tipFlashTimer: null,
      chartPoints: [],
      chartMeta: null,
    };

    const el = {
      statusPill: root.querySelector('[data-mp-status]'),
      statusText: root.querySelector('[data-mp-status-text]'),
      updated: root.querySelector('[data-mp-updated]'),
      refreshBtn: root.querySelector('[data-mp-refresh]'),
      error: root.querySelector('[data-mp-error]'),
      gaugeZone: root.querySelector('[data-mp-gauge-zone]'),
      gaugeDot: root.querySelector('[data-mp-gauge-dot]'),
      gaugeVal: root.querySelector('[data-mp-gauge-val]'),
      gaugeHint: root.querySelector('[data-mp-gauge-hint]'),
      hist2h: root.querySelector('[data-mp-hist-2h]'),
      hist24h: root.querySelector('[data-mp-hist-24h]'),
      hist1w: root.querySelector('[data-mp-hist-1w]'),
      hist1m: root.querySelector('[data-mp-hist-1m]'),
      yrHigh: root.querySelector('[data-mp-yr-high]'),
      yrHighDate: root.querySelector('[data-mp-yr-high-date]'),
      yrLow: root.querySelector('[data-mp-yr-low]'),
      yrLowDate: root.querySelector('[data-mp-yr-low-date]'),
      chartSubtitle: root.querySelector('[data-mp-chart-subtitle]'),
      txCount: root.querySelector('[data-mp-tx-count]'),
      backlog: root.querySelector('[data-mp-backlog]'),
      inflow: root.querySelector('[data-mp-inflow]'),
      flowState: root.querySelector('[data-mp-flow-state]'),
      daChange: root.querySelector('[data-mp-da-change]'),
      daMeta: root.querySelector('[data-mp-da-meta]'),
      btcPrice: root.querySelector('[data-mp-btc-price]'),
      tipHeight: root.querySelector('[data-mp-tip-height]'),
      customVb: root.querySelector('[data-mp-custom-vb]'),
      feeFastest: root.querySelector('[data-mp-fee-fastest]'),
      feeHalfHour: root.querySelector('[data-mp-fee-halfhour]'),
      feeHour: root.querySelector('[data-mp-fee-hour]'),
      feeEconomy: root.querySelector('[data-mp-fee-economy]'),
      feeMin: root.querySelector('[data-mp-fee-min]'),
      costFastest: root.querySelector('[data-mp-cost-fastest]'),
      costHalfHour: root.querySelector('[data-mp-cost-halfhour]'),
      costHour: root.querySelector('[data-mp-cost-hour]'),
      costEconomy: root.querySelector('[data-mp-cost-economy]'),
      sumLatest: root.querySelector('[data-mp-sum-latest]'),
      sumAvg: root.querySelector('[data-mp-sum-avg]'),
      sumMinMax: root.querySelector('[data-mp-sum-minmax]'),
      sumDelta: root.querySelector('[data-mp-sum-delta]'),
      chartWrap: root.querySelector('[data-mp-chart-wrap]'),
      canvas: root.querySelector('[data-mp-canvas]'),
      chartLoading: root.querySelector('[data-mp-chart-loading]'),
      tooltip: root.querySelector('[data-mp-tooltip]'),
      legend: root.querySelector('[data-mp-legend]'),
      projectedBlocks: root.querySelector('[data-mp-projected-blocks]'),
      confirmedBlocks: root.querySelector('[data-mp-confirmed-blocks]'),
      tipDivider: root.querySelector('[data-mp-tip-divider]'),
      tipBadge: root.querySelector('[data-mp-tip-badge]'),
      blockInspector: root.querySelector('[data-mp-block-inspector]'),
      compare: root.querySelector('[data-mp-compare]'),
      feedNote: root.querySelector('[data-mp-feed-note]'),
    };

    // Controls: Tx vBytes presets
    const presetButtons = Array.from(root.querySelectorAll('[data-mp-vbytes]'));
    presetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const vb = parseInt(btn.getAttribute('data-mp-vbytes') || '141', 10);
        if (!Number.isFinite(vb) || vb < 50) return;
        state.vbytes = vb;
        if (el.customVb) el.customVb.value = String(vb);
        presetButtons.forEach((b) => b.classList.toggle('is-active', b === btn));
        renderFeeCards();
      });
    });

    if (el.customVb) {
      el.customVb.addEventListener('input', () => {
        const vb = parseInt(el.customVb.value, 10);
        if (!Number.isFinite(vb) || vb < 50) return;
        state.vbytes = Math.min(vb, 100000);
        presetButtons.forEach((b) => {
          const bVal = parseInt(b.getAttribute('data-mp-vbytes') || '0', 10);
          b.classList.toggle('is-active', bVal === state.vbytes);
        });
        renderFeeCards();
      });
    }

    // Fee card click -> copy rate & sync channel calculator
    root.querySelectorAll('[data-mp-fee-card]').forEach((card) => {
      card.addEventListener('click', () => {
        if (!state.fees) return;
        const kind = card.getAttribute('data-mp-fee-card');
        const map = {
          fastest: state.fees.fastestFee,
          halfHour: state.fees.halfHourFee,
          hour: state.fees.hourFee,
          economy: state.fees.economyFee,
        };
        const rate = map[kind];
        if (!Number.isFinite(rate)) return;

        const rounded = Math.max(1, Math.round(rate));
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(formatRate(rate)).catch(() => {});
        }

        const calcInput = document.querySelector('[data-fee-rate]');
        let msg = `Copied ${formatRate(rate)} sat/vB`;
        if (calcInput) {
          calcInput.value = String(rounded);
          calcInput.dispatchEvent(new Event('input', { bubbles: true }));
          msg += ' · Applied to Channel Calculator';
        }
        flashFeedNote(msg);
      });
    });

    // Period tabs
    const periodBtns = Array.from(root.querySelectorAll('[data-mp-period]'));
    periodBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextPeriod = btn.getAttribute('data-mp-period');
        if (!nextPeriod || nextPeriod === state.period) return;
        state.period = nextPeriod;
        state.hoverIndex = null;
        periodBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        loadHistory(nextPeriod);
      });
    });

    // Mode tabs
    const modeBtns = Array.from(root.querySelectorAll('[data-mp-mode]'));
    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-mp-mode');
        if (!nextMode || nextMode === state.mode) return;
        state.mode = nextMode;
        state.hoverIndex = null;
        state.hiddenSeries.clear();
        modeBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        updateChartSubtitle();
        updateScaleAvailability();
        renderChartAndLegend();
      });
    });

    // Scale toggle
    const scaleBtns = Array.from(root.querySelectorAll('[data-mp-scale]'));
    scaleBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextScale = btn.getAttribute('data-mp-scale');
        if (!nextScale || nextScale === state.scale || btn.disabled) return;
        state.scale = nextScale;
        scaleBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        drawChart();
      });
    });

    if (el.refreshBtn) {
      el.refreshBtn.addEventListener('click', () => {
        loadLive(true);
        loadHistory(state.period, true);
      });
    }

    // Mouse drag-to-scroll on the block strips (touch already scrolls natively)
    [el.projectedBlocks, el.confirmedBlocks].forEach((strip) => {
      if (!strip) return;
      let drag = null;
      let suppressClick = false;
      strip.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        drag = { x: e.clientX, left: strip.scrollLeft, moved: false, id: e.pointerId };
      });
      strip.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x;
        if (!drag.moved && Math.abs(dx) < 5) return;
        if (!drag.moved) {
          drag.moved = true;
          strip.setPointerCapture(drag.id);
          strip.classList.add('is-dragging');
        }
        strip.scrollLeft = drag.left - dx;
      });
      const end = () => {
        if (!drag) return;
        if (drag.moved) {
          suppressClick = true;
          strip.classList.remove('is-dragging');
          setTimeout(() => { suppressClick = false; }, 0);
        }
        drag = null;
      };
      strip.addEventListener('pointerup', end);
      strip.addEventListener('pointercancel', end);
      // A drag that ends over a block shouldn't also select it
      strip.addEventListener('click', (e) => {
        if (suppressClick) {
          e.preventDefault();
          e.stopPropagation();
          suppressClick = false;
        }
      }, true);
      strip.addEventListener('dragstart', (e) => e.preventDefault());
    });

    // Canvas hover & touch interactions
    if (el.canvas) {
      const handlePointer = (clientX, clientY) => {
        if (!state.chartMeta || !state.chartPoints.length) return;
        const rect = el.canvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const { padLeft, plotW } = state.chartMeta;
        if (x < padLeft - 8 || x > padLeft + plotW + 8) {
          hideTooltip();
          return;
        }
        const ratio = Math.max(0, Math.min(1, (x - padLeft) / Math.max(1, plotW)));
        const idx = Math.round(ratio * (state.chartPoints.length - 1));
        if (idx !== state.hoverIndex) {
          state.hoverIndex = idx;
          drawChart();
        }
        renderTooltip(idx, clientX - rect.left, clientY - rect.top, rect.width);
      };

      el.canvas.addEventListener('mousemove', (e) => handlePointer(e.clientX, e.clientY));
      el.canvas.addEventListener('mouseleave', hideTooltip);
      el.canvas.addEventListener('touchstart', (e) => {
        if (e.touches[0]) handlePointer(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      el.canvas.addEventListener('touchmove', (e) => {
        if (e.touches[0]) handlePointer(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      el.canvas.addEventListener('touchend', hideTooltip);

      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => drawChart());
        ro.observe(el.chartWrap);
      } else {
        window.addEventListener('resize', drawChart);
      }

      document.addEventListener('nodestrich:themechange', () => drawChart());

      // Re-order the projected strip when the layout switches between side-by-side and stacked.
      STACKED_QUERY.addEventListener('change', () => {
        if (el.projectedBlocks) el.projectedBlocks.innerHTML = '';
        renderBlocks();
      });
    }

    function hideTooltip() {
      if (state.hoverIndex !== null) {
        state.hoverIndex = null;
        drawChart();
      }
      if (el.tooltip) el.tooltip.hidden = true;
    }

    function updateChartSubtitle() {
      if (!el.chartSubtitle) return;
      if (state.mode === 'fees') {
        el.chartSubtitle.textContent = 'Fee rate (left axis, color-graded by pressure) with mempool backlog (right axis) and tx inflow volume';
      } else if (state.mode === 'depth') {
        el.chartSubtitle.textContent = 'Stacked unconfirmed mempool backlog (vMB) grouped by fee-rate tier over time';
      } else {
        el.chartSubtitle.textContent = 'Confirmed mined block fee percentiles (P10 to P90) across the selected window';
      }
    }

    function updateScaleAvailability() {
      const isDepth = state.mode === 'depth';
      scaleBtns.forEach((b) => {
        const isLog = b.getAttribute('data-mp-scale') === 'log';
        if (isLog) {
          b.disabled = isDepth;
          if (isDepth && state.scale === 'log') state.scale = 'linear';
        }
        b.classList.toggle('is-active', b.getAttribute('data-mp-scale') === state.scale);
      });
    }

    function flashFeedNote(text) {
      if (!el.feedNote) return;
      el.feedNote.textContent = text;
      clearTimeout(flashFeedNote._t);
      flashFeedNote._t = setTimeout(() => {
        if (el.feedNote) el.feedNote.textContent = 'Click any fee tier card to copy rate';
      }, 3000);
    }

    function setStatus(mode, label) {
      if (!el.statusPill || !el.statusText) return;
      el.statusPill.classList.remove('is-live', 'is-polling', 'is-offline');
      el.statusPill.classList.add(mode);
      el.statusText.textContent = label;
    }

    function setError(message) {
      if (!el.error) return;
      if (!message) {
        el.error.hidden = true;
        el.error.textContent = '';
      } else {
        el.error.hidden = false;
        el.error.textContent = message;
      }
    }

    function updateClockLabel() {
      if (el.updated && state.lastUpdated) {
        const diffSec = Math.max(0, Math.round((Date.now() - state.lastUpdated) / 1000));
        if (diffSec < 5) el.updated.textContent = 'Updated just now';
        else if (diffSec < 60) el.updated.textContent = `Updated ${diffSec}s ago`;
        else el.updated.textContent = `Updated ${Math.floor(diffSec / 60)}m ago`;
      }
      root.querySelectorAll('[data-mp-block-ts]').forEach((node) => {
        const ts = Number(node.getAttribute('data-mp-block-ts'));
        if (ts > 0) node.textContent = formatRelativeTime(ts);
      });
    }

    // ---- Data Fetchers ----
    async function fetchJson(url, timeoutMs = 9000) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } finally {
        clearTimeout(timer);
      }
    }

    async function loadLive(manual = false) {
      if (manual && el.refreshBtn) el.refreshBtn.disabled = true;
      try {
        const [fees, mBlocks, mempool, blocks, da, prices, bsFees] = await Promise.all([
          fetchJson(`${MEMPOOL_API}/v1/fees/precise`).catch(() => fetchJson(`${MEMPOOL_API}/v1/fees/recommended`)).catch(() => null),
          fetchJson(`${MEMPOOL_API}/v1/fees/mempool-blocks`).catch(() => null),
          fetchJson(`${MEMPOOL_API}/mempool`).catch(() => null),
          fetchJson(`${MEMPOOL_API}/v1/blocks`).catch(() => null),
          fetchJson(`${MEMPOOL_API}/v1/difficulty-adjustment`).catch(() => null),
          fetchJson(`${MEMPOOL_API}/v1/prices`).catch(() => null),
          fetchJson(BLOCKSTREAM_FEES_URL, 6000).catch(() => null),
        ]);

        if (!fees && !mempool) {
          const proxy = await fetchJson('/api/mempool?type=live');
          applyLivePayload(proxy);
        } else {
          applyLivePayload({
            fees,
            mempoolBlocks: Array.isArray(mBlocks) ? mBlocks.slice(0, MAX_PROJECTED) : [],
            mempool,
            blocks: Array.isArray(blocks) ? blocks.slice(0, MAX_CONFIRMED).map(normalizeBlock) : [],
            difficulty: da,
            prices,
            blockstreamFees: bsFees,
          });
        }
        setError('');
        if (!state.wsConnected) setStatus('is-polling', 'Live · Polling');
      } catch {
        try {
          const proxy = await fetchJson('/api/mempool?type=live');
          applyLivePayload(proxy);
          setError('');
          if (!state.wsConnected) setStatus('is-polling', 'Cached Proxy');
        } catch {
          setError('Unable to reach Mempool.space or local proxy. Click Refresh to retry.');
          setStatus('is-offline', 'Offline');
        }
      } finally {
        if (manual && el.refreshBtn) el.refreshBtn.disabled = false;
      }
    }

    function normalizeBlock(b) {
      if (!b || typeof b !== 'object') return null;
      const extras = b.extras || {};
      const pool = extras.pool || {};
      return {
        id: b.id || '',
        height: Number(b.height) || 0,
        timestamp: Number(b.timestamp) || 0,
        tx_count: Number(b.tx_count) || 0,
        size: Number(b.size) || 0,
        weight: Number(b.weight) || 0,
        medianFee: typeof b.medianFee === 'number' ? b.medianFee : (typeof extras.medianFee === 'number' ? extras.medianFee : null),
        totalFees: typeof b.totalFees === 'number' ? b.totalFees : (typeof extras.totalFees === 'number' ? extras.totalFees : null),
        feeRange: Array.isArray(b.feeRange) ? b.feeRange : (Array.isArray(extras.feeRange) ? extras.feeRange : []),
        pool: typeof b.pool === 'string' ? b.pool : (pool.name || 'Unknown'),
      };
    }

    function triggerBlockAdvance(newHeight, delta) {
      state.justMinedHeight = newHeight;

      if (state.selectedBlock && state.selectedBlock.kind === 'confirmed') {
        const shiftedIdx = state.selectedBlock.idx + Math.max(1, delta);
        state.selectedBlock = shiftedIdx < 4 ? { kind: 'confirmed', idx: shiftedIdx } : null;
      }

      if (el.tipDivider) {
        el.tipDivider.classList.remove('is-flash');
        void el.tipDivider.offsetWidth;
        el.tipDivider.classList.add('is-flash');
      }
      if (el.tipBadge) {
        el.tipBadge.textContent = 'NEW';
      }
      flashFeedNote(`Block #${newHeight.toLocaleString()} mined · Queue advanced`);

      clearTimeout(state.blockAdvanceTimer);
      state.blockAdvanceTimer = setTimeout(() => {
        state.justMinedHeight = null;
        root.querySelectorAll('.mempool-block-card.is-new-block, .mempool-block-card.is-shifted, .mempool-block-card.is-advancing')
          .forEach((node) => node.classList.remove('is-new-block', 'is-shifted', 'is-advancing'));
      }, 1600);

      clearTimeout(state.tipFlashTimer);
      state.tipFlashTimer = setTimeout(() => {
        if (el.tipDivider) el.tipDivider.classList.remove('is-flash');
        if (el.tipBadge) el.tipBadge.textContent = 'TIP';
      }, 3600);
    }

    function recordConfirmedBlocks(incomingBlocks) {
      const cleaned = incomingBlocks
        .filter((b) => b && b.height)
        .sort((a, b) => b.height - a.height)
        .slice(0, MAX_CONFIRMED);
      if (!cleaned.length) return;

      const nextTip = cleaned[0].height;
      if (state.lastTipHeight !== null && nextTip > state.lastTipHeight) {
        triggerBlockAdvance(nextTip, nextTip - state.lastTipHeight);
      }
      state.lastTipHeight = Math.max(state.lastTipHeight || 0, nextTip);
      state.confirmedBlocks = cleaned;
    }

    function applyLivePayload(data) {
      if (!data) return;
      if (data.fees) state.fees = data.fees;
      if (Array.isArray(data.mempoolBlocks) && data.mempoolBlocks.length) {
        state.mempoolBlocks = data.mempoolBlocks.slice(0, MAX_PROJECTED);
      }
      if (data.mempool) state.mempool = data.mempool;
      if (Array.isArray(data.blocks) && data.blocks.length) {
        recordConfirmedBlocks(data.blocks.map(normalizeBlock));
      }
      if (data.difficulty) state.difficulty = data.difficulty;
      if (data.prices && Number.isFinite(Number(data.prices.USD))) {
        state.btcPriceUsd = Number(data.prices.USD);
      }
      if (data.blockstreamFees && typeof data.blockstreamFees === 'object') {
        state.blockstreamFees = data.blockstreamFees;
      }

      state.lastUpdated = Date.now();
      updateClockLabel();
      renderGauge();
      renderTelemetry();
      renderFeeCards();
      renderBlocks();
      renderComparison();
    }

    async function loadHistory(period, force = false, silent = false) {
      const cached = state.historyCache[period];
      const maxAgeMs = period === '2h' ? 40000 : period === '24h' ? 90000 : 300000;
      if (!force && cached && Date.now() - cached.fetchedAt < maxAgeMs) {
        if (!silent && state.period === period) renderChartAndLegend();
        renderBenchmarks();
        return;
      }

      if (!silent && el.chartLoading && state.period === period) el.chartLoading.hidden = false;
      const cfg = PERIOD_CONFIG[period] || PERIOD_CONFIG['24h'];

      try {
        const [rawStats, rawBlocks] = await Promise.all([
          fetchJson(`${MEMPOOL_API}/v1/statistics/${cfg.statsEndpoint}`, 12000).catch(() => null),
          fetchJson(`${MEMPOOL_API}/v1/mining/blocks/fee-rates/${cfg.blocksEndpoint}`, 12000).catch(() => null),
        ]);

        let stats = Array.isArray(rawStats) ? rawStats : [];
        let blockFees = Array.isArray(rawBlocks) ? rawBlocks : [];

        if (!stats.length && !blockFees.length) {
          const proxy = await fetchJson(`/api/mempool?type=history&period=${encodeURIComponent(period)}`, 12000);
          stats = Array.isArray(proxy.stats) ? proxy.stats : [];
          blockFees = Array.isArray(proxy.blockFees) ? proxy.blockFees : [];
        }

        const nowSec = Math.floor(Date.now() / 1000);
        const cutoff = nowSec - cfg.windowSec;

        stats = stats
          .filter((r) => r && Number.isFinite(Number(r.added)) && (period !== '3d' || Number(r.added) >= cutoff))
          .sort((a, b) => a.added - b.added);

        blockFees = blockFees
          .filter((r) => r && Number.isFinite(Number(r.timestamp)) && (period !== '2h' || Number(r.timestamp) >= cutoff))
          .sort((a, b) => a.timestamp - b.timestamp);

        if (stats.length && (period === '2h' || period === '24h')) {
          const latestStat = stats[stats.length - 1];
          if (Number.isFinite(Number(latestStat.vbytes_per_second))) {
            state.inflowVbs = Number(latestStat.vbytes_per_second);
            renderTelemetry();
          }
        }

        state.historyCache[period] = { fetchedAt: Date.now(), stats, blockFees };

        if (!silent && state.period === period) renderChartAndLegend();
        renderBenchmarks();
      } catch {
        if (!silent) {
          try {
            const proxy = await fetchJson(`/api/mempool?type=history&period=${encodeURIComponent(period)}`, 12000);
            state.historyCache[period] = {
              fetchedAt: Date.now(),
              stats: Array.isArray(proxy.stats) ? proxy.stats : [],
              blockFees: Array.isArray(proxy.blockFees) ? proxy.blockFees : [],
            };
            if (state.period === period) renderChartAndLegend();
            renderBenchmarks();
          } catch {
            setError(`Failed to load ${cfg.label} fee history.`);
          }
        }
      } finally {
        if (!silent && el.chartLoading && state.period === period) el.chartLoading.hidden = true;
      }
    }

    // ---- Real-Time WebSocket ----
    function connectWebSocket() {
      if (typeof WebSocket === 'undefined') return;
      try {
        const ws = new WebSocket(MEMPOOL_WS);
        state.ws = ws;

        ws.addEventListener('open', () => {
          state.wsConnected = true;
          state.wsRetryMs = 2000;
          setStatus('is-live', 'Live · WebSocket');
          ws.send(JSON.stringify({
            action: 'want',
            data: ['blocks', 'stats', 'mempool-blocks', 'live-2h-chart'],
          }));
        });

        ws.addEventListener('message', (event) => {
          let msg;
          try {
            msg = JSON.parse(event.data);
          } catch {
            return;
          }
          if (!msg || typeof msg !== 'object') return;

          let touchedLive = false;

          if (msg.fees) {
            state.fees = {
              fastestFee: Number(msg.fees.fastestFee ?? state.fees?.fastestFee ?? 0),
              halfHourFee: Number(msg.fees.halfHourFee ?? state.fees?.halfHourFee ?? 0),
              hourFee: Number(msg.fees.hourFee ?? state.fees?.hourFee ?? 0),
              economyFee: Number(msg.fees.economyFee ?? state.fees?.economyFee ?? 0),
              minimumFee: Number(msg.fees.minimumFee ?? state.fees?.minimumFee ?? 0),
            };
            touchedLive = true;
          }

          if (Array.isArray(msg['mempool-blocks']) && msg['mempool-blocks'].length) {
            state.mempoolBlocks = msg['mempool-blocks'].slice(0, MAX_PROJECTED);
            touchedLive = true;
          }

          if (msg.mempoolInfo) {
            state.mempool = {
              count: Number(msg.mempoolInfo.size ?? state.mempool?.count ?? 0),
              vsize: Number(msg.mempoolInfo.bytes ?? state.mempool?.vsize ?? 0),
              total_fee: Number(state.mempool?.total_fee ?? 0),
            };
            touchedLive = true;
          }

          if (msg.da) {
            state.difficulty = msg.da;
            touchedLive = true;
          }

          if (msg.block) {
            const nb = normalizeBlock(msg.block);
            if (nb && nb.height) {
              const filtered = state.confirmedBlocks.filter((b) => b.height !== nb.height);
              recordConfirmedBlocks([nb, ...filtered]);
              touchedLive = true;
            }
          } else if (Array.isArray(msg.blocks) && msg.blocks.length) {
            recordConfirmedBlocks(msg.blocks.map(normalizeBlock));
            touchedLive = true;
          }

          if (msg.conversions && Number.isFinite(Number(msg.conversions.USD))) {
            state.btcPriceUsd = Number(msg.conversions.USD);
            touchedLive = true;
          }

          if (msg['live-2h-chart']) {
            const incoming = Array.isArray(msg['live-2h-chart']) ? msg['live-2h-chart'] : [msg['live-2h-chart']];
            ingestLiveStatTicks(incoming);
          }

          if (touchedLive) {
            state.lastUpdated = Date.now();
            updateClockLabel();
            renderGauge();
            renderTelemetry();
            renderFeeCards();
            renderBlocks();
            renderComparison();
          }
        });

        ws.addEventListener('close', () => {
          state.wsConnected = false;
          setStatus('is-polling', 'Live · Polling');
          const wait = state.wsRetryMs;
          state.wsRetryMs = Math.min(state.wsRetryMs * 1.8, 30000);
          setTimeout(connectWebSocket, wait);
        });

        ws.addEventListener('error', () => {
          ws.close();
        });
      } catch {
        setStatus('is-polling', 'Live · Polling');
      }
    }

    function ingestLiveStatTicks(ticks) {
      let updatedActive = false;
      for (const tick of ticks) {
        if (!tick || !Number.isFinite(Number(tick.added)) || !Array.isArray(tick.vsizes)) continue;
        if (Number.isFinite(Number(tick.vbytes_per_second))) {
          state.inflowVbs = Number(tick.vbytes_per_second);
        }
        for (const p of ['2h', '24h']) {
          const entry = state.historyCache[p];
          if (!entry || !Array.isArray(entry.stats)) continue;
          const last = entry.stats[entry.stats.length - 1];
          if (!last || tick.added > last.added) {
            entry.stats.push(tick);
            const cutoff = tick.added - PERIOD_CONFIG[p].windowSec;
            while (entry.stats.length > 2 && entry.stats[0].added < cutoff) {
              entry.stats.shift();
            }
            if (state.period === p) updatedActive = true;
          }
        }
      }
      renderTelemetry();
      if (updatedActive && state.mode !== 'blocks') renderChartAndLegend();
    }

    // ---- Fee Math & Zone Helpers ----
    function feeAtDepth(vsizes, targetVBytes) {
      if (!Array.isArray(vsizes) || !vsizes.length) return 0;
      const levels = vsizes.length >= 39 ? FEE_LEVELS : FEE_LEVELS.slice(1);
      let cum = 0;
      for (let i = vsizes.length - 1; i >= 0; i--) {
        const v = Number(vsizes[i]) || 0;
        const lo = levels[i] ?? 0;
        const hi = levels[i + 1] ?? (lo * 1.25 || 1);
        if (v > 0 && cum + v >= targetVBytes) {
          const frac = (targetVBytes - cum) / v;
          return Math.max(0.1, Number((hi - frac * (hi - lo)).toFixed(2)));
        }
        cum += v;
      }
      return 0.1;
    }

    function totalVmb(vsizes) {
      if (!Array.isArray(vsizes)) return 0;
      let sum = 0;
      for (let i = 0; i < vsizes.length; i++) sum += Number(vsizes[i]) || 0;
      return sum / 1e6;
    }

    function aggregateDepthBands(vsizes) {
      const levels = vsizes.length >= 39 ? FEE_LEVELS : FEE_LEVELS.slice(1);
      const out = {};
      for (const b of DEPTH_BANDS) out[b.key] = 0;
      for (let i = 0; i < vsizes.length; i++) {
        const vmb = (Number(vsizes[i]) || 0) / 1e6;
        const lo = levels[i] ?? 0;
        for (const b of DEPTH_BANDS) {
          if (lo >= b.min && lo < b.max) {
            out[b.key] += vmb;
            break;
          }
        }
      }
      return out;
    }

    function classifyFeeZone(rate) {
      const r = Number(rate);
      if (!Number.isFinite(r)) return FEE_ZONES[0];
      for (const z of FEE_ZONES) {
        if (r >= z.min && r < z.max) return z;
      }
      return FEE_ZONES[FEE_ZONES.length - 1];
    }

    // Maps fee rate cleanly onto [0, 1] matching the 5 arc segments [0-2, 2-8, 8-20, 20-50, 50-150+]
    function feeToGaugeProgress(rate) {
      const r = Math.max(0, Number(rate) || 0);
      const breaks = [0, 2, 8, 20, 50, 150];
      for (let i = 0; i < 5; i++) {
        if (r <= breaks[i + 1]) {
          const segFrac = (r - breaks[i]) / Math.max(0.01, breaks[i + 1] - breaks[i]);
          return (i + segFrac) / 5;
        }
      }
      return 1;
    }

    function applyZonePill(node, rate, showLabel = true) {
      if (!node) return;
      if (!Number.isFinite(Number(rate))) {
        node.textContent = '—';
        node.removeAttribute('data-zone');
        return;
      }
      const z = classifyFeeZone(rate);
      node.setAttribute('data-zone', z.key);
      node.textContent = showLabel ? `${z.label} · ${formatRate(rate)}` : z.label;
    }

    // ---- Sidebar Gauge & Benchmarks ----
    function renderGauge() {
      if (!state.fees) return;
      const rate = Number(state.fees.fastestFee);
      if (!Number.isFinite(rate)) return;
      const z = classifyFeeZone(rate);

      if (el.gaugeVal) el.gaugeVal.textContent = formatRate(rate);
      if (el.gaugeZone) applyZonePill(el.gaugeZone, rate, false);
      if (el.gaugeHint) el.gaugeHint.textContent = z.hint;

      if (el.gaugeDot) {
        const progress = Math.max(0.02, Math.min(0.98, feeToGaugeProgress(rate)));
        const angleRad = Math.PI * (1 - progress); // PI (left) -> 0 (right)
        const cx = 110 + 88 * Math.cos(angleRad);
        const cy = 108 - 88 * Math.sin(angleRad);
        el.gaugeDot.setAttribute('cx', cx.toFixed(1));
        el.gaugeDot.setAttribute('cy', cy.toFixed(1));
        el.gaugeDot.setAttribute('stroke', z.color);
      }
    }

    function findClosestStatFee(stats, targetTs) {
      if (!Array.isArray(stats) || !stats.length) return null;
      let best = null;
      let bestDist = Infinity;
      for (const r of stats) {
        const d = Math.abs(Number(r.added) - targetTs);
        if (d < bestDist) {
          bestDist = d;
          best = r;
        }
      }
      return best ? feeAtDepth(best.vsizes, 500000) : null;
    }

    function renderBenchmarks() {
      const nowSec = Math.floor(Date.now() / 1000);
      const s24 = state.historyCache['24h']?.stats || [];
      const s1y = state.historyCache['1y']?.stats || [];

      if (s24.length) {
        const f2h = findClosestStatFee(s24, nowSec - 2 * 3600);
        const f24h = feeAtDepth(s24[0].vsizes, 500000);
        applyZonePill(el.hist2h, f2h);
        applyZonePill(el.hist24h, f24h);
      }

      if (s1y.length) {
        const f1w = findClosestStatFee(s1y, nowSec - 7 * 86400);
        const f1m = findClosestStatFee(s1y, nowSec - 30 * 86400);
        applyZonePill(el.hist1w, f1w);
        applyZonePill(el.hist1m, f1m);

        let hiVal = -Infinity;
        let hiTs = 0;
        let loVal = Infinity;
        let loTs = 0;
        for (const src of [s1y, s24]) {
          for (const r of src) {
            const val = feeAtDepth(r.vsizes, 500000);
            if (val > hiVal) { hiVal = val; hiTs = Number(r.added); }
            if (val < loVal) { loVal = val; loTs = Number(r.added); }
          }
        }
        if (Number.isFinite(hiVal)) {
          applyZonePill(el.yrHigh, hiVal);
          if (el.yrHighDate) el.yrHighDate.textContent = formatBenchDate(hiTs);
        }
        if (Number.isFinite(loVal)) {
          applyZonePill(el.yrLow, loVal);
          if (el.yrLowDate) el.yrLowDate.textContent = formatBenchDate(loTs);
        }
      }
    }

    // ---- Telemetry, Fee Cards, Blocks, Cross-Check ----
    function renderTelemetry() {
      if (state.mempool) {
        const count = Number(state.mempool.count) || 0;
        const vmb = (Number(state.mempool.vsize) || 0) / 1e6;
        const blocksWorth = Math.max(1, Math.ceil(vmb));
        if (el.txCount) el.txCount.textContent = count.toLocaleString();
        if (el.backlog) el.backlog.textContent = `${vmb.toFixed(1)} vMB · ~${blocksWorth} blocks`;
      }

      if (state.inflowVbs !== null && el.inflow && el.flowState) {
        el.inflow.textContent = `${Math.round(state.inflowVbs).toLocaleString()} vB/s`;
        const delta = state.inflowVbs - BLOCK_CAPACITY_VBS;
        el.flowState.classList.remove('is-hot', 'is-cool');
        if (delta > 150) {
          el.flowState.textContent = 'Filling · above 1,667 vB/s cap';
          el.flowState.classList.add('is-hot');
        } else if (delta < -150) {
          el.flowState.textContent = 'Clearing · below 1,667 vB/s cap';
          el.flowState.classList.add('is-cool');
        } else {
          el.flowState.textContent = 'Balanced · near 1,667 vB/s cap';
        }
      }

      if (state.difficulty && el.daChange && el.daMeta) {
        const chg = Number(state.difficulty.difficultyChange);
        const prog = Number(state.difficulty.progressPercent);
        const rem = Number(state.difficulty.remainingBlocks);
        const avgMin = Number(state.difficulty.timeAvg) / 60000;
        if (Number.isFinite(chg)) {
          el.daChange.textContent = `${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%`;
          el.daChange.classList.toggle('is-hot', chg > 2);
          el.daChange.classList.toggle('is-cool', chg < -2);
        }
        el.daMeta.textContent = `${prog.toFixed(1)}% · ${rem.toLocaleString()} blks · ${avgMin.toFixed(1)}m avg`;
      }

      if (el.btcPrice && state.btcPriceUsd) {
        el.btcPrice.textContent = `$${Math.round(state.btcPriceUsd).toLocaleString()}`;
      }
      if (el.tipHeight && state.confirmedBlocks.length) {
        el.tipHeight.textContent = `Tip #${state.confirmedBlocks[0].height.toLocaleString()}`;
      }
    }

    function renderFeeCards() {
      if (!state.fees) return;
      const tiers = [
        { rate: state.fees.fastestFee, rateEl: el.feeFastest, costEl: el.costFastest },
        { rate: state.fees.halfHourFee, rateEl: el.feeHalfHour, costEl: el.costHalfHour },
        { rate: state.fees.hourFee, rateEl: el.feeHour, costEl: el.costHour },
        { rate: state.fees.economyFee, rateEl: el.feeEconomy, costEl: el.costEconomy },
      ];

      for (const t of tiers) {
        const rate = Number(t.rate);
        if (!Number.isFinite(rate)) continue;
        if (t.rateEl) t.rateEl.textContent = formatRate(rate);
        if (t.costEl) {
          const sats = Math.max(1, Math.round(rate * state.vbytes));
          const usd = state.btcPriceUsd ? ` · ${formatUsd((sats / 1e8) * state.btcPriceUsd)}` : '';
          t.costEl.textContent = `${sats.toLocaleString()} sats${usd}`;
        }
      }

      if (el.feeMin && Number.isFinite(Number(state.fees.minimumFee))) {
        el.feeMin.textContent = `floor ${formatRate(Number(state.fees.minimumFee))} sat/vB`;
      }
    }

    function blockFeeGradient(b, medZone) {
      const fr = Array.isArray(b.feeRange) ? b.feeRange.map(Number).filter(Number.isFinite) : [];
      if (fr.length < 2) {
        return {
          bg: `linear-gradient(0deg, ${hexToRgba(medZone.color, 0.45)} 0%, ${medZone.color} 100%)`,
          top: medZone.color,
        };
      }
      const lowFee = fr.length >= 4 ? fr[1] : fr[0];
      const highFee = fr.length >= 5 ? fr[fr.length - 2] : fr[fr.length - 1];
      const lowColor = classifyFeeZone(lowFee).color;
      const midColor = medZone.color;
      const highColor = classifyFeeZone(highFee).color;
      return {
        bg: `linear-gradient(0deg, ${lowColor} 0%, ${midColor} 55%, ${highColor} 100%)`,
        top: highColor,
      };
    }

    function renderBlocks() {
      const isAdvancing = state.justMinedHeight !== null;

      if (el.projectedBlocks) {
        const blocks = state.mempoolBlocks.slice(0, MAX_PROJECTED);
        // Side by side: ..., +2, Next Block -> | TIP | like mempool.space.
        // Stacked: Next Block first, sitting above the newest confirmed block.
        const stacked = STACKED_QUERY.matches;
        const indexed = blocks.map((b, origIdx) => ({ b, origIdx }));
        const ordered = stacked ? indexed : indexed.reverse();
        const strip = el.projectedBlocks;
        const hadContent = strip.childElementCount > 0;
        const fromEnd = strip.scrollWidth - strip.clientWidth - strip.scrollLeft;
        const fromStart = strip.scrollLeft;

        el.projectedBlocks.innerHTML = ordered.map(({ b, origIdx }) => {
          const fillPct = Math.min(100, Math.max(10, Math.round((Number(b.blockVSize) / 1e6) * 100)));
          const med = Number(b.medianFee) || 0;
          const zone = classifyFeeZone(med);
          const grad = blockFeeGradient(b, zone);
          const range = Array.isArray(b.feeRange) && b.feeRange.length
            ? `${formatRate(b.feeRange[0])}–${formatRate(b.feeRange[b.feeRange.length - 1])}`
            : '—';
          const isSelected = state.selectedBlock && state.selectedBlock.kind === 'projected' && state.selectedBlock.idx === origIdx;
          const isNext = origIdx === 0;
          const classes = [
            'mempool-block-card',
            'is-projected',
            isNext ? 'is-next-block' : '',
            isSelected ? 'is-selected' : '',
            isAdvancing ? 'is-advancing' : '',
          ].filter(Boolean).join(' ');
          return `
            <button type="button" class="${classes}" data-zone="${zone.key}" style="--zone-color:${zone.color};" data-mp-select-block="projected:${origIdx}">
              <div class="mempool-block-fill" style="height:${fillPct}%;background:${grad.bg};border-top-color:${grad.top};"></div>
              <div class="mempool-block-body">
                <div class="mempool-block-top">
                  <span class="mempool-block-tag">${isNext ? 'Next Block' : `+${origIdx + 1} Blocks`}</span>
                  <span class="mempool-block-eta">~${(origIdx + 1) * 10}m</span>
                </div>
                <strong class="mempool-block-med">~${formatRate(med)} <small>sat/vB</small></strong>
                <div class="mempool-block-range">${escapeHtml(range)} sat/vB</div>
                <div class="mempool-block-meta">
                  <span>${Number(b.nTx || 0).toLocaleString()} txs</span>
                  <span>${(Number(b.totalFees || 0) / 1e8).toFixed(3)} BTC</span>
                </div>
              </div>
            </button>
          `;
        }).join('');

        // Keep Next Block anchored next to TIP, preserving the user's scroll offset on live re-renders
        strip.scrollLeft = stacked
          ? (hadContent ? fromStart : 0)
          : strip.scrollWidth - strip.clientWidth - (hadContent ? fromEnd : 0);
      }

      if (el.confirmedBlocks) {
        const blocks = state.confirmedBlocks.slice(0, MAX_CONFIRMED);
        el.confirmedBlocks.innerHTML = blocks.map((b, i) => {
          const fillPct = Math.min(100, Math.max(10, Math.round((Number(b.weight) / 4e6) * 100)));
          const med = b.medianFee !== null ? Number(b.medianFee) : 0;
          const zone = classifyFeeZone(med);
          const grad = blockFeeGradient(b, zone);
          const isSelected = state.selectedBlock && state.selectedBlock.kind === 'confirmed' && state.selectedBlock.idx === i;
          const isJustMined = isAdvancing && b.height === state.justMinedHeight;
          const isShifted = isAdvancing && !isJustMined;
          const classes = [
            'mempool-block-card',
            'is-confirmed',
            isSelected ? 'is-selected' : '',
            isJustMined ? 'is-new-block' : '',
            isShifted ? 'is-shifted' : '',
          ].filter(Boolean).join(' ');
          return `
            <button type="button" class="${classes}" data-zone="${zone.key}" style="--zone-color:${zone.color};" data-mp-select-block="confirmed:${i}">
              <div class="mempool-block-fill" style="height:${fillPct}%;background:${grad.bg};border-top-color:${grad.top};"></div>
              <div class="mempool-block-body">
                <div class="mempool-block-top">
                  <span class="mempool-block-tag">#${b.height.toLocaleString()}</span>
                  <span class="mempool-block-eta" data-mp-block-ts="${b.timestamp}">${formatRelativeTime(b.timestamp)}</span>
                </div>
                <strong class="mempool-block-med">${b.medianFee !== null ? `~${formatRate(med)}` : '—'} <small>sat/vB</small></strong>
                <div class="mempool-block-range">${escapeHtml(b.pool || 'Unknown pool')}</div>
                <div class="mempool-block-meta">
                  <span>${b.tx_count.toLocaleString()} txs</span>
                  <span>${b.totalFees !== null ? `${(b.totalFees / 1e8).toFixed(3)} BTC` : `${(b.size / 1e6).toFixed(2)} MB`}</span>
                </div>
              </div>
            </button>
          `;
        }).join('');
      }

      root.querySelectorAll('[data-mp-select-block]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [kind, idxStr] = (btn.getAttribute('data-mp-select-block') || '').split(':');
          const idx = parseInt(idxStr, 10);
          if (state.selectedBlock && state.selectedBlock.kind === kind && state.selectedBlock.idx === idx) {
            state.selectedBlock = null;
          } else {
            state.selectedBlock = { kind, idx };
          }
          renderBlocks();
          renderBlockInspector();
        });
      });

      renderBlockInspector();
    }

    function renderBlockInspector() {
      if (!el.blockInspector) return;
      if (!state.selectedBlock) {
        el.blockInspector.hidden = true;
        return;
      }

      const { kind, idx } = state.selectedBlock;
      if (kind === 'projected') {
        const b = state.mempoolBlocks[idx];
        if (!b) { el.blockInspector.hidden = true; return; }
        const med = Number(b.medianFee || 0);
        const zone = classifyFeeZone(med);
        const btcFees = Number(b.totalFees || 0) / 1e8;
        const usdFees = state.btcPriceUsd ? ` (${formatUsd(btcFees * state.btcPriceUsd)})` : '';
        const range = Array.isArray(b.feeRange) && b.feeRange.length
          ? `${formatRate(b.feeRange[0])} – ${formatRate(b.feeRange[b.feeRange.length - 1])} sat/vB`
          : '—';
        el.blockInspector.innerHTML = `
          <div class="mempool-inspector-head">
            <div class="mempool-inspector-title">
              <strong>${idx === 0 ? 'Next Projected Block' : `Projected Block +${idx + 1}`} (~${(idx + 1) * 10} min)</strong>
              <span class="mempool-zone-pill" data-zone="${zone.key}">${zone.label}</span>
            </div>
            <button type="button" class="mempool-chip" data-mp-close-inspector>Close</button>
          </div>
          <div class="mempool-inspector-grid">
            <div><span>Median Fee</span><strong style="color:${zone.color}">${formatRate(med)} sat/vB</strong></div>
            <div><span>Fee Span</span><strong>${escapeHtml(range)}</strong></div>
            <div><span>Total Fees</span><strong>${btcFees.toFixed(4)} BTC${escapeHtml(usdFees)}</strong></div>
            <div><span>Virtual Size</span><strong>${(Number(b.blockVSize || 0) / 1e3).toFixed(1)} kvB (${Math.min(100, Math.round((Number(b.blockVSize || 0) / 1e6) * 100))}%)</strong></div>
            <div><span>Transactions</span><strong>${Number(b.nTx || 0).toLocaleString()}</strong></div>
          </div>
        `;
      } else {
        const b = state.confirmedBlocks[idx];
        if (!b) { el.blockInspector.hidden = true; return; }
        const med = b.medianFee !== null ? Number(b.medianFee) : 0;
        const zone = classifyFeeZone(med);
        const btcFees = b.totalFees !== null ? b.totalFees / 1e8 : null;
        const usdFees = btcFees !== null && state.btcPriceUsd ? ` (${formatUsd(btcFees * state.btcPriceUsd)})` : '';
        const range = Array.isArray(b.feeRange) && b.feeRange.length
          ? `${formatRate(b.feeRange[0])} – ${formatRate(b.feeRange[b.feeRange.length - 1])} sat/vB`
          : '—';
        el.blockInspector.innerHTML = `
          <div class="mempool-inspector-head">
            <div class="mempool-inspector-title">
              <strong>Confirmed Block #${b.height.toLocaleString()} · Mined by ${escapeHtml(b.pool || 'Unknown')} (${formatRelativeTime(b.timestamp)})</strong>
              ${b.medianFee !== null ? `<span class="mempool-zone-pill" data-zone="${zone.key}">${zone.label}</span>` : ''}
            </div>
            <div class="mempool-inspector-actions">
              ${b.id ? `<a class="mempool-chip" href="https://mempool.space/block/${encodeURIComponent(b.id)}" target="_blank" rel="noopener noreferrer">View on mempool.space ↗</a>` : ''}
              <button type="button" class="mempool-chip" data-mp-close-inspector>Close</button>
            </div>
          </div>
          <div class="mempool-inspector-grid">
            <div><span>Median Fee</span><strong${b.medianFee !== null ? ` style="color:${zone.color}"` : ''}>${b.medianFee !== null ? `${formatRate(med)} sat/vB` : '—'}</strong></div>
            <div><span>Fee Span</span><strong>${escapeHtml(range)}</strong></div>
            <div><span>Total Fees</span><strong>${btcFees !== null ? `${btcFees.toFixed(4)} BTC${escapeHtml(usdFees)}` : '—'}</strong></div>
            <div><span>Block Weight</span><strong>${(b.weight / 1e6).toFixed(2)} MWU (${Math.round((b.weight / 4e6) * 100)}%)</strong></div>
            <div><span>Transactions</span><strong>${b.tx_count.toLocaleString()}</strong></div>
          </div>
        `;
      }

      el.blockInspector.hidden = false;
      const closeBtn = el.blockInspector.querySelector('[data-mp-close-inspector]');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          state.selectedBlock = null;
          renderBlocks();
        });
      }
    }

    function renderComparison() {
      if (!el.compare) return;
      const mp = state.fees;
      const bs = state.blockstreamFees;
      const rows = [
        { label: 'Next Block (~10m)', mpVal: mp?.fastestFee, bsVal: bs?.['1'] ?? bs?.['2'] },
        { label: '3 Blocks (~30m)', mpVal: mp?.halfHourFee, bsVal: bs?.['3'] },
        { label: '6 Blocks (~1h)', mpVal: mp?.hourFee, bsVal: bs?.['6'] },
        { label: 'Economy (~1 day)', mpVal: mp?.economyFee, bsVal: bs?.['144'] ?? bs?.['24'] },
      ];

      el.compare.innerHTML = rows.map((row) => {
        const m = Number(row.mpVal);
        const b = Number(row.bsVal);
        const hasM = Number.isFinite(m);
        const hasB = Number.isFinite(b);
        let badge = '<span class="mempool-delta-badge is-neutral">Single feed</span>';
        if (hasM && hasB) {
          const diff = b - m;
          const pct = m > 0 ? Math.round((diff / m) * 100) : 0;
          if (Math.abs(diff) < 0.4) {
            badge = '<span class="mempool-delta-badge is-cool">Aligned</span>';
          } else if (diff > 0) {
            badge = `<span class="mempool-delta-badge is-hot">Core +${formatRate(diff)} (+${pct}%)</span>`;
          } else {
            badge = `<span class="mempool-delta-badge is-cool">Core ${formatRate(diff)} (${pct}%)</span>`;
          }
        }
        return `
          <div class="mempool-compare-card">
            <div class="mempool-compare-head">
              <span>${escapeHtml(row.label)}</span>
              ${badge}
            </div>
            <div class="mempool-compare-vals">
              <div><small>Mempool.space</small><strong>${hasM ? `${formatRate(m)} sat/vB` : '—'}</strong></div>
              <div><small>Blockstream Core</small><strong>${hasB ? `${formatRate(b)} sat/vB` : 'Unavailable'}</strong></div>
            </div>
          </div>
        `;
      }).join('');
    }

    // ---- CMC Dual-Axis Chart Data & Rendering ----
    function buildChartDataset() {
      const entry = state.historyCache[state.period];
      if (!entry) return { points: [], series: [], unit: 'sat/vB', primaryKey: 'nextMed' };

      if (state.mode === 'fees') {
        const raw = downsample(entry.stats || [], 260);
        const points = raw.map((row) => ({
          ts: Number(row.added),
          nextMed: feeAtDepth(row.vsizes, 500000),
          halfHour: feeAtDepth(row.vsizes, 2500000),
          backlogVmb: Number(totalVmb(row.vsizes).toFixed(2)),
          vbytesPerSec: Math.max(0, Number(row.vbytes_per_second) || 0),
        }));
        return { points, series: FEE_SERIES_DEFS, unit: 'sat/vB', primaryKey: 'nextMed' };
      }

      if (state.mode === 'depth') {
        const raw = downsample(entry.stats || [], 240);
        const points = raw.map((row) => {
          const bands = aggregateDepthBands(row.vsizes || []);
          let total = 0;
          for (const b of DEPTH_BANDS) total += bands[b.key];
          return { ts: Number(row.added), total, ...bands };
        });
        return { points, series: DEPTH_BANDS, unit: 'vMB', primaryKey: 'total' };
      }

      const raw = downsample(entry.blockFees || [], 260);
      const points = raw.map((row) => ({
        ts: Number(row.timestamp),
        height: Number(row.avgHeight) || 0,
        p90: Number(row.avgFee_90) || 0,
        p75: Number(row.avgFee_75) || 0,
        p50: Number(row.avgFee_50) || 0,
        p25: Number(row.avgFee_25) || 0,
        p10: Number(row.avgFee_10) || 0,
      }));
      return { points, series: BLOCK_SERIES_DEFS, unit: 'sat/vB', primaryKey: 'p50' };
    }

    function renderChartAndLegend() {
      const dataset = buildChartDataset();
      state.chartPoints = dataset.points;
      renderChartSummary(dataset);
      renderLegend(dataset);
      drawChart(dataset);
    }

    function renderChartSummary(dataset) {
      const pts = dataset.points;
      const key = dataset.primaryKey;
      if (!pts.length) {
        if (el.sumLatest) el.sumLatest.textContent = '—';
        if (el.sumAvg) el.sumAvg.textContent = '—';
        if (el.sumMinMax) el.sumMinMax.textContent = '—';
        if (el.sumDelta) el.sumDelta.textContent = '—';
        return;
      }

      const vals = pts.map((p) => Number(p[key]) || 0);
      const first = vals[0];
      const latest = vals[vals.length - 1];
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      const unit = dataset.unit;

      if (el.sumLatest) el.sumLatest.textContent = `${formatRate(latest)} ${unit}`;
      if (el.sumAvg) el.sumAvg.textContent = `${formatRate(avg)} ${unit}`;
      if (el.sumMinMax) el.sumMinMax.textContent = `${formatRate(min)} / ${formatRate(max)} ${unit}`;

      if (el.sumDelta) {
        const diff = latest - first;
        const pct = first > 0.05 ? (diff / first) * 100 : null;
        const sign = diff >= 0 ? '+' : '';
        el.sumDelta.textContent = pct !== null
          ? `${sign}${formatRate(diff)} ${unit} (${sign}${pct.toFixed(1)}%)`
          : `${sign}${formatRate(diff)} ${unit}`;
        el.sumDelta.classList.toggle('is-hot', diff > 0.25);
        el.sumDelta.classList.toggle('is-cool', diff < -0.25);
      }
    }

    function renderLegend(dataset) {
      if (!el.legend) return;
      el.legend.innerHTML = dataset.series.map((s) => {
        const hidden = state.hiddenSeries.has(s.key);
        const swatchStyle = s.gradient
          ? 'background:linear-gradient(90deg,#16c784,#f3d42f,#ea3943)'
          : `background:${s.color}`;
        return `
          <button type="button" class="mempool-legend-item${hidden ? ' is-muted' : ''}" data-mp-toggle-series="${escapeAttr(s.key)}">
            <span class="mempool-legend-swatch" style="${swatchStyle}"></span>
            <span>${escapeHtml(s.label)}</span>
          </button>
        `;
      }).join('');

      el.legend.querySelectorAll('[data-mp-toggle-series]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-mp-toggle-series');
          if (!key) return;
          if (state.hiddenSeries.has(key)) {
            state.hiddenSeries.delete(key);
          } else {
            const visibleCount = dataset.series.filter((s) => !state.hiddenSeries.has(s.key)).length;
            if (visibleCount <= 1) return;
            state.hiddenSeries.add(key);
          }
          renderLegend(dataset);
          drawChart(dataset);
        });
      });
    }

    function buildZoneGradient(ctx, padTop, plotH, mapY) {
      const grad = ctx.createLinearGradient(0, padTop + plotH, 0, padTop);
      const stops = [
        [0, '#16c784'],
        [2, '#16c784'],
        [6, '#93d900'],
        [14, '#f3d42f'],
        [32, '#ea8c00'],
        [65, '#ea3943'],
      ];
      const added = new Set();
      for (const [val, color] of stops) {
        const y = mapY(val);
        const pos = Math.max(0, Math.min(1, (padTop + plotH - y) / Math.max(1, plotH)));
        const key = pos.toFixed(3);
        if (!added.has(key)) {
          grad.addColorStop(pos, color);
          added.add(key);
        }
      }
      return grad;
    }

    // Chart chrome colors come from the page theme (see --chart-* in styles.css)
    function chartTheme() {
      const cs = getComputedStyle(document.documentElement);
      const read = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
      return {
        label: read('--chart-label', 'rgba(216, 198, 240, 0.7)'),
        grid: read('--chart-grid', 'rgba(255, 255, 255, 0.08)'),
        cursor: read('--chart-cursor', 'rgba(255, 255, 255, 0.35)'),
        ring: read('--chart-ring', '#090412'),
        axisRight: read('--chart-axis-right', 'rgba(56, 189, 248, 0.8)'),
      };
    }

    function drawChart(existingDataset) {
      if (!el.canvas || !el.chartWrap) return;
      const dataset = existingDataset || buildChartDataset();
      const points = dataset.points;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = el.chartWrap.clientWidth || 680;
      const height = 340;

      el.canvas.width = Math.round(width * dpr);
      el.canvas.height = Math.round(height * dpr);
      el.canvas.style.width = `${width}px`;
      el.canvas.style.height = `${height}px`;

      const ctx = el.canvas.getContext('2d');
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);
      const theme = chartTheme();

      if (!points.length) {
        ctx.fillStyle = theme.label;
        ctx.font = '13px Inter, ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Waiting for historical mempool data…', width / 2, height / 2);
        return;
      }

      const visibleSeries = dataset.series.filter((s) => !state.hiddenSeries.has(s.key));
      const hasRightAxis = state.mode === 'fees' && visibleSeries.some((s) => s.axis === 'right');
      const padLeft = 48;
      const padRight = hasRightAxis ? 52 : 16;
      const padTop = 18;
      const padBottom = 34;
      const plotW = Math.max(40, width - padLeft - padRight);
      const plotH = Math.max(40, height - padTop - padBottom);
      const useLog = state.scale === 'log' && state.mode !== 'depth';

      // Left Y-axis bounds
      let yMax = 1;
      if (state.mode === 'depth') {
        for (const p of points) {
          let sum = 0;
          for (const s of visibleSeries) sum += Number(p[s.key]) || 0;
          if (sum > yMax) yMax = sum;
        }
        yMax *= 1.12;
      } else {
        const leftSeries = visibleSeries.filter((s) => s.axis !== 'right' && s.axis !== 'vol');
        const probe = leftSeries.length ? leftSeries : visibleSeries;
        for (const p of points) {
          for (const s of probe) yMax = Math.max(yMax, Number(p[s.key]) || 0);
        }
        yMax = Math.max(3, yMax * 1.18);
      }

      // Right Y-axis bounds (Mempool Backlog vMB)
      let rMin = Infinity;
      let rMax = 0;
      if (hasRightAxis) {
        for (const p of points) {
          const v = Number(p.backlogVmb) || 0;
          if (v < rMin) rMin = v;
          if (v > rMax) rMax = v;
        }
        if (!Number.isFinite(rMin)) rMin = 0;
        const rPad = Math.max(1, (rMax - rMin) * 0.15);
        rMin = Math.max(0, rMin - rPad);
        rMax = Math.max(rMin + 2, rMax + rPad);
      }

      // Volume bars max (Tx inflow vB/s)
      let volMax = 1;
      const showVol = state.mode === 'fees' && visibleSeries.some((s) => s.kind === 'bar');
      if (showVol) {
        for (const p of points) volMax = Math.max(volMax, Number(p.vbytesPerSec) || 0);
        volMax = Math.max(2000, volMax * 1.1);
      }

      const mapX = (idx) => padLeft + (points.length === 1 ? plotW / 2 : (idx / (points.length - 1)) * plotW);
      const mapY = (val) => {
        if (useLog) {
          const lo = Math.log10(0.5);
          const hi = Math.log10(Math.max(2, yMax) + 0.5);
          const norm = (Math.log10(Math.max(0, val) + 0.5) - lo) / Math.max(0.001, hi - lo);
          return padTop + plotH - norm * plotH;
        }
        return padTop + plotH - (val / Math.max(0.001, yMax)) * plotH;
      };
      const mapRightY = (val) => padTop + plotH - ((val - rMin) / Math.max(0.001, rMax - rMin)) * plotH;

      state.chartMeta = { padLeft, padRight, padTop, padBottom, plotW, plotH, yMax, mapX, mapY, mapRightY, dataset };

      // Horizontal Grid & Left Y-Axis Labels
      const ticks = buildYTicks(yMax, useLog);
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      for (const tickVal of ticks) {
        const y = mapY(tickVal);
        if (y < padTop - 4 || y > padTop + plotH + 4) continue;
        ctx.strokeStyle = theme.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();

        ctx.fillStyle = theme.label;
        ctx.fillText(formatAxisVal(tickVal, dataset.unit), padLeft - 8, y);
      }

      // Right Y-Axis Labels (Backlog vMB)
      if (hasRightAxis) {
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = theme.axisRight;
        for (let i = 0; i <= 4; i++) {
          const val = rMin + (i / 4) * (rMax - rMin);
          const y = mapRightY(val);
          ctx.fillText(`${val.toFixed(val >= 10 ? 0 : 1)}M`, padLeft + plotW + 7, y);
        }
      }

      // X-Axis Time Labels
      const xTickCount = width < 480 ? 4 : 6;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = theme.label;
      for (let i = 0; i < xTickCount; i++) {
        const idx = Math.round((i / Math.max(1, xTickCount - 1)) * (points.length - 1));
        const x = mapX(idx);
        const label = formatTimeLabel(points[idx].ts, state.period);
        ctx.fillText(label, Math.min(width - padRight - 14, Math.max(padLeft + 18, x)), padTop + plotH + 10);
      }

      // 1) Bottom Volume Histogram Bars (like CMC's Bitcoin Volume bars)
      if (showVol) {
        const volZoneH = plotH * 0.24;
        const barW = Math.max(1.5, Math.min(6, (plotW / Math.max(1, points.length)) * 0.65));
        ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
        for (let i = 0; i < points.length; i++) {
          const v = Number(points[i].vbytesPerSec) || 0;
          const bh = (v / volMax) * volZoneH;
          if (bh <= 0.5) continue;
          ctx.fillRect(mapX(i) - barW / 2, padTop + plotH - bh, barW, bh);
        }
      }

      // 2) Draw Stacked Depth or Dual-Axis Lines
      if (state.mode === 'depth') {
        const prevCum = new Array(points.length).fill(0);
        for (const s of visibleSeries) {
          const nextCum = points.map((p, idx) => prevCum[idx] + (Number(p[s.key]) || 0));
          ctx.beginPath();
          for (let i = 0; i < points.length; i++) {
            const x = mapX(i);
            const y = mapY(nextCum[i]);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          for (let i = points.length - 1; i >= 0; i--) ctx.lineTo(mapX(i), mapY(prevCum[i]));
          ctx.closePath();
          ctx.fillStyle = hexToRgba(s.color, 0.72);
          ctx.fill();

          ctx.beginPath();
          for (let i = 0; i < points.length; i++) {
            const x = mapX(i);
            const y = mapY(nextCum[i]);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = hexToRgba(s.color, 0.95);
          ctx.lineWidth = 1;
          ctx.stroke();

          for (let i = 0; i < points.length; i++) prevCum[i] = nextCum[i];
        }
      } else {
        const lineSeries = visibleSeries.filter((s) => s.kind !== 'bar');
        // Draw secondary / right-axis lines first, primary gradient line on top!
        const ordered = [...lineSeries].sort((a, b) => (a.gradient ? 1 : 0) - (b.gradient ? 1 : 0));
        for (const s of ordered) {
          const yFn = s.axis === 'right' ? mapRightY : mapY;
          const strokeStyle = s.gradient ? buildZoneGradient(ctx, padTop, plotH, mapY) : s.color;

          if (s.gradient) {
            // Subtle tinted gradient wash under the primary fee curve
            const areaGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
            areaGrad.addColorStop(0, 'rgba(234, 140, 0, 0.16)');
            areaGrad.addColorStop(0.55, 'rgba(243, 212, 47, 0.08)');
            areaGrad.addColorStop(1, 'rgba(22, 199, 132, 0.01)');
            ctx.beginPath();
            for (let i = 0; i < points.length; i++) {
              const x = mapX(i);
              const y = yFn(Number(points[i][s.key]) || 0);
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.lineTo(mapX(points.length - 1), padTop + plotH);
            ctx.lineTo(mapX(0), padTop + plotH);
            ctx.closePath();
            ctx.fillStyle = areaGrad;
            ctx.fill();
          }

          ctx.save();
          ctx.beginPath();
          if (s.dash) ctx.setLineDash(s.dash);
          for (let i = 0; i < points.length; i++) {
            const x = mapX(i);
            const y = yFn(Number(points[i][s.key]) || 0);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = strokeStyle;
          ctx.lineWidth = s.width || 1.8;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();
        }
      }

      // Hover Crosshair & Highlighted Dots
      if (state.hoverIndex !== null && points[state.hoverIndex]) {
        const idx = state.hoverIndex;
        const x = mapX(idx);
        ctx.save();
        ctx.strokeStyle = theme.cursor;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + plotH);
        ctx.stroke();
        ctx.restore();

        if (state.mode !== 'depth') {
          for (const s of visibleSeries) {
            if (s.kind === 'bar') continue;
            const val = Number(points[idx][s.key]) || 0;
            const y = (s.axis === 'right' ? mapRightY : mapY)(val);
            const dotColor = s.gradient ? classifyFeeZone(val).color : s.color;
            ctx.beginPath();
            ctx.arc(x, y, 4.5, 0, Math.PI * 2);
            ctx.fillStyle = dotColor;
            ctx.fill();
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = theme.ring;
            ctx.stroke();
          }
        }
      }
    }

    function renderTooltip(idx, relX, relY, containerW) {
      if (!el.tooltip || !state.chartMeta) return;
      const { dataset } = state.chartMeta;
      const point = dataset.points[idx];
      if (!point) return;

      const visibleSeries = dataset.series.filter((s) => !state.hiddenSeries.has(s.key));
      const dt = new Date(point.ts * 1000);
      const timeStr = dt.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      const headerExtra = state.mode === 'blocks' && point.height ? ` · Blk #${point.height.toLocaleString()}` : '';
      let rowsHtml = '';

      if (state.mode === 'depth') {
        const list = [...visibleSeries].reverse();
        const total = visibleSeries.reduce((acc, s) => acc + (Number(point[s.key]) || 0), 0);
        rowsHtml += `<div class="mempool-tt-row is-total"><span>Total Backlog</span><strong>${total.toFixed(2)} vMB</strong></div>`;
        for (const s of list) {
          const val = Number(point[s.key]) || 0;
          if (val < 0.005) continue;
          rowsHtml += `
            <div class="mempool-tt-row">
              <span><i style="background:${s.color}"></i>${escapeHtml(s.label)}</span>
              <strong>${val.toFixed(2)} vMB</strong>
            </div>
          `;
        }
      } else {
        const primaryVal = Number(point[dataset.primaryKey]) || 0;
        const zone = classifyFeeZone(primaryVal);
        rowsHtml += `
          <div class="mempool-tt-row is-total">
            <span>Fee Zone</span>
            <strong style="color:${zone.color}">${zone.label}</strong>
          </div>
        `;
        for (const s of visibleSeries) {
          const val = Number(point[s.key]) || 0;
          const unit = s.axis === 'right' ? 'vMB' : s.axis === 'vol' ? 'vB/s' : 'sat/vB';
          const dotColor = s.gradient ? zone.color : s.color;
          const formatted = s.axis === 'vol' ? Math.round(val).toLocaleString() : formatRate(val);
          rowsHtml += `
            <div class="mempool-tt-row">
              <span><i style="background:${dotColor}"></i>${escapeHtml(s.label.replace(/\s*\([^)]*\)/, ''))}</span>
              <strong>${formatted} ${unit}</strong>
            </div>
          `;
        }
        const sats = Math.max(1, Math.round(primaryVal * state.vbytes));
        const usd = state.btcPriceUsd ? ` (${formatUsd((sats / 1e8) * state.btcPriceUsd)})` : '';
        rowsHtml += `<div class="mempool-tt-foot">${state.vbytes} vB est: ${sats.toLocaleString()} sats${escapeHtml(usd)}</div>`;
      }

      el.tooltip.innerHTML = `<div class="mempool-tt-time">${escapeHtml(timeStr + headerExtra)}</div>${rowsHtml}`;
      el.tooltip.hidden = false;

      const ttW = el.tooltip.offsetWidth || 215;
      const ttH = el.tooltip.offsetHeight || 135;
      const left = relX + 16 + ttW > containerW ? Math.max(8, relX - ttW - 14) : relX + 14;
      const top = Math.max(8, Math.min(340 - ttH - 8, relY - ttH / 2));
      el.tooltip.style.left = `${left}px`;
      el.tooltip.style.top = `${top}px`;
    }

    // ---- Boot ----
    updateChartSubtitle();
    updateScaleAvailability();
    loadLive();
    loadHistory(state.period);
    loadHistory('1y', false, true); // background-load yearly benchmarks (1w/1m/yearly high & low)
    connectWebSocket();

    setInterval(() => {
      if (!document.hidden) {
        loadLive(false);
        if (state.period === '2h' || state.period === '24h') {
          loadHistory(state.period, true);
        }
      }
    }, 30000);

    setInterval(updateClockLabel, 5000);
  }

  // ---- Compact (/tools) & Slim (Homepage) Live Widgets ----
  function initMempoolMini(root, isSlim) {
    const el = {
      statusPill: root.querySelector('[data-mp-status]'),
      statusText: root.querySelector('[data-mp-status-text]'),
      gaugeDot: root.querySelector('[data-mp-gauge-dot]'),
      gaugeVal: root.querySelector('[data-mp-gauge-val]'),
      gaugeZone: root.querySelector('[data-mp-gauge-zone]'),
      fastest: root.querySelector('[data-mp-fee-fastest]'),
      halfHour: root.querySelector('[data-mp-fee-halfhour]'),
      hour: root.querySelector('[data-mp-fee-hour]'),
      economy: root.querySelector('[data-mp-fee-economy]'),
      backlog: root.querySelector('[data-mp-backlog]'),
      tipHeight: root.querySelector('[data-mp-tip-height]'),
      range24h: root.querySelector('[data-mp-24h-range]'),
      delta24h: root.querySelector('[data-mp-24h-delta]'),
      spark: root.querySelector('[data-mp-spark]'),
    };

    const mini = {
      fees: null,
      mempool: null,
      tipHeight: null,
      series: [],
    };

    function classifyZone(rate) {
      const r = Number(rate);
      if (!Number.isFinite(r)) return FEE_ZONES[0];
      for (const z of FEE_ZONES) {
        if (r >= z.min && r < z.max) return z;
      }
      return FEE_ZONES[FEE_ZONES.length - 1];
    }

    function gaugeProgress(rate) {
      const r = Math.max(0, Number(rate) || 0);
      const breaks = [0, 2, 8, 20, 50, 150];
      for (let i = 0; i < 5; i++) {
        if (r <= breaks[i + 1]) {
          return (i + (r - breaks[i]) / Math.max(0.01, breaks[i + 1] - breaks[i])) / 5;
        }
      }
      return 1;
    }

    function feeDepth(vsizes, targetVBytes) {
      if (!Array.isArray(vsizes) || !vsizes.length) return 0.1;
      const levels = vsizes.length >= 39 ? FEE_LEVELS : FEE_LEVELS.slice(1);
      let cum = 0;
      for (let i = vsizes.length - 1; i >= 0; i--) {
        const v = Number(vsizes[i]) || 0;
        const lo = levels[i] ?? 0;
        const hi = levels[i + 1] ?? (lo * 1.25 || 1);
        if (v > 0 && cum + v >= targetVBytes) {
          return Math.max(0.1, Number((hi - ((targetVBytes - cum) / v) * (hi - lo)).toFixed(2)));
        }
        cum += v;
      }
      return 0.1;
    }

    async function fetchJsonMini(url, timeoutMs = 9000) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } finally {
        clearTimeout(timer);
      }
    }

    function setMiniStatus(cls, text) {
      if (el.statusPill) {
        el.statusPill.classList.remove('is-live', 'is-polling', 'is-offline');
        el.statusPill.classList.add(cls);
      }
      if (el.statusText) el.statusText.textContent = text;
    }

    function renderMiniLive() {
      if (mini.fees) {
        const fast = Number(mini.fees.fastestFee);
        const z = classifyZone(fast);
        if (el.fastest) el.fastest.textContent = formatRate(fast);
        if (el.halfHour) el.halfHour.textContent = formatRate(mini.fees.halfHourFee);
        if (el.hour) el.hour.textContent = formatRate(mini.fees.hourFee);
        if (el.economy) el.economy.textContent = formatRate(mini.fees.economyFee);
        if (el.gaugeVal) el.gaugeVal.textContent = formatRate(fast);
        if (el.gaugeZone && Number.isFinite(fast)) {
          el.gaugeZone.setAttribute('data-zone', z.key);
          el.gaugeZone.textContent = z.label;
        }
        if (el.gaugeDot && Number.isFinite(fast)) {
          const prog = Math.max(0.02, Math.min(0.98, gaugeProgress(fast)));
          const angle = Math.PI * (1 - prog);
          const baseY = isSlim ? 106 : 108;
          el.gaugeDot.setAttribute('cx', (110 + 88 * Math.cos(angle)).toFixed(1));
          el.gaugeDot.setAttribute('cy', (baseY - 88 * Math.sin(angle)).toFixed(1));
          el.gaugeDot.setAttribute('stroke', z.color);
        }
      }

      if (mini.mempool && el.backlog) {
        const vmb = (Number(mini.mempool.vsize) || 0) / 1e6;
        el.backlog.textContent = `${vmb.toFixed(1)} vMB`;
      }

      if (mini.tipHeight && el.tipHeight) {
        el.tipHeight.textContent = `#${Number(mini.tipHeight).toLocaleString()}`;
      }
    }

    function drawSparkline() {
      if (!el.spark || !mini.series.length) return;
      const vals = mini.series;
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const first = vals[0];
      const last = vals[vals.length - 1];

      if (el.range24h) {
        el.range24h.textContent = `${formatRate(min)}–${formatRate(max)} sat/vB`;
      }
      if (el.delta24h) {
        const pct = first > 0 ? ((last - first) / first) * 100 : 0;
        el.delta24h.textContent = `${pct >= 0 ? '+' : ''}${pct.toFixed(0)}%`;
        el.delta24h.classList.remove('is-hot', 'is-cool');
        if (pct > 3) el.delta24h.classList.add('is-hot');
        else if (pct < -3) el.delta24h.classList.add('is-cool');
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = isSlim ? 84 : Math.max(140, el.spark.parentElement?.clientWidth - 20 || 200);
      const h = isSlim ? 26 : 64;
      el.spark.width = Math.round(w * dpr);
      el.spark.height = Math.round(h * dpr);
      el.spark.style.width = `${w}px`;
      el.spark.style.height = `${h}px`;

      const ctx = el.spark.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const padY = isSlim ? 3 : 6;
      const plotH = Math.max(8, h - padY * 2);
      const yMax = Math.max(2, max * 1.12);
      const mapX = (i) => (vals.length <= 1 ? w / 2 : (i / (vals.length - 1)) * w);
      const mapY = (v) => padY + plotH - Math.max(0, Math.min(1, v / yMax)) * plotH;

      const grad = ctx.createLinearGradient(0, padY + plotH, 0, padY);
      const stops = [
        [0, '#16c784'],
        [2, '#16c784'],
        [6, '#93d900'],
        [15, '#f3d42f'],
        [35, '#ea8c00'],
        [65, '#ea3943'],
      ];
      for (const [rateVal, col] of stops) {
        const t = 1 - Math.max(0, Math.min(1, (mapY(rateVal) - padY) / plotH));
        grad.addColorStop(Math.max(0, Math.min(1, t)), col);
      }

      ctx.beginPath();
      vals.forEach((v, i) => {
        const x = mapX(i);
        const y = mapY(v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = grad;
      ctx.lineWidth = isSlim ? 1.8 : 2.2;
      ctx.lineJoin = 'round';
      ctx.stroke();

      const fillG = ctx.createLinearGradient(0, padY, 0, h);
      fillG.addColorStop(0, 'rgba(243, 212, 47, 0.22)');
      fillG.addColorStop(1, 'rgba(22, 199, 132, 0.01)');
      ctx.lineTo(mapX(vals.length - 1), h);
      ctx.lineTo(mapX(0), h);
      ctx.closePath();
      ctx.fillStyle = fillG;
      ctx.fill();

      // Current-value dot on right edge
      const lastX = mapX(vals.length - 1);
      const lastY = mapY(last);
      ctx.beginPath();
      ctx.arc(Math.min(w - 3, lastX), lastY, isSlim ? 2.4 : 3, 0, Math.PI * 2);
      ctx.fillStyle = classifyZone(last).color;
      ctx.fill();
    }

    async function loadMiniLive() {
      try {
        const reqs = [
          fetchJsonMini(`${MEMPOOL_API}/v1/fees/recommended`),
          fetchJsonMini(`${MEMPOOL_API}/mempool`),
        ];
        if (!isSlim) reqs.push(fetchJsonMini(`${MEMPOOL_API}/blocks/tip/height`).catch(() => null));
        const [fees, mempool, tip] = await Promise.all(reqs);
        if (fees) mini.fees = fees;
        if (mempool) mini.mempool = mempool;
        if (tip) mini.tipHeight = Number(tip);
        setMiniStatus('is-polling', 'Live');
        renderMiniLive();
      } catch {
        try {
          const proxy = await fetchJsonMini('/api/mempool?type=live', 10000);
          if (proxy?.fees) mini.fees = proxy.fees;
          if (proxy?.mempool) mini.mempool = proxy.mempool;
          if (Array.isArray(proxy?.blocks) && proxy.blocks[0]?.height) mini.tipHeight = proxy.blocks[0].height;
          setMiniStatus('is-polling', 'Live');
          renderMiniLive();
        } catch {
          setMiniStatus('is-offline', 'Offline');
        }
      }
    }

    async function loadMiniHistory() {
      try {
        let raw = await fetchJsonMini(`${MEMPOOL_API}/v1/statistics/24h`, 10000);
        if (!Array.isArray(raw) || !raw.length) {
          const proxy = await fetchJsonMini('/api/mempool?type=history&period=24h', 10000);
          raw = Array.isArray(proxy?.stats) ? proxy.stats : [];
        }
        const sorted = raw
          .filter((r) => r && Number.isFinite(Number(r.added)) && Array.isArray(r.vsizes))
          .sort((a, b) => a.added - b.added);
        const sampled = downsample(sorted, isSlim ? 32 : 64);
        mini.series = sampled.map((r) => feeDepth(r.vsizes, 500000));
        drawSparkline();
      } catch {
        // Non-fatal: sparkline stays empty
      }
    }

    loadMiniLive();
    loadMiniHistory();

    if (!isSlim && typeof WebSocket !== 'undefined') {
      try {
        const ws = new WebSocket(MEMPOOL_WS);
        ws.addEventListener('open', () => {
          setMiniStatus('is-live', 'Live · WS');
          ws.send(JSON.stringify({ action: 'want', data: ['stats', 'blocks'] }));
        });
        ws.addEventListener('message', (ev) => {
          let m;
          try { m = JSON.parse(ev.data); } catch { return; }
          if (!m || typeof m !== 'object') return;
          let dirty = false;
          if (m.fees) {
            mini.fees = { ...(mini.fees || {}), ...m.fees };
            dirty = true;
          }
          if (m.mempoolInfo) {
            mini.mempool = {
              count: Number(m.mempoolInfo.size ?? mini.mempool?.count ?? 0),
              vsize: Number(m.mempoolInfo.bytes ?? mini.mempool?.vsize ?? 0),
            };
            dirty = true;
          }
          if (m.block?.height) {
            mini.tipHeight = Number(m.block.height);
            dirty = true;
          }
          if (dirty) renderMiniLive();
        });
        ws.addEventListener('close', () => setMiniStatus('is-polling', 'Live'));
      } catch {
        // Polling fallback remains active
      }
    }

    if (!isSlim) {
      let resizeTimer = null;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(drawSparkline, 120);
      });
    }

    setInterval(() => {
      if (!document.hidden) loadMiniLive();
    }, 45000);
  }

  // ---- Pure Helpers ----
  function downsample(arr, maxPoints) {
    if (!Array.isArray(arr) || arr.length <= maxPoints) return arr || [];
    const step = (arr.length - 1) / (maxPoints - 1);
    const out = [];
    for (let i = 0; i < maxPoints; i++) out.push(arr[Math.round(i * step)]);
    return out;
  }

  function buildYTicks(maxVal, useLog) {
    if (useLog) {
      const candidates = [0, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000];
      return candidates.filter((v) => v <= maxVal * 1.05);
    }
    const count = 5;
    const rawStep = maxVal / count;
    const mag = Math.pow(10, Math.floor(Math.log10(Math.max(0.01, rawStep))));
    const norm = rawStep / mag;
    const nice = norm <= 1.5 ? 1 : norm <= 3 ? 2 : norm <= 7 ? 5 : 10;
    const step = nice * mag;
    const ticks = [];
    for (let v = 0; v <= maxVal + step * 0.1; v += step) ticks.push(Number(v.toFixed(2)));
    return ticks;
  }

  function formatAxisVal(v, unit) {
    if (unit === 'vMB') return v >= 10 ? `${Math.round(v)}M` : `${v.toFixed(1)}M`;
    if (v >= 10) return `${Math.round(v)}`;
    return v % 1 === 0 ? `${v}` : v.toFixed(1);
  }

  function formatTimeLabel(tsSec, period) {
    const d = new Date(tsSec * 1000);
    if (period === '2h' || period === '24h') {
      return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
    }
    if (period === '1y') {
      return d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
    }
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function formatBenchDate(tsSec) {
    if (!tsSec) return '—';
    return new Date(tsSec * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatRate(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return '—';
    if (n >= 100) return String(Math.round(n));
    if (n >= 1) return n.toFixed(1).replace(/\.0$/, '');
    return n.toFixed(2).replace(/0$/, '');
  }

  function formatUsd(val) {
    if (!Number.isFinite(val)) return '—';
    if (val < 0.01) return '<$0.01';
    if (val < 10) return `$${val.toFixed(2)}`;
    return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function formatRelativeTime(tsSec) {
    if (!tsSec) return '—';
    const diff = Math.max(0, Math.floor(Date.now() / 1000) - tsSec);
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    return `${Math.floor(diff / 3600)}h ago`;
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, '&#39;');
  }
})();
