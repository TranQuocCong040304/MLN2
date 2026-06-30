/* ═══════════════════════════════════════════════════════════════════
   MÁY VẮT CHANH 4.0 — hr.js
   HR Exploitation Simulator · Real-time Parameter Engine
   ═══════════════════════════════════════════════════════════════════ */

'use strict';

// ═══════════════════════════════════════════════════════════════════
// 1. STATE
// ═══════════════════════════════════════════════════════════════════

const S = {
  // Slider parameters
  wage:       300,    // v — variable capital (USD/month per worker)
  ot:         2.5,    // unpaid overtime hours per day
  kpi:        150,    // labor intensity (%)
  welfare:    20,     // welfare spending per worker (USD)

  // Derived economic values
  numWorkers: 247,
  workdayHrs: 8,
  totalWorkHrs: 8 + 2.5,  // paid + unpaid

  // Computed (recalculated on slider change)
  v:          300 * 247,   // total variable capital
  c:          500000,      // constant capital (fixed machinery etc.)
  m:          0,           // surplus value (m)
  mprime:     0,           // m' = m/v
  capital:    95000,       // accumulated capital (m so far)
  burnout:    85,          // %
  exploitIdx: 98,          // /100
  productivityMod: 1.0,    // multiplier from burnout decay

  // History for trend
  mHistory:   [1.8, 2.1, 2.3, 2.5, 2.6, 2.75, 2.9, 3.0],
  capitalHist:[55000, 62000, 68000, 73000, 79000, 84000, 90000, 95000],

  // Workers state (247 workers: ok/stress/burnout/quit)
  workerStates: [],

  // Tick
  tick:     0,
  paused:   false,
  lastTs:   0,
};

// Worker profiles
const WORKER_PROFILES = [
  { name: 'Nguyễn Văn A', role: 'Senior Dev', avatar: '👨‍💻', startBurnout: 82, dept: 'IT' },
  { name: 'Trần Thị B',   role: 'Marketing Exec', avatar: '👩‍💼', startBurnout: 88, dept: 'MKT' },
  { name: 'Lê Văn C',     role: 'Kế Toán', avatar: '👨‍💼', startBurnout: 74, dept: 'FIN' },
  { name: 'Phạm Thị D',   role: 'Sales Rep', avatar: '👩‍💻', startBurnout: 91, dept: 'SALES' },
];

// ═══════════════════════════════════════════════════════════════════
// 2. ECONOMIC COMPUTATION ENGINE
// ═══════════════════════════════════════════════════════════════════

function computeEconomics() {
  // Necessary labor time fraction: proportion of day worker is paid for
  const paidHrsPerDay = S.workdayHrs;
  const totalHrsPerDay = S.workdayHrs + S.ot;

  // Necessary labor time as fraction
  const necFrac  = paidHrsPerDay / totalHrsPerDay;
  // Surplus labor time fraction
  const surpFrac = S.ot / totalHrsPerDay;

  // KPI intensity multiplier: higher KPI → more surplus value per hour
  const kpiMult = S.kpi / 100;

  // Monthly hours
  const workdays = 22; // per month
  const paidHrs  = paidHrsPerDay * workdays;
  const unpaidHrs= S.ot * workdays;

  // Variable capital: total wages paid
  S.v = S.wage * S.numWorkers;

  // Value of labor power per worker per month (≈ wage)
  const vlp = S.wage;

  // Surplus value per worker per month
  // m_per_worker = kpi_mult * (unpaidHrs / paidHrs) * vlp
  const mPerWorker = kpiMult * (unpaidHrs / Math.max(paidHrs, 1)) * vlp;
  S.m = mPerWorker * S.numWorkers * S.productivityMod;

  // Subtract welfare from m
  S.m = Math.max(0, S.m - S.welfare * S.numWorkers);

  // Surplus value rate m' = m/v * 100
  S.mprime = (S.m / Math.max(S.v, 1)) * 100;

  // Exploitation index /100 — scales with m', OT, KPI
  S.exploitIdx = Math.min(100, Math.round(
    (S.mprime / 4) * 0.4 +
    (S.ot / 8)     * 100 * 0.35 +
    (S.kpi / 300)  * 100 * 0.25
  ));

  // Burnout rate grows with OT and KPI, shrinks with welfare
  const rawBurnout = 20 +
    (S.ot / 8)    * 55 * 1.2 +
    (S.kpi / 300) * 50 * 1.1 -
    (S.welfare / 500) * 30;
  S.burnout = Math.max(5, Math.min(100, rawBurnout));

  // Productivity modifier: above 70% burnout starts reducing output
  if (S.burnout > 70) {
    S.productivityMod = 1 - ((S.burnout - 70) / 100) * 0.5;
  } else {
    S.productivityMod = 1.0;
  }

  // Capital accumulation: this month's m added to stock
  // (tick-based increment handled in loop)

  // Update worker states distribution
  updateWorkerStates();
}

function updateWorkerStates() {
  // Distribute 247 workers into states based on burnout
  const total = S.numWorkers;
  const quitFrac    = Math.max(0, (S.burnout - 85) / 15) * 0.15;
  const burnoutFrac = Math.min(0.6, S.burnout / 100 * 0.65);
  const stressFrac  = Math.min(0.35, (S.burnout / 100) * 0.3);
  const okFrac      = Math.max(0, 1 - quitFrac - burnoutFrac - stressFrac);

  S.workerStates = [];
  const counts = {
    quit:    Math.round(total * quitFrac),
    burnout: Math.round(total * burnoutFrac),
    stress:  Math.round(total * stressFrac),
    ok:      0,
  };
  counts.ok = Math.max(0, total - counts.quit - counts.burnout - counts.stress);

  for (let i = 0; i < total; i++) {
    if      (i < counts.quit)                               S.workerStates.push('quit');
    else if (i < counts.quit + counts.burnout)              S.workerStates.push('burnout');
    else if (i < counts.quit + counts.burnout + counts.stress) S.workerStates.push('stress');
    else                                                    S.workerStates.push('ok');
  }
  // Shuffle for visual variety
  for (let i = S.workerStates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [S.workerStates[i], S.workerStates[j]] = [S.workerStates[j], S.workerStates[i]];
  }
}

// ═══════════════════════════════════════════════════════════════════
// 3. SLIDER HANDLERS
// ═══════════════════════════════════════════════════════════════════

function handleWageChange(val) {
  S.wage = +val;
  document.getElementById('wage-readout').textContent = S.wage;
  updateSliderFill('sl-wage', 100, 1000, S.wage);
  computeEconomics();
  renderAll();
  const dir = S.wage < 500 ? '↑ m\' tăng mạnh' : '↓ m\' giảm';
  document.getElementById('wage-impact').textContent = dir;
  tLog(`[PARAM] Tiền lương v = ${S.wage} USD/NV → m' = ${S.mprime.toFixed(0)}%`, 'tl-data');
  if (S.wage < 300) tLog('[WARN] Lương dưới mức sống tối thiểu! Rủi ro pháp lý cao.', 'tl-warn');
  showToast(`💰 Lương: ${S.wage} USD → m' = ${S.mprime.toFixed(0)}%`, 'purple');
}

function handleOTChange(val) {
  S.ot = +val;
  document.getElementById('ot-readout').textContent = S.ot.toFixed(1);
  updateSliderFill('sl-ot', 0, 8, S.ot);
  computeEconomics();
  renderAll();
  const monthly = (S.ot * 22).toFixed(1);
  document.getElementById('ot-monthly').textContent = `+${monthly} giờ / tháng`;
  tLog(`[PARAM] OT = ${S.ot.toFixed(1)} giờ/ngày (${monthly}h/tháng) → Burnout ${S.burnout.toFixed(0)}%`, 'tl-warn');
  if (S.ot >= 4) tLog('[WARN] OT vượt quá 4 giờ/ngày — vi phạm Luật Lao động Điều 107!', 'tl-error');
  showToast(`⏱️ OT: ${S.ot.toFixed(1)}h/ngày → Burnout ${S.burnout.toFixed(0)}%`, 'amber');
}

function handleKPIChange(val) {
  S.kpi = +val;
  document.getElementById('kpi-readout').textContent = S.kpi;
  updateSliderFill('sl-kpi', 80, 300, S.kpi);
  computeEconomics();
  renderAll();
  const bRate = ((S.kpi - 100) / 100 * 4 + 1).toFixed(1);
  document.getElementById('kpi-burnout-rate').textContent = `+${bRate}% / tuần`;
  tLog(`[PARAM] KPI cường độ = ${S.kpi}% → Exploitation Index ${S.exploitIdx}/100`, 'tl-warn');
  if (S.kpi >= 200) tLog('[CRITICAL] KPI > 200%: Cường độ lao động cực đoan! Sức khỏe NLĐ bị ảnh hưởng nghiêm trọng!', 'tl-critical');
  showToast(`📊 KPI: ${S.kpi}% → Exploit Index: ${S.exploitIdx}/100`, 'red');
}

function handleWelfareChange(val) {
  S.welfare = +val;
  document.getElementById('welfare-readout').textContent = S.welfare;
  updateSliderFill('sl-welfare', 0, 500, S.welfare);
  computeEconomics();
  renderAll();
  const bReduction = (S.welfare / 500 * 5).toFixed(1);
  document.getElementById('welfare-burnout').textContent = `−${bReduction}% / tuần`;
  tLog(`[PARAM] Phúc lợi = ${S.welfare} USD/NV → Burnout giảm ${bReduction}%/tuần`, 'tl-log');
}

function updateSliderFill(sliderId, min, max, val) {
  const pct = ((val - min) / (max - min)) * 100;
  const track = document.getElementById(sliderId + '-track');
  if (track) track.style.width = `${pct}%`;
}

// Init all slider fills on load
function initSliderFills() {
  updateSliderFill('sl-wage',    100, 1000, S.wage);
  updateSliderFill('sl-ot',      0,   8,    S.ot);
  updateSliderFill('sl-kpi',     80,  300,  S.kpi);
  updateSliderFill('sl-welfare', 0,   500,  S.welfare);
}

// ═══════════════════════════════════════════════════════════════════
// 4. D3 CHARTS
// ═══════════════════════════════════════════════════════════════════

// ── Capital minichart (header card 1) — phat purple bar graph ──
function drawCapitalBarChart() {
  const data = S.capitalHist;
  const svg = d3.select('#capital-bar-svg');
  svg.selectAll('*').remove();

  const el = document.getElementById('capital-bar-svg');
  const W  = el.clientWidth || el.parentElement.clientWidth || 200;
  const H  = +el.getAttribute('height') || 54;
  const m  = { top: 4, right: 2, bottom: 4, left: 2 };
  const iW = W - m.left - m.right;
  const iH = H - m.top - m.bottom;

  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);

  const xS = d3.scaleBand().domain(d3.range(data.length)).range([0, iW]).padding(0.18);
  const yS = d3.scaleLinear().domain([0, d3.max(data) * 1.1]).range([iH, 0]);

  // Gradient
  const defs = svg.append('defs');
  const gr   = defs.append('linearGradient').attr('id','cbg').attr('x1','0').attr('y1','0').attr('x2','0').attr('y2','1');
  gr.append('stop').attr('offset','0%').attr('stop-color','#c4b5fd').attr('stop-opacity',1);
  gr.append('stop').attr('offset','100%').attr('stop-color','#6d28d9').attr('stop-opacity',0.8);

  g.selectAll('rect').data(data).enter().append('rect')
    .attr('x', (d,i) => xS(i))
    .attr('width', xS.bandwidth())
    .attr('y', d => yS(d))
    .attr('height', d => Math.max(2, iH - yS(d)))
    .attr('fill', (d,i) => i === data.length - 1 ? '#c4b5fd' : 'url(#cbg)')
    .attr('rx', 2)
    .attr('opacity', (d,i) => 0.45 + (i / data.length) * 0.55)
    .attr('filter', (d,i) => i === data.length - 1 ? 'drop-shadow(0 0 8px rgba(139,92,246,0.9))' : null);
}

// ── Surplus sparkline (header card 2) ──
function drawSurplusSparkline() {
  const data = S.mHistory;
  const svg  = d3.select('#surplus-spark');
  svg.selectAll('*').remove();

  const el = document.getElementById('surplus-spark');
  const W  = el.clientWidth || 110;
  const H  = +el.getAttribute('height') || 36;

  const xS = d3.scaleLinear().domain([0, data.length-1]).range([0, W]);
  const yS = d3.scaleLinear().domain([d3.min(data)*0.95, d3.max(data)*1.05]).range([H-2, 2]);

  const defs = svg.append('defs');
  const gr   = defs.append('linearGradient').attr('id','ssg').attr('x1','0').attr('y1','0').attr('x2','0').attr('y2','1');
  gr.append('stop').attr('offset','0%').attr('stop-color','#f43f5e').attr('stop-opacity',0.4);
  gr.append('stop').attr('offset','100%').attr('stop-color','#f43f5e').attr('stop-opacity',0);

  const area = d3.area().x((d,i)=>xS(i)).y0(H).y1(d=>yS(d)).curve(d3.curveCatmullRom);
  const line = d3.line().x((d,i)=>xS(i)).y(d=>yS(d)).curve(d3.curveCatmullRom);

  svg.append('path').datum(data).attr('fill','url(#ssg)').attr('d',area);
  svg.append('path').datum(data).attr('fill','none').attr('stroke','#f43f5e').attr('stroke-width',2).attr('d',line)
    .attr('filter','drop-shadow(0 0 5px rgba(244,63,94,0.8))');

  const lx = xS(data.length-1), ly = yS(data[data.length-1]);
  svg.append('circle').attr('cx',lx).attr('cy',ly).attr('r',3.5)
    .attr('fill','#ff4d6d').attr('stroke','var(--bg-void)').attr('stroke-width',1.5);
}

// ── Exploitation Dial (header card 3) ──
function drawExploitDial(val) {
  const canvas = document.getElementById('exploit-dial');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const cx = W/2, cy = H - 8;
  const r  = Math.min(cx, cy) - 10;

  // Background track
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, 2*Math.PI);
  ctx.strokeStyle = 'rgba(139,92,246,0.08)';
  ctx.lineWidth   = 10;
  ctx.lineCap     = 'round';
  ctx.stroke();

  // Segment coloring: green → amber → red
  const pct = Math.max(0, Math.min(1, val / 100));
  const gradAngle = Math.PI + pct * Math.PI;

  // Multi-color arc
  const gradient = ctx.createLinearGradient(cx-r, cy, cx+r, cy);
  gradient.addColorStop(0,   '#10b981');
  gradient.addColorStop(0.45,'#fbbf24');
  gradient.addColorStop(0.7, '#f97316');
  gradient.addColorStop(1,   '#f43f5e');

  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, gradAngle);
  ctx.strokeStyle = gradient;
  ctx.lineWidth   = 10;
  ctx.lineCap     = 'round';
  ctx.stroke();

  // Glow on tip
  const tipX = cx + (r) * Math.cos(gradAngle);
  const tipY = cy + (r) * Math.sin(gradAngle);
  ctx.beginPath();
  ctx.arc(tipX, tipY, 5, 0, 2*Math.PI);
  ctx.fillStyle = val > 80 ? '#ff4d6d' : val > 50 ? '#fbbf24' : '#10b981';
  ctx.shadowBlur  = 12;
  ctx.shadowColor = ctx.fillStyle;
  ctx.fill();
  ctx.shadowBlur  = 0;

  // Needle
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(tipX * 0.82 + cx * 0.18, tipY * 0.82 + cy * 0.18);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth   = 2.5;
  ctx.lineCap     = 'round';
  ctx.stroke();

  // Center dot
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, 2*Math.PI);
  ctx.fillStyle   = '#8b5cf6';
  ctx.shadowBlur  = 8;
  ctx.shadowColor = '#8b5cf6';
  ctx.fill();
  ctx.shadowBlur  = 0;

  // Value text
  ctx.fillStyle   = val > 80 ? '#ff4d6d' : val > 50 ? '#fbbf24' : '#34d399';
  ctx.font        = 'bold 15px JetBrains Mono';
  ctx.textAlign   = 'center';
  ctx.shadowBlur  = 8;
  ctx.shadowColor = ctx.fillStyle;
  ctx.fillText(`${val}`, cx, cy - r * 0.3);
  ctx.shadowBlur  = 0;
}

// ── Impact Bar Chart (main panel) ──
function drawImpactChart() {
  const categories = ['Lương (v)', 'C + V', 'Thặng dư (m)', 'Tích lũy', 'Phúc lợi'];
  const cvTotal    = S.v + S.c;
  const mRaw       = Math.max(0, S.m);
  const maxVal     = Math.max(cvTotal, mRaw, S.capital) * 1.15;

  const data = [
    { label: 'Lương (v)',     val: S.v,       color: 'rgba(139,92,246,0.55)',  glow: 'rgba(139,92,246,0.4)' },
    { label: 'C + V',         val: cvTotal,   color: 'rgba(139,92,246,0.30)',  glow: 'rgba(139,92,246,0.2)' },
    { label: 'Thặng dư (m)',  val: mRaw,      color: '#f43f5e',                glow: 'rgba(244,63,94,0.6)'  },
    { label: 'Tích lũy',      val: S.capital, color: '#c4b5fd',                glow: 'rgba(139,92,246,0.7)' },
    { label: 'Phúc lợi',      val: S.welfare * S.numWorkers, color: 'rgba(6,182,212,0.5)', glow: 'rgba(6,182,212,0.3)' },
  ];

  const svg = d3.select('#impact-chart');
  svg.selectAll('*').remove();

  const el = document.getElementById('impact-chart');
  const W  = el.clientWidth || el.parentElement.clientWidth || 400;
  const H  = +el.getAttribute('height') || 260;
  const m  = { top: 12, right: 20, bottom: 38, left: 72 };
  const iW = W - m.left - m.right;
  const iH = H - m.top - m.bottom;

  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);

  const xS = d3.scaleLinear().domain([0, maxVal]).range([0, iW]);
  const yS = d3.scaleBand().domain(data.map(d=>d.label)).range([0, iH]).padding(0.28);

  // Grid
  g.append('g').attr('class','d3-grid')
    .call(d3.axisTop(xS).ticks(5).tickSize(iH).tickFormat(''))
    .call(gg => {
      gg.select('.domain').remove();
      gg.selectAll('line').attr('stroke','rgba(139,92,246,0.07)').attr('stroke-dasharray','3,5').attr('transform',`translate(0,${iH})`).attr('y2',-iH);
    })
    .attr('transform',`translate(0,0)`);

  // Bars
  data.forEach((d, i) => {
    const barW = Math.max(2, xS(d.val));
    const barY = yS(d.label);
    const barH = yS.bandwidth();

    // Background bar
    g.append('rect')
      .attr('x', 0).attr('y', barY).attr('width', iW).attr('height', barH)
      .attr('fill', 'rgba(139,92,246,0.03)').attr('rx', 4);

    // Fill bar with animation
    const bar = g.append('rect')
      .attr('x', 0).attr('y', barY + barH * 0.12)
      .attr('width', 0).attr('height', barH * 0.76)
      .attr('fill', d.color).attr('rx', 4)
      .attr('filter', `drop-shadow(0 0 6px ${d.glow})`);

    bar.transition().duration(600).delay(i * 80).ease(d3.easeCubicOut)
      .attr('width', barW);

    // Value label
    g.append('text')
      .attr('x', Math.min(barW + 4, iW - 60))
      .attr('y', barY + barH * 0.5 + 1)
      .attr('dy', '0.35em')
      .attr('fill', d.color === '#f43f5e' ? '#ff4d6d' : '#c4b5fd')
      .attr('font-family','JetBrains Mono')
      .attr('font-size','10px')
      .attr('font-weight','700')
      .attr('filter',`drop-shadow(0 0 6px ${d.glow})`)
      .text(fmtVal(d.val));
  });

  // Y Axis labels
  const yAxis = g.append('g')
    .call(d3.axisLeft(yS).tickSize(0))
    .call(gg => gg.select('.domain').remove());

  yAxis.selectAll('text')
    .attr('fill','rgba(200,190,240,0.65)')
    .attr('font-family','JetBrains Mono')
    .attr('font-size','9.5px')
    .attr('dx','-4');

  // X axis
  g.append('g').attr('transform',`translate(0,${iH})`)
    .call(d3.axisBottom(xS).ticks(5).tickSize(3).tickFormat(d => fmtVal(d)))
    .call(gg => {
      gg.select('.domain').attr('stroke','rgba(139,92,246,0.1)');
      gg.selectAll('text').attr('fill','rgba(140,130,180,0.5)').attr('font-family','JetBrains Mono').attr('font-size','9px');
      gg.selectAll('line').attr('stroke','rgba(139,92,246,0.1)');
    });
}

function fmtVal(v) {
  if (v >= 1_000_000) return `$${(v/1_000_000).toFixed(2)}M`;
  if (v >= 1000)      return `$${Math.round(v/1000)}K`;
  return `$${Math.round(v)}`;
}

// ── Worker matrix ──
function renderWorkerMatrix() {
  const container = document.getElementById('worker-matrix');
  if (!container) return;
  container.innerHTML = '';
  S.workerStates.forEach((state, i) => {
    const dot = document.createElement('div');
    dot.className = `worker-dot wd-${state}`;
    dot.title = `NLĐ #${i+1}: ${state.toUpperCase()}`;
    container.appendChild(dot);
  });
}

// ── Worker profile cards ──
function renderWorkerCards() {
  const container = document.getElementById('worker-cards');
  if (!container) return;
  container.innerHTML = '';

  WORKER_PROFILES.forEach(wp => {
    const burnout = Math.min(100, Math.max(0, wp.startBurnout + (S.burnout - 75) * 0.3));
    const bColor  = burnout > 80 ? '#ff4d6d' : burnout > 60 ? '#fbbf24' : '#34d399';
    const ot      = S.ot;
    const kpi     = S.kpi;

    const avatarBg    = burnout > 80 ? 'rgba(244,63,94,0.15)' : 'rgba(139,92,246,0.12)';
    const avatarBorder= burnout > 80 ? 'rgba(244,63,94,0.3)'  : 'rgba(139,92,246,0.25)';

    const div = document.createElement('div');
    div.className = 'worker-card';
    div.innerHTML = `
      <div class="wc-burnout-pct" style="color:${bColor}">${burnout.toFixed(0)}%</div>
      <div class="wc-avatar" style="background:${avatarBg};border-color:${avatarBorder}">${wp.avatar}</div>
      <div class="wc-name">${wp.name}</div>
      <div class="wc-role">${wp.role} · ${wp.dept}</div>
      <div class="wc-stats">
        <div class="wc-stat">
          <span class="wcs-label">Burnout</span>
          <div class="wcs-bar"><div class="wcs-fill" style="width:${burnout}%;background:${bColor};box-shadow:0 0 5px ${bColor}66"></div></div>
        </div>
        <div class="wc-stat">
          <span class="wcs-label">OT /ngày</span>
          <div class="wcs-bar"><div class="wcs-fill" style="width:${(ot/8)*100}%;background:var(--amber-400)"></div></div>
        </div>
        <div class="wc-stat">
          <span class="wcs-label">KPI</span>
          <div class="wcs-bar"><div class="wcs-fill" style="width:${Math.min(100,(kpi/300)*100)}%;background:var(--rose-500)"></div></div>
        </div>
      </div>
    `;
    container.appendChild(div);
  });
}

// ═══════════════════════════════════════════════════════════════════
// 5. MASTER UI RENDER
// ═══════════════════════════════════════════════════════════════════

function renderAll() {
  const mp = S.mprime;

  // Header cards
  setTxt('hval-capital',  `${fmtFull(S.capital)} USD`);
  setTxt('hval-surplus',  `${mp.toFixed(0)}%`);
  setTxt('sf-result',     (mp/100).toFixed(2));
  setTxt('hval-exploit',  `${S.exploitIdx} / 100`);
  setTxt('hval-burnout',  `${S.burnout.toFixed(0)}%`);

  // Burnout fill
  const bFill = document.getElementById('burnout-fill');
  if (bFill) bFill.style.width = `${S.burnout}%`;

  const bsText = document.getElementById('bs-text');
  if (bsText) {
    if (S.burnout >= 90)      bsText.textContent = 'Sụp đổ hàng loạt sắp xảy ra!';
    else if (S.burnout >= 70) bsText.textContent = 'Năng suất bắt đầu sụt giảm';
    else                      bsText.textContent = 'Hệ thống ổn định';
  }

  // Worker count
  const quits = S.workerStates.filter(w => w === 'quit').length;
  S.numWorkers = Math.max(100, 247 - Math.floor(quits * 0.5));
  setTxt('worker-count', S.numWorkers);
  setTxt('ts-workers',   S.numWorkers);

  // Badge updates
  const bSurplus = document.getElementById('hbadge-surplus');
  if (bSurplus) {
    bSurplus.textContent = mp > 300 ? '🔥 BÙNG PHÁT' : mp > 200 ? '🔥 TĂNG' : '→ STABLE';
  }

  const bExploit = document.getElementById('hbadge-exploit');
  if (bExploit) {
    if (S.exploitIdx >= 90)      { bExploit.textContent = 'CỰC ĐOAN'; bExploit.className = 'hcard-badge badge-critical'; }
    else if (S.exploitIdx >= 70) { bExploit.textContent = 'NGUY CẤP'; bExploit.className = 'hcard-badge badge-danger'; }
    else                         { bExploit.textContent = 'TRUNG BÌNH'; bExploit.className = 'hcard-badge badge-up'; }
  }

  // Equation box
  setTxt('eq-mprime', `= ${mp.toFixed(0)}%`);
  setTxt('eq-m',      `= ${fmtFull(S.m)} USD`);
  const totalT = S.workdayHrs + S.ot;
  setTxt('eq-nec',  `= ${((S.workdayHrs/totalT)*100).toFixed(0)}%`);
  setTxt('eq-surp', `= ${((S.ot/totalT)*100).toFixed(0)}%`);

  const ewText = document.getElementById('ew-text');
  if (ewText) {
    if (S.exploitIdx >= 90) ewText.textContent = 'NGUY HIỂM NGHIÊM TRỌNG: Nguy cơ đình công, kiện tụng!';
    else if (S.exploitIdx >= 70) ewText.textContent = 'Cảnh báo: Mức độ khai thác vượt ngưỡng bền vững';
    else ewText.textContent = 'Hệ thống trong giới hạn chấp nhận được';
  }

  // Speed gauges
  const accPerMonth = (S.m / 12).toFixed(0);
  setTxt('sg-accumulation', `+${fmtFull(accPerMonth)} USD/tháng`);
  setTxt('sg-wages',        `+${fmtFull(S.v)} USD/tháng`);
  const burnoutSpd = ((S.kpi - 100)/100 * 4 + 1).toFixed(1);
  setTxt('sg-burnout', `+${burnoutSpd}% / tuần`);

  const sgfAcc = document.getElementById('sgf-accumulation');
  if (sgfAcc) sgfAcc.style.width = `${Math.min(100, (S.m / (S.capital * 1.5)) * 100)}%`;
  const sgfW = document.getElementById('sgf-wages');
  if (sgfW) sgfW.style.width = `${Math.min(100, (S.v / (S.capital * 3)) * 100)}%`;
  const sgfB = document.getElementById('sgf-burnout');
  if (sgfB) sgfB.style.width = `${S.burnout}%;background:${S.burnout > 80 ? 'var(--rose-500)' : 'var(--amber-400)'}`;

  // Alert ticker rotation
  updateAlertTicker();

  // Capital badge
  const capBadge = document.getElementById('hbadge-capital');
  if (capBadge) {
    const growth = (S.m / S.capital * 100).toFixed(1);
    capBadge.textContent = `▲ ${growth}%`;
  }

  // Terminal quick stats
  setTxt('ts-surplus',    `${mp.toFixed(0)}%`);
  setTxt('ts-burnout',    `${S.burnout.toFixed(0)}%`);
  setTxt('ts-profit-hr',  `$${(S.m / (S.numWorkers * 22 * 8)).toFixed(0)}`);

  // Redraw charts
  drawExploitDial(S.exploitIdx);
  drawImpactChart();
  drawSurplusSparkline();
  renderWorkerMatrix();
  renderWorkerCards();
}

function fmtFull(v) {
  return Math.floor(v).toLocaleString('vi-VN');
}

function setTxt(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

// ═══════════════════════════════════════════════════════════════════
// 6. TERMINAL ENGINE
// ═══════════════════════════════════════════════════════════════════

function tLog(msg, cls = 'tl-log') {
  const out = document.getElementById('term-output');
  if (!out) return;
  const ts  = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  const span = document.createElement('span');
  span.className = `tl ${cls}`;
  span.textContent = `[${ts}] ${msg}`;
  out.appendChild(span);
  while (out.children.length > 300) out.removeChild(out.firstChild);
  const body = document.getElementById('terminal-body');
  if (body) body.scrollTop = body.scrollHeight;
}

const AUTO_LOGS = [
  () => [`[DATA] m' = ${S.mprime.toFixed(1)}% | m = ${fmtFull(S.m)} USD | v = ${fmtFull(S.v)} USD`, 'tl-data'],
  () => [`[TICK] Tick #${S.tick} | Exploit Index: ${S.exploitIdx}/100 | Workers: ${S.numWorkers}`, 'tl-muted'],
  () => [`[BURN] Burnout Rate: ${S.burnout.toFixed(1)}% — ${S.burnout>80?'MỨC CỰC ĐỘ':'Đang theo dõi'}`, S.burnout > 80 ? 'tl-error' : 'tl-warn'],
  () => [`[FORMULA] G = (C+V) + m → m = ${fmtFull(S.m)} USD/tháng`, 'tl-data'],
  () => [`[OT] ${S.numWorkers} NLĐ × ${S.ot.toFixed(1)}h OT/ngày = ${(S.numWorkers*S.ot*22).toFixed(0)} giờ OT/tháng (không lương)`, 'tl-warn'],
  () => [`[KPI] Cường độ lao động ${S.kpi}% = Thặng dư tương đối +${(S.kpi-100).toFixed(0)}%`, 'tl-data'],
  () => S.burnout >= 85
       ? [`[WARN] Burnout Rate đạt mức cực đại, năng suất cơ bản bắt đầu sụt giảm...`, 'tl-critical']
       : [`[SYS] Hệ thống vận hành bình thường. m' = ${S.mprime.toFixed(0)}%`, 'tl-log'],
  () => [`[PROFIT] Lợi nhuận trên NLĐ: ${fmtFull(S.m/S.numWorkers)} USD/NV/tháng`, 'tl-data'],
];

let autoIdx = 0;
function autoLog() {
  if (S.paused) return;
  const [msg, cls] = AUTO_LOGS[autoIdx % AUTO_LOGS.length]();
  tLog(msg, cls);
  autoIdx++;
}

// Terminal commands
const T_CMDS = {
  help: () => {
    ['=== HR_EXPLOITATION_TERMINAL COMMANDS ===',
     '  status   — Trạng thái tổng quan',
     '  surplus  — Tỷ suất thặng dư m\'',
     '  burnout  — Chỉ số kiệt sức',
     '  workers  — Phân bố trạng thái NLĐ',
     '  formula  — Phương trình thặng dư giá trị',
     '  reset    — Đặt lại thông số',
     '  pause    — Tạm dừng auto-log',
     '  shock    — Kích hoạt cú sốc nhân sự',
     '  clear    — Xóa màn hình',
    ].forEach(l => tLog(l, 'tl-muted'));
  },
  status: () => {
    tLog('=== TRẠNG THÁI HỆ THỐNG ===', 'tl-system');
    tLog(`Lương v = ${S.wage} USD | OT = ${S.ot.toFixed(1)}h | KPI = ${S.kpi}% | Phúc lợi = ${S.welfare} USD`, 'tl-data');
    tLog(`m' = ${S.mprime.toFixed(0)}% | Exploit Index = ${S.exploitIdx}/100 | Burnout = ${S.burnout.toFixed(0)}%`, 'tl-warn');
  },
  surplus: () => {
    tLog(`TỶ SUẤT THẶNG DƯ m' = m/v × 100`, 'tl-system');
    tLog(`m = ${fmtFull(S.m)} USD | v = ${fmtFull(S.v)} USD`, 'tl-data');
    tLog(`m' = ${S.mprime.toFixed(2)}%`, 'tl-error');
  },
  burnout: () => {
    tLog(`BURNOUT RATE: ${S.burnout.toFixed(1)}%`, S.burnout > 80 ? 'tl-critical' : 'tl-warn');
    const quits = S.workerStates.filter(w => w === 'quit').length;
    tLog(`Đã kiệt sức: ${S.workerStates.filter(w=>w==='burnout').length} NLĐ`, 'tl-data');
    tLog(`Đã nghỉ việc: ${quits} NLĐ (mất ${fmtFull(quits * S.wage)} USD vốn nhân sự)`, 'tl-error');
  },
  workers: () => {
    const ok = S.workerStates.filter(w=>w==='ok').length;
    const st = S.workerStates.filter(w=>w==='stress').length;
    const bn = S.workerStates.filter(w=>w==='burnout').length;
    const qt = S.workerStates.filter(w=>w==='quit').length;
    tLog(`Bình thường: ${ok} | Căng thẳng: ${st} | Kiệt sức: ${bn} | Nghỉ: ${qt}`, 'tl-data');
  },
  formula: () => {
    tLog('PHƯƠNG TRÌNH THẶNG DƯ GIÁ TRỊ (Marx, Das Kapital, 1867):', 'tl-system');
    tLog('G = (C + V) + m', 'tl-system');
    tLog(`${fmtFull(S.capital)} = (${fmtFull(S.c)} + ${fmtFull(S.v)}) + ${fmtFull(S.m)}`, 'tl-data');
    tLog(`Ngày LĐ cần thiết / Thặng dư = ${((S.workdayHrs/((S.workdayHrs+S.ot)))*100).toFixed(0)}% / ${((S.ot/(S.workdayHrs+S.ot))*100).toFixed(0)}%`, 'tl-data');
  },
  reset: () => {
    S.wage = 300; S.ot = 2.5; S.kpi = 150; S.welfare = 20;
    document.getElementById('sl-wage').value    = 300;
    document.getElementById('sl-ot').value      = 2.5;
    document.getElementById('sl-kpi').value     = 150;
    document.getElementById('sl-welfare').value = 20;
    document.getElementById('wage-readout').textContent = 300;
    document.getElementById('ot-readout').textContent   = '2.5';
    document.getElementById('kpi-readout').textContent  = 150;
    document.getElementById('welfare-readout').textContent = 20;
    initSliderFills();
    computeEconomics();
    renderAll();
    tLog('[RESET] Tham số đã đặt lại về mặc định.', 'tl-warn');
  },
  pause: () => {
    S.paused = !S.paused;
    tLog(`[SYS] Auto-log ${S.paused ? 'TẠM DỪNG' : 'TIẾP TỤC'}`, 'tl-warn');
  },
  shock: () => {
    const strikes = Math.floor(Math.random() * 30 + 10);
    S.numWorkers -= strikes;
    S.capital    *= 0.92;
    tLog(`[SHOCK] Đình công! ${strikes} NLĐ nghỉ việc tập thể! Vốn giảm 8%.`, 'tl-critical');
    tLog(`[ALERT] Khủng hoảng nhân sự: Cần điều chỉnh chính sách ngay!`, 'tl-error');
    showToast(`⚡ ĐÌNH CÔNG! ${strikes} NLĐ nghỉ việc tập thể!`, 'red');
    computeEconomics();
    renderAll();
  },
  clear: () => { document.getElementById('term-output').innerHTML = ''; },
};

function setupTerminal() {
  const input = document.getElementById('term-input');
  const clrBtn = document.getElementById('term-clr');

  // Boot sequence
  [
    [100,  'HR_EXPLOITATION_TERMINAL v4.0 — Khởi động...', 'tl-system'],
    [350,  'Đang tải mô hình khai thác sức lao động...', 'tl-muted'],
    [650,  'OK — Dữ liệu 247 nhân viên đã tải', 'tl-log'],
    [950,  `OK — m' cơ bản: ${(S.mprime).toFixed(0)}% | Burnout: ${S.burnout.toFixed(0)}%`, 'tl-log'],
    [1300, '[WARN] Burnout Rate đạt mức cực đại, năng suất cơ bản bắt đầu sụt giảm...', 'tl-critical'],
    [1700, `[DATA] m = ${fmtFull(S.m)} USD | v = ${fmtFull(S.v)} USD | m' = ${S.mprime.toFixed(0)}%`, 'tl-data'],
    [2100, 'Gõ "help" để xem danh sách lệnh.', 'tl-muted'],
  ].forEach(([delay, msg, cls]) => setTimeout(() => tLog(msg, cls), delay));

  const history = []; let hi = -1;
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const cmd = input.value.trim().toLowerCase();
      if (!cmd) return;
      tLog(`hr@v4.0:~$ ${cmd}`, 'tl-cmd');
      history.unshift(cmd); hi = -1; input.value = '';
      if (T_CMDS[cmd]) T_CMDS[cmd]();
      else tLog(`Lệnh không tồn tại: "${cmd}". Gõ "help".`, 'tl-error');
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
// 7. ALERT TICKER
// ═══════════════════════════════════════════════════════════════════

const ALERTS = [
  'Cảnh báo: Chỉ số burnout vượt ngưỡng nguy hiểm 70%',
  'Vi phạm tiềm tàng: OT > 4h/ngày theo Điều 107 BLLĐ 2019',
  'Tỷ suất thặng dư m\' đạt mức cực cao — rủi ro đình công',
  'Năng suất cơ bản sụt giảm do tình trạng kiệt sức hàng loạt',
  'Chú ý: Tỷ lệ nghỉ việc tháng này tăng 15%',
  'Khuyến cáo: Phúc lợi dưới mức tối thiểu — rủi ro pháp lý',
];
let alertIdx = 0;
function updateAlertTicker() {
  if (S.tick % 80 === 0) {
    const el = document.getElementById('at-text');
    if (el) {
      el.style.opacity = '0';
      setTimeout(() => {
        el.textContent = ALERTS[alertIdx++ % ALERTS.length];
        el.style.opacity = '1';
        el.style.transition = 'opacity 0.5s ease';
      }, 300);
    }
  }
}

// ═══════════════════════════════════════════════════════════════════
// 8. GAME LOOP
// ═══════════════════════════════════════════════════════════════════

let lastTs = 0;
let tick   = 0;

function gameLoop(ts) {
  if (!S.paused) {
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;
    S.tick++;
    tick++;

    // Accumulate capital over time
    const earnRate = S.m / (30 * 24 * 3600); // USD per second
    S.capital += earnRate * dt * 60;

    // Update history every 5 seconds
    if (S.tick % 150 === 0) {
      S.capitalHist.push(S.capital);
      S.mHistory.push(S.mprime / 100);
      if (S.capitalHist.length > 14) S.capitalHist.shift();
      if (S.mHistory.length > 14)    S.mHistory.shift();
      drawCapitalBarChart();
      drawSurplusSparkline();
    }

    // Periodic re-renders
    if (S.tick % 20 === 0) {
      setTxt('hval-capital',  `${Math.floor(S.capital).toLocaleString('vi-VN')} USD`);
      setTxt('ts-surplus',    `${S.mprime.toFixed(0)}%`);
      setTxt('ts-burnout',    `${S.burnout.toFixed(0)}%`);
      setTxt('tf-tick',       S.tick);
      // Random CPU
      const cpu = (15 + Math.random() * 10).toFixed(0);
      setTxt('tf-cpu', `${cpu}%`);
    }

    // Auto terminal log
    if (S.tick % 60 === 0) autoLog();
  }

  requestAnimationFrame(gameLoop);
}

// ═══════════════════════════════════════════════════════════════════
// 9. TOAST & PARTICLES
// ═══════════════════════════════════════════════════════════════════

function showToast(msg, type = 'purple') {
  const layer  = document.getElementById('toast-layer');
  const colors = {
    purple:'var(--purple-500)', red:'var(--rose-500)', amber:'var(--amber-400)',
    green:'var(--emerald-500)', gray:'rgba(255,255,255,0.15)',
  };
  const toast = document.createElement('div');
  toast.className = 'toast-item';
  toast.style.borderColor = colors[type] || colors.purple;
  toast.style.boxShadow   = `0 10px 40px rgba(0,0,0,0.7), 0 0 20px ${colors[type] || colors.purple}40`;
  toast.innerHTML = `<span style="color:${colors[type]};font-size:8px">●</span> ${msg}`;
  layer.appendChild(toast);
  setTimeout(() => toast.remove(), 3300);
}

function initParticles() {
  const canvas = document.getElementById('particle-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
  resize();
  window.addEventListener('resize', resize);

  const particles = Array.from({ length: 35 }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    r: Math.random() * 1.2 + 0.2,
    vx:(Math.random()-0.5)*0.25, vy:(Math.random()-0.5)*0.25,
    alpha: Math.random()*0.3+0.05,
    // Mix of red and purple particles
    color: Math.random() > 0.6 ? '244,63,94' : '139,92,246',
  }));

  (function anim() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x = canvas.width;
      if (p.x > canvas.width) p.x = 0;
      if (p.y < 0) p.y = canvas.height;
      if (p.y > canvas.height) p.y = 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
      ctx.fillStyle = `rgba(${p.color},${p.alpha})`;
      ctx.fill();
    });
    requestAnimationFrame(anim);
  })();
}

// ═══════════════════════════════════════════════════════════════════
// 10. CLOCK
// ═══════════════════════════════════════════════════════════════════

function startClock() {
  const el = document.getElementById('sys-clock');
  const tick = () => { if (el) el.textContent = new Date().toLocaleTimeString('vi-VN', { hour12: false }); };
  tick();
  setInterval(tick, 1000);
}

// Resize observer for chart redraws
const ro = new ResizeObserver(() => setTimeout(() => {
  drawCapitalBarChart();
  drawImpactChart();
}, 200));

// ═══════════════════════════════════════════════════════════════════
// 11. INIT
// ═══════════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
  computeEconomics();
  initSliderFills();
  setupTerminal();
  initParticles();
  startClock();

  setTimeout(() => {
    renderAll();
    drawCapitalBarChart();
    showToast('⚙️ MÁY VẮT CHANH 4.0 đã khởi động · HR Engine ACTIVE', 'red');
    const ca = document.getElementById('content-left');
    if (ca) ro.observe(ca);
  }, 200);

  lastTs = performance.now();
  requestAnimationFrame(gameLoop);
});
