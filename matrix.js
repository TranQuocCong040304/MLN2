/* ═══════════════════════════════════════════════════════════════════
   MA TRẬN GIÁ CẢ & TIỀN LƯƠNG — matrix.js
   Relative Surplus Value Engine · Social Productivity Cascade
   ═══════════════════════════════════════════════════════════════════ */

'use strict';

// ═══════════════════════════════════════════════════════════════════
// 1. STATE
// ═══════════════════════════════════════════════════════════════════

const S = {
  // Sliders
  ns:       150,   // social productivity index (%)
  priceDrop: 15,   // % drop in consumer goods price
  baseV:    4000,  // base variable capital (VND/day)
  hours:    8,     // working day hours

  // Computed
  vNew:       0,   // new minimum subsistence cost after price drop
  vPrime:     0,   // actual wage paid (≈ vNew + small premium)
  mOld:       0,   // surplus value before
  mNew:       0,   // surplus value after
  mprimeOld:  0,   // old m'
  mprimeNew:  0,   // new m'

  // Upgrade tracking
  generation:   0,
  isUpgrading:  false,
  flowStep:     0,    // 0=idle, 1-4 = which step is active

  tick: 0,
};

// Price matrix commodities
const COMMODITIES = [
  { emoji:'🌾', name:'Gạo / Lúa mì',   basePrice:800  },
  { emoji:'🥦', name:'Rau củ quả',      basePrice:400  },
  { emoji:'🏠', name:'Thuê nhà',        basePrice:1200 },
  { emoji:'👕', name:'Quần áo',         basePrice:600  },
  { emoji:'⚡', name:'Điện / Nước',     basePrice:500  },
  { emoji:'🚌', name:'Đi lại',          basePrice:300  },
];

// ═══════════════════════════════════════════════════════════════════
// 2. ECONOMIC ENGINE
// ═══════════════════════════════════════════════════════════════════

function computeEconomics() {
  // V = sum of all commodity prices
  // After productivity rise, prices drop by priceDrop%
  const priceFactor = 1 - S.priceDrop / 100;
  S.vNew    = Math.round(S.baseV * priceFactor);
  S.vPrime  = Math.round(S.vNew * 1.025);  // capitalist pays just slightly above new minimum

  // Workday in VND: total value produced per day
  // We model: total daily output = baseV × (ns/100) per hour × hours
  // Simplified: total day = baseV × 1.8 × (hours/8)
  const dayValue = S.baseV * 1.8 * (S.hours / 8);

  // Old m and m'
  S.mOld       = Math.round(dayValue - S.baseV);
  S.mprimeOld  = S.baseV > 0 ? Math.round((S.mOld / S.baseV) * 100) : 0;

  // New m and m' (same day value, lower V)
  S.mNew      = Math.round(dayValue - S.vNew);
  S.mprimeNew = S.vNew > 0 ? Math.round((S.mNew / S.vNew) * 100) : 0;
}

// ═══════════════════════════════════════════════════════════════════
// 3. UPGRADE BUTTON — CASCADE ANIMATION
// ═══════════════════════════════════════════════════════════════════

const CASCADE_TIMING = [0, 1200, 2400, 3600]; // ms delay per step

window.triggerUpgrade = function() {
  if (S.isUpgrading) return;
  S.isUpgrading = true;
  S.generation++;
  S.flowStep = 0;

  const btn     = document.getElementById('upgrade-btn');
  const badge   = document.getElementById('upg-badge');
  const icon    = document.getElementById('upg-icon');
  const progWrap = document.getElementById('upg-progress-wrap');
  const progBar  = document.getElementById('upg-progress-bar');

  // Button state: running
  btn.classList.add('running');
  badge.textContent = 'RUNNING...';
  badge.classList.add('running');
  icon.classList.add('spinning');
  progWrap.classList.add('visible');
  progBar.style.width = '0%';
  setTimeout(() => { progBar.style.width = '100%'; }, 50);

  // Status
  const statusEl = document.getElementById('fmhs-status');
  if (statusEl) { statusEl.textContent = 'ĐANG XỬ LÝ...'; statusEl.className = 'fmhs-val running'; }

  // Reset all steps to idle
  [1, 2, 3, 4].forEach(i => {
    const step = document.getElementById(`fstep-${i}`);
    if (step) { step.classList.remove('active', 'done'); }
  });

  // Re-compute
  computeEconomics();

  // Terminal: immediate log burst
  tLog(`[LOG] Khởi tạo nâng cấp công nghệ xã hội — Thế hệ #${S.generation}`, 'tl-sys');
  tLog(`[DATA] Năng suất: ${S.ns}% | Giảm giá: ${S.priceDrop}% | V cơ sở: ${fmtVND(S.baseV)}`, 'tl-data');

  // Cascade each step with timing
  CASCADE_TIMING.forEach((delay, idx) => {
    const stepNum = idx + 1;
    setTimeout(() => activateStep(stepNum), delay + 200);
  });

  // Finalize after all steps
  setTimeout(() => {
    finalizeUpgrade(btn, badge, icon, progWrap, statusEl);
  }, CASCADE_TIMING[CASCADE_TIMING.length - 1] + 1800);
};

function activateStep(stepNum) {
  // Mark previous as done
  if (stepNum > 1) {
    const prevStep = document.getElementById(`fstep-${stepNum - 1}`);
    if (prevStep) { prevStep.classList.remove('active'); prevStep.classList.add('done'); }
  }

  const step = document.getElementById(`fstep-${stepNum}`);
  if (step) step.classList.add('active');
  S.flowStep = stepNum;

  // Update step metrics + terminal
  switch (stepNum) {
    case 1: doStep1(); break;
    case 2: doStep2(); break;
    case 3: doStep3(); break;
    case 4: doStep4(); break;
  }

  // Flash price matrix on step 1
  if (stepNum === 1) updatePriceMatrix(true);
}

function doStep1() {
  const after = fmtVND(Math.round(COMMODITIES.reduce((a,c) => a + c.basePrice * (1 - S.priceDrop/100), 0)));
  setTxt('fsm-1-before', fmtVND(COMMODITIES.reduce((a,c) => a + c.basePrice, 0)));
  setTxt('fsm-1-after',  after);
  setTxt('fsd-1', `−${S.priceDrop}%`);

  tLog(`[LOG] Giá cả nông sản giảm ${S.priceDrop}%... Tổng giỏ hàng mới: ${after} VND`, 'tl-warn');
  tLog(`[DATA] 🌾 Gạo −${S.priceDrop}% | 🥦 Rau củ −${S.priceDrop}% | 🏠 Thuê nhà −${Math.floor(S.priceDrop * 0.7)}%`, 'tl-data');
}

function doStep2() {
  setTxt('fsm-2-before', fmtVND(S.baseV));
  setTxt('fsm-2-after',  fmtVND(S.vNew));
  setTxt('fsd-2', `−${S.priceDrop}%`);

  tLog(`[INFO] Điều chỉnh thanh lương V về mức ${fmtVND(S.vNew)} VND...`, 'tl-info');
  tLog(`[CALC] V cũ: ${fmtVND(S.baseV)} → V mới: ${fmtVND(S.vNew)} (−${fmtVND(S.baseV - S.vNew)} VND)`, 'tl-data');
}

function doStep3() {
  setTxt('fsm-3-before', fmtVND(Math.round(S.baseV * 1.025)));
  setTxt('fsm-3-after',  fmtVND(S.vPrime));
  const vCut = Math.round(S.baseV * 1.025) - S.vPrime;
  setTxt('fsd-3', `−${fmtVND(vCut)}`);

  tLog(`[WARN] Chủ tư bản điều chỉnh V' từ ${fmtVND(Math.round(S.baseV*1.025))} → ${fmtVND(S.vPrime)} VND`, 'tl-warn');
  tLog(`[WARN] Ngày lao động cần thiết giảm: ${((S.vNew / (S.baseV * 1.8)) * S.hours).toFixed(1)}h / ${S.hours}h`, 'tl-warn');
}

function doStep4() {
  setTxt('fsm-4-before', fmtVND(S.mOld));
  setTxt('fsm-4-after',  fmtVND(S.mNew));
  const delta = S.mprimeNew - S.mprimeOld;
  setTxt('fsd-4', `+${delta}%`);

  tLog(`[SUCC] Thặng dư m: ${fmtVND(S.mOld)} → ${fmtVND(S.mNew)} VND/ngày`, 'tl-succ');
  tLog(`[SUCC] m': ${S.mprimeOld}% → ${S.mprimeNew}% (+${delta} điểm %)`, 'tl-succ');
  tLog(`[SUCC] Quỹ tích lũy tăng ${((S.mNew/S.mOld-1)*100).toFixed(1)}%!`, 'tl-succ');
}

function finalizeUpgrade(btn, badge, icon, progWrap, statusEl) {
  // Mark last step done
  const lastStep = document.getElementById('fstep-4');
  if (lastStep) { lastStep.classList.remove('active'); lastStep.classList.add('done'); }

  // Button state: done
  btn.classList.remove('running');
  btn.classList.add('done');
  badge.textContent = '✓ DONE';
  badge.classList.remove('running');
  badge.classList.add('done');
  icon.classList.remove('spinning');

  // Hide progress bar
  setTimeout(() => { progWrap.classList.remove('visible'); }, 800);

  // Status
  if (statusEl) { statusEl.textContent = 'HOÀN THÀNH'; statusEl.className = 'fmhs-val done'; }

  // Update header cards with animation
  animateCountTo('hv-ns',     S.ns,         '%',          600);
  animateCountTo('hv-v',      S.vNew,       ' VND',       900,  true);
  animateCountTo('hv-vprime', S.vPrime,     ' VND',       1100, true);
  animateCountTo('hv-mprime', S.mprimeNew,  '%',          1300);

  setTxt('hv-m-val',        fmtVND(S.mNew));
  setTxt('hm-gen',          S.generation);
  setTxt('tf-gen',          S.generation);

  // Terminal stats
  setTxt('ts-ns',    `${S.ns}%`);
  setTxt('ts-v',     fmtVND(S.vNew));
  setTxt('ts-mprime',`${S.mprimeNew}%`);

  // Equation panel
  setTxt('eq-v-new',     fmtVND(S.vNew)    + ' VND');
  setTxt('eq-m-new',     fmtVND(S.mNew)    + ' VND');
  setTxt('eq-mprime-new',S.mprimeNew       + '%');
  setTxt('eq-delta',     `+${S.mprimeNew - S.mprimeOld}%`);

  // Re-draw compare chart
  drawCompareChart();

  // Reset button after delay
  setTimeout(() => {
    btn.classList.remove('done');
    badge.textContent = 'READY';
    badge.classList.remove('done');
    if (statusEl) { statusEl.textContent = 'CHỜ NÂNG CẤP'; statusEl.className = 'fmhs-val'; }
    S.isUpgrading = false;
    S.flowStep    = 0;
  }, 4000);

  tLog(`[SYS] === Nâng cấp #${S.generation} hoàn tất ===`, 'tl-sys');
  showToast(`⚡ Thế hệ #${S.generation}: m' tăng từ ${S.mprimeOld}% → ${S.mprimeNew}%! (+${S.mprimeNew - S.mprimeOld}%)`, 'emerald');
}

// ═══════════════════════════════════════════════════════════════════
// 4. SLIDER HANDLER
// ═══════════════════════════════════════════════════════════════════

window.onParamChange = function() {
  S.ns       = +document.getElementById('sl-ns').value;
  S.priceDrop= +document.getElementById('sl-price').value;
  S.baseV    = +document.getElementById('sl-base-v').value;
  S.hours    = +document.getElementById('sl-hours').value;

  setTxt('rd-ns',     S.ns);
  setTxt('rd-price',  S.priceDrop);
  setTxt('rd-base-v', S.baseV.toLocaleString('vi-VN'));
  setTxt('rd-hours',  S.hours);

  updateSliderFills();
  computeEconomics();

  // Live preview
  setTxt('hv-ns',    `${S.ns}%`);
  setTxt('hv-v',     fmtVND(S.baseV) + ' VND');
  setTxt('hv-vprime',fmtVND(Math.round(S.baseV * 1.025)) + ' VND');
  setTxt('hv-mprime',`${S.mprimeOld}%`);
  setTxt('eq-v-new',  fmtVND(S.vNew) + ' VND');
  setTxt('eq-m-new',  fmtVND(S.mNew) + ' VND');
  setTxt('eq-mprime-new', S.mprimeNew + '%');
  setTxt('eq-delta',  `+${S.mprimeNew - S.mprimeOld}%`);
  setTxt('ts-ns',    `${S.ns}%`);
  setTxt('ts-v',     fmtVND(S.baseV));
  setTxt('ts-mprime',`${S.mprimeOld}%`);

  // Update productivity bar
  const pbar = document.getElementById('hpb-ns');
  if (pbar) pbar.style.width = `${Math.min((S.ns / 500) * 100, 100)}%`;

  updatePriceMatrix(false);
  drawCompareChart();
};

function updateSliderFills() {
  const fills = [
    ['sl-ns',     'sf-ns',     50,  500,  S.ns      ],
    ['sl-price',  'sf-price',  0,   60,   S.priceDrop],
    ['sl-base-v', 'sf-base-v', 1000,20000,S.baseV   ],
    ['sl-hours',  'sf-hours',  4,   16,   S.hours   ],
  ];
  fills.forEach(([slId, fillId, min, max, val]) => {
    const pct = ((val - min) / (max - min)) * 100;
    const el  = document.getElementById(fillId);
    if (el) el.style.width = `${pct}%`;
  });
}

// ═══════════════════════════════════════════════════════════════════
// 5. PRICE MATRIX
// ═══════════════════════════════════════════════════════════════════

function buildPriceMatrix() {
  const grid = document.getElementById('pm-grid');
  if (!grid) return;
  grid.innerHTML = '';
  COMMODITIES.forEach((c, i) => {
    const row = document.createElement('div');
    row.className = 'pm-row';
    row.id = `pm-row-${i}`;
    row.innerHTML = `
      <span class="pm-emoji">${c.emoji}</span>
      <span class="pm-name">${c.name}</span>
      <span class="pm-before" id="pm-before-${i}">${c.basePrice.toLocaleString('vi-VN')}₫</span>
      <span class="pm-arrow">→</span>
      <span class="pm-after" id="pm-after-${i}">${Math.round(c.basePrice * (1 - S.priceDrop/100)).toLocaleString('vi-VN')}₫</span>
    `;
    grid.appendChild(row);
  });
}

function updatePriceMatrix(flash) {
  COMMODITIES.forEach((c, i) => {
    const after = Math.round(c.basePrice * (1 - S.priceDrop / 100));
    const el = document.getElementById(`pm-after-${i}`);
    if (el) el.textContent = after.toLocaleString('vi-VN') + '₫';
    if (flash) {
      const row = document.getElementById(`pm-row-${i}`);
      if (row) {
        setTimeout(() => {
          row.classList.add('pm-updated');
          setTimeout(() => row.classList.remove('pm-updated'), 700);
        }, i * 130);
      }
    }
  });
}

// ═══════════════════════════════════════════════════════════════════
// 6. D3 COMPARE CHART
// ═══════════════════════════════════════════════════════════════════

function drawCompareChart() {
  const svg = d3.select('#compare-chart');
  svg.selectAll('*').remove();

  const el = document.getElementById('compare-chart');
  if (!el) return;
  const W  = el.clientWidth  || el.parentElement.clientWidth  || 400;
  const H  = el.clientHeight || el.parentElement.clientHeight || 90;
  const m  = { top:8, right:10, bottom:24, left:52 };
  const iW = W - m.left - m.right;
  const iH = H - m.top - m.bottom;

  svg.attr('width', W).attr('height', H);

  const cats    = ['V', 'm', 'm\'%'];
  const before  = [S.baseV, S.mOld, S.mprimeOld];
  const after   = [S.vNew,  S.mNew, S.mprimeNew];

  // Normalize for display (use m as max reference)
  const maxVal = Math.max(...before, ...after);

  const xS = d3.scaleBand().domain(cats).range([m.left, W - m.right]).padding(0.3);
  const yS = d3.scaleLinear().domain([0, maxVal * 1.12]).range([H - m.bottom, m.top]);

  // Defs
  const defs = svg.append('defs');
  ['before','after'].forEach(t => {
    const gr = defs.append('linearGradient').attr('id',`ccg-${t}`).attr('x1','0').attr('y1','0').attr('x2','0').attr('y2','1');
    if (t === 'before') {
      gr.append('stop').attr('offset','0%').attr('stop-color','rgba(251,191,36,0.7)');
      gr.append('stop').attr('offset','100%').attr('stop-color','rgba(251,191,36,0.3)');
    } else {
      gr.append('stop').attr('offset','0%').attr('stop-color','rgba(52,211,153,0.8)');
      gr.append('stop').attr('offset','100%').attr('stop-color','rgba(16,185,129,0.3)');
    }
  });

  const g = svg.append('g');

  // Grid
  g.append('g')
    .call(d3.axisLeft(yS).ticks(4).tickSize(-iW).tickFormat(''))
    .attr('transform',`translate(${m.left},0)`)
    .call(gg => {
      gg.select('.domain').remove();
      gg.selectAll('line').attr('stroke','rgba(139,92,246,0.07)').attr('stroke-dasharray','3,5');
    });

  // Before + after bars grouped
  const bw = xS.bandwidth() / 2 - 2;

  cats.forEach((cat, i) => {
    const bx = xS(cat);

    // Before bar
    const hBefore = Math.max(2, iH - yS(before[i]) + m.top);
    g.append('rect')
      .attr('x', bx).attr('y', H - m.bottom - hBefore + 0)
      .attr('width', bw).attr('height', 0)
      .attr('fill', 'url(#ccg-before)').attr('rx',3)
      .transition().duration(500).delay(i * 80)
      .attr('height', hBefore).attr('y', H - m.bottom - hBefore);

    // After bar
    const hAfter = Math.max(2, iH - yS(after[i]) + m.top);
    g.append('rect')
      .attr('x', bx + bw + 4).attr('y', H - m.bottom)
      .attr('width', bw).attr('height', 0)
      .attr('fill', 'url(#ccg-after)').attr('rx',3)
      .attr('filter','drop-shadow(0 0 5px rgba(52,211,153,0.5))')
      .transition().duration(500).delay(i * 80 + 150)
      .attr('height', hAfter).attr('y', H - m.bottom - hAfter);

    // Category label
    g.append('text')
      .attr('x', bx + xS.bandwidth()/2).attr('y', H - m.bottom + 14)
      .attr('text-anchor','middle')
      .attr('fill','rgba(140,130,185,0.55)')
      .attr('font-family','JetBrains Mono').attr('font-size','10px')
      .text(cat);
  });

  // Y axis
  g.append('g').attr('transform',`translate(${m.left},0)`)
    .call(d3.axisLeft(yS).ticks(4).tickFormat(d => d >= 1000 ? `${Math.round(d/1000)}K` : d))
    .call(gg => {
      gg.select('.domain').attr('stroke','rgba(139,92,246,0.08)');
      gg.selectAll('text').attr('fill','rgba(140,130,185,0.45)').attr('font-family','JetBrains Mono').attr('font-size','9px');
      gg.selectAll('line').attr('stroke','rgba(139,92,246,0.06)');
    });

  // Legend
  const legG = svg.append('g').attr('transform',`translate(${W - 110},${m.top})`);
  legG.append('rect').attr('x',0).attr('y',0).attr('width',10).attr('height',10).attr('rx',2).attr('fill','rgba(251,191,36,0.6)');
  legG.append('text').attr('x',14).attr('y',9).attr('fill','rgba(140,130,185,0.6)').attr('font-family','JetBrains Mono').attr('font-size','8.5px').text('Trước');
  legG.append('rect').attr('x',0).attr('y',14).attr('width',10).attr('height',10).attr('rx',2).attr('fill','rgba(52,211,153,0.7)');
  legG.append('text').attr('x',14).attr('y',23).attr('fill','rgba(52,211,153,0.7)').attr('font-family','JetBrains Mono').attr('font-size','8.5px').text('Sau');
}

// ═══════════════════════════════════════════════════════════════════
// 7. ANIMATED COUNTER
// ═══════════════════════════════════════════════════════════════════

function animateCountTo(elId, targetNum, suffix, duration, viFormat) {
  const el = document.getElementById(elId);
  if (!el) return;
  const startNum = parseFloat(el.textContent.replace(/[^\d.]/g, '')) || 0;
  const steps = 40;
  const stepTime = duration / steps;
  let s = 0;
  const interval = setInterval(() => {
    s++;
    const current = startNum + (targetNum - startNum) * (s / steps);
    el.textContent = (viFormat ? Math.round(current).toLocaleString('vi-VN') : Math.round(current)) + suffix;
    if (s >= steps) {
      clearInterval(interval);
      el.textContent = (viFormat ? Math.round(targetNum).toLocaleString('vi-VN') : Math.round(targetNum)) + suffix;
    }
  }, stepTime);
}

// ═══════════════════════════════════════════════════════════════════
// 8. TERMINAL ENGINE
// ═══════════════════════════════════════════════════════════════════

function tLog(msg, cls = 'tl-log') {
  const out = document.getElementById('term-output');
  if (!out) return;
  const ts   = new Date().toLocaleTimeString('vi-VN', { hour12:false });
  const span = document.createElement('span');
  span.className = `tl ${cls}`;
  span.textContent = `[${ts}] ${msg}`;
  out.appendChild(span);
  while (out.children.length > 400) out.removeChild(out.firstChild);
  const body = document.getElementById('term-body');
  if (body) body.scrollTop = body.scrollHeight;
}

const AUTO_LOGS = [
  () => [`[TICK] Tick #${S.tick} | NS=${S.ns}% | V=${fmtVND(S.baseV)} | m'=${S.mprimeOld}%`, 'tl-muted'],
  () => [`[DATA] Năng suất xã hội: ${S.ns}% → Giá hàng tiêu dùng: −${S.priceDrop}%`, 'tl-data'],
  () => [`[CALC] V mới = ${fmtVND(S.vNew)} VND | m mới = ${fmtVND(S.mNew)} VND`, 'tl-info'],
  () => [`[MARX] Thặng dư tương đối: giảm giá trị SLĐ → tăng m mà không kéo dài ngày lao động`, 'tl-sys'],
  () => S.generation > 0
        ? [`[GEN] Thế hệ nâng cấp #${S.generation}: m' = ${S.mprimeNew}% (ban đầu: ${S.mprimeOld}%)`, 'tl-succ']
        : [`[SYS] Nhấn nút NÂNG CẤP để kích hoạt hiệu ứng dây chuyền.`, 'tl-info'],
];

let autoIdx = 0;
function autoLog() {
  const [msg, cls] = AUTO_LOGS[autoIdx % AUTO_LOGS.length]();
  tLog(msg, cls);
  autoIdx++;
}

const T_CMDS = {
  help: () => {
    ['=== MATRIX_TERMINAL COMMANDS ===',
     '  run     — Kích hoạt nâng cấp',
     '  status  — Trạng thái kinh tế hiện tại',
     '  v       — Phân tích giá trị sức lao động V',
     '  m       — Phân tích thặng dư m',
     '  matrix  — Hiển thị ma trận giá cả',
     '  formula — Giải thích thặng dư tương đối',
     '  clear   — Xóa terminal',
    ].forEach(l => tLog(l, 'tl-muted'));
  },
  run: () => { window.triggerUpgrade(); },
  status: () => {
    tLog('=== TRẠNG THÁI KINH TẾ ===', 'tl-sys');
    tLog(`Năng suất: ${S.ns}% | Giảm giá HH: ${S.priceDrop}%`, 'tl-data');
    tLog(`V cơ sở: ${fmtVND(S.baseV)} | V mới: ${fmtVND(S.vNew)} (−${S.priceDrop}%)`, 'tl-info');
    tLog(`m': ${S.mprimeOld}% → ${S.mprimeNew}% (+${S.mprimeNew - S.mprimeOld}%)`, 'tl-succ');
  },
  v: () => {
    tLog('GIÁ TRỊ SỨC LAO ĐỘNG (V):', 'tl-sys');
    COMMODITIES.forEach(c => {
      const after = Math.round(c.basePrice * (1 - S.priceDrop/100));
      tLog(`  ${c.emoji} ${c.name}: ${c.basePrice}₫ → ${after}₫ (−${S.priceDrop}%)`, 'tl-data');
    });
    tLog(`  Tổng V: ${fmtVND(S.baseV)} → ${fmtVND(S.vNew)} VND`, 'tl-info');
  },
  m: () => {
    tLog(`THẶNG DƯ GIÁ TRỊ (m):`, 'tl-sys');
    tLog(`  m cũ  = ${fmtVND(S.mOld)} VND | m' = ${S.mprimeOld}%`, 'tl-data');
    tLog(`  m mới = ${fmtVND(S.mNew)} VND | m' = ${S.mprimeNew}%`, 'tl-succ');
    tLog(`  Δm'   = +${S.mprimeNew - S.mprimeOld} điểm %`, 'tl-succ');
  },
  matrix: () => {
    tLog('MA TRẬN GIÁ CẢ (TRƯỚC → SAU):', 'tl-sys');
    COMMODITIES.forEach(c => {
      const after = Math.round(c.basePrice * (1 - S.priceDrop/100));
      tLog(`  ${c.emoji} ${c.name.padEnd(16)} ${c.basePrice}₫ → ${after}₫`, 'tl-data');
    });
  },
  formula: () => {
    tLog('THẶNG DƯ TƯƠNG ĐỐI (Das Kapital, Ch.12):', 'tl-sys');
    tLog('Tăng NS xã hội → Giảm giá HH tiêu dùng', 'tl-data');
    tLog('→ Giảm giá trị SLĐ (V) → Giảm thời gian LĐ cần thiết', 'tl-data');
    tLog('→ Tăng thời gian lao động thặng dư → Tăng m và m\'', 'tl-succ');
    tLog(`m'(mới) = m(mới) / V(mới) × 100 = ${S.mNew}/${S.vNew} × 100 = ${S.mprimeNew}%`, 'tl-succ');
  },
  clear: () => { document.getElementById('term-output').innerHTML = ''; },
};

function setupTerminal() {
  const input  = document.getElementById('term-input');
  const clrBtn = document.getElementById('term-clr');
  const bootSeq = [
    [100,  'MATRIX_TERMINAL v1.0 — Khởi động...', 'tl-sys'],
    [350,  'Tải mô hình thặng dư tương đối (Marx, Das Kapital Vol. I, Ch.12)...', 'tl-muted'],
    [700,  'OK — Ma trận giá cả đã tải | 6 nhóm hàng hóa thiết yếu', 'tl-log'],
    [1050, `OK — V cơ sở: ${fmtVND(S.baseV)} VND | m' = ${S.mprimeOld}%`, 'tl-data'],
    [1400, '[LOG] Giá cả nông sản giảm 15%... Chờ lệnh nâng cấp.', 'tl-warn'],
    [1800, '[INFO] Điều chỉnh thanh lương V về mức 3.500 VND...', 'tl-info'],
    [2200, 'Gõ "help" để xem danh sách lệnh. Nhấn nút NÂNG CẤP để bắt đầu.', 'tl-muted'],
  ];
  bootSeq.forEach(([delay, msg, cls]) => setTimeout(() => tLog(msg, cls), delay));

  const history = []; let hi = -1;
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const cmd = input.value.trim().toLowerCase();
      if (!cmd) return;
      tLog(`matrix@sim:~$ ${cmd}`, 'tl-cmd');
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
// 9. HELPERS
// ═══════════════════════════════════════════════════════════════════

function fmtVND(n) { return Math.round(n).toLocaleString('vi-VN'); }
function setTxt(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

function showToast(msg, type = 'cyan') {
  const layer  = document.getElementById('toast-layer');
  const colors = { cyan:'var(--cyan-400)', emerald:'var(--emerald-500)', amber:'var(--amber-400)', purple:'var(--purple-500)' };
  const toast  = document.createElement('div');
  toast.className = 'toast-item';
  toast.style.borderColor = colors[type] || colors.cyan;
  toast.style.boxShadow   = `0 10px 40px rgba(0,0,0,0.8), 0 0 24px ${colors[type] || colors.cyan}50`;
  toast.innerHTML = `<span style="color:${colors[type]};font-size:8px">●</span> ${msg}`;
  layer.appendChild(toast);
  setTimeout(() => toast.remove(), 3300);
}

// ═══════════════════════════════════════════════════════════════════
// 10. PARTICLES
// ═══════════════════════════════════════════════════════════════════

function initParticles() {
  const canvas = document.getElementById('particle-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
  resize(); window.addEventListener('resize', resize);
  const particles = Array.from({ length: 42 }, () => ({
    x:Math.random()*window.innerWidth, y:Math.random()*window.innerHeight,
    r:Math.random()*1.3+0.2, vx:(Math.random()-.5)*.22, vy:(Math.random()-.5)*.22,
    alpha:Math.random()*.28+.04,
    color:['6,182,212','139,92,246','251,191,36','16,185,129'][Math.floor(Math.random()*4)],
  }));
  (function anim() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    particles.forEach(p => {
      p.x+=p.vx; p.y+=p.vy;
      if(p.x<0)p.x=canvas.width;  if(p.x>canvas.width) p.x=0;
      if(p.y<0)p.y=canvas.height; if(p.y>canvas.height)p.y=0;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
      ctx.fillStyle=`rgba(${p.color},${p.alpha})`; ctx.fill();
    });
    requestAnimationFrame(anim);
  })();
}

// ═══════════════════════════════════════════════════════════════════
// 11. CLOCK + GAME LOOP
// ═══════════════════════════════════════════════════════════════════

function startClock() {
  const el = document.getElementById('hm-clock');
  const tick = () => { if (el) el.textContent = new Date().toLocaleTimeString('vi-VN', {hour12:false}); };
  tick(); setInterval(tick, 1000);
}

function gameLoop() {
  S.tick++;
  setTxt('tf-tick', S.tick);
  if (S.tick % 200 === 0) autoLog();
  requestAnimationFrame(gameLoop);
}

// ═══════════════════════════════════════════════════════════════════
// 12. RESIZE OBSERVER
// ═══════════════════════════════════════════════════════════════════

const ro = new ResizeObserver(() => setTimeout(() => drawCompareChart(), 100));

// ═══════════════════════════════════════════════════════════════════
// 13. INIT
// ═══════════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
  computeEconomics();
  updateSliderFills();
  buildPriceMatrix();
  initParticles();
  startClock();
  setupTerminal();

  // Init header card values
  setTxt('hv-ns',     `${S.ns}%`);
  setTxt('hv-v',      `${fmtVND(S.baseV)} VND`);
  setTxt('hv-vprime', `${fmtVND(Math.round(S.baseV*1.025))} VND`);
  setTxt('hv-mprime', `${S.mprimeOld}%`);
  setTxt('hv-m-val',  fmtVND(S.mOld));
  setTxt('hm-gen',    '0');
  setTxt('ts-ns',     `${S.ns}%`);
  setTxt('ts-v',      fmtVND(S.baseV));
  setTxt('ts-mprime', `${S.mprimeOld}%`);
  setTxt('eq-v-new',  fmtVND(S.vNew) + ' VND');
  setTxt('eq-m-new',  fmtVND(S.mNew) + ' VND');
  setTxt('eq-mprime-new', S.mprimeNew + '%');
  setTxt('eq-delta',  `+${S.mprimeNew - S.mprimeOld}%`);

  // Init step 1 metrics
  setTxt('fsm-1-before', fmtVND(COMMODITIES.reduce((a,c)=>a+c.basePrice, 0)));
  setTxt('fsm-2-before', fmtVND(S.baseV));
  setTxt('fsm-3-before', fmtVND(Math.round(S.baseV * 1.025)));
  setTxt('fsm-4-before', fmtVND(S.mOld));

  setTimeout(() => {
    drawCompareChart();
    showToast('⚡ MATRIX SIMULATOR — Nhấn NÂNG CẤP để kích hoạt dây chuyền!', 'cyan');
    const chartWrap = document.getElementById('cb-chart-wrap');
    if (chartWrap) ro.observe(chartWrap);
  }, 300);

  requestAnimationFrame(gameLoop);
});
