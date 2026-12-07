'use strict';
const LWC = window.LightweightCharts;

const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT', 'HYPEUSDT', 'ZECUSDT'];
let currentSymbol = 'BTCUSDT';
const lastGoodAt = {};   // symbol -> Date of last successful load

// 缩放与拖动全部开启（滚轮缩放、按住拖动、触摸拖动、双指缩放）
const chartOpts = {
  layout: { background: { color: '#10151d' }, textColor: '#9fb0c6', fontSize: 11 },
  grid: { vertLines: { color: '#1a2230' }, horzLines: { color: '#1a2230' } },
  timeScale: { timeVisible: true, secondsVisible: false, borderColor: '#243145' },
  rightPriceScale: { borderColor: '#243145' },
  autoSize: true,
  handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
  handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
};
const candleOpts = {
  upColor: '#26a69a', downColor: '#ef5350',
  wickUpColor: '#26a69a', wickDownColor: '#ef5350',
  borderVisible: false,
};

function fmtPrice(n) {
  if (n === null || n === undefined || isNaN(n)) return '-';
  const a = Math.abs(n);
  const d = a >= 100 ? 2 : a >= 1 ? 3 : a >= 0.01 ? 5 : 7;
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: Math.min(d, 2), maximumFractionDigits: d });
}
const bjFmt = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
});
function fmtBJ(sec) { return bjFmt.format(new Date(sec * 1000)); }
function fmtBJiso(iso) { return bjFmt.format(new Date(iso)); }

// 刷新时保住用户当前的缩放/拖动位置（首次加载才设定默认范围）
function preserveRange(chart, applyDefault) {
  const ts = chart.timeScale();
  const prev = ts.getVisibleLogicalRange();
  return (isFirst) => {
    if (isFirst || !prev) applyDefault();
    else { try { ts.setVisibleLogicalRange(prev); } catch (e) { applyDefault(); } }
  };
}
// ---------------- Waves chart ----------------
const wavesChart = LWC.createChart(document.getElementById('chart-waves'), chartOpts);
const wavesCandles = wavesChart.addSeries(LWC.CandlestickSeries, candleOpts);
const wavesBand = wavesChart.addSeries(LWC.LineSeries, { color: '#f0b90b', lineWidth: 2, priceLineVisible: false, lastValueVisible: false });
let wavesMarkers = null;
let wavesPriceLines = [];
let wavesLoaded = false;

function updateWaves(w) {
  const restore = preserveRange(wavesChart, () => {
    const n = w.candles.length;
    wavesChart.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - 240), to: n + 2 });
  });
  wavesCandles.setData(w.candles);
  wavesBand.setData(w.band);
  const markers = w.trades.map(t => ({
    time: t.time,
    position: t.direction === 'long' ? 'belowBar' : 'aboveBar',
    shape: t.direction === 'long' ? 'arrowUp' : 'arrowDown',
    color: t.direction === 'long' ? '#37c978' : '#f0526b',
    text: t.direction === 'long' ? '多' : '空',
  }));
  if (!wavesMarkers) wavesMarkers = LWC.createSeriesMarkers(wavesCandles, markers);
  else wavesMarkers.setMarkers(markers);
  wavesPriceLines.forEach(pl => wavesCandles.removePriceLine(pl));
  wavesPriceLines = [];
  const open = [...w.trades].reverse().find(t => t.status === 'open');
  if (open) {
    wavesPriceLines.push(wavesCandles.createPriceLine({ price: open.stop, color: '#f0526b', lineWidth: 1, lineStyle: LWC.LineStyle.Dashed, title: '止损' }));
    open.targets.forEach((tg, i) => {
      wavesPriceLines.push(wavesCandles.createPriceLine({ price: tg.price, color: tg.hit ? '#37c978' : '#5f7089', lineWidth: 1, lineStyle: LWC.LineStyle.Dotted, title: '目标' + (i + 1) }));
    });
  }
  restore(!wavesLoaded);
  wavesLoaded = true;
}

// ---------------- Liquidity chart ----------------
const liqChart = LWC.createChart(document.getElementById('chart-liq'), chartOpts);
const liqCandles = liqChart.addSeries(LWC.CandlestickSeries, candleOpts);
let liqMarkers = null;
let liqPriceLines = [];
let liqLoaded = false;

function updateLiquidity(l) {
  const restore = preserveRange(liqChart, () => {
    const n = l.candles.length;
    liqChart.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - 300), to: n + 2 });
  });
  liqCandles.setData(l.candles);
  liqPriceLines.forEach(pl => liqCandles.removePriceLine(pl));
  liqPriceLines = [];
  const lastTime = l.candles.length ? l.candles[l.candles.length - 1].time : 0;
  const pools = l.pools
    .filter(p => Math.abs(p.level / (l.candles[l.candles.length - 1] || { close: p.level }).close - 1) <= 0.20)
    .filter(p => !p.swept || lastTime - p.swept_time <= 200 * 300)
    .slice(-40);
  for (const p of pools) {
    const base = p.type === 'high' ? '240,82,107' : '55,201,120';
    const alpha = p.swept ? 0.25 : 0.35 + 0.6 * (p.intensity || 0);
    liqPriceLines.push(liqCandles.createPriceLine({
      price: p.level,
      color: `rgba(${base},${alpha.toFixed(2)})`,
      lineWidth: p.swept ? 1 : 2,
      lineStyle: p.swept ? LWC.LineStyle.Dashed : LWC.LineStyle.Solid,
      title: p.type === 'high' ? '池·高' : '池·低',
      axisLabelVisible: !p.swept,
    }));
  }
  const markers = l.signals.map(s => ({
    time: s.time,
    position: s.direction === 'long' ? 'belowBar' : 'aboveBar',
    shape: s.direction === 'long' ? 'arrowUp' : 'arrowDown',
    color: s.direction === 'long' ? '#37c978' : '#f0526b',
    text: '反转',
  }));
  if (!liqMarkers) liqMarkers = LWC.createSeriesMarkers(liqCandles, markers);
  else liqMarkers.setMarkers(markers);
  restore(!liqLoaded);
  liqLoaded = true;
}

// ---------------- Hologram chart ----------------
const holoChart = LWC.createChart(document.getElementById('chart-holo'), chartOpts);
const holoCandles = holoChart.addSeries(LWC.CandlestickSeries, candleOpts);
const holoOverlay = document.getElementById('holo-overlay');
let holoData = null;
let holoLoaded = false;

function drawHologram() {
  if (!holoData) return;
  const wrap = holoOverlay.parentElement;
  const w = wrap.clientWidth, h = wrap.clientHeight;
  const dpr = window.devicePixelRatio || 1;
  if (holoOverlay.width !== Math.round(w * dpr)) { holoOverlay.width = Math.round(w * dpr); holoOverlay.height = Math.round(h * dpr); }
  const ctx = holoOverlay.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const ts = holoChart.timeScale();
  for (const win of holoData.windows) {
    const x1 = ts.timeToCoordinate(win.start_time);
    const x2 = ts.timeToCoordinate(win.end_time + 86400);
    if (x1 === null || x2 === null) continue;
    for (const bin of win.bins) {
      if (bin.intensity < 0.15) continue;
      const y1 = holoCandles.priceToCoordinate(bin.price_high);
      const y2 = holoCandles.priceToCoordinate(bin.price_low);
      if (y1 === null || y2 === null) continue;
      ctx.fillStyle = bin.color;
      ctx.fillRect(x1, y1, Math.max(x2 - x1, 1), Math.max(y2 - y1, 1));
    }
    const pocY = holoCandles.priceToCoordinate(win.poc);
    if (pocY !== null) {
      ctx.fillStyle = 'rgba(240,185,11,0.85)';
      ctx.fillRect(x1, pocY, Math.max(x2 - x1, 1), 1);
    }
  }
}

function updateHologram(hg) {
  const restore = preserveRange(holoChart, () => holoChart.timeScale().fitContent());
  holoCandles.setData(hg.candles);
  holoData = hg;
  restore(!holoLoaded);
  holoLoaded = true;
  requestAnimationFrame(drawHologram);
}
holoChart.timeScale().subscribeVisibleLogicalRangeChange(() => requestAnimationFrame(drawHologram));
new ResizeObserver(() => requestAnimationFrame(drawHologram)).observe(holoOverlay.parentElement);

// ---------------- Log + consensus ----------------
function updateLog(signals) {
  const body = document.getElementById('log-body');
  body.innerHTML = signals.map(s => {
    const targets = (s.targets || []).map(t =>
      `<span class="${t.hit ? 'hit' : ''}">${fmtPrice(t.price)}${t.hit ? ' ✓' : ''}</span>`).join(' / ') || '-';
    return `<tr>
      <td>${fmtBJ(s.time)}</td>
      <td>${s.module}</td>
      <td class="${s.direction === 'long' ? 'dir-long' : 'dir-short'}">${s.direction === 'long' ? '做多' : '做空'}</td>
      <td>${fmtPrice(s.entry)}</td>
      <td>${fmtPrice(s.stop)}</td>
      <td>${targets}</td>
      <td class="status">${s.status}</td>
    </tr>`;
  }).join('');
}

function updateConsensus(c, trendLabel) {
  const el = document.getElementById('consensus');
  el.className = '';
  const comp = c.components || {};
  const name = d => d === 'long' ? '多' : d === 'short' ? '空' : '—';
  if (c.active) {
    el.classList.add(c.direction === 'long' ? 'active-long' : 'active-short');
    const ct = c.component_times || {};
    el.innerHTML = `⚠ 三模块方向一致：<b>${c.direction === 'long' ? '做多' : '做空'}</b>` +
      `<span class="detail">一致自 ${ct.waves_flip ? fmtBJ(c.aligned_since) : '-'} 起 · ` +
      `Waves 翻转 ${ct.waves_flip ? fmtBJ(ct.waves_flip) : '-'} · 流动性信号 ${ct.liquidity_signal ? fmtBJ(ct.liquidity_signal) : '-'} · 日线趋势确认 ${ct.hologram_trend ? fmtBJ(ct.hologram_trend) : '-'}</span>`;
  } else {
    el.innerHTML = `三模块暂未一致` +
      `<span class="detail">Waves ${name(comp.waves)} · 流动性 ${name(comp.liquidity)} · 日线趋势 ${trendLabel || '-'}（${name(comp.hologram)}）</span>`;
  }
}

// ---------------- Symbol switching + refresh ----------------
const nav = document.getElementById('symbols');
for (const sym of SYMBOLS) {
  const b = document.createElement('button');
  b.textContent = sym.replace('USDT', '');
  b.dataset.symbol = sym;
  if (sym === currentSymbol) b.classList.add('active');
  b.addEventListener('click', () => {
    if (sym === currentSymbol) return;
    currentSymbol = sym;
    nav.querySelectorAll('button').forEach(x => x.classList.toggle('active', x.dataset.symbol === sym));
    wavesLoaded = liqLoaded = holoLoaded = false;
    refresh();
  });
  nav.appendChild(b);
}

async function fetchSymbol(sym) {
  const bust = `?t=${Date.now()}`;
  let res = await fetch(`data/symbols/${sym}.json${bust}`).catch(() => null);
  if ((!res || !res.ok) && sym === 'BTCUSDT') {
    res = await fetch(`data/latest.json${bust}`).catch(() => null);
  }
  if (!res || !res.ok) throw new Error('fetch failed');
  return res.json();
}

async function refresh() {
  const sym = currentSymbol;
  const meta = document.getElementById('meta');
  const stale = document.getElementById('stale');
  try {
    const data = await fetchSymbol(sym);
    if (sym !== currentSymbol) return; // 用户已切走
    updateWaves(data.waves);
    updateLiquidity(data.liquidity);
    updateHologram(data.hologram);
    updateLog(data.signals);
    updateConsensus(data.consensus, data.hologram.trend.label);
    lastGoodAt[sym] = new Date();
    stale.hidden = true;
    meta.textContent = `${sym} · 数据时间 ${fmtBJiso(data.meta.generated_at)}（北京时间）· ${data.meta.data_source || ''}`;
  } catch (e) {
    if (sym !== currentSymbol) return;
    if (lastGoodAt[sym]) {
      stale.hidden = false;
      stale.textContent = `数据更新失败，显示上次成功数据（${bjFmt.format(lastGoodAt[sym])}）`;
    } else {
      meta.textContent = `${sym} · 数据加载失败，60 秒后自动重试…`;
    }
  }
}
refresh();
setInterval(refresh, 60000);
setInterval(drawHologram, 2000);
