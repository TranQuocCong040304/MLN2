/* ═══════════════════════════════════════════════════════════════════
   SERVER LIFECYCLE & PHỤC VỤ KHÔNG CÔNG — server.js
   Fixed Capital Depreciation Simulator · Marx, Das Kapital Vol. II
   ═══════════════════════════════════════════════════════════════════ */

'use strict';

// ═══════════════════════════════════════════════════════════════════
// 1. STATE
// ═══════════════════════════════════════════════════════════════════

const MAX_YEARS     = 10;
const DEPR_PERIOD   = 5;        // years until fully depreciated
const SERVER_COST   = 100000;   // USD per server
const VALUE_PER_YR  = SERVER_COST / DEPR_PERIOD; // 20,000 USD/yr

const STATE = {
  simYear:      3,        // current simulation year (1-indexed)
  simSpeed:     1,        // 1, 2, or 4
  totalAssets:  1000000,  // 10 servers × 100K
  annualDepr:   200000,   // depreciation fund per year (moving)
  accumFund:    450000,   // total accumulated value
  freeValue:    80000,    // value produced by free servers this period
  tick:         0,
  paused:       false,

  // Capital accumulation history
  fundHistory:  [0, 200000, 380000, 450000],

  // Servers: { id, startYear, cost, deprPeriod, retired }
  servers: [],
};

// Initialize 10 servers staggered across years
function initServers() {
  STATE.servers = [];
  // Servers that started in years 1–3 (some already in free phase)
  const configs = [
    // id,  startYear
    { id: '#501', startYear: -4 }, // started 4 years before sim → year -4 relative = physical year -1 (sim year 1 = its year 5)
    { id: '#502', startYear: -3 },
    { id: '#503', startYear: -2 },
    { id: '#504', startYear: -1 },
    { id: '#505', startYear:  0 },
    { id: '#506', startYear:  1 },
    { id: '#507', startYear:  2 },
    { id: '#508', startYear:  3 },
    { id: '#509', startYear:  4 },
    { id: '#510', startYear:  5 },
  ];
  configs.forEach(cfg => {
    STATE.servers.push({
      id:         cfg.id,
      startYear:  cfg.startYear, // which simYear it was acquired (offset so some are old)
      cost:       SERVER_COST,
      deprPeriod: DEPR_PERIOD,
      retired:    false,
    });
  });
}

// ═══════════════════════════════════════════════════════════════════
// 2. COMPUTED HELPERS
// ═══════════════════════════════════════════════════════════════════

function serverAgeAt(server, simYear) {
  return simYear - server.startYear;
}

function isDepreciating(server, simYear) {
  const age = serverAgeAt(server, simYear);
  return age >= 1 && age <= server.deprPeriod;
}

function isFreeService(server, simYear) {
  const age = serverAgeAt(server, simYear);
  return age > server.deprPeriod && age <= MAX_YEARS && !server.retired;
}

function isNotYetAcquired(server, simYear) {
  return serverAgeAt(server, simYear) < 1;
}

function getBookValue(server, simYear) {
  const age = Math.max(0, serverAgeAt(server, simYear));
  const depredSoFar = Math.min(age, server.deprPeriod) * VALUE_PER_YR;
  return Math.max(0, server.cost - depredSoFar);
}

function countFreeServers() {
  return STATE.servers.filter(s => isFreeService(s, STATE.simYear) && !s.retired).length;
}

function countDepreciatingServers() {
  return STATE.servers.filter(s => isDepreciating(s, STATE.simYear) && !s.retired).length;
}

function computeAnnualDepr() {
  return countDepreciatingServers() * VALUE_PER_YR;
}

function computeFreeValue() {
  // Each free server produces VALUE_PER_YR "at zero capital cost"
  return countFreeServers() * VALUE_PER_YR;
}

function computeAccumFund() {
  // Sum of all depreciation collected up to this year
  let total = 0;
  for (let yr = 1; yr <= STATE.simYear; yr++) {
    STATE.servers.forEach(s => {
      if (isDepreciating(s, yr)) total += VALUE_PER_YR;
    });
  }
  return total;
}

// ═══════════════════════════════════════════════════════════════════
// 3. TIMELINE RENDERER
// ═══════════════════════════════════════════════════════════════════

function buildYearRuler() {
  const ruler = document.getElementById('timeline-year-ruler');
  if (!ruler) return;
  ruler.innerHTML = '';

  // Spacer for server info column
  const spacer = document.createElement('div');
  spacer.className = 'tyr-label-spacer';
  ruler.appendChild(spacer);

  for (let yr = 1; yr <= MAX_YEARS; yr++) {
    const cell = document.createElement('div');
    cell.className = 'tyr-year';
    if (yr === STATE.simYear) cell.classList.add('tyr-current');
    if (yr > DEPR_PERIOD) cell.classList.add('tyr-free');
    cell.innerHTML = `Năm ${yr}`;
    ruler.appendChild(cell);
  }
}

function buildServerRows() {
  const container = document.getElementById('server-rows');
  if (!container) return;
  container.innerHTML = '';

  STATE.servers.forEach(server => {
    const age = serverAgeAt(server, STATE.simYear);
    const free = isFreeService(server, STATE.simYear);
    const bookVal = getBookValue(server, STATE.simYear);

    const row = document.createElement('div');
    row.className = 'server-row';
    row.dataset.id = server.id;

    // Server info cell
    const info = document.createElement('div');
    info.className = 'srv-info';
    info.innerHTML = `
      <div class="srv-avatar ${free ? 'srv-avatar-free' : 'srv-avatar-dep'}">
        ${free ? '🟢' : '🖥️'}
      </div>
      <div class="srv-meta">
        <div class="srv-id">Server ${server.id}</div>
        <div class="srv-age ${free ? 'srv-age-free' : 'srv-age-dep'}">
          ${free ? '✓ Phục vụ không công' : age >= 1 ? `Năm ${age} / ${server.deprPeriod}` : 'Chưa mua'}
        </div>
        <div class="srv-val">
          ${age < 1 ? '' : free ? 'Sổ sách: 0 USD' : `Còn lại: ${fmtFull(bookVal)} USD`}
        </div>
      </div>
    `;
    row.appendChild(info);

    // Timeline bar cells
    const timeline = document.createElement('div');
    timeline.className = 'srv-timeline';

    for (let yr = 1; yr <= MAX_YEARS; yr++) {
      const cell = document.createElement('div');
      const cellAge = yr - server.startYear;

      if (cellAge < 1) {
        cell.className = 'srv-cell srv-cell-future';
      } else if (cellAge <= DEPR_PERIOD) {
        cell.className = 'srv-cell srv-cell-dep';
        if (yr === STATE.simYear) cell.classList.add('srv-cell-current');
        // Show depreciation amount
        const chip = document.createElement('div');
        chip.className = 'srv-cell-chip';
        chip.textContent = '−20K';
        cell.appendChild(chip);
      } else if (cellAge > DEPR_PERIOD && yr <= MAX_YEARS) {
        cell.className = 'srv-cell srv-cell-free';
        if (yr === STATE.simYear) cell.classList.add('srv-cell-current');
        const label = document.createElement('div');
        label.className = 'free-label-chip';
        label.textContent = yr > STATE.simYear ? '+20K?' : '✓ FREE';
        cell.appendChild(label);
      } else {
        cell.className = 'srv-cell srv-cell-future';
      }

      // Dim future years
      if (yr > STATE.simYear) {
        cell.style.opacity = '0.35';
      }

      // Tooltip
      cell.addEventListener('mouseenter', (e) => showD3Tooltip(e, server, yr, cellAge));
      cell.addEventListener('mouseleave', hideD3Tooltip);

      timeline.appendChild(cell);
    }

    row.appendChild(timeline);
    container.appendChild(row);
  });

  updateTimelineCursor();
}

function updateTimelineCursor() {
  const cursor = document.getElementById('timeline-cursor');
  const ruler   = document.getElementById('timeline-year-ruler');
  if (!cursor || !ruler) return;

  const cells   = ruler.querySelectorAll('.tyr-year');
  if (!cells.length) return;

  const idx     = STATE.simYear - 1;
  if (idx < 0 || idx >= cells.length) return;

  const cell    = cells[idx];
  const rulerRect = ruler.parentElement.getBoundingClientRect();
  const cellRect  = cell.getBoundingClientRect();

  const left = cellRect.left - rulerRect.left + cellRect.width / 2;
  cursor.style.left = `${left}px`;
}

// ═══════════════════════════════════════════════════════════════════
// 4. D3 SPARKLINE (depreciation fund history)
// ═══════════════════════════════════════════════════════════════════

function drawDeprSparkline() {
  const data = STATE.fundHistory;
  const svg  = d3.select('#depr-spark');
  svg.selectAll('*').remove();

  const el = document.getElementById('depr-spark');
  if (!el) return;
  const W  = el.clientWidth || el.parentElement.clientWidth || 200;
  const H  = +el.getAttribute('height') || 42;

  if (data.length < 2) return;

  const xS = d3.scaleLinear().domain([0, data.length-1]).range([0, W]);
  const yS = d3.scaleLinear().domain([0, d3.max(data) * 1.12]).range([H-2, 2]);

  const defs = svg.append('defs');
  const gr   = defs.append('linearGradient').attr('id','dsg').attr('x1','0').attr('y1','0').attr('x2','0').attr('y2','1');
  gr.append('stop').attr('offset','0%').attr('stop-color','#fbbf24').attr('stop-opacity',0.4);
  gr.append('stop').attr('offset','100%').attr('stop-color','#fbbf24').attr('stop-opacity',0);

  const area = d3.area().x((d,i)=>xS(i)).y0(H).y1(d=>yS(d)).curve(d3.curveCatmullRom);
  const line = d3.line().x((d,i)=>xS(i)).y(d=>yS(d)).curve(d3.curveCatmullRom);

  svg.append('path').datum(data).attr('fill','url(#dsg)').attr('d',area);
  svg.append('path').datum(data).attr('fill','none').attr('stroke','#fbbf24').attr('stroke-width',2).attr('d',line)
    .attr('filter','drop-shadow(0 0 5px rgba(251,191,36,0.7))');

  const lx = xS(data.length-1), ly = yS(data[data.length-1]);
  svg.append('circle').attr('cx',lx).attr('cy',ly).attr('r',3.5)
    .attr('fill','#fcd34d').attr('stroke','var(--bg-void)').attr('stroke-width',1.5);
}

// ═══════════════════════════════════════════════════════════════════
// 5. TOOLTIP
// ═══════════════════════════════════════════════════════════════════

function showD3Tooltip(e, server, yr, cellAge) {
  const tip = document.getElementById('d3-tooltip');
  if (!tip) return;

  const isFree = cellAge > DEPR_PERIOD;
  const isFuture = cellAge < 1;
  const isLater = yr > STATE.simYear;

  let content = '';
  if (isFuture) {
    content = `<strong>Server ${server.id}</strong><br>Năm ${yr}: Chưa mua`;
  } else if (isFree) {
    content = `<strong style="color:#34d399">Server ${server.id} — PHỤC VỤ KHÔNG CÔNG</strong><br>
      Năm ${yr} (Tuổi server: ${cellAge})<br>
      Giá trị sổ sách: <strong>0 USD</strong><br>
      Giá trị sản sinh: <strong style="color:#34d399">+${fmtFull(VALUE_PER_YR)} USD</strong><br>
      Chi phí vốn khấu hao: <strong style="color:#34d399">0 USD</strong><br>
      <em style="color:#6ee7b7">→ Tư bản phụ thêm thuần túy!</em>`;
  } else {
    const deprLeft = DEPR_PERIOD - cellAge;
    const bookVal  = server.cost - cellAge * VALUE_PER_YR;
    content = `<strong style="color:#fbbf24">Server ${server.id} — Đang khấu hao</strong><br>
      Năm ${yr} (Tuổi: ${cellAge}/${DEPR_PERIOD})<br>
      Giá trị sổ sách: <strong>${fmtFull(Math.max(0, bookVal))} USD</strong><br>
      Khấu hao năm này: <strong style="color:#fb923c">−${fmtFull(VALUE_PER_YR)} USD</strong><br>
      Còn ${deprLeft} năm đến khi miễn phí`;
  }
  if (isLater) content += '<br><em style="color:rgba(139,92,246,0.7)">(Chưa đến)</em>';

  tip.innerHTML = content;
  tip.style.display = 'block';
  tip.style.left    = `${e.clientX + 14}px`;
  tip.style.top     = `${e.clientY - 10}px`;
}

function hideD3Tooltip() {
  const tip = document.getElementById('d3-tooltip');
  if (tip) tip.style.display = 'none';
}

// ═══════════════════════════════════════════════════════════════════
// 6. PROJECTION LIST
// ═══════════════════════════════════════════════════════════════════

function renderProjectionList() {
  const list = document.getElementById('projection-list');
  if (!list) return;
  list.innerHTML = '';

  const years = [3, 4, 5, 6, 7, 8];
  years.forEach(yr => {
    const free  = STATE.servers.filter(s => isFreeService(s, yr) && !s.retired).length;
    const value = free * VALUE_PER_YR;
    const item  = document.createElement('div');
    item.className = `proj-item${yr === STATE.simYear ? ' proj-now' : ''}`;
    item.innerHTML = `
      <span class="proj-year">Năm ${yr}${yr === STATE.simYear ? ' ←' : ''}</span>
      <span class="proj-servers">${free} server free</span>
      <span class="proj-val">+${fmtK(value)}</span>
    `;
    list.appendChild(item);
  });
}

// ═══════════════════════════════════════════════════════════════════
// 7. FREE SERVER ICONS (header card 4)
// ═══════════════════════════════════════════════════════════════════

function renderFreeServerIcons() {
  const container = document.getElementById('free-server-icons');
  if (!container) return;
  container.innerHTML = '';

  const freeCount = Math.min(countFreeServers(), 5);
  for (let i = 0; i < freeCount; i++) {
    const icon = document.createElement('div');
    icon.className = 'fsi-icon';
    icon.textContent = '🟢';
    icon.style.animationDelay = `${i * 0.5}s`;
    container.appendChild(icon);
  }
}

// ═══════════════════════════════════════════════════════════════════
// 8. MASTER UI UPDATE
// ═══════════════════════════════════════════════════════════════════

function updateUI() {
  const free       = countFreeServers();
  const deprCnt    = countDepreciatingServers();
  const annualDepr = computeAnnualDepr();
  const freeVal    = computeFreeValue();
  const accumFund  = computeAccumFund();

  STATE.annualDepr = annualDepr;
  STATE.freeValue  = freeVal;
  STATE.accumFund  = accumFund;

  // Header
  setTxt('hv-assets',      `${fmtFull(STATE.totalAssets)} USD`);
  setTxt('hv-depr',        `${fmtFull(annualDepr)} USD`);
  setTxt('hv-depr-note',   `${DEPR_PERIOD} năm / server`);
  setTxt('hmp-year',       Math.min(STATE.simYear, DEPR_PERIOD));
  setTxt('hv-fund',        `${fmtFull(accumFund)} USD`);
  setTxt('hv-fund-note',   `+${fmtK(freeVal)} từ server đã KH`);
  setTxt('hv-free',        `${free} Server`);
  setTxt('hv-free-note',   free > 0 ? 'Không còn khấu hao' : 'Chưa có server free');
  setTxt('hr-sim-year',    STATE.simYear);

  // Depreciation progress bar
  const dpFill = document.getElementById('hmp-depr');
  if (dpFill) dpFill.style.width = `${Math.min(STATE.simYear / DEPR_PERIOD * 100, 100)}%`;

  // Accumulation counters
  setTxt('acc-free-val',   `${fmtFull(freeVal)} USD`);
  setTxt('acc-free-count', `${free} server`);
  setTxt('acc-val-per',    `${fmtFull(VALUE_PER_YR)} USD`);
  setTxt('acc-recovered',  `${fmtFull(accumFund)} USD`);
  setTxt('acc-fund-val',   `${fmtFull(accumFund)} USD`);
  setTxt('acc-year-depr',  `${fmtK(annualDepr)}`);
  setTxt('acc-total-depr', `${fmtK(accumFund)}`);
  setTxt('acc-zero-val',   `${fmtFull(freeVal)} USD`);
  setTxt('afd-m',          `= ${fmtFull(freeVal)} USD`);
  setTxt('afd-rate',       free > 0 ? '∞ %' : 'N/A');

  // Growth bar
  const growthPct = (freeVal / STATE.totalAssets * 100);
  setEl('agb-pct',  `+${growthPct.toFixed(1)}%`);
  const agbFill = document.getElementById('agb-fill');
  if (agbFill) agbFill.style.width = `${Math.min(growthPct * 5, 100)}%`;

  // Terminal stats
  const total  = STATE.servers.filter(s => !s.retired).length;
  const retired = STATE.servers.filter(s => s.retired).length;
  setTxt('ts-active',  total);
  setTxt('ts-free',    free);
  setTxt('ts-depr',    deprCnt);
  setTxt('ts-retired', retired);

  renderFreeServerIcons();
  renderProjectionList();
  drawDeprSparkline();
}

function setTxt(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}
function setEl(id, val) {
  const el = document.getElementById(id);
  if (el) { if (typeof val === 'string' && val.includes('<')) el.innerHTML = val; else el.textContent = val; }
}
function fmtFull(n) { return Math.round(n).toLocaleString('vi-VN'); }
function fmtK(n) { if (n >= 1_000_000) return `${(n/1_000_000).toFixed(2)}M`; if (n >= 1000) return `${(n/1000).toFixed(0)}K`; return Math.round(n).toString(); }

// ═══════════════════════════════════════════════════════════════════
// 9. TERMINAL ENGINE
// ═══════════════════════════════════════════════════════════════════

function tLog(msg, cls = 'tl-log') {
  const out = document.getElementById('term-output');
  if (!out) return;
  const ts  = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  const span = document.createElement('span');
  span.className = `tl ${cls}`;
  span.textContent = `[${ts}] ${msg}`;
  out.appendChild(span);
  while (out.children.length > 400) out.removeChild(out.firstChild);
  const body = document.getElementById('term-body');
  if (body) body.scrollTop = body.scrollHeight;
}

const AUTO_LOGS = [
  () => [`[DATA] Năm ${STATE.simYear}: ${countFreeServers()} server phục vụ không công | ${countDepreciatingServers()} đang khấu hao`, 'tl-info'],
  () => [`[FUND] Quỹ khấu hao tích lũy: ${fmtFull(computeAccumFund())} USD`, 'tl-log'],
  () => [`[DEPR] Khấu hao hàng năm: ${fmtFull(computeAnnualDepr())} USD | ${DEPR_PERIOD * 1000} USD/server/tháng`, 'tl-log'],
  () => [`[FREE] Giá trị sản sinh miễn phí: +${fmtFull(computeFreeValue())} USD/năm`, 'tl-success'],
  () => [`[MARX] G = (C + V) + m | C(khấu hao) = ${fmtFull(computeAnnualDepr())} USD/năm`, 'tl-system'],
  () => [`[TICK] Tick #${STATE.tick} | Sim năm: ${STATE.simYear} | Tốc độ: ${STATE.simSpeed}×`, 'tl-muted'],
  () => countFreeServers() > 0
        ? [`[INFO] ${countFreeServers()} server đang vận hành hoàn toàn miễn phí → tư bản phụ thêm thuần túy`, 'tl-free']
        : [`[INFO] Chưa có server nào hoàn thành khấu hao. Đợi đến Năm ${DEPR_PERIOD + 1}+`, 'tl-info'],
  () => [`[CALC] Tỷ suất "không tốn vốn" = ${computeFreeValue()} / 0 = ∞ (vô hạn về mặt lý thuyết)`, 'tl-free'],
];

let autoIdx = 0;
function autoLog() {
  if (STATE.paused) return;
  const [msg, cls] = AUTO_LOGS[autoIdx % AUTO_LOGS.length]();
  tLog(msg, cls);
  autoIdx++;
}

// Commands
const T_CMDS = {
  help: () => {
    ['=== SERVER_LIFECYCLE_TERMINAL COMMANDS ===',
     '  status    — Trạng thái tổng quan',
     '  servers   — Danh sách tất cả server',
     '  free      — Chi tiết server phục vụ miễn phí',
     '  fund      — Quỹ khấu hao',
     '  formula   — Phương trình C → m',
     '  next      — Sang năm tiếp theo',
     '  add       — Thêm server mới',
     '  reset     — Đặt lại mô phỏng',
     '  pause     — Tạm dừng auto-log',
     '  clear     — Xóa terminal',
    ].forEach(l => tLog(l, 'tl-muted'));
  },
  status: () => {
    tLog('=== TRẠNG THÁI LIFECYCLE ===', 'tl-system');
    tLog(`Năm mô phỏng: ${STATE.simYear} / ${MAX_YEARS}`, 'tl-info');
    tLog(`Server đang khấu hao: ${countDepreciatingServers()} | Server free: ${countFreeServers()}`, 'tl-data');
    tLog(`Quỹ tích lũy: ${fmtFull(computeAccumFund())} USD`, 'tl-log');
    tLog(`Giá trị miễn phí: +${fmtFull(computeFreeValue())} USD/năm`, 'tl-success');
  },
  servers: () => {
    tLog('DANH SÁCH SERVER:', 'tl-system');
    STATE.servers.forEach(s => {
      const age  = serverAgeAt(s, STATE.simYear);
      const free = isFreeService(s, STATE.simYear);
      const cls  = free ? 'tl-free' : 'tl-info';
      tLog(`  ${s.id} — Tuổi: ${Math.max(0,age)} năm | ${free ? '✓ PHỤC VỤ KHÔNG CÔNG' : `Sổ sách: ${fmtFull(getBookValue(s, STATE.simYear))} USD`}`, cls);
    });
  },
  free: () => {
    const freeServers = STATE.servers.filter(s => isFreeService(s, STATE.simYear));
    if (!freeServers.length) {
      tLog('[INFO] Chưa có server nào phục vụ miễn phí ở năm này.', 'tl-warn');
      return;
    }
    tLog(`SERVER PHỤC VỤ KHÔNG CÔNG — ${freeServers.length} server:`, 'tl-free');
    freeServers.forEach(s => {
      const age = serverAgeAt(s, STATE.simYear);
      tLog(`  ${s.id}: Tuổi ${age} năm | Sổ sách: 0 | Tạo ra: +${fmtFull(VALUE_PER_YR)} USD/năm`, 'tl-success');
    });
    tLog(`  Tổng: +${fmtFull(computeFreeValue())} USD/năm không tốn vốn`, 'tl-free');
  },
  fund: () => {
    tLog(`QUỸ KHẤU HAO TÍCH LŨY: ${fmtFull(computeAccumFund())} USD`, 'tl-log');
    tLog(`Khấu hao năm ${STATE.simYear}: ${fmtFull(computeAnnualDepr())} USD`, 'tl-info');
  },
  formula: () => {
    tLog('PHƯƠNG TRÌNH VỐN CỐ ĐỊNH (Marx, Quyển II):', 'tl-system');
    tLog('C (vốn cố định) → Khấu hao dần → C = 0 → Phục vụ không công', 'tl-system');
    tLog(`C ban đầu: ${fmtFull(STATE.totalAssets)} USD | ${SERVER_COST.toLocaleString()} USD/server`, 'tl-info');
    tLog(`Khấu hao: ${fmtFull(VALUE_PER_YR)} USD/server/năm (${DEPR_PERIOD} năm)`, 'tl-data');
    tLog(`Sau ${DEPR_PERIOD} năm: C = 0, nhưng server vẫn hoạt động → m thuần túy`, 'tl-free');
  },
  next: () => {
    advanceYear();
    tLog(`[SIM] Chuyển sang Năm ${STATE.simYear}`, 'tl-info');
  },
  add: () => {
    addServer();
  },
  reset: () => {
    resetSim();
    tLog('[RESET] Mô phỏng đã đặt lại.', 'tl-warn');
  },
  pause: () => {
    STATE.paused = !STATE.paused;
    tLog(`[SIM] Auto-log ${STATE.paused ? 'TẠM DỪNG' : 'TIẾP TỤC'}`, 'tl-warn');
  },
  clear: () => { document.getElementById('term-output').innerHTML = ''; },
};

function setupTerminal() {
  const input  = document.getElementById('term-input');
  const clrBtn = document.getElementById('term-clr');

  // Boot sequence
  const bootSeq = [
    [100,  'SERVER_LIFECYCLE_TERMINAL v2.0 — Khởi động hệ thống...', 'tl-system'],
    [350,  'Tải cấu trúc vốn cố định (Karl Marx, Das Kapital Vol. II)...', 'tl-muted'],
    [650,  `OK — 10 server racks đã đăng ký | Tổng vốn: ${fmtFull(STATE.totalAssets)} USD`, 'tl-log'],
    [1000, `OK — Thời gian khấu hao: ${DEPR_PERIOD} năm | ${fmtFull(VALUE_PER_YR)} USD/năm/server`, 'tl-log'],
    [1400, `[INFO] Server ID #501 đã chuyển sang trạng thái Phục vụ không công...`, 'tl-free'],
    [1800, `[INFO] Server ID #502 đã chuyển sang trạng thái Phục vụ không công...`, 'tl-free'],
    [2200, `[DATA] Tổng giá trị miễn phí: +${fmtFull(computeFreeValue())} USD/năm`, 'tl-success'],
    [2600, 'Gõ "help" để xem danh sách lệnh.', 'tl-muted'],
  ];
  bootSeq.forEach(([delay, msg, cls]) => setTimeout(() => tLog(msg, cls), delay));

  const history = []; let hi = -1;
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const cmd = input.value.trim().toLowerCase();
      if (!cmd) return;
      tLog(`srv@lifecycle:~$ ${cmd}`, 'tl-cmd');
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
// 10. CONTROLS
// ═══════════════════════════════════════════════════════════════════

function advanceYear() {
  if (STATE.simYear >= MAX_YEARS) {
    showToast('🔄 Đã đạt năm tối đa. Thêm server để mở rộng mô phỏng.', 'purple');
    return;
  }
  STATE.simYear++;

  // Log newly free servers
  STATE.servers.forEach(s => {
    const age = serverAgeAt(s, STATE.simYear);
    if (age === DEPR_PERIOD + 1 && !s.retired) {
      tLog(`[INFO] Server ${s.id} đã chuyển sang trạng thái Phục vụ không công...`, 'tl-free');
      showToast(`🟢 Server ${s.id} → Phục vụ không công! +${fmtK(VALUE_PER_YR)}/năm miễn phí`, 'green');
    }
  });

  // Update fund history
  STATE.fundHistory.push(computeAccumFund());
  if (STATE.fundHistory.length > 12) STATE.fundHistory.shift();

  tLog(`[SIM] === Năm ${STATE.simYear} ===`, 'tl-system');
  tLog(`[DATA] KH năm này: −${fmtFull(computeAnnualDepr())} USD | Free: +${fmtFull(computeFreeValue())} USD`, 'tl-info');

  buildYearRuler();
  buildServerRows();
  updateUI();
}

window.setSpeed = function(speed) {
  STATE.simSpeed = speed;
  [1,2,4].forEach(s => {
    const btn = document.getElementById(`spd-${s}`);
    if (btn) btn.classList.toggle('active', s === speed);
  });
  tLog(`[SIM] Tốc độ đặt thành ${speed}×`, 'tl-muted');
};

function addServer() {
  if (STATE.servers.length >= 20) {
    showToast('⚠ Đã đạt giới hạn 20 server.', 'amber');
    return;
  }
  const nextId = `#${500 + STATE.servers.length + 1}`;
  STATE.servers.push({
    id:         nextId,
    startYear:  STATE.simYear,
    cost:       SERVER_COST,
    deprPeriod: DEPR_PERIOD,
    retired:    false,
  });
  STATE.totalAssets += SERVER_COST;

  tLog(`[SYS] Server ${nextId} đã được thêm vào rack. Chi phí: ${fmtFull(SERVER_COST)} USD`, 'tl-info');
  tLog(`[INFO] Bắt đầu khấu hao từ Năm ${STATE.simYear} → Phục vụ miễn phí từ Năm ${STATE.simYear + DEPR_PERIOD + 1}`, 'tl-log');
  showToast(`🖥️ Server ${nextId} thêm thành công! Phục vụ miễn phí từ Năm ${STATE.simYear + DEPR_PERIOD + 1}`, 'cyan');

  buildYearRuler();
  buildServerRows();
  updateUI();
}

function resetSim() {
  STATE.simYear     = 3;
  STATE.simSpeed    = 1;
  STATE.totalAssets = 1000000;
  STATE.accumFund   = 450000;
  STATE.freeValue   = 80000;
  STATE.tick        = 0;
  STATE.paused      = false;
  STATE.fundHistory = [0, 200000, 380000, 450000];
  initServers();
  buildYearRuler();
  buildServerRows();
  updateUI();
}

// ═══════════════════════════════════════════════════════════════════
// 11. PARTICLES
// ═══════════════════════════════════════════════════════════════════

function initParticles() {
  const canvas = document.getElementById('particle-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
  resize();
  window.addEventListener('resize', resize);

  const particles = Array.from({ length: 40 }, () => ({
    x:  Math.random() * window.innerWidth,
    y:  Math.random() * window.innerHeight,
    r:  Math.random() * 1.4 + 0.2,
    vx: (Math.random()-0.5)*0.3, vy:(Math.random()-0.5)*0.25,
    alpha: Math.random()*0.3+0.05,
    // Cyan, emerald, amber particles for the lifecycle theme
    color: ['6,182,212', '16,185,129', '251,191,36', '139,92,246'][Math.floor(Math.random()*4)],
  }));

  (function anim() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x = canvas.width;  if (p.x > canvas.width)  p.x = 0;
      if (p.y < 0) p.y = canvas.height; if (p.y > canvas.height) p.y = 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
      ctx.fillStyle = `rgba(${p.color},${p.alpha})`;
      ctx.fill();
    });
    requestAnimationFrame(anim);
  })();
}

// ═══════════════════════════════════════════════════════════════════
// 12. TOAST
// ═══════════════════════════════════════════════════════════════════

function showToast(msg, type = 'cyan') {
  const layer  = document.getElementById('toast-layer');
  const colors = {
    cyan:'var(--cyan-400)', green:'var(--emerald-500)',
    purple:'var(--purple-500)', amber:'var(--amber-400)',
    red:'var(--rose-500)',
  };
  const toast = document.createElement('div');
  toast.className = 'toast-item';
  toast.style.borderColor = colors[type] || colors.cyan;
  toast.style.boxShadow   = `0 10px 40px rgba(0,0,0,0.7), 0 0 20px ${colors[type] || colors.cyan}40`;
  toast.innerHTML = `<span style="color:${colors[type]};font-size:8px">●</span> ${msg}`;
  layer.appendChild(toast);
  setTimeout(() => toast.remove(), 3300);
}

// ═══════════════════════════════════════════════════════════════════
// 13. CLOCK + GAME LOOP
// ═══════════════════════════════════════════════════════════════════

function startClock() {
  const el = document.getElementById('hr-clock');
  const tick = () => { if (el) el.textContent = new Date().toLocaleTimeString('vi-VN', { hour12: false }); };
  tick(); setInterval(tick, 1000);
}

let lastTs = 0;
let autoYearTimer = 0;

function gameLoop(ts) {
  const dt = ts - lastTs;
  lastTs = ts;

  if (!STATE.paused) {
    STATE.tick++;

    // Auto-advance year every N seconds based on speed
    const yearInterval = 15000 / STATE.simSpeed; // base: 15s at 1×
    autoYearTimer += dt;
    if (autoYearTimer >= yearInterval) {
      autoYearTimer = 0;
      if (STATE.simYear < MAX_YEARS) {
        advanceYear();
        tLog(`[AUTO] Tự động chuyển sang Năm ${STATE.simYear}`, 'tl-muted');
      }
    }

    // Periodic auto-log
    if (STATE.tick % 200 === 0) autoLog();

    // Update clock display
    if (STATE.tick % 30 === 0) {
      const mem = (2.0 + STATE.tick * 0.001 % 1).toFixed(1);
      setTxt('tf-mem',  `${mem}GB`);
      setTxt('tf-tick', STATE.tick);
    }
  }

  requestAnimationFrame(gameLoop);
}

// ═══════════════════════════════════════════════════════════════════
// 14. BUTTON WIRING
// ═══════════════════════════════════════════════════════════════════

function wireButtons() {
  const btnAdvance = document.getElementById('btn-advance-year');
  if (btnAdvance) btnAdvance.addEventListener('click', () => advanceYear());

  const btnAdd = document.getElementById('btn-add-server');
  if (btnAdd) btnAdd.addEventListener('click', () => addServer());
}

// ═══════════════════════════════════════════════════════════════════
// 15. INIT
// ═══════════════════════════════════════════════════════════════════

const ro = new ResizeObserver(() => setTimeout(() => {
  updateTimelineCursor();
  drawDeprSparkline();
}, 100));

document.addEventListener('DOMContentLoaded', () => {
  initServers();
  initParticles();
  startClock();
  setupTerminal();
  wireButtons();

  buildYearRuler();
  buildServerRows();

  setTimeout(() => {
    updateUI();
    updateTimelineCursor();
    showToast('🖥️ SERVER LIFECYCLE SIMULATOR — Đã khởi động', 'cyan');
    tLog('[SYSTEM] Mô phỏng vòng đời server bắt đầu. Năm hiện tại: 3', 'tl-system');
    const main = document.getElementById('content-main');
    if (main) ro.observe(main);
  }, 300);

  lastTs = performance.now();
  requestAnimationFrame(gameLoop);
});
