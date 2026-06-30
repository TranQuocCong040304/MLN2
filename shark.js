/* ═══════════════════════════════════════════════════════════════════
   HIỆU ỨNG SHARK TANK: TIỀN ĐẺ RA TIỀN — shark.js
   Compound Capital Accumulation Simulator · D3.js Chart Engine
   ═══════════════════════════════════════════════════════════════════ */

'use strict';

// ═══════════════════════════════════════════════════════════════════
// 1. STATE
// ═══════════════════════════════════════════════════════════════════

const S = {
  // Sliders (in triệu VND)
  capitalA:  100,       // 100 triệu VND
  capitalB:  10000,     // 10 tỷ VND = 10,000 triệu
  rate:      20,        // m' per year (%)
  accumRate: 50,        // reinvestment rate (%)
  years:     10,        // simulation years

  // Derived
  effectiveRate: 0.10,  // rate × accumRate
  dataA:  [],
  dataB:  [],

  // Chart scale
  scaleMode: 'linear',  // 'linear' | 'log'

  tick: 0,
};

// ═══════════════════════════════════════════════════════════════════
// 2. SIMULATION ENGINE
// ═══════════════════════════════════════════════════════════════════

function computeSeries() {
  // Effective compound rate = m' × α (tỷ lệ tích lũy)
  S.effectiveRate = (S.rate / 100) * (S.accumRate / 100);

  S.dataA = [];
  S.dataB = [];

  let va = S.capitalA;
  let vb = S.capitalB;

  for (let yr = 0; yr <= S.years; yr++) {
    S.dataA.push({ year: yr, val: va });
    S.dataB.push({ year: yr, val: vb });

    if (yr < S.years) {
      const mA = va * (S.rate / 100);
      const mB = vb * (S.rate / 100);
      va = va + mA * (S.accumRate / 100);
      vb = vb + mB * (S.accumRate / 100);
    }
  }
}

function endValueA() { return S.dataA.length ? S.dataA[S.dataA.length - 1].val : 0; }
function endValueB() { return S.dataB.length ? S.dataB[S.dataB.length - 1].val : 0; }
function ratio()     { return endValueA() > 0 ? endValueB() / endValueA() : 0; }
function doublingYears() { return S.effectiveRate > 0 ? Math.log(2) / Math.log(1 + S.effectiveRate) : Infinity; }

// ═══════════════════════════════════════════════════════════════════
// 3. D3 CHART
// ═══════════════════════════════════════════════════════════════════

let chartSvg, chartG, xScale, yScale;
let margin = { top: 20, right: 30, bottom: 45, left: 75 };

function initChart() {
  const wrap = document.getElementById('chart-svg-wrap');
  if (!wrap) return;
  const W = wrap.clientWidth;
  const H = wrap.clientHeight;

  d3.select('#main-chart').selectAll('*').remove();

  const svg = d3.select('#main-chart')
    .attr('width', W).attr('height', H);

  chartSvg = svg;

  // Defs: gradient fill for gap area
  const defs = svg.append('defs');

  // Gap fill gradient
  const gapGrad = defs.append('linearGradient')
    .attr('id', 'gapGrad').attr('x1','0').attr('y1','0').attr('x2','0').attr('y2','1');
  gapGrad.append('stop').attr('offset','0%').attr('stop-color','#3b82f6').attr('stop-opacity',0.22);
  gapGrad.append('stop').attr('offset','100%').attr('stop-color','#8b5cf6').attr('stop-opacity',0.07);

  // Line-A glow filter
  const fA = defs.append('filter').attr('id','glowA');
  fA.append('feGaussianBlur').attr('stdDeviation','3').attr('result','blur');
  fA.append('feComposite').attr('in','SourceGraphic').attr('in2','blur').attr('operator','over');

  // Line-B glow filter (stronger)
  const fB = defs.append('filter').attr('id','glowB');
  fB.append('feGaussianBlur').attr('stdDeviation','5').attr('result','blur');
  fB.append('feComposite').attr('in','SourceGraphic').attr('in2','blur').attr('operator','over');

  // Clip path
  defs.append('clipPath').attr('id','chartClip')
    .append('rect')
      .attr('x', margin.left).attr('y', margin.top)
      .attr('width', W - margin.left - margin.right)
      .attr('height', H - margin.top - margin.bottom);

  chartG = svg.append('g');

  // Grid layer
  chartG.append('g').attr('class','grid-group');
  // Gap area layer
  chartG.append('g').attr('class','gap-group').attr('clip-path','url(#chartClip)');
  // Lines layer
  chartG.append('g').attr('class','lines-group').attr('clip-path','url(#chartClip)');
  // Annotations layer
  chartG.append('g').attr('class','ann-group');
  // Axes layer
  chartG.append('g').attr('class','x-axis-group');
  chartG.append('g').attr('class','y-axis-group');
  // Crosshair layer
  chartG.append('g').attr('class','crosshair-group');
  // Tooltip dot layer
  chartG.append('g').attr('class','dots-group');

  // Crosshair setup
  const xhair = chartG.select('.crosshair-group');
  xhair.append('line').attr('class','xh-x').attr('y1', margin.top).attr('y2', H - margin.bottom).style('display','none');
  xhair.append('line').attr('class','xh-y').attr('x1', margin.left).attr('x2', W - margin.right).style('display','none');

  // Hover overlay
  svg.append('rect')
    .attr('class','hover-overlay')
    .attr('x', margin.left).attr('y', margin.top)
    .attr('width', W - margin.left - margin.right)
    .attr('height', H - margin.top - margin.bottom)
    .attr('fill','transparent')
    .on('mousemove', onChartHover)
    .on('mouseleave', onChartLeave);

  updateChart(W, H);
}

function updateChart(W, H) {
  if (!chartSvg) return;
  if (!W || !H) {
    const wrap = document.getElementById('chart-svg-wrap');
    if (!wrap) return;
    W = wrap.clientWidth;
    H = wrap.clientHeight;
  }
  chartSvg.attr('width', W).attr('height', H);

  // Update clip path
  chartSvg.select('#chartClip rect')
    .attr('x', margin.left).attr('y', margin.top)
    .attr('width', W - margin.left - margin.right)
    .attr('height', H - margin.top - margin.bottom);

  const iW = W - margin.left - margin.right;
  const iH = H - margin.top - margin.bottom;

  const maxVal = Math.max(d3.max(S.dataB, d => d.val), d3.max(S.dataA, d => d.val)) * 1.12;

  // X scale
  xScale = d3.scaleLinear().domain([0, S.years]).range([margin.left, W - margin.right]);

  // Y scale
  let yDomain;
  if (S.scaleMode === 'log') {
    const minVal = Math.min(S.capitalA, S.capitalB) * 0.5;
    yDomain = [Math.max(minVal, 1), maxVal];
    yScale = d3.scaleLog().domain(yDomain).range([H - margin.bottom, margin.top]).clamp(true);
  } else {
    yDomain = [0, maxVal];
    yScale = d3.scaleLinear().domain(yDomain).range([H - margin.bottom, margin.top]);
  }

  // ── Grid ──
  const gridG = chartSvg.select('.grid-group');
  gridG.selectAll('*').remove();
  gridG.append('g')
    .attr('class','d3-grid')
    .attr('transform',`translate(0,${H - margin.bottom})`)
    .call(d3.axisBottom(xScale).ticks(S.years).tickSize(-(iH)).tickFormat(''))
    .call(g => { g.select('.domain').remove(); g.selectAll('line').attr('stroke','rgba(139,92,246,0.07)').attr('stroke-dasharray','3,6'); });
  gridG.append('g')
    .attr('class','d3-grid')
    .attr('transform',`translate(${margin.left},0)`)
    .call(d3.axisLeft(yScale).ticks(6).tickSize(-(iW)).tickFormat(''))
    .call(g => { g.select('.domain').remove(); g.selectAll('line').attr('stroke','rgba(139,92,246,0.07)').attr('stroke-dasharray','3,6'); });

  // ── Gap area ──
  const areaGen = d3.area()
    .x(d => xScale(d.year))
    .y0(d => {
      const aVal = S.dataA[d.index] ? S.dataA[d.index].val : 0;
      return yScale(S.scaleMode === 'log' ? Math.max(aVal, 1) : aVal);
    })
    .y1(d => yScale(S.scaleMode === 'log' ? Math.max(d.val, 1) : d.val))
    .curve(d3.curveCatmullRom);

  const gapData = S.dataB.map((d, i) => ({ ...d, index: i }));
  const gapG    = chartSvg.select('.gap-group');
  gapG.selectAll('*').remove();
  const gapPath = gapG.append('path')
    .datum(gapData)
    .attr('class','gap-area')
    .attr('d', areaGen);

  // Animate gap area
  gapPath.attr('opacity', 0).transition().duration(800).attr('opacity', 1);

  // ── Lines ──
  const lineGen = d3.line()
    .x(d => xScale(d.year))
    .y(d => yScale(S.scaleMode === 'log' ? Math.max(d.val, 1) : d.val))
    .curve(d3.curveCatmullRom);

  const linesG = chartSvg.select('.lines-group');
  linesG.selectAll('*').remove();

  // Line A (purple, flat-ish)
  const pathA = linesG.append('path')
    .datum(S.dataA).attr('class','line-a').attr('d', lineGen)
    .attr('filter','url(#glowA)');
  // Animate line A (draw from left)
  const lenA = pathA.node().getTotalLength();
  pathA.attr('stroke-dasharray', lenA).attr('stroke-dashoffset', lenA)
    .transition().duration(900).ease(d3.easeCubicOut)
    .attr('stroke-dashoffset', 0);

  // Line B (blue, near-vertical exponential)
  const pathB = linesG.append('path')
    .datum(S.dataB).attr('class','line-b').attr('d', lineGen)
    .attr('filter','url(#glowB)');
  const lenB = pathB.node().getTotalLength();
  pathB.attr('stroke-dasharray', lenB).attr('stroke-dashoffset', lenB)
    .transition().duration(1200).ease(d3.easeCubicOut)
    .attr('stroke-dashoffset', 0);

  // ── Dots at endpoints ──
  const dotsG = chartSvg.select('.dots-group');
  dotsG.selectAll('*').remove();

  // End dot A
  const endA = S.dataA[S.dataA.length-1];
  dotsG.append('circle')
    .attr('cx', xScale(endA.year)).attr('cy', yScale(S.scaleMode === 'log' ? Math.max(endA.val,1) : endA.val))
    .attr('r', 0).attr('fill','var(--purple-300)').attr('stroke','var(--bg-void)').attr('stroke-width',2)
    .attr('filter','url(#glowA)')
    .transition().delay(850).duration(300)
    .attr('r', 5);

  // End dot B
  const endB = S.dataB[S.dataB.length-1];
  dotsG.append('circle')
    .attr('cx', xScale(endB.year)).attr('cy', yScale(S.scaleMode === 'log' ? Math.max(endB.val,1) : endB.val))
    .attr('r', 0).attr('fill','var(--blue-300)').attr('stroke','var(--bg-void)').attr('stroke-width',2)
    .attr('filter','url(#glowB)')
    .transition().delay(1100).duration(300)
    .attr('r', 6);

  // ── Annotations ──
  const annG = chartSvg.select('.ann-group');
  annG.selectAll('*').remove();

  // Gap annotation at midpoint
  const midYr = Math.floor(S.years * 0.65);
  const midA  = S.dataA[midYr] || S.dataA[S.dataA.length-1];
  const midB  = S.dataB[midYr] || S.dataB[S.dataB.length-1];
  const midX  = xScale(midYr);
  const midYA = yScale(S.scaleMode === 'log' ? Math.max(midA.val,1) : midA.val);
  const midYB = yScale(S.scaleMode === 'log' ? Math.max(midB.val,1) : midB.val);
  const midY  = (midYA + midYB) / 2;

  if (midYA - midYB > 30) {
    // Bracket lines
    annG.append('line')
      .attr('x1', midX + 15).attr('y1', midYB + 5)
      .attr('x2', midX + 15).attr('y2', midYA - 5)
      .attr('stroke','rgba(255,255,255,0.12)').attr('stroke-width',1)
      .attr('stroke-dasharray','3,3');

    // Gap label
    annG.append('text')
      .attr('x', midX + 22).attr('y', midY + 4)
      .attr('fill','rgba(147,197,253,0.6)')
      .attr('font-family','JetBrains Mono').attr('font-size','9.5px').attr('font-weight','600')
      .text('KHOẢNG CÁCH')
      .attr('opacity',0).transition().delay(900).duration(400).attr('opacity',1);

    annG.append('text')
      .attr('x', midX + 22).attr('y', midY + 16)
      .attr('fill','rgba(147,197,253,0.6)')
      .attr('font-family','JetBrains Mono').attr('font-size','9.5px')
      .text('TƯ BẢN')
      .attr('opacity',0).transition().delay(950).duration(400).attr('opacity',1);
  }

  // Label for line A (at end, right side)
  if (endA) {
    const lyA = yScale(S.scaleMode === 'log' ? Math.max(endA.val,1) : endA.val);
    annG.append('text')
      .attr('x', xScale(endA.year) + 8).attr('y', lyA)
      .attr('fill','rgba(196,181,253,0.8)')
      .attr('font-family','JetBrains Mono').attr('font-size','9.5px').attr('font-weight','700')
      .attr('dy','0.35em')
      .text('A: ' + fmtShort(endA.val))
      .attr('opacity',0).transition().delay(900).duration(400).attr('opacity',1);
  }

  // Label for line B (at end, right side)
  if (endB) {
    const lyB = yScale(S.scaleMode === 'log' ? Math.max(endB.val,1) : endB.val);
    annG.append('text')
      .attr('x', xScale(endB.year) + 8).attr('y', Math.max(lyB + 3, margin.top + 10))
      .attr('fill','rgba(147,197,253,0.9)')
      .attr('font-family','JetBrains Mono').attr('font-size','10px').attr('font-weight','700')
      .attr('dy','0.35em')
      .text('B: ' + fmtShort(endB.val))
      .attr('opacity',0).transition().delay(1150).duration(400).attr('opacity',1);
  }

  // ── X Axis ──
  chartSvg.select('.x-axis-group').selectAll('*').remove();
  chartSvg.select('.x-axis-group')
    .attr('transform', `translate(0,${H - margin.bottom})`)
    .call(d3.axisBottom(xScale)
      .ticks(Math.min(S.years, 15))
      .tickFormat(d => `Năm ${d}`))
    .call(g => {
      g.attr('class','d3-axis');
      g.selectAll('text').attr('fill','rgba(145,135,185,0.55)').attr('font-family','JetBrains Mono').attr('font-size','9.5px');
      g.select('.domain').attr('stroke','rgba(139,92,246,0.1)');
      g.selectAll('.tick line').attr('stroke','rgba(139,92,246,0.08)');
    });

  // X axis label
  chartSvg.select('.x-axis-group').selectAll('.x-label').remove();
  chartSvg.select('.x-axis-group').append('text')
    .attr('class','x-label')
    .attr('x', margin.left + iW/2).attr('y', 40)
    .attr('fill','rgba(145,135,185,0.4)').attr('text-anchor','middle')
    .attr('font-family','JetBrains Mono').attr('font-size','9.5px')
    .text('Năm (Year)');

  // ── Y Axis ──
  chartSvg.select('.y-axis-group').selectAll('*').remove();
  const yAxisFmt = v => {
    if (v >= 1_000_000) return `${(v/1_000_000).toFixed(1)}M Tr`;
    if (v >= 1000)      return `${(v/1000).toFixed(0)}K Tr`;
    return `${Math.round(v)} Tr`;
  };
  const yAxis = S.scaleMode === 'log'
    ? d3.axisLeft(yScale).ticks(6, '~s').tickFormat(yAxisFmt)
    : d3.axisLeft(yScale).ticks(7).tickFormat(yAxisFmt);
  chartSvg.select('.y-axis-group')
    .attr('transform', `translate(${margin.left},0)`)
    .call(yAxis)
    .call(g => {
      g.attr('class','d3-axis');
      g.selectAll('text').attr('fill','rgba(145,135,185,0.55)').attr('font-family','JetBrains Mono').attr('font-size','9.5px');
      g.select('.domain').attr('stroke','rgba(139,92,246,0.1)');
      g.selectAll('.tick line').attr('stroke','rgba(139,92,246,0.08)');
    });

  // Y axis label
  chartSvg.select('.y-axis-group').selectAll('.y-label').remove();
  chartSvg.select('.y-axis-group').append('text')
    .attr('class','y-label')
    .attr('transform','rotate(-90)')
    .attr('x', -(margin.top + iH/2)).attr('y', -62)
    .attr('fill','rgba(145,135,185,0.4)').attr('text-anchor','middle')
    .attr('font-family','JetBrains Mono').attr('font-size','9.5px')
    .text('Giá trị tích lũy (Triệu VND)');

  // Update hover overlay size
  chartSvg.select('.hover-overlay')
    .attr('x', margin.left).attr('y', margin.top)
    .attr('width', W - margin.left - margin.right)
    .attr('height', H - margin.top - margin.bottom);

  // Crosshair lines
  chartSvg.select('.xh-x').attr('y1', margin.top).attr('y2', H - margin.bottom);
  chartSvg.select('.xh-y').attr('x1', margin.left).attr('x2', W - margin.right);
}

// ── Hover crosshair ──
let hoverTooltip = null;

function onChartHover(event) {
  if (!xScale || !yScale || !S.dataA.length) return;
  const [mx, my] = d3.pointer(event, chartSvg.node());

  // Snap to nearest year
  const yr = Math.round(xScale.invert(mx));
  const clampedYr = Math.max(0, Math.min(S.years, yr));
  const aPoint = S.dataA[clampedYr];
  const bPoint = S.dataB[clampedYr];
  if (!aPoint || !bPoint) return;

  const cx = xScale(clampedYr);
  const cyA = yScale(S.scaleMode === 'log' ? Math.max(aPoint.val, 1) : aPoint.val);
  const cyB = yScale(S.scaleMode === 'log' ? Math.max(bPoint.val, 1) : bPoint.val);

  // Show crosshair
  chartSvg.select('.xh-x').attr('x1', cx).attr('x2', cx).style('display','block')
    .attr('stroke','rgba(255,255,255,0.08)').attr('stroke-dasharray','4,4').attr('stroke-width',1);

  // Hover dots
  chartSvg.select('.crosshair-group').selectAll('.xh-dot-a').remove();
  chartSvg.select('.crosshair-group').selectAll('.xh-dot-b').remove();
  chartSvg.select('.crosshair-group').append('circle').attr('class','xh-dot-a')
    .attr('cx',cx).attr('cy',cyA).attr('r',5)
    .attr('fill','var(--purple-300)').attr('stroke','var(--bg-void)').attr('stroke-width',2)
    .attr('filter','url(#glowA)');
  chartSvg.select('.crosshair-group').append('circle').attr('class','xh-dot-b')
    .attr('cx',cx).attr('cy',cyB).attr('r',6)
    .attr('fill','var(--blue-300)').attr('stroke','var(--bg-void)').attr('stroke-width',2)
    .attr('filter','url(#glowB)');

  // Tooltip
  if (!hoverTooltip) {
    hoverTooltip = document.createElement('div');
    hoverTooltip.style.cssText = `
      position:fixed; z-index:9000; pointer-events:none;
      background:rgba(8,8,24,0.95); border:1px solid rgba(59,130,246,0.3);
      border-radius:8px; padding:10px 14px;
      font-family:'JetBrains Mono',monospace; font-size:11px;
      color:rgba(255,255,255,0.9);
      box-shadow:0 8px 30px rgba(0,0,0,0.8), 0 0 20px rgba(59,130,246,0.2);
      min-width:180px;
    `;
    document.body.appendChild(hoverTooltip);
  }
  const r = clampedYr > 0 ? (bPoint.val / Math.max(aPoint.val, 0.001)).toFixed(1) : '100';
  hoverTooltip.innerHTML = `
    <div style="color:rgba(147,197,253,0.6);font-size:9px;letter-spacing:1.5px;margin-bottom:7px">NĂM ${clampedYr}</div>
    <div style="display:flex;justify-content:space-between;gap:14px;margin-bottom:4px">
      <span style="color:var(--purple-300)">● Công ty A</span>
      <strong style="color:var(--purple-300)">${fmtFull(aPoint.val)} Tr</strong>
    </div>
    <div style="display:flex;justify-content:space-between;gap:14px;margin-bottom:8px">
      <span style="color:var(--blue-300)">● Công ty B</span>
      <strong style="color:var(--blue-300)">${fmtFull(bPoint.val)} Tr</strong>
    </div>
    <div style="border-top:1px solid rgba(59,130,246,0.15);padding-top:7px;display:flex;justify-content:space-between">
      <span style="color:rgba(251,191,36,0.7)">B÷A</span>
      <strong style="color:var(--amber-300)">${r}×</strong>
    </div>
  `;
  const rect = event.target.getBoundingClientRect();
  hoverTooltip.style.left  = `${event.clientX + 16}px`;
  hoverTooltip.style.top   = `${event.clientY - 60}px`;
  hoverTooltip.style.display = 'block';
}

function onChartLeave() {
  chartSvg.select('.xh-x').style('display','none');
  chartSvg.select('.crosshair-group').selectAll('.xh-dot-a,.xh-dot-b').remove();
  if (hoverTooltip) hoverTooltip.style.display = 'none';
}

window.setScale = function(mode) {
  S.scaleMode = mode;
  document.getElementById('btn-linear').classList.toggle('active', mode === 'linear');
  document.getElementById('btn-log').classList.toggle('active', mode === 'log');
  updateChart();
  tLog(`[SYS] Chế độ hiển thị: ${mode.toUpperCase()}`, 'tl-info');
};

// ═══════════════════════════════════════════════════════════════════
// 4. SLIDER EVENT HANDLER
// ═══════════════════════════════════════════════════════════════════

window.onSliderChange = function() {
  S.capitalA  = +document.getElementById('sl-a').value;
  S.capitalB  = +document.getElementById('sl-b').value;
  S.rate      = +document.getElementById('sl-rate').value;
  S.accumRate = +document.getElementById('sl-accum').value;
  S.years     = +document.getElementById('sl-years').value;

  // Update readouts
  setTxt('rd-a',     fmtFull(S.capitalA));
  setTxt('rd-b',     fmtFull(S.capitalB));
  setTxt('rd-rate',  S.rate);
  setTxt('rd-accum', S.accumRate);
  setTxt('rd-years', S.years);

  updateSliderFills();
  computeSeries();
  updateSummary();
  updateChart();
  updateMilestones();
  updateTable();
  updateEquationBox();

  // Log the change
  const r = ratio();
  tLog(`[PARAM] A=${fmtShort(S.capitalA)}Tr | B=${fmtShort(S.capitalB)}Tr | m'=${S.rate}% | α=${S.accumRate}% | ${S.years}năm`, 'tl-info');
  tLog(`[CALC] Tỷ suất thực: ${(S.effectiveRate*100).toFixed(1)}% / năm | B÷A: ${r.toFixed(1)}×`, 'tl-data');

  if (r >= 100) {
    tLog(`[SUCC] Chạy mô phỏng trong ${S.years} năm. Công ty B tích lũy gấp ${r.toFixed(0)} lần Công ty A!`, 'tl-succ');
  }
  showToast(`📊 m'=${S.rate}% × α=${S.accumRate}% → B÷A = ${r.toFixed(1)}×`, 'blue');
};

function updateSliderFills() {
  const fills = [
    ['sl-a',     'slf-a',     10,     5000,   S.capitalA],
    ['sl-b',     'slf-b',     100,  100000,   S.capitalB],
    ['sl-rate',  'slf-rate',    5,      50,   S.rate],
    ['sl-accum', 'slf-accum',   0,     100,   S.accumRate],
    ['sl-years', 'slf-years',   1,      30,   S.years],
  ];
  fills.forEach(([slId, fillId, min, max, val]) => {
    const pct = ((val - min) / (max - min)) * 100;
    const el  = document.getElementById(fillId);
    if (el) el.style.width = `${pct}%`;
  });
}

// ═══════════════════════════════════════════════════════════════════
// 5. UI UPDATES
// ═══════════════════════════════════════════════════════════════════

function updateSummary() {
  const endB = endValueB();
  const endA = endValueA();
  const r    = ratio();

  // Header cards
  setTxt('hv-peak',      fmtSmart(endB) + ' Tr VND');
  setTxt('hv-peak-note', `Sau ${S.years} năm`);
  setTxt('hv-top',       'Công ty B');
  setTxt('hv-top-cap',   `Vốn ${fmtSmart(S.capitalB)} Tr`);
  setTxt('hv-top-note',  'Ban đầu');
  setTxt('hv-rate',      `${S.rate}%`);
  setTxt('hv-rate-note', `r = ${(S.effectiveRate*100).toFixed(1)}% hàng năm`);
  setTxt('hv-accum',     `${S.accumRate}%`);
  setTxt('hv-accum-note', `${S.accumRate}% lợi nhuận → tái đầu tư`);
  setTxt('hm-ratio',     `${r.toFixed(0)}×`);

  // Terminal stats
  setTxt('ts-a',     fmtSmart(endA) + ' Tr');
  setTxt('ts-b',     fmtSmart(endB) + ' Tr');
  setTxt('ts-ratio', r.toFixed(1) + '×');
  setTxt('tf-gap',   r.toFixed(1) + '×');

  // Slider impact labels
  const dyrs = doublingYears();
  setTxt('si-a-end',     fmtSmart(endA) + ' Tr');
  setTxt('si-b-end',     fmtSmart(endB) + ' Tr');
  setTxt('si-double',    isFinite(dyrs) ? dyrs.toFixed(1) + ' năm' : '∞');
  setTxt('si-compound',  (S.effectiveRate * 100).toFixed(1) + '%/năm');
  setTxt('si-gap',       r.toFixed(1) + '×');
}

function updateEquationBox() {
  const r = (S.effectiveRate * 100).toFixed(1);
  setTxt('eq-r',  `m' × α = ${r}%`);
  setTxt('eq-ka', fmtSmart(S.capitalA) + ' Tr VND');
  setTxt('eq-kb', fmtSmart(S.capitalB) + ' Tr VND');
  setTxt('eq-ratio', ratio().toFixed(1) + '×');
}

function updateMilestones() {
  const row = document.getElementById('milestone-row');
  if (!row) return;
  row.innerHTML = '';

  const checkPoints = [
    Math.max(1, Math.floor(S.years * 0.25)),
    Math.max(1, Math.floor(S.years * 0.5)),
    Math.max(1, Math.floor(S.years * 0.75)),
    S.years,
  ].filter((v, i, arr) => arr.indexOf(v) === i);

  checkPoints.forEach(yr => {
    const a = S.dataA[yr] || S.dataA[S.dataA.length-1];
    const b = S.dataB[yr] || S.dataB[S.dataB.length-1];
    const r = a.val > 0 ? (b.val / a.val).toFixed(1) : '∞';
    const color = +r > 100 ? 'var(--blue-300)' : +r > 50 ? 'var(--amber-300)' : 'var(--emerald-400)';

    const card = document.createElement('div');
    card.className = 'milestone-card';
    card.innerHTML = `
      <div class="mc-year">Năm ${yr}</div>
      <div class="mc-ratio" style="color:${color};text-shadow:0 0 10px ${color}50">B÷A = ${r}×</div>
      <div class="mc-label">${fmtSmart(b.val)} Tr vs ${fmtSmart(a.val)} Tr</div>
    `;
    row.appendChild(card);
  });
}

function updateTable() {
  const tbody = document.getElementById('mini-table-body');
  if (!tbody) return;
  tbody.innerHTML = '';

  const step = Math.max(1, Math.floor(S.years / 10));
  for (let yr = 0; yr <= S.years; yr += step) {
    const a = S.dataA[yr] || S.dataA[S.dataA.length-1];
    const b = S.dataB[yr] || S.dataB[S.dataB.length-1];
    const r = a.val > 0 ? (b.val / a.val).toFixed(1) : '∞';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${yr}</td>
      <td class="col-a">${fmtSmart(a.val)}</td>
      <td class="col-b">${fmtSmart(b.val)}</td>
      <td class="col-ratio">${r}×</td>
    `;
    tbody.appendChild(tr);
  }
  // Add last year if not already included
  if (S.years % step !== 0) {
    const a = S.dataA[S.years];
    const b = S.dataB[S.years];
    if (a && b) {
      const r = a.val > 0 ? (b.val / a.val).toFixed(1) : '∞';
      const tr = document.createElement('tr');
      tr.className = 'mt-current';
      tr.innerHTML = `<td>${S.years}★</td><td class="col-a">${fmtSmart(a.val)}</td><td class="col-b">${fmtSmart(b.val)}</td><td class="col-ratio">${r}×</td>`;
      tbody.appendChild(tr);
    }
  }
}

// ═══════════════════════════════════════════════════════════════════
// 6. HELPERS
// ═══════════════════════════════════════════════════════════════════

function fmtFull(n) { return Math.round(n).toLocaleString('vi-VN'); }
function fmtShort(n) {
  if (n >= 1_000_000) return (n/1_000_000).toFixed(2) + 'M';
  if (n >= 1000)      return (n/1000).toFixed(1) + 'K';
  return Math.round(n).toString();
}
function fmtSmart(n) {
  if (n >= 1_000_000) return (n/1_000_000).toFixed(2) + ' Tỷ';
  if (n >= 1000)      return (n/1000).toFixed(1) + ' Nghìn';
  return Math.round(n).toString();
}
function setTxt(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

// ═══════════════════════════════════════════════════════════════════
// 7. TERMINAL ENGINE
// ═══════════════════════════════════════════════════════════════════

function tLog(msg, cls = 'tl-log') {
  const out = document.getElementById('term-output');
  if (!out) return;
  const ts   = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  const span = document.createElement('span');
  span.className = `tl ${cls}`;
  span.textContent = `[${ts}] ${msg}`;
  out.appendChild(span);
  while (out.children.length > 350) out.removeChild(out.firstChild);
  const body = document.getElementById('term-body');
  if (body) body.scrollTop = body.scrollHeight;
}

const AUTO_LOGS = [
  () => [`[TICK] Tick #${S.tick} | A=${fmtSmart(endValueA())} | B=${fmtSmart(endValueB())} | Δ=${ratio().toFixed(1)}×`, 'tl-muted'],
  () => [`[DATA] m'=${S.rate}% | α=${S.accumRate}% | r_eff=${(S.effectiveRate*100).toFixed(1)}%/năm`, 'tl-data'],
  () => [`[CALC] Thời gian nhân đôi: ${doublingYears().toFixed(1)} năm | Rule of 72: ${(72/S.rate).toFixed(1)} năm`, 'tl-info'],
  () => {
    const r = ratio();
    if (r >= 100) return [`[SUCC] Chạy mô phỏng trong ${S.years} năm. Công ty B tích lũy gấp ${r.toFixed(0)} lần Công ty A!`, 'tl-succ'];
    return [`[INFO] Khoảng cách tích lũy sau ${S.years} năm: B÷A = ${r.toFixed(1)}×`, 'tl-info'];
  },
  () => [`[MARX] Vốn ban đầu quyết định quy mô m tuyệt đối. K₀(B)/K₀(A) = ${(S.capitalB/S.capitalA).toFixed(0)}× → mãi mãi khuếch đại.`, 'tl-sys'],
];

let autoIdx = 0;
function autoLog() {
  const [msg, cls] = AUTO_LOGS[autoIdx % AUTO_LOGS.length]();
  tLog(msg, cls);
  autoIdx++;
}

const T_CMDS = {
  help: () => {
    ['=== SHARK_TANK_TERMINAL ===',
     '  run     — Chạy mô phỏng ngay',
     '  status  — Trạng thái hiện tại',
     '  compare — So sánh chi tiết A vs B',
     '  formula — Giải thích công thức',
     '  double  — Thời gian nhân đôi',
     '  rule72  — Quy tắc 72',
     '  extreme — Thử nghiệm cực đại',
     '  clear   — Xóa terminal',
    ].forEach(l => tLog(l, 'tl-muted'));
  },
  run: () => {
    tLog(`[RUN] Chạy mô phỏng ${S.years} năm...`, 'tl-sys');
    tLog(`[PARAM] A=${fmtSmart(S.capitalA)} | B=${fmtSmart(S.capitalB)} | m'=${S.rate}% | α=${S.accumRate}%`, 'tl-data');
    const r = ratio();
    setTimeout(() => tLog(`[SUCC] Chạy mô phỏng trong ${S.years} năm. Công ty B tích lũy gấp ${r.toFixed(0)} lần Công ty A!`, 'tl-succ'), 300);
    setTimeout(() => tLog(`[SUCC] B cuối kỳ: ${fmtSmart(endValueB())} Tr VND`, 'tl-succ'), 600);
    setTimeout(() => tLog(`[SUCC] A cuối kỳ: ${fmtSmart(endValueA())} Tr VND`, 'tl-succ'), 900);
  },
  status: () => {
    tLog('=== TRẠNG THÁI MÔ PHỎNG ===', 'tl-sys');
    tLog(`Vốn A: ${fmtSmart(S.capitalA)} Tr | Vốn B: ${fmtSmart(S.capitalB)} Tr`, 'tl-data');
    tLog(`m' = ${S.rate}% | α = ${S.accumRate}% | r_eff = ${(S.effectiveRate*100).toFixed(1)}%/năm`, 'tl-data');
    tLog(`Khoảng cách ban đầu: ${(S.capitalB/S.capitalA).toFixed(0)}× → Cuối kỳ: ${ratio().toFixed(1)}×`, 'tl-info');
  },
  compare: () => {
    tLog('SO SÁNH A vs B (mốc 5 năm):', 'tl-sys');
    [0,1,3,5,Math.floor(S.years/2),S.years].filter(y => y <= S.years).forEach(yr => {
      const a = S.dataA[yr]; const b = S.dataB[yr];
      if (!a || !b) return;
      const r = a.val > 0 ? (b.val/a.val).toFixed(1) : '∞';
      tLog(`  Năm ${yr}: A=${fmtSmart(a.val)} | B=${fmtSmart(b.val)} | B÷A=${r}×`, 'tl-data');
    });
  },
  formula: () => {
    tLog('CÔNG THỨC TÍCH LŨY LÃI KÉP:', 'tl-sys');
    tLog('  Kₙ = K₀ × (1 + r)ⁿ', 'tl-sys');
    tLog(`  r  = m' × α = ${S.rate}% × ${S.accumRate}% = ${(S.effectiveRate*100).toFixed(1)}%`, 'tl-data');
    tLog(`  Tỷ lệ B/A ban đầu: ${(S.capitalB/S.capitalA).toFixed(0)}×`, 'tl-info');
    tLog(`  Tỷ lệ B/A cuối kỳ: ${ratio().toFixed(1)}× (không thay đổi vì r giống nhau!)`, 'tl-warn');
    tLog('  ⚠ Khoảng cách TUYỆT ĐỐI (USD) tăng mạnh, tỷ lệ giữ nguyên.', 'tl-warn');
  },
  double: () => {
    const d = doublingYears();
    tLog(`THỜI GIAN NHÂN ĐÔI TÀI SẢN: ${d.toFixed(1)} năm`, 'tl-info');
    tLog(`(Tại r_eff = ${(S.effectiveRate*100).toFixed(1)}%/năm)`, 'tl-data');
  },
  rule72: () => {
    const r72 = (72 / S.rate).toFixed(1);
    tLog(`QUY TẮC 72 (xấp xỉ): ${r72} năm để nhân đôi vốn`, 'tl-info');
    tLog(`Chính xác: ${doublingYears().toFixed(2)} năm (với α=${S.accumRate}%)`, 'tl-data');
  },
  extreme: () => {
    const origA = S.capitalA, origB = S.capitalB, origR = S.rate, origAcc = S.accumRate, origYr = S.years;
    S.capitalA = 100; S.capitalB = 100000; S.rate = 30; S.accumRate = 100; S.years = 20;
    document.getElementById('sl-a').value     = 100;
    document.getElementById('sl-b').value     = 100000;
    document.getElementById('sl-rate').value  = 30;
    document.getElementById('sl-accum').value = 100;
    document.getElementById('sl-years').value = 20;
    onSliderChange();
    tLog('[EXTREME] Kịch bản cực đại: B=1000Tỷ | m\'=30% | α=100% | 20 năm', 'tl-warn');
    tLog(`[EXTREME] B÷A = ${ratio().toFixed(0)}× sau 20 năm!`, 'tl-succ');
  },
  clear: () => { document.getElementById('term-output').innerHTML = ''; },
};

function setupTerminal() {
  const input  = document.getElementById('term-input');
  const clrBtn = document.getElementById('term-clr');

  const bootSeq = [
    [100,  'SHARK_TANK_TERMINAL v1.0 — Khởi động...', 'tl-sys'],
    [350,  'Tải mô hình tích lũy tư bản lũy kế...', 'tl-muted'],
    [650,  'OK — Công ty A: 100 Tr VND | Công ty B: 10.000 Tr VND', 'tl-log'],
    [950,  `OK — m' = 20% | α = 50% | r_eff = 10%/năm`, 'tl-data'],
    [1300, `[SUCC] Chạy mô phỏng trong 10 năm. Công ty B tích lũy gấp 100 lần Công ty A!`, 'tl-succ'],
    [1700, '[INFO] B cuối kỳ: ~25.937 Tr VND | A cuối kỳ: ~259 Tr VND', 'tl-big'],
    [2100, 'Gõ "help" để xem danh sách lệnh.', 'tl-muted'],
  ];
  bootSeq.forEach(([delay, msg, cls]) => setTimeout(() => tLog(msg, cls), delay));

  const history = []; let hi = -1;
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const cmd = input.value.trim().toLowerCase();
      if (!cmd) return;
      tLog(`shark@sim:~$ ${cmd}`, 'tl-cmd');
      history.unshift(cmd); hi = -1; input.value = '';
      if (T_CMDS[cmd]) T_CMDS[cmd]();
      else tLog(`Lệnh không tồn tại: "${cmd}". Gõ "help".`, 'tl-muted');
    } else if (e.key === 'ArrowUp') {
      hi = Math.min(hi+1, history.length-1);
      input.value = history[hi] || '';
      e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      hi = Math.max(hi-1, -1);
      input.value = hi === -1 ? '' : history[hi];
      e.preventDefault();
    }
  });
  clrBtn.addEventListener('click', T_CMDS.clear);
}

// ═══════════════════════════════════════════════════════════════════
// 8. PARTICLES
// ═══════════════════════════════════════════════════════════════════

function initParticles() {
  const canvas = document.getElementById('particle-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
  resize(); window.addEventListener('resize', resize);
  const particles = Array.from({ length: 40 }, () => ({
    x:Math.random()*window.innerWidth, y:Math.random()*window.innerHeight,
    r:Math.random()*1.3+0.2, vx:(Math.random()-.5)*.22, vy:(Math.random()-.5)*.22,
    alpha:Math.random()*.28+.04,
    color:['139,92,246','59,130,246','251,191,36','16,185,129'][Math.floor(Math.random()*4)],
  }));
  (function anim() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    particles.forEach(p => {
      p.x+=p.vx; p.y+=p.vy;
      if(p.x<0)p.x=canvas.width; if(p.x>canvas.width)p.x=0;
      if(p.y<0)p.y=canvas.height; if(p.y>canvas.height)p.y=0;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
      ctx.fillStyle=`rgba(${p.color},${p.alpha})`; ctx.fill();
    });
    requestAnimationFrame(anim);
  })();
}

// ═══════════════════════════════════════════════════════════════════
// 9. TOAST
// ═══════════════════════════════════════════════════════════════════

function showToast(msg, type = 'blue') {
  const layer = document.getElementById('toast-layer');
  const colors = { blue:'var(--blue-400)', purple:'var(--purple-500)', amber:'var(--amber-400)', emerald:'var(--emerald-500)' };
  const toast  = document.createElement('div');
  toast.className = 'toast-item';
  toast.style.borderColor = colors[type] || colors.blue;
  toast.style.boxShadow   = `0 10px 40px rgba(0,0,0,0.8), 0 0 20px ${colors[type] || colors.blue}50`;
  toast.innerHTML = `<span style="color:${colors[type]};font-size:8px">●</span> ${msg}`;
  layer.appendChild(toast);
  setTimeout(() => toast.remove(), 3300);
}

// ═══════════════════════════════════════════════════════════════════
// 10. CLOCK + GAME LOOP
// ═══════════════════════════════════════════════════════════════════

function startClock() {
  const el = document.getElementById('hm-clock');
  const tick = () => { if (el) el.textContent = new Date().toLocaleTimeString('vi-VN', { hour12: false }); };
  tick(); setInterval(tick, 1000);
}

let lastTs = 0;
function gameLoop(ts) {
  S.tick++;
  if (S.tick % 180 === 0) autoLog();
  setTxt('tf-tick', S.tick);
  requestAnimationFrame(gameLoop);
}

// ═══════════════════════════════════════════════════════════════════
// 11. RESIZE HANDLER
// ═══════════════════════════════════════════════════════════════════

const ro = new ResizeObserver(() => {
  setTimeout(() => { if (chartSvg) updateChart(); }, 100);
});

// ═══════════════════════════════════════════════════════════════════
// 12. INIT
// ═══════════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
  initParticles();
  startClock();
  setupTerminal();

  computeSeries();
  updateSliderFills();

  setTimeout(() => {
    initChart();
    updateSummary();
    updateMilestones();
    updateTable();
    updateEquationBox();
    showToast('📈 SHARK TANK SIMULATOR — Mô phỏng đã khởi động', 'blue');

    const chartWrap = document.getElementById('chart-svg-wrap');
    if (chartWrap) ro.observe(chartWrap);
  }, 300);

  requestAnimationFrame(gameLoop);
});
