/* ═══════════════════════════════════════════════════════════════════
   STARTUP IDLE: VÒNG LẶP TƯ BẢN
   Game Logic + UI Engine · startup.js
   ═══════════════════════════════════════════════════════════════════ */

'use strict';

// ═══════════════════════════════════════════════════════════════════
// 1. GAME STATE
// ═══════════════════════════════════════════════════════════════════

const GAME = {
  // Core economics (all in USD)
  capital:       100000,   // G = C + V + m
  profit:        20000,    // m  — surplus value
  revenue:       1000,     // per minute
  revenuePerSec: 1000 / 60,
  profitRate:    0.20,     // m/G  = 20%
  growthRate:    0.024,    // monthly growth rate

  // Reproduction
  c:             70000,    // constant capital (machinery, materials)
  v:             30000,    // variable capital (wages)

  // Loop state
  cycle:         3,
  level:         5,
  levelProgress: 0.60,
  multiplier:    1.00,
  status:        'Đang Tích Lũy',
  statusEn:      'Accumulating',

  // Counters
  accumulateCount: 0,
  consumeCount:    0,
  tick:            0,

  // Accumulated totals
  totalProfit:     20000,
  revenueAccum:    0,      // fractional accumulator per tick

  // History for sparklines
  history: {
    capital: [80000, 82000, 84500, 87000, 90000, 92500, 95000, 98000, 100000],
    profit:  [14000, 15000, 15800, 16500, 17200, 18000, 18800, 19500, 20000],
    rate:    [17.5, 18.0, 18.5, 18.9, 19.1, 19.4, 19.7, 19.8, 20.0],
  },

  // Upgrade shop
  upgrades: [
    { id: 'u1', icon: '⚙️',  name: 'Tự Động Hóa',       en: 'Automation',    desc: '+5% doanh thu/phút', cost: 50000,  costLabel: '50K', unlocked: false, purchased: false },
    { id: 'u2', icon: '📊',  name: 'Phân Tích Thị Trường', en: 'Market Analysis', desc: '+3% tỷ suất m', cost: 80000, costLabel: '80K', unlocked: true,  purchased: false },
    { id: 'u3', icon: '🏭',  name: 'Mở Rộng Sản Xuất',  en: 'Expand Production', desc: '+8% vốn C', cost: 120000, costLabel: '120K', unlocked: false, purchased: false },
    { id: 'u4', icon: '🌐',  name: 'Toàn Cầu Hóa',      en: 'Globalization',  desc: 'Mở khóa thị trường quốc tế', cost: 250000, costLabel: '250K', unlocked: false, purchased: false },
  ],

  // Button cooldown
  accCooldown:    0,      // ms remaining
  accCooldownMax: 8000,   // 8 seconds
  isInCooldown:   false,

  // Paused
  paused: false,
};

// Level thresholds
const LEVEL_THRESHOLDS = [0, 10000, 25000, 50000, 90000, 150000, 250000, 400000, 650000, 1000000];

// ═══════════════════════════════════════════════════════════════════
// 2. FORMATTING HELPERS
// ═══════════════════════════════════════════════════════════════════

function fmt(num, decimals = 0) {
  if (num >= 1_000_000) return `${(num/1_000_000).toFixed(2)}M`;
  if (num >= 100_000)   return `${(num/1000).toFixed(0)}.000`;
  if (num >= 10_000)    return `${(num/1000).toFixed(1)}K`;
  return num.toFixed(decimals);
}

function fmtFull(num) {
  // Format like "100.000" Vietnamese style
  return Math.floor(num).toLocaleString('vi-VN');
}

function fmtUSD(num) {
  return `${fmtFull(num)} USD`;
}

function fmtK(num) {
  if (num >= 1_000_000) return `${(num/1_000_000).toFixed(2)}M`;
  if (num >= 1000)      return `${(num/1000).toFixed(1)}K`;
  return Math.floor(num).toString();
}

// ═══════════════════════════════════════════════════════════════════
// 3. GAME MECHANICS
// ═══════════════════════════════════════════════════════════════════

function getLevel() {
  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (GAME.totalProfit >= LEVEL_THRESHOLDS[i]) return i;
  }
  return 1;
}

function getLevelProgress() {
  const lv = getLevel();
  const curr = LEVEL_THRESHOLDS[lv]   || LEVEL_THRESHOLDS[lv-1];
  const next  = LEVEL_THRESHOLDS[lv+1];
  if (!next) return 1;
  const inRange = GAME.totalProfit - curr;
  const range   = next - curr;
  return Math.max(0, Math.min(1, inRange / range));
}

// Main tick: called every 100ms
let lastTs = performance.now();
let cooldownInterval = null;

function gameTick(now) {
  if (GAME.paused) return;

  const dt = (now - lastTs) / 1000; // seconds elapsed
  lastTs = now;
  GAME.tick++;

  // Accumulate revenue
  const earned = GAME.revenuePerSec * dt * GAME.multiplier;
  GAME.capital      += earned;
  GAME.totalProfit  += earned * GAME.profitRate;
  GAME.revenueAccum += earned;
  GAME.profit        = GAME.capital * GAME.profitRate;

  // Update C and V proportionally
  GAME.c = GAME.capital * 0.70;
  GAME.v = GAME.capital * 0.30;

  // Check level up
  const newLevel = getLevel();
  if (newLevel > GAME.level) {
    onLevelUp(newLevel);
  }
  GAME.level         = newLevel;
  GAME.levelProgress = getLevelProgress();

  // Update history every 30 ticks (~3s)
  if (GAME.tick % 30 === 0) {
    GAME.history.capital.push(GAME.capital);
    GAME.history.profit.push(GAME.profit);
    GAME.history.rate.push(GAME.profitRate * 100);
    if (GAME.history.capital.length > 30) {
      GAME.history.capital.shift();
      GAME.history.profit.shift();
      GAME.history.rate.shift();
    }
    updateSparklines();
  }

  // Random terminal auto-logs
  if (GAME.tick % 50 === 0) autoTerminalLog();

  // Cooldown update
  if (GAME.isInCooldown) {
    GAME.accCooldown -= dt * 1000;
    if (GAME.accCooldown <= 0) {
      GAME.accCooldown  = 0;
      GAME.isInCooldown = false;
      document.getElementById('btn-accumulate').disabled = false;
      setCooldownBar(1);
      termLog('[SIM] Chu kỳ sẵn sàng. Tích lũy tư bản tiếp theo!', 't-log');
    } else {
      setCooldownBar(GAME.accCooldown / GAME.accCooldownMax);
    }
  }

  updateUI();
}

function setCooldownBar(fraction) {
  const fill = document.getElementById('acc-cooldown-fill');
  if (fill) fill.style.width = `${fraction * 100}%`;
}

// ═══════════════════════════════════════════════════════════════════
// 4. ACTION HANDLERS
// ═══════════════════════════════════════════════════════════════════

function handleAccumulate() {
  if (GAME.isInCooldown || GAME.paused) return;

  GAME.accumulateCount++;
  GAME.multiplier   = parseFloat((GAME.multiplier + 0.15).toFixed(2));
  GAME.profitRate   = Math.min(0.45, GAME.profitRate + 0.008);
  GAME.growthRate   = Math.min(0.12, GAME.growthRate + 0.002);
  GAME.revenuePerSec *= 1.05; // +5% revenue
  GAME.revenue       = GAME.revenuePerSec * 60;
  GAME.status        = 'Đang Tích Lũy';

  // Trigger cooldown
  GAME.isInCooldown = true;
  GAME.accCooldown  = GAME.accCooldownMax;
  document.getElementById('btn-accumulate').disabled = true;

  // Bonus capital injection
  const bonus = GAME.capital * 0.05;
  GAME.capital += bonus;
  GAME.totalProfit += bonus * GAME.profitRate;

  // Visual feedback
  floatNumber(`+${fmtK(bonus)} USD`, 'btn-accumulate');
  showToast(`🚀 Tích Lũy! Vòng #${GAME.accumulateCount} · Bội số: ${GAME.multiplier}×`, 'purple');
  termLog(`[EVENT] Tích lũy chu kỳ #${GAME.accumulateCount}. Bội số m tăng → ${GAME.multiplier}×`, 't-event');
  termLog(`[LOG] Cấp độ Tích lũy đã nâng lên Level ${GAME.level}. Tỷ suất m = ${(GAME.profitRate*100).toFixed(1)}%`, 't-log');
  termLog(`[DATA] Revenue/min: ${fmtFull(GAME.revenue)} USD | Growth: +${(GAME.growthRate*100).toFixed(2)}%/tháng`, 't-data');

  updateUI();
  shakeCard('card-capital');
}

function handleConsume() {
  if (GAME.paused) return;

  GAME.consumeCount++;
  GAME.status = 'Tái sản xuất giản đơn';

  // Small bonus — stable but smaller
  const bonus = GAME.capital * 0.015;
  GAME.capital += bonus;
  GAME.totalProfit += bonus * GAME.profitRate;

  floatNumber(`+${fmtK(bonus)} USD`, 'btn-consume');
  showToast(`💤 Tiêu Xài · Tốc độ giữ nguyên. Ổn định hệ thống.`, 'gray');
  termLog(`[LOG] Tiêu xài chu kỳ #${GAME.consumeCount}. Tái sản xuất giản đơn.`, 't-warn');
  termLog(`[DATA] Vốn ổn định tại ${fmtFull(GAME.capital)} USD`, 't-data');

  updateUI();
}

function onLevelUp(newLevel) {
  showToast(`⭐ CẤP ĐỘ MỚI! Level ${newLevel} · Hệ thống tư bản mở rộng!`, 'gold');
  termLog(`[SYSTEM] ★ LEVEL UP! Đạt cấp độ ${newLevel}. Năng lực sản xuất tăng!`, 't-system');
  termLog(`[UPGRADE] Nâng cấp mới khả dụng. Kiểm tra bảng nâng cấp.`, 't-event');
  // Unlock upgrades based on level
  GAME.upgrades.forEach((u, i) => {
    if (i < newLevel - 3) u.unlocked = true;
  });
  renderUpgrades();
}

// ═══════════════════════════════════════════════════════════════════
// 5. UI UPDATE ENGINE
// ═══════════════════════════════════════════════════════════════════

function updateUI() {
  // Header cards
  setEl('val-capital',       fmtUSD(GAME.capital));
  setEl('val-revenue',       `${fmtFull(GAME.revenue)} USD`);
  setEl('val-profit',        fmtUSD(GAME.profit));
  setEl('val-status',        GAME.status);
  setEl('capital-growth-pct', `+${(GAME.growthRate*100).toFixed(1)}% / Tháng`);
  setEl('profit-rate',        `${(GAME.profitRate*100).toFixed(1)}%`);

  // Revenue ticker animation
  const ticker = document.getElementById('revenue-ticker');
  if (ticker) {
    const perSec = GAME.revenuePerSec * GAME.multiplier;
    ticker.textContent = `+${perSec.toFixed(2)} USD/giây`;
  }

  // Level & cycle
  const lv = GAME.level;
  setEl('status-level',  `Level ${lv}`);
  setEl('cycle-count',   GAME.cycle);
  setEl('ci-num',        String(GAME.cycle).padStart(2, '0'));
  setEl('ts-cycle',      String(GAME.cycle).padStart(2, '0'));
  setEl('ts-level',      lv);
  setEl('ts-multiplier', `${GAME.multiplier.toFixed(2)}×`);
  setEl('ts-per-sec',    (GAME.revenuePerSec * GAME.multiplier).toFixed(2));
  setEl('tf-tick',       GAME.tick);

  // Level progress
  const prog = GAME.levelProgress;
  const progPct = `${(prog * 100).toFixed(0)}%`;
  setEl('next-level-pct', progPct);
  const lpFill = document.getElementById('level-progress-fill');
  if (lpFill) lpFill.style.width = progPct;

  // Cycle progress
  const cycProg = document.getElementById('ci-progress');
  if (cycProg) cycProg.style.width = `${prog * 100}%`;

  // Action stats
  setEl('stat-accumulate', GAME.accumulateCount);
  setEl('stat-consume',    GAME.consumeCount);
  setEl('stat-multiplier', `${GAME.multiplier.toFixed(2)}×`);
  setEl('stat-level',      `Lv.${lv}`);

  // Profit projection
  const nextMonthBase    = GAME.profit;
  const nextMonthAcc     = nextMonthBase * 1.15;
  const ppValEl = document.getElementById('pp-val-num');
  if (ppValEl) ppValEl.textContent = fmtFull(nextMonthBase * 1.12);
  setEl('pp-sub', `Nếu tích lũy: <strong class="neon-emerald">+${fmtFull(nextMonthAcc)} USD</strong> · Nếu tiêu xài: <strong style="color:var(--text-muted)">+${fmtFull(nextMonthBase)} USD</strong>`);

  // Accumulate bonus badge
  setEl('accumulate-bonus', `+${(GAME.profitRate*100 * 1.15).toFixed(1)}% m`);

  // Flowchart values
  setEl('fc-g-val',       fmtUSD(GAME.capital));
  setEl('fc-cv-val',      fmtUSD(GAME.c + GAME.v));
  setEl('fc-c-val',       fmtFull(GAME.c));
  setEl('fc-v-val',       fmtFull(GAME.v));
  setEl('fc-m-val',       fmtUSD(GAME.profit));
  setEl('fc-profit-rate', `${(GAME.profitRate*100).toFixed(1)}%`);
  setEl('fc-growth-rate', `+${(GAME.growthRate*100).toFixed(1)}%/tháng`);

  // Sparkline latest values
  setEl('cmc-cap-latest',    `${fmtK(GAME.capital)}K`);
  setEl('cmc-profit-latest', `${fmtK(GAME.profit)}K`);
  setEl('cmc-rate-latest',   `${(GAME.profitRate*100).toFixed(1)}%`);

  // MEM (simulate)
  const mem = (3.5 + (GAME.tick % 50) * 0.01).toFixed(1);
  setEl('tf-mem', `${mem}GB`);
}

function setEl(id, html) {
  const el = document.getElementById(id);
  if (!el) return;
  if (typeof html === 'string' && html.includes('<')) {
    el.innerHTML = html;
  } else {
    el.textContent = html;
  }
}

// ═══════════════════════════════════════════════════════════════════
// 6. SPARKLINES (D3)
// ═══════════════════════════════════════════════════════════════════

function drawSparkline(svgId, data, color, fillColor) {
  const svgEl = document.getElementById(svgId);
  if (!svgEl) return;
  const W = svgEl.clientWidth || svgEl.parentElement.clientWidth || 250;
  const H = +svgEl.getAttribute('height') || 48;

  const svg = d3.select(`#${svgId}`);
  svg.selectAll('*').remove();

  if (data.length < 2) return;

  const xS = d3.scaleLinear().domain([0, data.length-1]).range([0, W]);
  const yS = d3.scaleLinear().domain([d3.min(data) * 0.98, d3.max(data) * 1.02]).range([H-2, 2]);

  const gradId = `sg-${svgId}`;
  const defs = svg.append('defs');
  const grad = defs.append('linearGradient').attr('id', gradId)
    .attr('x1','0').attr('y1','0').attr('x2','0').attr('y2','1');
  grad.append('stop').attr('offset','0%').attr('stop-color', color).attr('stop-opacity', 0.35);
  grad.append('stop').attr('offset','100%').attr('stop-color', color).attr('stop-opacity', 0.02);

  const area = d3.area().x((d,i) => xS(i)).y0(H).y1(d => yS(d)).curve(d3.curveCatmullRom);
  const line = d3.line().x((d,i) => xS(i)).y(d => yS(d)).curve(d3.curveCatmullRom);

  svg.append('path').datum(data).attr('fill', `url(#${gradId})`).attr('d', area);
  svg.append('path').datum(data).attr('fill','none').attr('stroke', color)
    .attr('stroke-width', 1.8).attr('d', line)
    .attr('filter', `drop-shadow(0 0 4px ${color}88)`);

  // Last point
  const lx = xS(data.length-1), ly = yS(data[data.length-1]);
  svg.append('circle').attr('cx', lx).attr('cy', ly).attr('r', 3)
    .attr('fill', color).attr('stroke', 'var(--bg-void)').attr('stroke-width', 1.5);
}

function updateSparklines() {
  drawSparkline('spark-capital', GAME.history.capital, '#a78bfa');
  drawSparkline('spark-profit',  GAME.history.profit,  '#34d399');
  drawSparkline('spark-rate',    GAME.history.rate,    '#fbbf24');
}

// ═══════════════════════════════════════════════════════════════════
// 7. TERMINAL ENGINE
// ═══════════════════════════════════════════════════════════════════

function termLog(msg, cls = 't-log') {
  const out = document.getElementById('terminal-output');
  if (!out) return;
  const time = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  const span = document.createElement('span');
  span.className = `t-line ${cls}`;
  span.textContent = `[${time}] ${msg}`;
  out.appendChild(span);
  while (out.children.length > 300) out.removeChild(out.firstChild);
  const body = document.getElementById('terminal-body');
  if (body) body.scrollTop = body.scrollHeight;
}

const AUTO_LOGS = [
  () => [`[DATA] Vốn hiện tại: ${fmtFull(GAME.capital)} USD | m = ${fmtFull(GAME.profit)} USD`, 't-data'],
  () => [`[SIM]  Tỷ suất lợi nhuận m' = ${(GAME.profitRate*100).toFixed(1)}% | Bội số: ${GAME.multiplier.toFixed(2)}×`, 't-log'],
  () => [`[ECON] C = ${fmtFull(GAME.c)} | V = ${fmtFull(GAME.v)} | m = ${fmtFull(GAME.profit)}`, 't-data'],
  () => [`[MKT]  Revenue/min: +${fmtFull(GAME.revenue)} USD/phút`, 't-log'],
  () => [`[RISK] Mức độ ổn định: ${(72 + Math.random()*10).toFixed(1)}/100 — Bình thường`, 't-muted'],
  () => [`[TICK] Tick #${GAME.tick} | Chu kỳ ${GAME.cycle} | Level ${GAME.level}`, 't-muted'],
  () => [`[MACRO] GDP danh nghĩa ước tính: $${fmtFull(GAME.capital * 1.2)} USD`, 't-data'],
  () => [`[LOG]  Cấp độ Tích lũy đã nâng lên Level ${GAME.level}. Tiếp tục tái đầu tư!`, 't-log'],
  () => [`[AGENT] AI dự báo: Nên Tích Lũy để tối ưu m trong ${(Math.random()*3+1).toFixed(0)} chu kỳ`, 't-system'],
  () => [`[FORMULA] G(${fmtK(GAME.capital)}) = (C+V)(${fmtK(GAME.c+GAME.v)}) + m(${fmtK(GAME.profit)})`, 't-data'],
];

let autoLogIdx = 0;
function autoTerminalLog() {
  if (GAME.paused) return;
  const [msg, cls] = AUTO_LOGS[autoLogIdx % AUTO_LOGS.length]();
  termLog(msg, cls);
  autoLogIdx++;
}

// Terminal commands
const T_CMDS = {
  help: () => {
    ['=== CAPITAL TERMINAL COMMANDS ===',
     '  status   — Trạng thái game',
     '  capital  — Xem vốn kinh doanh',
     '  profit   — Xem lợi nhuận m',
     '  formula  — Công thức tái sản xuất',
     '  reset    — Đặt lại game',
     '  pause    — Tạm dừng/tiếp tục',
     '  level    — Xem cấp độ hiện tại',
     '  history  — Lịch sử tích lũy',
     '  clear    — Xóa terminal',
    ].forEach(l => termLog(l, 't-muted'));
  },
  status: () => {
    termLog(`=== TRẠNG THÁI HỆ THỐNG ===`, 't-system');
    termLog(`Trạng thái: ${GAME.status}`, 't-log');
    termLog(`Chu kỳ: #${GAME.cycle} | Level: ${GAME.level} | Bội số: ${GAME.multiplier.toFixed(2)}×`, 't-data');
    termLog(`Tích lũy: ${GAME.accumulateCount} lần | Tiêu xài: ${GAME.consumeCount} lần`, 't-data');
  },
  capital: () => termLog(`VỐN KINH DOANH (G): ${fmtFull(GAME.capital)} USD`, 't-data'),
  profit:  () => termLog(`LỢI NHUẬN (m): ${fmtFull(GAME.profit)} USD | Tỷ suất: ${(GAME.profitRate*100).toFixed(2)}%`, 't-data'),
  formula: () => {
    termLog(`CÔNG THỨC TÁI SẢN XUẤT:`, 't-system');
    termLog(`G = (C + V) + m`, 't-system');
    termLog(`${fmtFull(GAME.capital)} = (${fmtFull(GAME.c)} + ${fmtFull(GAME.v)}) + ${fmtFull(GAME.profit)}`, 't-data');
    termLog(`Nguồn: Karl Marx, Das Kapital, Quyển II`, 't-muted');
  },
  reset:   () => { resetGame(); termLog('[RESET] Đã đặt lại mô phỏng.', 't-warn'); },
  pause:   () => {
    GAME.paused = !GAME.paused;
    termLog(`[SIM] Mô phỏng ${GAME.paused ? 'TẠM DỪNG' : 'TIẾP TỤC'}`, 't-warn');
  },
  level:   () => {
    termLog(`CẤP ĐỘ HIỆN TẠI: Level ${GAME.level}`, 't-event');
    termLog(`Tiến độ: ${(GAME.levelProgress*100).toFixed(0)}% đến Level ${GAME.level+1}`, 't-data');
    const nextThreshold = LEVEL_THRESHOLDS[GAME.level+1];
    if (nextThreshold) termLog(`Cần thêm: ${fmtFull(nextThreshold - GAME.totalProfit)} USD lợi nhuận`, 't-data');
  },
  history: () => {
    termLog(`LỊCH SỬ TÍCH LŨY (${GAME.history.capital.length} điểm):`, 't-system');
    const n = Math.min(5, GAME.history.capital.length);
    for (let i = GAME.history.capital.length - n; i < GAME.history.capital.length; i++) {
      termLog(`  [${i+1}] Vốn: ${fmtFull(GAME.history.capital[i])} | m: ${fmtFull(GAME.history.profit[i])} | Tỷ suất: ${GAME.history.rate[i].toFixed(1)}%`, 't-data');
    }
  },
  clear: () => { document.getElementById('terminal-output').innerHTML = ''; },
};

function setupTerminal() {
  const input = document.getElementById('t-input');
  const clear = document.getElementById('terminal-clear');

  // Boot sequence
  const boot = [
    [100,  `CAPITAL TERMINAL CLI v1.0 — Khởi động hệ thống...`, 't-system'],
    [300,  `Đang tải mô hình tái sản xuất tư bản (Marx, 1885)...`, 't-muted'],
    [600,  `OK — Công thức G = (C+V) + m đã sẵn sàng`, 't-success'],
    [900,  `OK — Vòng lặp tư bản khởi tạo: ${fmtFull(GAME.capital)} USD`, 't-success'],
    [1200, `OK — Chu kỳ #${GAME.cycle} | Level ${GAME.level} | Multiplier ${GAME.multiplier}×`, 't-log'],
    [1600, `[LOG] Cấp độ Tích lũy đã nâng lên Level 5. Tỷ suất m = ${(GAME.profitRate*100).toFixed(1)}%`, 't-log'],
    [2000, `Gõ "help" để xem danh sách lệnh.`, 't-muted'],
  ];

  boot.forEach(([delay, msg, cls]) => {
    setTimeout(() => termLog(msg, cls), delay);
  });

  // Command handler
  const history = [];
  let histIdx = -1;

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const cmd = input.value.trim().toLowerCase();
      if (!cmd) return;
      termLog(`capital@idle:~$ ${cmd}`, 't-cmd');
      history.unshift(cmd);
      histIdx = -1;
      input.value = '';
      if (T_CMDS[cmd]) T_CMDS[cmd]();
      else termLog(`Lệnh không tồn tại: "${cmd}". Gõ "help".`, 't-error');
    } else if (e.key === 'ArrowUp') {
      histIdx = Math.min(histIdx + 1, history.length - 1);
      input.value = history[histIdx] || '';
      e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      histIdx = Math.max(histIdx - 1, -1);
      input.value = histIdx === -1 ? '' : history[histIdx];
      e.preventDefault();
    }
  });

  clear.addEventListener('click', T_CMDS.clear);
}

// ═══════════════════════════════════════════════════════════════════
// 8. UPGRADES
// ═══════════════════════════════════════════════════════════════════

function renderUpgrades() {
  const list = document.getElementById('up-list');
  if (!list) return;
  list.innerHTML = '';
  GAME.upgrades.forEach(u => {
    const canAfford = GAME.capital >= u.cost;
    const div = document.createElement('div');
    div.className = `up-item${!u.unlocked ? ' locked' : ''}${u.purchased ? ' purchased' : ''}`;
    div.innerHTML = `
      <div class="up-item-left">
        <span class="up-icon">${u.icon}</span>
        <div>
          <div class="up-name">${u.name}${u.purchased ? ' ✓' : ''}</div>
          <div class="up-desc">${u.desc}</div>
        </div>
      </div>
      <div class="up-cost ${canAfford && !u.purchased ? 'available' : ''}">
        ${u.purchased ? 'ĐÃ MUA' : u.costLabel}
      </div>
    `;
    if (u.unlocked && !u.purchased) {
      div.addEventListener('click', () => purchaseUpgrade(u));
    }
    list.appendChild(div);
  });
}

function purchaseUpgrade(u) {
  if (GAME.capital < u.cost) {
    showToast(`❌ Không đủ vốn! Cần ${u.costLabel}`, 'red');
    termLog(`[ERROR] Không đủ vốn để mua ${u.name}.`, 't-error');
    return;
  }
  GAME.capital -= u.cost;
  u.purchased = true;

  // Apply upgrade effects
  if (u.id === 'u1') GAME.revenuePerSec *= 1.05;
  if (u.id === 'u2') GAME.profitRate = Math.min(0.45, GAME.profitRate + 0.03);
  if (u.id === 'u3') { GAME.c *= 1.08; GAME.capital *= 1.08; }

  GAME.revenue = GAME.revenuePerSec * 60;

  showToast(`✅ Đã mua: ${u.name} — ${u.desc}`, 'green');
  termLog(`[UPGRADE] Đã mua nâng cấp: ${u.name} (${u.en})`, 't-success');
  termLog(`[EFFECT] ${u.desc}`, 't-data');
  renderUpgrades();
  updateUI();
}

// ═══════════════════════════════════════════════════════════════════
// 9. VISUAL FEEDBACK
// ═══════════════════════════════════════════════════════════════════

function floatNumber(text, anchorId) {
  const anchor = document.getElementById(anchorId);
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'float-num';
  el.textContent = text;
  el.style.left = `${rect.left + rect.width/2 - 40}px`;
  el.style.top  = `${rect.top - 10}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1500);
}

function showToast(msg, type = 'purple') {
  const layer = document.getElementById('toast-layer');
  const colors = {
    purple: 'var(--purple-500)', green: 'var(--emerald-500)',
    gold: 'var(--amber-400)',    red: 'var(--rose-500)', gray: 'rgba(255,255,255,0.15)'
  };
  const toast = document.createElement('div');
  toast.className = 'toast-item';
  toast.style.borderColor = colors[type] || colors.purple;
  toast.style.boxShadow   = `0 10px 40px rgba(0,0,0,0.7), 0 0 20px ${colors[type] || colors.purple}40`;
  toast.innerHTML = `<span style="color:${colors[type] || colors.purple};font-size:8px">●</span> ${msg}`;
  layer.appendChild(toast);
  setTimeout(() => toast.remove(), 3300);
}

function shakeCard(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.animation = 'none';
  void el.offsetHeight;
  el.style.animation = 'cardShake 0.4s ease';
  setTimeout(() => el.style.animation = '', 500);
}

// Inject keyframe for card shake
const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
  @keyframes cardShake {
    0%,100% { transform: translateY(-2px); }
    25%      { transform: translateY(-5px) scale(1.01); }
    75%      { transform: translateY(-1px); }
  }
`;
document.head.appendChild(shakeStyle);

// ═══════════════════════════════════════════════════════════════════
// 10. PARTICLE CANVAS (ambient background)
// ═══════════════════════════════════════════════════════════════════

function initParticles() {
  const canvas = document.getElementById('particle-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const resize = () => {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  const PARTICLE_COUNT = 40;
  const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
    x:  Math.random() * window.innerWidth,
    y:  Math.random() * window.innerHeight,
    r:  Math.random() * 1.5 + 0.3,
    vx: (Math.random() - 0.5) * 0.3,
    vy: (Math.random() - 0.5) * 0.3,
    alpha: Math.random() * 0.4 + 0.1,
    color: Math.random() > 0.5 ? '139,92,246' : '6,182,212',
  }));

  function animParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = canvas.width;
      if (p.x > canvas.width) p.x = 0;
      if (p.y < 0) p.y = canvas.height;
      if (p.y > canvas.height) p.y = 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.color},${p.alpha})`;
      ctx.fill();
    });
    requestAnimationFrame(animParticles);
  }
  animParticles();
}

// ═══════════════════════════════════════════════════════════════════
// 11. CLOCK
// ═══════════════════════════════════════════════════════════════════

function startClock() {
  const el = document.getElementById('hdr-clock');
  const tick = () => {
    if (el) el.textContent = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  };
  tick();
  setInterval(tick, 1000);
}

// ═══════════════════════════════════════════════════════════════════
// 12. RESET
// ═══════════════════════════════════════════════════════════════════

function resetGame() {
  GAME.capital       = 100000;
  GAME.profit        = 20000;
  GAME.revenue       = 1000;
  GAME.revenuePerSec = 1000 / 60;
  GAME.profitRate    = 0.20;
  GAME.growthRate    = 0.024;
  GAME.c             = 70000;
  GAME.v             = 30000;
  GAME.cycle         = 3;
  GAME.level         = 5;
  GAME.levelProgress = 0.60;
  GAME.multiplier    = 1.00;
  GAME.status        = 'Đang Tích Lũy';
  GAME.accumulateCount = 0;
  GAME.consumeCount    = 0;
  GAME.tick            = 0;
  GAME.totalProfit     = 20000;
  GAME.accCooldown     = 0;
  GAME.isInCooldown    = false;
  GAME.paused          = false;
  GAME.history.capital = [80000, 82000, 84500, 87000, 90000, 92500, 95000, 98000, 100000];
  GAME.history.profit  = [14000, 15000, 15800, 16500, 17200, 18000, 18800, 19500, 20000];
  GAME.history.rate    = [17.5, 18.0, 18.5, 18.9, 19.1, 19.4, 19.7, 19.8, 20.0];
  GAME.upgrades.forEach(u => u.purchased = false);

  document.getElementById('btn-accumulate').disabled = false;
  setCooldownBar(1);
  updateUI();
  updateSparklines();
  renderUpgrades();
  showToast('🔄 Mô phỏng đã đặt lại · Reset complete', 'purple');
}

// ═══════════════════════════════════════════════════════════════════
// 13. GAME LOOP
// ═══════════════════════════════════════════════════════════════════

function gameLoop(ts) {
  gameTick(ts);
  requestAnimationFrame(gameLoop);
}

// ═══════════════════════════════════════════════════════════════════
// 14. INIT
// ═══════════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
  initParticles();
  startClock();
  setupTerminal();
  renderUpgrades();
  updateUI();

  // Initial sparklines with a tiny delay for DOM layout
  setTimeout(() => {
    updateSparklines();
    showToast('🏭 STARTUP IDLE: VÒNG LẶP TƯ BẢN — Bắt đầu!', 'purple');
  }, 500);

  // Start game loop
  lastTs = performance.now();
  requestAnimationFrame(gameLoop);
});
