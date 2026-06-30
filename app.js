/* ═══════════════════════════════════════════════════════════════════
   ECOSIM PRO — Main Application Logic
   Economic Simulator Dashboard v4.2.1
   ═══════════════════════════════════════════════════════════════════ */

'use strict';

// ═══════════════════════════════════════════════════════════════════
// 1. STATE & CONFIGURATION
// ═══════════════════════════════════════════════════════════════════

const STATE = {
  simYear: 2024,
  simQuarter: 1,
  tick: 0,
  speed: 1, // 1, 2, 4
  paused: false,
  activeView: 'dashboard',
  gdpMode: 'real',
  cpuLoad: 23,
  memLoad: 4.2,
  riskLevel: 72.4,

  // Economic data series (48 quarters = 12 years history)
  data: {
    gdpReal:       [],
    gdpNominal:    [],
    cpi:           [],
    interestRate:  [],
    unemployment:  [],
    tradeBalance:  [],
    m2:            [],
    stockIndex:    [],
    fdi:           [],
    quarters:      [],
  },

  // Forex
  forex: [
    { pair: 'USD/VND', rate: 24850, change: +0.12 },
    { pair: 'EUR/VND', rate: 27120, change: -0.08 },
    { pair: 'CNY/VND', rate: 3410,  change: +0.22 },
    { pair: 'JPY/VND', rate: 163,   change: -0.15 },
    { pair: 'KRW/VND', rate: 17.8,  change: +0.05 },
    { pair: 'USD/EUR', rate: 1.091, change: +0.06 },
  ],

  // Commodities
  commodities: [
    { icon: '🛢️', name: 'Dầu Brent', en: 'Brent Crude', price: '$82.40', unit: '/bbl', change: +1.2 },
    { icon: '🥇', name: 'Vàng',       en: 'Gold',       price: '$2,318', unit: '/oz',  change: +0.8 },
    { icon: '🌾', name: 'Gạo',        en: 'Rice',       price: '$645',   unit: '/ton', change: -0.3 },
    { icon: '🔩', name: 'Thép',       en: 'Steel',      price: '$812',   unit: '/ton', change: -1.1 },
    { icon: '☕', name: 'Cà Phê',    en: 'Coffee',     price: '$4,120', unit: '/ton', change: +2.4 },
    { icon: '🦐', name: 'Tôm',        en: 'Shrimp',     price: '$8,900', unit: '/ton', change: +0.6 },
  ],

  // Sectors
  sectors: [
    { icon: '🏗️', name: 'Xây dựng',    en: 'Construction', change: +4.2,  share: 8.1 },
    { icon: '🏭', name: 'Sản xuất',     en: 'Manufacturing', change: +7.8, share: 24.3 },
    { icon: '🌾', name: 'Nông nghiệp',  en: 'Agriculture',  change: +3.1,  share: 12.4 },
    { icon: '🏦', name: 'Tài chính',    en: 'Finance',      change: +9.2,  share: 7.8  },
    { icon: '🖥️', name: 'CNTT',        en: 'IT/Tech',       change: +12.4, share: 6.2  },
    { icon: '⚡', name: 'Năng lượng',   en: 'Energy',       change: -1.8,  share: 5.4  },
    { icon: '🛍️', name: 'Bán lẻ',      en: 'Retail',       change: +5.6,  share: 9.3  },
    { icon: '🚢', name: 'Vận tải',      en: 'Logistics',    change: +3.9,  share: 4.8  },
    { icon: '🏥', name: 'Y tế',         en: 'Healthcare',   change: +6.1,  share: 5.1  },
  ],

  // Policy sliders
  fiscal: [
    { id: 'gov-spend',  name: 'Chi tiêu Chính phủ (% GDP)', val: 25.0, min: 15, max: 40, step: 0.5 },
    { id: 'tax-rate',   name: 'Thuế suất Doanh nghiệp (%)',  val: 20.0, min: 10, max: 35, step: 0.5 },
    { id: 'deficit',    name: 'Thâm hụt ngân sách (% GDP)', val: 4.2,  min: 0,  max: 12, step: 0.1 },
  ],
  monetary: [
    { id: 'cb-rate',    name: 'Lãi suất Ngân hàng TW (%)',  val: 5.5,  min: 0,  max: 15, step: 0.25 },
    { id: 'rrr',        name: 'Dự trữ bắt buộc (%)',        val: 8.0,  min: 3,  max: 20, step: 0.5  },
    { id: 'qe',         name: 'Nới lỏng định lượng ($B)',   val: 12.0, min: 0,  max: 100, step: 2    },
  ],

  // Scenarios
  scenarios: [
    { name: 'Cơ sở', en: 'Base Case', desc: 'Tăng trưởng ổn định 6–7% GDP', prob: 55, color: '#8b5cf6' },
    { name: 'Lạc quan', en: 'Bull Case', desc: 'Bùng nổ xuất khẩu, FDI tăng mạnh', prob: 25, color: '#10b981' },
    { name: 'Bi quan', en: 'Bear Case', desc: 'Suy thoái toàn cầu, lạm phát cao', prob: 15, color: '#f43f5e' },
    { name: 'Cực đoan', en: 'Tail Risk', desc: 'Khủng hoảng tài chính hệ thống', prob: 5,  color: '#fbbf24' },
  ],

  terminalHistory: [],
  terminalHistoryIdx: -1,
};

// ═══════════════════════════════════════════════════════════════════
// 2. DATA GENERATION — Seeded random walk economic model
// ═══════════════════════════════════════════════════════════════════

function generateInitialData() {
  let gdpReal = 350;       // USD billion
  let gdpNominal = 350;
  let cpi = 2.1;
  let ir = 4.0;
  let unemp = 5.8;
  let trade = -2.0;
  let m2 = 580;
  let stock = 980;
  let fdi = 2.5;
  const nowQ = 48;

  for (let i = 0; i < nowQ; i++) {
    const yr = 2012 + Math.floor(i / 4);
    const q = (i % 4) + 1;
    STATE.data.quarters.push(`${yr} Q${q}`);

    const shock = (Math.random() - 0.49) * 0.012;
    gdpReal    *= (1 + 0.016 + shock);
    gdpNominal *= (1 + 0.022 + shock * 1.2);
    cpi        = Math.max(0.5, cpi + (Math.random() - 0.48) * 0.4);
    ir         = Math.max(0.5, ir  + (Math.random() - 0.5)  * 0.3);
    unemp      = Math.max(2.5, Math.min(12, unemp + (Math.random() - 0.52) * 0.5));
    trade      = trade + (Math.random() - 0.48) * 1.2;
    m2         *= (1 + 0.025 + (Math.random() - 0.48) * 0.015);
    stock      *= (1 + 0.018 + (Math.random() - 0.48) * 0.04);
    fdi        = Math.max(0.5, fdi + (Math.random() - 0.45) * 0.8);

    STATE.data.gdpReal.push(+gdpReal.toFixed(1));
    STATE.data.gdpNominal.push(+gdpNominal.toFixed(1));
    STATE.data.cpi.push(+cpi.toFixed(2));
    STATE.data.interestRate.push(+ir.toFixed(2));
    STATE.data.unemployment.push(+unemp.toFixed(2));
    STATE.data.tradeBalance.push(+trade.toFixed(2));
    STATE.data.m2.push(+m2.toFixed(1));
    STATE.data.stockIndex.push(+stock.toFixed(0));
    STATE.data.fdi.push(+fdi.toFixed(2));
  }

  // Set current values
  STATE.cpi       = STATE.data.cpi[nowQ - 1];
  STATE.ir        = STATE.data.interestRate[nowQ - 1];
  STATE.unemp     = STATE.data.unemployment[nowQ - 1];
  STATE.gdp       = STATE.data.gdpReal[nowQ - 1];
  STATE.trade     = STATE.data.tradeBalance[nowQ - 1];
  STATE.m2        = STATE.data.m2[nowQ - 1];
  STATE.stock     = STATE.data.stockIndex[nowQ - 1];
  STATE.fdi       = STATE.data.fdi[nowQ - 1];
}

function tickEconomy() {
  const d = STATE.data;
  const last = i => d[i][d[i].length - 1];
  const shock = () => (Math.random() - 0.49) * 0.008;

  const newGdpR   = +(last('gdpReal')    * (1 + 0.014 + shock())).toFixed(1);
  const newGdpN   = +(last('gdpNominal') * (1 + 0.02  + shock() * 1.3)).toFixed(1);
  const newCpi    = +Math.max(0.5, last('cpi')          + (Math.random() - 0.48) * 0.25).toFixed(2);
  const newIr     = +Math.max(0.5, last('interestRate') + (Math.random() - 0.5)  * 0.15).toFixed(2);
  const newUnemp  = +Math.max(2.5, Math.min(12, last('unemployment') + (Math.random()-0.52)*0.3)).toFixed(2);
  const newTrade  = +(last('tradeBalance') + (Math.random()-0.48)*0.8).toFixed(2);
  const newM2     = +(last('m2')           * (1 + 0.022 + (Math.random()-0.48)*0.01)).toFixed(1);
  const newStock  = +(last('stockIndex')   * (1 + 0.015 + (Math.random()-0.48)*0.03)).toFixed(0);
  const newFdi    = +Math.max(0.5, last('fdi') + (Math.random()-0.45)*0.5).toFixed(2);

  // Advance quarter/year
  STATE.simQuarter++;
  if (STATE.simQuarter > 4) { STATE.simQuarter = 1; STATE.simYear++; }
  STATE.tick++;

  const qLabel = `${STATE.simYear} Q${STATE.simQuarter}`;
  d.quarters.push(qLabel);
  d.gdpReal.push(newGdpR);
  d.gdpNominal.push(newGdpN);
  d.cpi.push(newCpi);
  d.interestRate.push(newIr);
  d.unemployment.push(newUnemp);
  d.tradeBalance.push(newTrade);
  d.m2.push(newM2);
  d.stockIndex.push(+newStock);
  d.fdi.push(newFdi);

  // Keep 60 quarters max
  const MAX = 60;
  Object.keys(d).forEach(k => { if (d[k].length > MAX) d[k].shift(); });

  // Update forex with slight noise
  STATE.forex.forEach(f => {
    f.rate *= (1 + (Math.random() - 0.5) * 0.002);
    f.change = +((Math.random() - 0.5) * 0.5).toFixed(2);
    f.rate = +f.rate.toFixed(f.rate > 1000 ? 0 : 3);
  });

  // Update commodities
  STATE.commodities.forEach(c => {
    c.change = +((Math.random() - 0.48) * 3).toFixed(1);
  });

  // Update KPIs
  STATE.gdp   = newGdpR;
  STATE.cpi   = newCpi;
  STATE.ir    = newIr;
  STATE.unemp = newUnemp;
  STATE.trade = newTrade;
  STATE.stock = +newStock;
  STATE.m2    = newM2;

  // Risk level
  STATE.riskLevel = Math.max(20, Math.min(95, STATE.riskLevel + (Math.random() - 0.5) * 4));
  STATE.cpuLoad   = Math.max(10, Math.min(90, STATE.cpuLoad + (Math.random() - 0.5) * 8));
  STATE.memLoad   = +Math.max(2, Math.min(12, STATE.memLoad + (Math.random() - 0.5) * 0.3)).toFixed(1);
}

// ═══════════════════════════════════════════════════════════════════
// 3. D3.js CHART RENDERERS
// ═══════════════════════════════════════════════════════════════════

const COLORS = {
  purple:  '#8b5cf6',
  purple2: '#a78bfa',
  cyan:    '#06b6d4',
  emerald: '#10b981',
  rose:    '#f43f5e',
  amber:   '#fbbf24',
};

function getChartDims(containerId, defaultH = 180) {
  const el = document.getElementById(containerId);
  const svg = el ? el.querySelector('svg') : null;
  if (!svg) return { w: 400, h: defaultH, m: { top: 10, right: 20, bottom: 24, left: 42 } };
  const w = svg.clientWidth || svg.parentElement.clientWidth || 400;
  const h = +svg.getAttribute('height') || defaultH;
  return { w, h, m: { top: 10, right: 20, bottom: 24, left: 42 } };
}

function drawLineAreaChart(svgId, dataKey, color, label, opts = {}) {
  const d = STATE.data;
  const series = d[dataKey];
  const quarters = d.quarters;
  const n = Math.min(series.length, 20); // show last 20 quarters
  const ys = series.slice(-n);
  const xs = quarters.slice(-n);

  const svg = d3.select(`#${svgId}`);
  svg.selectAll('*').remove();

  const el = document.getElementById(svgId);
  const W = el.clientWidth || el.parentElement.clientWidth || 500;
  const H = +el.getAttribute('height') || 180;
  const m = { top: 12, right: opts.right || 20, bottom: 26, left: opts.left || 46 };
  const iW = W - m.left - m.right;
  const iH = H - m.top - m.bottom;

  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);

  // Scales
  const xScale = d3.scalePoint().domain(xs).range([0, iW]);
  const yMin = d3.min(ys) * (opts.yPad || 0.95);
  const yMax = d3.max(ys) * 1.05;
  const yScale = d3.scaleLinear().domain([yMin, yMax]).range([iH, 0]);

  // Grid
  g.append('g').attr('class', 'd3-grid')
    .call(d3.axisLeft(yScale).ticks(4).tickSize(-iW).tickFormat(''))
    .call(gg => gg.select('.domain').remove());

  // Gradient def
  const gradId = `grad-${svgId}`;
  const defs = svg.append('defs');
  const grad = defs.append('linearGradient').attr('id', gradId)
    .attr('x1', '0').attr('y1', '0').attr('x2', '0').attr('y2', '1');
  grad.append('stop').attr('offset', '0%').attr('stop-color', color).attr('stop-opacity', 0.4);
  grad.append('stop').attr('offset', '100%').attr('stop-color', color).attr('stop-opacity', 0.01);

  // Area
  const area = d3.area()
    .x((d, i) => xScale(xs[i]))
    .y0(iH).y1(d => yScale(d))
    .curve(d3.curveCatmullRom.alpha(0.5));

  g.append('path').datum(ys).attr('class', 'd3-area')
    .attr('fill', `url(#${gradId})`)
    .attr('d', area);

  // Line
  const line = d3.line()
    .x((d, i) => xScale(xs[i]))
    .y(d => yScale(d))
    .curve(d3.curveCatmullRom.alpha(0.5));

  g.append('path').datum(ys).attr('class', 'd3-line')
    .attr('stroke', color)
    .attr('stroke-width', 2)
    .attr('d', line)
    .attr('filter', `drop-shadow(0 0 4px ${color}66)`);

  // Latest point glow
  const lastX = xScale(xs[n-1]);
  const lastY = yScale(ys[n-1]);
  g.append('circle').attr('cx', lastX).attr('cy', lastY).attr('r', 4)
    .attr('fill', color).attr('stroke', '#fff').attr('stroke-width', 1.5)
    .attr('filter', `drop-shadow(0 0 6px ${color})`);

  // If second series
  if (opts.series2) {
    const ys2 = d[opts.series2.key].slice(-n);
    const line2 = d3.line()
      .x((d, i) => xScale(xs[i]))
      .y(d => yScale(d))
      .curve(d3.curveCatmullRom.alpha(0.5));
    g.append('path').datum(ys2).attr('class', 'd3-line')
      .attr('stroke', opts.series2.color)
      .attr('stroke-width', 1.8)
      .attr('stroke-dasharray', opts.series2.dash || null)
      .attr('d', line2)
      .attr('filter', `drop-shadow(0 0 4px ${opts.series2.color}66)`);
  }

  // Axes
  const xAxis = g.append('g').attr('class', 'd3-axis').attr('transform', `translate(0,${iH})`)
    .call(d3.axisBottom(xScale).tickValues(xs.filter((_, i) => i % 4 === 0))
      .tickSize(3).tickFormat(d => d.split(' ')[0]));
  xAxis.select('.domain').attr('stroke', 'rgba(139,92,246,0.1)');

  const yFmt = opts.yFmt || (v => d3.format(',.0f')(v));
  const yAxis = g.append('g').attr('class', 'd3-axis')
    .call(d3.axisLeft(yScale).ticks(4).tickSize(3).tickFormat(yFmt));
  yAxis.select('.domain').attr('stroke', 'rgba(139,92,246,0.1)');
}

function drawBarChart(svgId, dataKey, color, opts = {}) {
  const d = STATE.data;
  const series = d[dataKey];
  const quarters = d.quarters;
  const n = Math.min(series.length, 16);
  const ys = series.slice(-n);
  const xs = quarters.slice(-n);

  const svg = d3.select(`#${svgId}`);
  svg.selectAll('*').remove();

  const el = document.getElementById(svgId);
  const W = el.clientWidth || el.parentElement.clientWidth || 500;
  const H = +el.getAttribute('height') || 160;
  const m = { top: 10, right: 16, bottom: 26, left: 46 };
  const iW = W - m.left - m.right;
  const iH = H - m.top - m.bottom;

  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);

  const xScale = d3.scaleBand().domain(xs).range([0, iW]).padding(0.25);
  const yMin = Math.min(0, d3.min(ys));
  const yMax = Math.max(0, d3.max(ys)) * 1.1;
  const yScale = d3.scaleLinear().domain([yMin, yMax]).range([iH, 0]);

  // Grid
  g.append('g').attr('class', 'd3-grid')
    .call(d3.axisLeft(yScale).ticks(4).tickSize(-iW).tickFormat(''))
    .call(gg => gg.select('.domain').remove());

  // Zero line
  g.append('line')
    .attr('x1', 0).attr('x2', iW)
    .attr('y1', yScale(0)).attr('y2', yScale(0))
    .attr('stroke', 'rgba(139,92,246,0.2)').attr('stroke-width', 1);

  // Bars
  const posColor = opts.posColor || color;
  const negColor = opts.negColor || '#f43f5e';

  g.selectAll('.bar').data(ys).enter().append('rect')
    .attr('class', 'bar')
    .attr('x', (d, i) => xScale(xs[i]))
    .attr('width', xScale.bandwidth())
    .attr('y', d => d >= 0 ? yScale(d) : yScale(0))
    .attr('height', d => Math.abs(yScale(d) - yScale(0)))
    .attr('fill', d => d >= 0 ? posColor : negColor)
    .attr('rx', 2)
    .attr('opacity', (d, i) => 0.5 + (i / n) * 0.5)
    .attr('filter', (d, i) => i === n-1 ? `drop-shadow(0 0 6px ${posColor})` : null);

  // Axes
  const xAxis = g.append('g').attr('class', 'd3-axis').attr('transform', `translate(0,${iH})`)
    .call(d3.axisBottom(xScale).tickValues(xs.filter((_, i) => i % 4 === 0))
      .tickSize(3).tickFormat(d => d.split(' ')[0]));
  xAxis.select('.domain').attr('stroke', 'rgba(139,92,246,0.1)');

  const yFmt = opts.yFmt || (v => d3.format('+.1f')(v));
  g.append('g').attr('class', 'd3-axis')
    .call(d3.axisLeft(yScale).ticks(4).tickSize(3).tickFormat(yFmt))
    .select('.domain').attr('stroke', 'rgba(139,92,246,0.1)');
}

function drawYieldCurve() {
  const maturities = [0.25, 0.5, 1, 2, 3, 5, 7, 10, 20, 30];
  const base = STATE.ir || 5.5;
  const spread = (m) => {
    // Slightly inverted curve at short end, then normal
    if (m < 1) return base - 0.4 + m * 0.2 + (Math.random() * 0.05 - 0.025);
    if (m < 5) return base + Math.log(m) * 0.4 + (Math.random() * 0.1 - 0.05);
    return base + Math.log(m) * 0.5 + (Math.random() * 0.1 - 0.05);
  };
  const yields = maturities.map(m => +spread(m).toFixed(2));

  const svg = d3.select('#yield-chart');
  svg.selectAll('*').remove();

  const el = document.getElementById('yield-chart');
  const W = el.clientWidth || 300;
  const H = +el.getAttribute('height') || 180;
  const m = { top: 10, right: 16, bottom: 26, left: 38 };
  const iW = W - m.left - m.right;
  const iH = H - m.top - m.bottom;

  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);
  const xScale = d3.scaleLinear().domain([0.25, 30]).range([0, iW]);
  const yScale = d3.scaleLinear().domain([
    d3.min(yields) * 0.95, d3.max(yields) * 1.05
  ]).range([iH, 0]);

  g.append('g').attr('class', 'd3-grid')
    .call(d3.axisLeft(yScale).ticks(4).tickSize(-iW).tickFormat(''))
    .call(gg => gg.select('.domain').remove());

  const gradId = 'yield-grad';
  const defs = svg.append('defs');
  const grad = defs.append('linearGradient').attr('id', gradId)
    .attr('x1','0').attr('y1','0').attr('x2','0').attr('y2','1');
  grad.append('stop').attr('offset','0%').attr('stop-color', COLORS.cyan).attr('stop-opacity', 0.35);
  grad.append('stop').attr('offset','100%').attr('stop-color', COLORS.cyan).attr('stop-opacity', 0);

  const area = d3.area()
    .x((d, i) => xScale(maturities[i]))
    .y0(iH).y1((d, i) => yScale(yields[i]))
    .curve(d3.curveCatmullRom);
  g.append('path').datum(yields).attr('fill', `url(#${gradId})`).attr('d', area);

  const line = d3.line()
    .x((d, i) => xScale(maturities[i]))
    .y((d, i) => yScale(yields[i]))
    .curve(d3.curveCatmullRom);
  g.append('path').datum(yields).attr('class', 'd3-line')
    .attr('stroke', COLORS.cyan).attr('stroke-width', 2).attr('d', line)
    .attr('filter', `drop-shadow(0 0 4px ${COLORS.cyan}66)`);

  g.selectAll('.ydot').data(yields).enter().append('circle')
    .attr('cx', (d, i) => xScale(maturities[i]))
    .attr('cy', (d, i) => yScale(yields[i]))
    .attr('r', 3).attr('fill', COLORS.cyan).attr('stroke', 'var(--bg-void)').attr('stroke-width', 1.5);

  g.append('g').attr('class','d3-axis').attr('transform',`translate(0,${iH})`)
    .call(d3.axisBottom(xScale).tickValues([1,2,5,10,30]).tickSize(3).tickFormat(d => `${d}Y`))
    .select('.domain').attr('stroke','rgba(139,92,246,0.1)');
  g.append('g').attr('class','d3-axis')
    .call(d3.axisLeft(yScale).ticks(4).tickSize(3).tickFormat(d => `${d.toFixed(1)}%`))
    .select('.domain').attr('stroke','rgba(139,92,246,0.1)');
}

function drawForecastChart() {
  const d = STATE.data;
  const base = d.gdpReal.slice(-8);
  const n = base.length;
  const futureN = 20;

  const historicalQ = d.quarters.slice(-n);

  // Generate forecast bands
  const forecast = { median: [], low95: [], high95: [], low68: [], high68: [] };
  let curr = base[n-1];
  let yr = STATE.simYear;
  let q = STATE.simQuarter;
  const forecastQ = [];

  for (let i = 0; i < futureN; i++) {
    q++; if (q > 4) { q = 1; yr++; }
    forecastQ.push(`${yr} Q${q}`);
    curr *= (1 + 0.016 + (Math.random() - 0.5) * 0.002);
    const spread = curr * 0.04 * (1 + i * 0.15);
    forecast.median.push(+curr.toFixed(1));
    forecast.low95.push(+(curr - spread * 2).toFixed(1));
    forecast.high95.push(+(curr + spread * 2).toFixed(1));
    forecast.low68.push(+(curr - spread).toFixed(1));
    forecast.high68.push(+(curr + spread).toFixed(1));
  }

  const svg = d3.select('#forecast-chart');
  svg.selectAll('*').remove();

  const el = document.getElementById('forecast-chart');
  const W = el.clientWidth || 600;
  const H = +el.getAttribute('height') || 220;
  const m = { top: 14, right: 24, bottom: 28, left: 52 };
  const iW = W - m.left - m.right;
  const iH = H - m.top - m.bottom;

  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);

  const allX = [...historicalQ, ...forecastQ];
  const allY = [...base, ...forecast.high95];
  const yMin = Math.min(...base, ...forecast.low95) * 0.95;
  const yMax = Math.max(...allY) * 1.05;

  const xScale = d3.scalePoint().domain(allX).range([0, iW]);
  const yScale = d3.scaleLinear().domain([yMin, yMax]).range([iH, 0]);

  g.append('g').attr('class','d3-grid')
    .call(d3.axisLeft(yScale).ticks(5).tickSize(-iW).tickFormat(''))
    .call(gg => gg.select('.domain').remove());

  // 95% confidence band
  const area95 = d3.area()
    .x((d, i) => xScale(forecastQ[i]))
    .y0((d, i) => yScale(forecast.low95[i]))
    .y1((d, i) => yScale(forecast.high95[i]))
    .curve(d3.curveCatmullRom);
  g.append('path').datum(forecast.median).attr('fill', 'rgba(139,92,246,0.06)').attr('d', area95);

  // 68% confidence band
  const area68 = d3.area()
    .x((d, i) => xScale(forecastQ[i]))
    .y0((d, i) => yScale(forecast.low68[i]))
    .y1((d, i) => yScale(forecast.high68[i]))
    .curve(d3.curveCatmullRom);
  g.append('path').datum(forecast.median).attr('fill', 'rgba(139,92,246,0.12)').attr('d', area68);

  // Divider line
  const divX = xScale(historicalQ[n-1]);
  g.append('line').attr('x1', divX).attr('x2', divX).attr('y1', 0).attr('y2', iH)
    .attr('stroke', 'rgba(251,191,36,0.4)').attr('stroke-width', 1).attr('stroke-dasharray', '4,4');
  g.append('text').attr('x', divX + 4).attr('y', 10).attr('fill', 'rgba(251,191,36,0.6)')
    .attr('font-size', '9px').attr('font-family', 'JetBrains Mono').text('Hiện tại');

  // Historical line
  const histLine = d3.line().x((d, i) => xScale(historicalQ[i])).y(d => yScale(d)).curve(d3.curveCatmullRom);
  g.append('path').datum(base).attr('class','d3-line').attr('stroke', COLORS.purple)
    .attr('stroke-width', 2).attr('d', histLine)
    .attr('filter', `drop-shadow(0 0 4px ${COLORS.purple}66)`);

  // Forecast median line
  const fcastLine = d3.line()
    .x((d, i) => xScale(forecastQ[i])).y(d => yScale(d)).curve(d3.curveCatmullRom);
  g.append('path').datum(forecast.median).attr('class','d3-line')
    .attr('stroke', COLORS.cyan).attr('stroke-width', 1.8).attr('stroke-dasharray', '6,3')
    .attr('d', fcastLine).attr('filter', `drop-shadow(0 0 4px ${COLORS.cyan}66)`);

  // Axes
  g.append('g').attr('class','d3-axis').attr('transform',`translate(0,${iH})`)
    .call(d3.axisBottom(xScale).tickValues(allX.filter((_, i) => i % 4 === 0))
      .tickSize(3).tickFormat(d => d.split(' ')[0]))
    .select('.domain').attr('stroke','rgba(139,92,246,0.1)');
  g.append('g').attr('class','d3-axis')
    .call(d3.axisLeft(yScale).ticks(5).tickSize(3).tickFormat(d => `$${d3.format(',.0f')(d)}B`))
    .select('.domain').attr('stroke','rgba(139,92,246,0.1)');
}

function drawInputOutputChart() {
  const sectors = ['Nông nghiệp', 'Công nghiệp', 'Dịch vụ', 'Năng lượng', 'CNTT'];
  const svg = d3.select('#io-chart');
  svg.selectAll('*').remove();

  const el = document.getElementById('io-chart');
  const W = el.clientWidth || 600;
  const H = +el.getAttribute('height') || 200;
  const m = { top: 10, right: 20, bottom: 30, left: 60 };
  const iW = W - m.left - m.right;
  const iH = H - m.top - m.bottom;

  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);

  const data = sectors.map((s, i) => ({
    sector: s,
    values: sectors.map((_, j) => +(Math.random() * 15 + (i === j ? 5 : 0)).toFixed(1))
  }));

  const xScale = d3.scaleBand().domain(sectors).range([0, iW]).padding(0.2);
  const yScale = d3.scaleLinear().domain([0, 30]).range([iH, 0]);
  const colorScale = d3.scaleOrdinal()
    .domain(sectors)
    .range([COLORS.emerald, COLORS.purple, COLORS.cyan, COLORS.amber, COLORS.rose]);

  const stack = d3.stack().keys(sectors)
    .value((d, key) => d.values[sectors.indexOf(key)]);
  const stacked = stack(data);

  stacked.forEach((layer, li) => {
    g.selectAll(`.bar-${li}`).data(layer).enter().append('rect')
      .attr('x', (d, i) => xScale(data[i].sector))
      .attr('width', xScale.bandwidth())
      .attr('y', d => yScale(d[1]))
      .attr('height', d => Math.max(0, yScale(d[0]) - yScale(d[1])))
      .attr('fill', colorScale(sectors[li]))
      .attr('opacity', 0.7)
      .attr('rx', 2);
  });

  g.append('g').attr('class','d3-axis').attr('transform',`translate(0,${iH})`)
    .call(d3.axisBottom(xScale).tickSize(3).tickFormat(d => d.substring(0,7)))
    .select('.domain').attr('stroke','rgba(139,92,246,0.1)');
  g.append('g').attr('class','d3-axis')
    .call(d3.axisLeft(yScale).ticks(4).tickSize(3).tickFormat(d => `${d}%`))
    .select('.domain').attr('stroke','rgba(139,92,246,0.1)');
}

function drawPolicyImpactChart() {
  const n = 20;
  const baseline = Array.from({length: n}, (_, i) => 350 + i * 6 + (Math.random()-0.5)*5);
  const policy   = Array.from({length: n}, (_, i) => 350 + i * 7.2 + (Math.random()-0.5)*4);
  const labels   = Array.from({length: n}, (_, i) => {
    const q = (STATE.simQuarter + i) % 4 || 4;
    const yr = STATE.simYear + Math.floor((STATE.simQuarter + i - 1) / 4);
    return `${yr} Q${q}`;
  });

  const svg = d3.select('#policy-chart');
  svg.selectAll('*').remove();

  const el = document.getElementById('policy-chart');
  const W = el.clientWidth || 600;
  const H = +el.getAttribute('height') || 200;
  const m = { top: 14, right: 100, bottom: 28, left: 52 };
  const iW = W - m.left - m.right;
  const iH = H - m.top - m.bottom;

  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);

  const allY = [...baseline, ...policy];
  const xScale = d3.scalePoint().domain(labels).range([0, iW]);
  const yScale = d3.scaleLinear().domain([
    d3.min(allY) * 0.97, d3.max(allY) * 1.03
  ]).range([iH, 0]);

  g.append('g').attr('class','d3-grid')
    .call(d3.axisLeft(yScale).ticks(5).tickSize(-iW).tickFormat(''))
    .call(gg => gg.select('.domain').remove());

  // Area between
  const areaBetween = d3.area()
    .x((d, i) => xScale(labels[i]))
    .y0((d, i) => yScale(baseline[i]))
    .y1((d, i) => yScale(policy[i]))
    .curve(d3.curveCatmullRom);
  g.append('path').datum(policy).attr('fill', 'rgba(16,185,129,0.1)').attr('d', areaBetween);

  [[baseline, COLORS.purple, 'Kịch bản gốc'], [policy, COLORS.emerald, 'Sau chính sách']].forEach(([data, color, label]) => {
    const line = d3.line().x((d, i) => xScale(labels[i])).y(d => yScale(d)).curve(d3.curveCatmullRom);
    g.append('path').datum(data).attr('class','d3-line').attr('stroke', color)
      .attr('stroke-width', 2).attr('d', line)
      .attr('filter', `drop-shadow(0 0 4px ${color}66)`);
  });

  // Legend
  [[COLORS.purple, 'Kịch bản gốc'], [COLORS.emerald, 'Sau chính sách']].forEach(([color, label], i) => {
    const lx = iW + 10;
    const ly = 20 + i * 22;
    g.append('line').attr('x1', lx).attr('x2', lx+14).attr('y1', ly).attr('y2', ly)
      .attr('stroke', color).attr('stroke-width', 2);
    g.append('text').attr('x', lx+18).attr('y', ly+4).attr('fill', 'rgba(200,190,240,0.7)')
      .attr('font-size', '9px').attr('font-family', 'JetBrains Mono').text(label);
  });

  g.append('g').attr('class','d3-axis').attr('transform',`translate(0,${iH})`)
    .call(d3.axisBottom(xScale).tickValues(labels.filter((_,i) => i % 4 === 0))
      .tickSize(3).tickFormat(d => d.split(' ')[0]))
    .select('.domain').attr('stroke','rgba(139,92,246,0.1)');
  g.append('g').attr('class','d3-axis')
    .call(d3.axisLeft(yScale).ticks(5).tickSize(3).tickFormat(d => `$${d3.format(',.0f')(d)}B`))
    .select('.domain').attr('stroke','rgba(139,92,246,0.1)');
}

function drawRiskGauge(val) {
  const canvas = document.getElementById('risk-gauge');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const cx = W / 2, cy = H - 10;
  const r = Math.min(cx, cy) - 8;
  const startAngle = Math.PI;
  const endAngle = 2 * Math.PI;
  const pct = Math.max(0, Math.min(1, (val - 0) / 100));
  const valAngle = startAngle + pct * Math.PI;

  // Track
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, endAngle);
  ctx.strokeStyle = 'rgba(139,92,246,0.1)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Color gradient based on value
  let gaugeColor;
  if (val < 40) gaugeColor = '#10b981';
  else if (val < 60) gaugeColor = '#fbbf24';
  else if (val < 80) gaugeColor = '#f97316';
  else gaugeColor = '#f43f5e';

  const grd = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grd.addColorStop(0, '#10b981');
  grd.addColorStop(0.5, '#fbbf24');
  grd.addColorStop(1, '#f43f5e');

  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, valAngle);
  ctx.strokeStyle = grd;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Needle
  const needleAngle = startAngle + pct * Math.PI;
  const nx = cx + (r - 4) * Math.cos(needleAngle);
  const ny = cy + (r - 4) * Math.sin(needleAngle);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(nx, ny);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Center dot
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, 2 * Math.PI);
  ctx.fillStyle = '#8b5cf6';
  ctx.fill();

  // Labels
  ctx.fillStyle = 'rgba(150,140,190,0.5)';
  ctx.font = '8px JetBrains Mono';
  ctx.textAlign = 'left';
  ctx.fillText('0', cx - r - 2, cy + 12);
  ctx.textAlign = 'right';
  ctx.fillText('100', cx + r + 4, cy + 12);
}

function drawSparkline(container, data, color) {
  const w = 140, h = 28;
  const svg = d3.select(container).append('svg')
    .attr('width', w).attr('height', h).style('display', 'block');
  const xS = d3.scaleLinear().domain([0, data.length - 1]).range([0, w]);
  const yS = d3.scaleLinear().domain([d3.min(data), d3.max(data)]).range([h - 2, 2]);
  const line = d3.line().x((d, i) => xS(i)).y(d => yS(d)).curve(d3.curveCatmullRom);
  svg.append('path').datum(data).attr('class', 'd3-line')
    .attr('stroke', color).attr('stroke-width', 1.5).attr('d', line);
}

// ═══════════════════════════════════════════════════════════════════
// 4. UI RENDERERS — Dynamic components
// ═══════════════════════════════════════════════════════════════════

function renderKPIs() {
  const d = STATE.data;
  const n = d.gdpReal.length;
  const prev = (key, offset = 4) => d[key][n - 1 - offset] || d[key][0];

  const kpis = [
    {
      label: 'GDP Thực (Tỷ USD)',
      val: `$${d3.format(',.0f')(STATE.gdp)}B`,
      change: pctChange(STATE.gdp, prev('gdpReal')),
      color: COLORS.purple,
      sparkKey: 'gdpReal',
    },
    {
      label: 'Lạm Phát CPI (%)',
      val: `${STATE.cpi.toFixed(1)}%`,
      change: pctChange(STATE.cpi, prev('cpi')),
      color: COLORS.amber,
      sparkKey: 'cpi',
    },
    {
      label: 'Thất Nghiệp (%)',
      val: `${STATE.unemp.toFixed(1)}%`,
      change: pctChange(STATE.unemp, prev('unemployment')),
      color: COLORS.rose,
      sparkKey: 'unemployment',
      invertSign: true,
    },
    {
      label: 'Cung Tiền M2 (Tỷ)',
      val: `$${d3.format(',.0f')(STATE.m2)}B`,
      change: pctChange(STATE.m2, prev('m2')),
      color: COLORS.cyan,
      sparkKey: 'm2',
    },
    {
      label: 'VN-Index',
      val: d3.format(',.0f')(STATE.stock),
      change: pctChange(STATE.stock, prev('stockIndex')),
      color: COLORS.emerald,
      sparkKey: 'stockIndex',
    },
  ];

  const list = document.getElementById('kpi-list');
  list.innerHTML = '';

  kpis.forEach(kpi => {
    const sign = kpi.invertSign ? -1 : 1;
    const isUp = kpi.change * sign >= 0;
    const cls = isUp ? 'up' : 'down';
    const arrow = isUp ? '▲' : '▼';

    const item = document.createElement('div');
    item.className = 'kpi-item';
    item.style.setProperty('--kpi-color', kpi.color);
    item.innerHTML = `
      <div class="kpi-label">${kpi.label}</div>
      <div class="kpi-value-row">
        <span class="kpi-value">${kpi.val}</span>
        <span class="kpi-change ${cls}">${arrow} ${Math.abs(kpi.change).toFixed(2)}%</span>
      </div>
      <div class="kpi-sparkline" data-spark="${kpi.sparkKey}" data-color="${kpi.color}"></div>
    `;
    list.appendChild(item);

    // Draw sparkline
    const sparkData = STATE.data[kpi.sparkKey].slice(-12);
    drawSparkline(item.querySelector('.kpi-sparkline'), sparkData, kpi.color);
  });
}

function renderForex() {
  const list = document.getElementById('forex-list');
  list.innerHTML = '';
  STATE.forex.forEach(f => {
    const isUp = f.change >= 0;
    const item = document.createElement('div');
    item.className = 'forex-item';
    item.innerHTML = `
      <span class="forex-pair">${f.pair}</span>
      <div class="forex-right">
        <span class="forex-rate">${typeof f.rate === 'number' && f.rate > 999 ? d3.format(',.0f')(f.rate) : f.rate}</span>
        <span class="forex-chg ${isUp ? 'up' : 'down'}">${isUp ? '▲' : '▼'} ${Math.abs(f.change).toFixed(2)}%</span>
      </div>
    `;
    list.appendChild(item);
  });
}

function renderRiskGauge() {
  drawRiskGauge(STATE.riskLevel);
  document.getElementById('risk-val').textContent = STATE.riskLevel.toFixed(1);
  const lbl = document.getElementById('risk-label');
  if (STATE.riskLevel < 30) { lbl.textContent = 'THẤP'; lbl.style.color = 'var(--emerald-400)'; }
  else if (STATE.riskLevel < 55) { lbl.textContent = 'TRUNG BÌNH'; lbl.style.color = 'var(--amber-400)'; }
  else if (STATE.riskLevel < 75) { lbl.textContent = 'CAO'; lbl.style.color = '#f97316'; }
  else { lbl.textContent = 'RẤT CAO'; lbl.style.color = 'var(--rose-400)'; }
}

function renderSectorHeatmap() {
  const grid = document.getElementById('sector-heatmap');
  if (!grid) return;
  grid.innerHTML = '';
  STATE.sectors.forEach(s => {
    const pct = s.change;
    const absP = Math.min(Math.abs(pct) / 15, 1);
    let bg, textClr;
    if (pct > 0) {
      bg = `rgba(16,185,129,${0.1 + absP * 0.4})`;
      textClr = `rgba(52,211,153,${0.7 + absP * 0.3})`;
    } else {
      bg = `rgba(244,63,94,${0.1 + absP * 0.35})`;
      textClr = `rgba(251,113,133,${0.7 + absP * 0.3})`;
    }
    const cell = document.createElement('div');
    cell.className = 'sector-cell';
    cell.style.background = bg;
    cell.style.borderColor = pct > 0 ? 'rgba(16,185,129,0.2)' : 'rgba(244,63,94,0.2)';
    cell.innerHTML = `
      <div class="sc-icon">${s.icon}</div>
      <div class="sc-name">${s.name}</div>
      <div class="sc-change" style="color:${textClr}">${pct > 0 ? '+' : ''}${pct.toFixed(1)}%</div>
    `;
    grid.appendChild(cell);
  });
}

function renderEmploymentStack() {
  const stack = document.getElementById('employment-stack');
  if (!stack) return;
  const items = [
    { name: 'Tỷ lệ có việc làm', en: 'Employment Rate', val: 100 - STATE.unemp, color: COLORS.emerald },
    { name: 'Lao động nông nghiệp', en: 'Agriculture', val: 38.5 + (Math.random()-0.5)*0.5, color: COLORS.amber },
    { name: 'Công nghiệp & Xây dựng', en: 'Industry & Construction', val: 26.1 + (Math.random()-0.5)*0.5, color: COLORS.purple },
    { name: 'Dịch vụ', en: 'Services', val: 35.4 + (Math.random()-0.5)*0.5, color: COLORS.cyan },
  ];
  stack.innerHTML = '';
  items.forEach(it => {
    const div = document.createElement('div');
    div.className = 'progress-item';
    div.innerHTML = `
      <div class="progress-label-row">
        <span class="progress-name">${it.name}</span>
        <span class="progress-val">${it.val.toFixed(1)}%</span>
      </div>
      <div class="progress-track">
        <div class="progress-fill" style="width:${Math.min(it.val,100)}%;--fill-color:${it.color};background:${it.color}"></div>
      </div>
    `;
    stack.appendChild(div);
  });
  // Update badge
  const b = document.getElementById('emp-badge');
  if (b) b.textContent = `TL Thất nghiệp ${STATE.unemp.toFixed(1)}%`;
}

function renderCommodities() {
  const list = document.getElementById('commodity-list');
  if (!list) return;
  list.innerHTML = '';
  STATE.commodities.forEach(c => {
    const isUp = c.change >= 0;
    const div = document.createElement('div');
    div.className = 'commodity-item';
    div.innerHTML = `
      <div class="commodity-left">
        <span class="commodity-icon">${c.icon}</span>
        <div>
          <div class="commodity-name">${c.name}</div>
          <div class="commodity-sub">${c.en}</div>
        </div>
      </div>
      <div>
        <div class="commodity-price">${c.price}</div>
        <div class="commodity-chg ${isUp ? 'up' : 'down'} " style="text-align:right">${isUp ? '▲' : '▼'} ${Math.abs(c.change).toFixed(1)}%</div>
      </div>
    `;
    list.appendChild(div);
  });
}

function renderScenarios() {
  const list = document.getElementById('scenario-list');
  if (!list) return;
  list.innerHTML = '';
  STATE.scenarios.forEach((s, i) => {
    const div = document.createElement('div');
    div.className = `scenario-item${i === 0 ? ' active' : ''}`;
    div.style.setProperty('--sc-color', s.color);
    div.innerHTML = `
      <div class="si-name">${s.name} <span style="font-size:10px;color:var(--text-muted)">${s.en}</span></div>
      <div class="si-desc">${s.desc}</div>
      <div class="si-prob" style="color:${s.color}">${s.prob}%</div>
    `;
    div.addEventListener('click', () => {
      document.querySelectorAll('.scenario-item').forEach(x => x.classList.remove('active'));
      div.classList.add('active');
      terminalLog(`[SCENARIO] Chọn kịch bản: ${s.name} (${s.en}) — Xác suất: ${s.prob}%`, 'system');
    });
    list.appendChild(div);
  });
}

function renderConfidenceIntervals() {
  const list = document.getElementById('ci-list');
  if (!list) return;
  const indicators = [
    { label: 'GDP Tăng trưởng 2025 (%)', lo: 5.2, hi: 8.4, med: 6.8 },
    { label: 'Lạm phát 2025 (%)', lo: 2.1, hi: 5.8, med: 3.5 },
    { label: 'Tỷ lệ thất nghiệp 2025 (%)', lo: 3.2, hi: 5.8, med: 4.2 },
  ];
  list.innerHTML = '';
  indicators.forEach(ind => {
    const range = ind.hi - ind.lo;
    const medPct = ((ind.med - ind.lo) / range) * 100;
    const div = document.createElement('div');
    div.className = 'ci-item';
    div.innerHTML = `
      <div class="ci-label">${ind.label}</div>
      <div class="ci-bar">
        <div class="ci-range" style="left:0;width:100%"></div>
        <div class="ci-median" style="left:${medPct}%"></div>
      </div>
      <div class="ci-labels">
        <span class="ci-lv">${ind.lo}%</span>
        <span class="ci-lv" style="color:var(--purple-300)">${ind.med}%</span>
        <span class="ci-lv">${ind.hi}%</span>
      </div>
    `;
    list.appendChild(div);
  });
}

function renderPolicyControls() {
  const renderGroup = (items, containerId) => {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    items.forEach(item => {
      const div = document.createElement('div');
      div.className = 'policy-slider-item';
      div.innerHTML = `
        <div class="ps-header">
          <span class="ps-name">${item.name}</span>
          <span class="ps-val" id="pv-${item.id}">${item.val.toFixed(item.step < 1 ? 2 : 1)}</span>
        </div>
        <input type="range" class="ps-slider" id="ps-${item.id}"
          min="${item.min}" max="${item.max}" step="${item.step}" value="${item.val}" />
      `;
      container.appendChild(div);

      const input = div.querySelector('input');
      const valEl = div.querySelector(`#pv-${item.id}`);
      input.addEventListener('input', () => {
        item.val = +input.value;
        valEl.textContent = item.val.toFixed(item.step < 1 ? 2 : 1);
        terminalLog(`[POLICY] ${item.name}: ${item.val}`, 'warn');
        drawPolicyImpactChart();
        showToast(`⚙️ Đã cập nhật: ${item.name.substring(0, 20)} → ${item.val}`, 'purple');
      });
    });
  };
  renderGroup(STATE.fiscal,   'fiscal-controls');
  renderGroup(STATE.monetary, 'monetary-controls');
}

function renderSectorDetailGrid() {
  const grid = document.getElementById('sector-detail-grid');
  if (!grid) return;
  grid.innerHTML = '';
  STATE.sectors.forEach(s => {
    const isPos = s.change >= 0;
    const barColor = isPos ? COLORS.emerald : COLORS.rose;
    const div = document.createElement('div');
    div.className = 'sdt-card';
    div.innerHTML = `
      <div class="sdt-icon">${s.icon}</div>
      <div class="sdt-name">${s.name}</div>
      <div class="sdt-share">Tỷ trọng GDP: ${s.share}% — ${s.en}</div>
      <div class="sdt-growth ${isPos ? 'pos' : 'neg'}">${isPos ? '+' : ''}${s.change.toFixed(1)}%</div>
      <div class="sdt-bar">
        <div class="sdt-bar-fill" style="width:${Math.min(Math.abs(s.change)/15*100, 100)}%;--bar-color:${barColor};background:${barColor}"></div>
      </div>
    `;
    grid.appendChild(div);
  });
}

// ═══════════════════════════════════════════════════════════════════
// 5. CHARTS MASTER RENDER
// ═══════════════════════════════════════════════════════════════════

function renderAllCharts() {
  const view = STATE.activeView;
  if (view === 'dashboard') {
    drawLineAreaChart('gdp-chart', STATE.gdpMode === 'real' ? 'gdpReal' : 'gdpNominal', COLORS.purple, 'GDP', {
      yFmt: v => `$${d3.format(',.0f')(v)}B`, left: 52
    });
    drawLineAreaChart('inf-chart', 'cpi', COLORS.amber, 'CPI', {
      yFmt: v => `${v.toFixed(1)}%`,
      series2: { key: 'interestRate', color: COLORS.cyan, dash: '4,3' },
    });
    drawBarChart('trade-chart', 'tradeBalance', COLORS.emerald, {
      yFmt: v => `$${d3.format('+.1f')(v)}B`, posColor: COLORS.emerald, negColor: COLORS.rose
    });
    drawLineAreaChart('money-chart', 'm2', COLORS.cyan, 'M2', {
      yFmt: v => `$${d3.format(',.0f')(v)}B`, left: 52
    });
    renderSectorHeatmap();
    renderEmploymentStack();
  } else if (view === 'markets') {
    drawLineAreaChart('stock-chart', 'stockIndex', COLORS.emerald, 'VN-Index', {
      yFmt: v => d3.format(',.0f')(v), left: 52
    });
    renderCommodities();
    drawYieldCurve();
    drawBarChart('fdi-chart', 'fdi', COLORS.purple, {
      yFmt: v => `$${d3.format('.1f')(v)}B`, posColor: COLORS.purple
    });
  } else if (view === 'sectors') {
    renderSectorDetailGrid();
    drawInputOutputChart();
  } else if (view === 'policy') {
    renderPolicyControls();
    drawPolicyImpactChart();
  } else if (view === 'forecast') {
    drawForecastChart();
    renderScenarios();
    renderConfidenceIntervals();
  }
}

// ═══════════════════════════════════════════════════════════════════
// 6. TERMINAL ENGINE
// ═══════════════════════════════════════════════════════════════════

const terminalMessages = [
  [() => `[SIM] Quarter ${STATE.simYear} Q${STATE.simQuarter} initialized. GDP: $${STATE.gdp?.toFixed(1)}B`, 'info'],
  [() => `[DATA] CPI update: ${STATE.cpi?.toFixed(2)}% | IR: ${STATE.ir?.toFixed(2)}%`, 'data'],
  [() => `[AGENT] Monte Carlo run complete. 10,000 simulations.`, 'system'],
  [() => `[FOREX] USD/VND rate: ${d3.format(',')(Math.floor(STATE.forex[0]?.rate || 24850))}`, 'data'],
  [() => `[RISK] Systemic risk index updated: ${STATE.riskLevel?.toFixed(1)}/100`, 'warn'],
  [() => `[ML] LSTM forecast model retrained. RMSE=0.0023`, 'success'],
  [() => `[TRADE] Balance: $${STATE.trade?.toFixed(2)}B | FDI inflow: $${STATE.fdi?.toFixed(1)}B`, 'data'],
  [() => `[VAR] Vector autoregression model updated.`, 'system'],
  [() => `[SHOCK] External shock scenario tested: severity MODERATE`, 'warn'],
  [() => `[CB] Central bank rate decision: HOLD at ${STATE.ir?.toFixed(2)}%`, 'info'],
  [() => `[SECTOR] Technology sector outperforming benchmark by +${(Math.random()*3+1).toFixed(1)}%`, 'success'],
  [() => `[ALERT] Inflation pressure in Q3 projection: ${(STATE.cpi + 0.4).toFixed(2)}%`, 'warn'],
  [() => `[I/O] Input-output matrix recalculated. 9×9 sectors.`, 'data'],
  [() => `[POLICY] Fiscal multiplier estimated: ${(1.2 + Math.random()*0.5).toFixed(2)}x`, 'system'],
  [() => `[MKT] VN-Index: ${d3.format(',')(Math.floor(STATE.stock || 1200))} pts | Vol: ${(Math.random()*800+300).toFixed(0)}M`, 'data'],
];

let terminalMsgIdx = 0;

function terminalLog(msg, type = 'info') {
  const output = document.getElementById('terminal-output');
  if (!output) return;

  const time = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  const line = document.createElement('span');
  line.className = `t-line ${type}`;
  line.textContent = `[${time}] ${msg}`;
  output.appendChild(line);

  // Prune old lines
  while (output.children.length > 200) output.removeChild(output.firstChild);

  // Auto-scroll
  const body = document.getElementById('terminal-body');
  body.scrollTop = body.scrollHeight;
}

function terminalAutoLog() {
  if (!STATE.paused && Math.random() > 0.35) {
    const [msgFn, type] = terminalMessages[terminalMsgIdx % terminalMessages.length];
    terminalLog(msgFn(), type);
    terminalMsgIdx++;
  }
}

const TERMINAL_COMMANDS = {
  help: () => {
    ['Lệnh khả dụng / Available commands:', '  status   — Trạng thái hệ thống', '  gdp      — GDP hiện tại', '  reset    — Đặt lại mô phỏng', '  pause    — Tạm dừng/tiếp tục', '  shock    — Kích hoạt cú sốc kinh tế', '  risk     — Chỉ số rủi ro', '  sectors  — Hiệu suất ngành', '  clear    — Xóa terminal',].forEach(l => terminalLog(l, 'muted'));
  },
  status: () => {
    terminalLog(`=== TRẠNG THÁI HỆ THỐNG ===`, 'system');
    terminalLog(`Năm/Quý: ${STATE.simYear} Q${STATE.simQuarter}`, 'data');
    terminalLog(`Tick: ${STATE.tick} | Speed: ${STATE.speed}x | Paused: ${STATE.paused}`, 'data');
    terminalLog(`CPU: ${STATE.cpuLoad.toFixed(0)}% | MEM: ${STATE.memLoad}GB`, 'data');
  },
  gdp: () => terminalLog(`GDP Thực: $${STATE.gdp?.toFixed(2)}B | Nominal: $${STATE.data.gdpNominal.slice(-1)[0]?.toFixed(2)}B`, 'data'),
  reset: () => { resetSimulation(); terminalLog('[RESET] Simulation reset to initial state.', 'warn'); },
  pause: () => { STATE.paused = !STATE.paused; terminalLog(`[SIM] Simulation ${STATE.paused ? 'PAUSED' : 'RESUMED'}`, 'warn'); updatePauseBtn(); },
  shock: () => {
    const shockMag = (Math.random() * 15 + 5).toFixed(1);
    STATE.data.gdpReal[STATE.data.gdpReal.length - 1] *= (1 - shockMag / 100);
    terminalLog(`[SHOCK] External shock applied! GDP impact: -${shockMag}%`, 'error');
    showToast(`⚡ Cú sốc kinh tế: -${shockMag}% GDP`, 'red');
    renderAllCharts();
  },
  risk: () => terminalLog(`Rủi ro hệ thống: ${STATE.riskLevel.toFixed(1)}/100 — ${STATE.riskLevel < 50 ? 'ỔN ĐỊNH' : STATE.riskLevel < 75 ? 'TRUNG BÌNH' : 'CAO'}`, 'warn'),
  sectors: () => STATE.sectors.forEach(s => terminalLog(`${s.icon} ${s.name} (${s.en}): ${s.change > 0 ? '+' : ''}${s.change.toFixed(1)}%`, s.change > 0 ? 'success' : 'error')),
  clear: () => { document.getElementById('terminal-output').innerHTML = ''; },
};

function setupTerminal() {
  const input = document.getElementById('terminal-input');
  const clearBtn = document.getElementById('terminal-clear');

  // Initial boot messages
  setTimeout(() => terminalLog('EcoSim Pro v4.2.1 — Khởi động hệ thống...', 'system'), 100);
  setTimeout(() => terminalLog('Đang tải mô hình kinh tế...', 'muted'), 300);
  setTimeout(() => terminalLog('OK — Dữ liệu lịch sử: 48 quý (2012–2024)', 'success'), 600);
  setTimeout(() => terminalLog('OK — Mô hình VAR/LSTM đã sẵn sàng', 'success'), 900);
  setTimeout(() => terminalLog(`OK — Mô phỏng bắt đầu: ${STATE.simYear} Q${STATE.simQuarter}`, 'success'), 1200);
  setTimeout(() => terminalLog('Gõ "help" để xem danh sách lệnh.', 'muted'), 1500);

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const cmd = input.value.trim().toLowerCase();
      if (!cmd) return;
      terminalLog(`eco@sim:~$ ${cmd}`, 'cmd');
      STATE.terminalHistory.unshift(cmd);
      STATE.terminalHistoryIdx = -1;
      input.value = '';
      if (TERMINAL_COMMANDS[cmd]) {
        TERMINAL_COMMANDS[cmd]();
      } else {
        terminalLog(`Lệnh không tồn tại: "${cmd}". Gõ "help".`, 'error');
      }
    } else if (e.key === 'ArrowUp') {
      STATE.terminalHistoryIdx = Math.min(STATE.terminalHistoryIdx + 1, STATE.terminalHistory.length - 1);
      input.value = STATE.terminalHistory[STATE.terminalHistoryIdx] || '';
      e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      STATE.terminalHistoryIdx = Math.max(STATE.terminalHistoryIdx - 1, -1);
      input.value = STATE.terminalHistoryIdx === -1 ? '' : STATE.terminalHistory[STATE.terminalHistoryIdx];
      e.preventDefault();
    }
  });

  clearBtn.addEventListener('click', () => TERMINAL_COMMANDS.clear());
}

// ═══════════════════════════════════════════════════════════════════
// 7. NAVIGATION
// ═══════════════════════════════════════════════════════════════════

function setupNav() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.view;
      STATE.activeView = view;
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      document.getElementById(`view-${view}`)?.classList.add('active');
      terminalLog(`[NAV] View changed: ${view.toUpperCase()}`, 'system');
      setTimeout(() => renderAllCharts(), 80);
    });
  });
}

// ═══════════════════════════════════════════════════════════════════
// 8. HEADER CONTROLS
// ═══════════════════════════════════════════════════════════════════

function setupHeaderControls() {
  const speedBtn = document.getElementById('btn-speed');
  const pauseBtn = document.getElementById('btn-pause');
  const resetBtn = document.getElementById('btn-reset');

  const speeds = [1, 2, 4];
  let speedIdx = 0;

  speedBtn.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % speeds.length;
    STATE.speed = speeds[speedIdx];
    document.getElementById('speed-label').textContent = `${STATE.speed}×`;
    terminalLog(`[SIM] Tốc độ thay đổi: ${STATE.speed}×`, 'info');
    restartSimLoop();
  });

  pauseBtn.addEventListener('click', () => {
    STATE.paused = !STATE.paused;
    updatePauseBtn();
    terminalLog(`[SIM] ${STATE.paused ? 'PAUSED' : 'RESUMED'}`, 'warn');
  });

  resetBtn.addEventListener('click', () => {
    resetSimulation();
    showToast('🔄 Đã đặt lại mô phỏng', 'purple');
    terminalLog('[RESET] Simulation reset to initial state.', 'warn');
  });
}

function updatePauseBtn() {
  const btn = document.getElementById('btn-pause');
  if (STATE.paused) {
    btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,4 19,12 5,20"/></svg>`;
    btn.style.color = 'var(--amber-400)';
  } else {
    btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`;
    btn.style.color = '';
  }
}

// ═══════════════════════════════════════════════════════════════════
// 9. SIMULATION LOOP
// ═══════════════════════════════════════════════════════════════════

let simLoopId = null;

function simLoop() {
  if (!STATE.paused) {
    tickEconomy();
    updateYearBadge();
    updateTerminalFooter();

    // Update KPIs and sidebar every tick
    renderKPIs();
    renderForex();
    renderRiskGauge();

    // Update charts & active view
    renderAllCharts();

    // Random terminal messages
    terminalAutoLog();
  }
}

function restartSimLoop() {
  if (simLoopId) clearInterval(simLoopId);
  const ms = { 1: 3000, 2: 1500, 4: 750 };
  simLoopId = setInterval(simLoop, ms[STATE.speed] || 3000);
}

function updateYearBadge() {
  document.getElementById('sim-year').textContent  = STATE.simYear;
  document.getElementById('sim-quarter').textContent = `Q${STATE.simQuarter}`;
  document.getElementById('year-badge').title = `Mô phỏng: ${STATE.simYear} Q${STATE.simQuarter} | Tick: ${STATE.tick}`;
}

function updateTerminalFooter() {
  document.getElementById('tf-cpu').textContent  = `${Math.round(STATE.cpuLoad)}%`;
  document.getElementById('tf-mem').textContent  = `${STATE.memLoad}GB`;
  document.getElementById('tf-tick').textContent = STATE.tick;
}

// Clock
function startClock() {
  const el = document.getElementById('header-time');
  const update = () => {
    el.textContent = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  };
  update();
  setInterval(update, 1000);
}

// ═══════════════════════════════════════════════════════════════════
// 10. GDP TOGGLE
// ═══════════════════════════════════════════════════════════════════

function setupGdpToggle() {
  document.getElementById('gdp-toggle-nominal')?.addEventListener('click', e => {
    STATE.gdpMode = 'nominal';
    document.getElementById('gdp-toggle-nominal').classList.add('active');
    document.getElementById('gdp-toggle-real').classList.remove('active');
    drawLineAreaChart('gdp-chart', 'gdpNominal', COLORS.purple, 'GDP', { yFmt: v => `$${d3.format(',.0f')(v)}B`, left: 52 });
  });
  document.getElementById('gdp-toggle-real')?.addEventListener('click', e => {
    STATE.gdpMode = 'real';
    document.getElementById('gdp-toggle-real').classList.add('active');
    document.getElementById('gdp-toggle-nominal').classList.remove('active');
    drawLineAreaChart('gdp-chart', 'gdpReal', COLORS.purple, 'GDP', { yFmt: v => `$${d3.format(',.0f')(v)}B`, left: 52 });
  });
}

// ═══════════════════════════════════════════════════════════════════
// 11. UTILITIES
// ═══════════════════════════════════════════════════════════════════

function pctChange(curr, prev) {
  if (!prev || prev === 0) return 0;
  return ((curr - prev) / Math.abs(prev)) * 100;
}

function resetSimulation() {
  STATE.simYear    = 2024;
  STATE.simQuarter = 1;
  STATE.tick       = 0;
  STATE.riskLevel  = 72.4;
  Object.keys(STATE.data).forEach(k => STATE.data[k] = []);
  generateInitialData();
  renderKPIs();
  renderForex();
  renderRiskGauge();
  renderAllCharts();
  updateYearBadge();
}

function showToast(msg, type = 'purple') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  const colors = {
    purple: 'var(--purple-400)',
    red: 'var(--rose-400)',
    green: 'var(--emerald-400)',
    amber: 'var(--amber-400)',
  };
  toast.className = 'toast';
  toast.style.borderColor = colors[type] || colors.purple;
  toast.innerHTML = `<span style="color:${colors[type] || colors.purple}">●</span> ${msg}`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

// Resize observer to redraw charts on layout change
let resizeTimeout;
const ro = new ResizeObserver(() => {
  clearTimeout(resizeTimeout);
  resizeTimeout = setTimeout(() => renderAllCharts(), 200);
});

// ═══════════════════════════════════════════════════════════════════
// 12. INIT
// ═══════════════════════════════════════════════════════════════════

function init() {
  generateInitialData();
  setupNav();
  setupHeaderControls();
  setupTerminal();
  setupGdpToggle();
  startClock();

  // Initial render
  renderKPIs();
  renderForex();
  renderRiskGauge();

  // Slight delay for DOM layout to settle
  setTimeout(() => {
    renderAllCharts();
    restartSimLoop();

    // Observe content area resizes
    const ca = document.getElementById('content-area');
    if (ca) ro.observe(ca);
  }, 150);

  // Welcome toast
  setTimeout(() => showToast('✅ EcoSim Pro đã sẵn sàng · Ready', 'purple'), 1800);
}

document.addEventListener('DOMContentLoaded', init);
