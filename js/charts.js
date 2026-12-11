/* ==========================================================================
   svg-assets.js — 零依賴內聯 SVG 冰島順時針環島互動地圖、迷你縮圖、
                   里程／步數／預算甜甜圈 SVG 圖表、以及無圖片優雅降級元件
   ========================================================================== */

(function () {
  'use strict';

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ===== 冰島地理輪廓與核心座標（viewBox: 0 0 680 460） =====
  const ICELAND_COAST_PATH =
    'M 152,356 L 140,342 L 154,328 L 182,324 L 194,306 L 184,284 L 190,262 ' +
    'L 164,254 L 128,252 L 104,242 L 106,226 L 138,220 L 176,222 L 192,202 ' +
    'L 160,188 L 116,172 L 96,144 L 108,116 L 138,94 L 174,84 L 204,104 ' +
    'L 216,136 L 234,158 L 266,144 L 296,118 L 332,102 L 368,108 L 382,134 ' +
    'L 402,108 L 434,94 L 474,90 L 516,80 L 558,92 L 584,116 L 574,142 ' +
    'L 604,162 L 614,192 L 602,226 L 584,256 L 560,286 L 538,314 L 494,332 ' +
    'L 442,352 L 392,374 L 342,398 L 304,386 L 262,368 L 216,356 L 176,358 Z';

  // 主要冰原輪廓（增加冰島空間辨識度）
  const ICELAND_GLACIERS = [
    // Vatnajökull（瓦特納冰原）
    { name: '瓦特納冰原', lx: 468, ly: 286, d: 'M 412,286 C 414,254 454,242 496,248 C 528,254 534,290 508,312 C 482,328 422,318 412,286 Z' },
    // Hofsjökull（霍夫斯冰原）
    { name: '', lx: 0, ly: 0, d: 'M 326,238 C 328,220 358,218 370,234 C 376,250 356,262 336,256 C 326,252 324,246 326,238 Z' },
    // Langjökull（朗格冰原）
    { name: '', lx: 0, ly: 0, d: 'M 244,244 C 254,226 286,222 296,238 C 294,258 272,272 252,268 C 242,264 238,254 244,244 Z' },
    // Mýrdalsjökull（米達爾斯冰原）
    { name: '', lx: 0, ly: 0, d: 'M 328,358 C 334,344 362,344 370,358 C 368,372 346,376 332,370 Z' }
  ];

  const REGION_META = {
    nw: { label: '西北部 D1–D4', color: '#0E667A' },
    ne: { label: '東北與東峽灣 D5–D6', color: '#2B6B57' },
    se: { label: '東南冰川 D7', color: '#357B96' },
    sg: { label: '南岸與高地 D8–D9', color: '#B86228' },
    rk: { label: '黃金圈與雷市 D10–D13', color: '#52667A' }
  };

  // D1–D13 在地圖上的精確節點與標籤偏移
  const MAP_NODES = [
    { idx: 0,  day: 'D1',  nightKey: 'D1',   x: 194, y: 268, dx: 12,  dy: -6,  anchor: 'start', spot: 'Borgarnes',     seg: 'nw' },
    { idx: 1,  day: 'D2',  nightKey: 'D2',   x: 124, y: 234, dx: -10, dy: -12, anchor: 'end',   spot: '教堂山',        seg: 'nw' },
    { idx: 2,  day: 'D3',  nightKey: 'D3',   x: 374, y: 152, dx: 0,   dy: -14, anchor: 'middle',spot: '亞庫來利',      seg: 'nw' },
    { idx: 3,  day: 'D4',  nightKey: 'D4',   x: 446, y: 154, dx: 12,  dy: -10, anchor: 'start', spot: '胡薩維克/米湖', seg: 'nw' },
    { idx: 4,  day: 'D5',  nightKey: 'D5',   x: 552, y: 204, dx: 12,  dy: -4,  anchor: 'start', spot: '東部秋林',      seg: 'ne' },
    { idx: 5,  day: 'D6',  nightKey: 'D6',   x: 536, y: 304, dx: 13,  dy: 4,   anchor: 'start', spot: '赫本',          seg: 'ne' },
    { idx: 6,  day: 'D7',  nightKey: 'D7',   x: 438, y: 338, dx: 8,   dy: 18,  anchor: 'start', spot: 'Skaftafell',    seg: 'se' },
    { idx: 7,  day: 'D8',  nightKey: 'D8D9', x: 282, y: 364, dx: -10, dy: 18,  anchor: 'end',   spot: 'Hvolsvöllur',   seg: 'sg' },
    { idx: 8,  day: 'D9',  nightKey: 'D8D9', x: 336, y: 312, dx: 10,  dy: -8,  anchor: 'start', spot: '彩色高地',      seg: 'sg' },
    { idx: 9,  day: 'D10', nightKey: 'D10',  x: 224, y: 298, dx: 12,  dy: -8,  anchor: 'start', spot: '黃金圈/西側',   seg: 'rk' },
    { idx: 10, day: 'D11', nightKey: 'D11',  x: 194, y: 320, dx: -12, dy: -8,  anchor: 'end',   spot: '雷克雅維克',    seg: 'rk' },
    { idx: 11, day: 'D12', nightKey: 'D12',  x: 152, y: 344, dx: -12, dy: -4,  anchor: 'end',   spot: 'KEF 機場',      seg: 'rk' },
    { idx: 12, day: 'D13', nightKey: null,   x: 116, y: 368, dx: -10, dy: 16,  anchor: 'end',   spot: '返程飛離',      seg: 'rk' }
  ];

  // 5 大分區順時針路徑段
  const ROUTE_SEGMENTS = [
    {
      id: 'nw', color: '#0E667A', days: [0, 1, 2, 3],
      d: 'M 152,344 Q 178,314 194,268 Q 160,248 124,234 Q 214,196 312,168 Q 348,158 374,152 Q 412,118 424,122 Q 440,132 446,154'
    },
    {
      id: 'ne', color: '#2B6B57', days: [4, 5],
      d: 'M 446,154 Q 508,162 552,204 Q 584,200 582,216 Q 570,264 536,304'
    },
    {
      id: 'se', color: '#357B96', days: [6],
      d: 'M 536,304 Q 486,326 438,338'
    },
    {
      id: 'sg', color: '#B86228', days: [7, 8],
      d: 'M 438,338 Q 368,388 338,390 Q 306,380 282,364'
    },
    {
      id: 'sg-spur', color: '#B86228', days: [8], dashed: true,
      d: 'M 282,364 Q 306,334 336,312'
    },
    {
      id: 'rk', color: '#52667A', days: [9, 10, 11, 12],
      d: 'M 282,364 Q 284,314 274,296 Q 246,294 224,298 Q 208,310 194,320 Q 172,334 152,344 L 116,368'
    }
  ];

  // ===== 1. 互動式冰島順時針環島地圖 =====
  function renderIcelandMapSVG(containerEl, selectedDayIdx, callbacks) {
    if (!containerEl) return;
    const days = (typeof DAYS_DATA !== 'undefined' && Array.isArray(DAYS_DATA)) ? DAYS_DATA : [];
    const safeIdx = Math.max(0, Math.min(MAP_NODES.length - 1, Number(selectedDayIdx) || 0));
    const activeNode = MAP_NODES[safeIdx];
    const d = days[safeIdx] || {
      day: activeNode.day, date: '', title: activeNode.spot, km: 0, driveTime: '', steps: 0,
      stepsNote: '', dinnerRule: '', timeline: []
    };

    const cb = callbacks || {};
    const curStay = (activeNode.nightKey && typeof cb.getSelectedLodging === 'function')
      ? cb.getSelectedLodging(activeNode.nightKey)
      : null;

    const segHtml = ROUTE_SEGMENTS.map(seg => {
      const isActive = seg.days.includes(safeIdx);
      const sw = isActive ? 5 : 3;
      const op = isActive ? 1 : 0.58;
      const dash = seg.dashed ? ' stroke-dasharray="6 5"' : '';
      return `<path d="${seg.d}" fill="none" stroke="${seg.color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"${dash} />`;
    }).join('');

    const glacierHtml = ICELAND_GLACIERS.map(g => {
      const label = g.name
        ? `<text x="${g.lx}" y="${g.ly}" text-anchor="middle" font-size="10" font-weight="700" fill="var(--svg-label)" opacity="0.65">${escHtml(g.name)}</text>`
        : '';
      return `<path d="${g.d}" fill="var(--svg-glacier)" stroke="var(--svg-glacier-stroke)" stroke-width="1.2" />${label}`;
    }).join('');

    // 順時針方向標記（北岸往東、南岸往西）
    const dirArrows = `
      <g opacity="0.72" fill="var(--cyan)">
        <text x="275" y="136" font-size="11" font-weight="800" fill="#0E667A">順時針 ➔</text>
        <text x="588" y="272" font-size="11" font-weight="800" fill="#2B6B57">⬇</text>
        <text x="366" y="410" font-size="11" font-weight="800" fill="#B86228">⬅ 南岸零折返</text>
      </g>
    `;

    const nodesHtml = MAP_NODES.map(n => {
      const isActive = n.idx === safeIdx;
      const color = REGION_META[n.seg].color;
      const r = isActive ? 9 : 6.5;
      const pulse = isActive
        ? `<circle class="map-node-pulse" cx="${n.x}" cy="${n.y}" r="11" fill="none" stroke="${color}" stroke-width="2.5" />`
        : '';
      const labelWeight = isActive ? '800' : '700';
      const labelSize = isActive ? '12.5' : '10.5';
      const labelFill = isActive ? color : 'var(--svg-label)';
      return `
        <g class="map-node" data-map-day="${n.idx}" role="button" tabindex="0" aria-label="${escHtml(n.day + ' ' + n.spot)}">
          ${pulse}
          <circle class="map-node-dot" cx="${n.x}" cy="${n.y}" r="${r}" fill="${isActive ? color : 'var(--bg-card-solid)'}" stroke="${color}" stroke-width="${isActive ? 3 : 2.2}" />
          <text x="${n.x + n.dx}" y="${n.y + n.dy}" text-anchor="${n.anchor}" font-size="${labelSize}" font-weight="${labelWeight}" fill="${labelFill}">${escHtml(n.day)} ${escHtml(n.spot)}</text>
        </g>
      `;
    }).join('');

    const legendHtml = Object.keys(REGION_META).map(k => {
      const m = REGION_META[k];
      return `<span class="pill pill-slate" style="border-color:${m.color}66"><span style="width:8px;height:8px;border-radius:50%;background:${m.color};display:inline-block"></span>${escHtml(m.label)}</span>`;
    }).join('');

    const quickDayPills = MAP_NODES.map(n => {
      const activeCls = n.idx === safeIdx ? 'active' : '';
      return `<button type="button" class="pill-btn ${activeCls}" data-map-day="${n.idx}">${escHtml(n.day)}</button>`;
    }).join('');

    const topStops = (d.timeline || []).slice(0, 3).map(st => {
      const tm = st.time ? `<strong class="text-cyan" style="font-family:var(--font-mono);margin-right:6px">${escHtml(st.time)}</strong>` : '';
      return `<li style="font-size:var(--fs-xs);color:var(--text-body);line-height:1.5">${tm}${escHtml(st.text || '')}</li>`;
    }).join('');

    const regColor = REGION_META[activeNode.seg].color;
    const regLabel = REGION_META[activeNode.seg].label;

    containerEl.innerHTML = `
      <div class="map-layout">
        <div class="map-svg-wrap">
          <svg viewBox="0 0 680 440" role="img" aria-label="2027 冰島 13 天順時針環島互動路線圖">
            <defs>
              <filter id="islandShadow" x="-5%" y="-5%" width="110%" height="110%">
                <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#0F172A" flood-opacity="0.12" />
              </filter>
            </defs>
            <rect x="0" y="0" width="680" height="440" rx="10" fill="var(--svg-ocean)" />
            <g opacity="0.65">
              <text x="16" y="26" font-size="11" font-weight="800" fill="var(--svg-label)">ICELAND RING ROAD · 點擊節點檢視當日行程與住宿</text>
              <text x="664" y="26" text-anchor="end" font-size="10.5" font-weight="700" fill="var(--text-muted)">N ↑</text>
            </g>
            <path d="${ICELAND_COAST_PATH}" fill="var(--svg-land)" stroke="var(--svg-land-stroke)" stroke-width="1.6" stroke-linejoin="round" filter="url(#islandShadow)" />
            ${glacierHtml}
            ${segHtml}
            ${dirArrows}
            ${nodesHtml}
          </svg>
          <div class="flex-wrap gap-2" style="padding-top:4px">${legendHtml}</div>
          <div class="flex-wrap gap-2" aria-label="地圖天數快選">${quickDayPills}</div>
        </div>

        <aside class="map-side-card" aria-live="polite">
          <div class="stack-sm">
            <div class="flex-between">
              <div class="flex-row gap-2">
                <span class="pill" style="background:${regColor}26;color:${regColor};border-color:${regColor}66">${escHtml(d.day)}</span>
                <span class="text-xs muted">${escHtml(d.date)}</span>
              </div>
              <span class="pill pill-slate">${escHtml(regLabel)}</span>
            </div>

            <h3 style="font-size:var(--fs-lg);font-weight:800;color:var(--text-strong);line-height:1.35">${escHtml(d.title)}</h3>

            <div class="grid-2" style="gap:10px">
              <div class="metric-card" style="padding:10px 12px">
                <span class="metric-label">🚗 當日里程／車程</span>
                <span class="metric-val" style="font-size:var(--fs-lg);color:var(--cyan)">${Number(d.km || 0).toLocaleString()} km</span>
                <span class="text-xs muted">${escHtml(d.driveTime || '—')}</span>
              </div>
              <div class="metric-card" style="padding:10px 12px">
                <span class="metric-label">👟 預估步數</span>
                <span class="metric-val" style="font-size:var(--fs-lg);color:${d.stepsAlert ? 'var(--amber)' : 'var(--emerald)'}">${Number(d.steps || 0).toLocaleString()} 步</span>
                <span class="text-xs muted">${escHtml(d.stepsNote || '')}</span>
              </div>
            </div>

            ${curStay ? `
              <div class="card-sub" style="padding:10px 12px">
                <div class="text-xs muted">🏡 目前表決當晚住宿</div>
                <div class="text-strong" style="font-size:var(--fs-sm);margin-top:2px">${escHtml(curStay.cleanName || curStay.name)}</div>
                <div class="text-xs text-emerald" style="margin-top:2px">${escHtml(d.dinnerRule || '')}</div>
              </div>
            ` : `
              <div class="card-sub" style="padding:10px 12px">
                <div class="text-xs muted">✈️ 返程收尾日</div>
                <div class="text-strong" style="font-size:var(--fs-sm);margin-top:2px">清晨早餐 → 步行 3–4 分進 KEF 航廈</div>
              </div>
            `}

            ${topStops ? `
              <div class="stack-sm" style="gap:6px">
                <div class="text-xs text-strong">✨ 當日重點節點</div>
                <ul style="margin:0;padding-left:16px;display:flex;flex-direction:column;gap:4px">${topStops}</ul>
              </div>
            ` : ''}
          </div>

          <div class="stack-sm">
            <div class="flex-between gap-2">
              <button type="button" class="btn btn-ghost btn-sm" data-map-step="-1" ${safeIdx === 0 ? 'disabled' : ''}>← 上一天</button>
              <button type="button" class="btn btn-ghost btn-sm" data-map-step="1" ${safeIdx === MAP_NODES.length - 1 ? 'disabled' : ''}>下一天 →</button>
            </div>
            <button type="button" class="btn btn-primary" data-map-jump="${safeIdx}" style="width:100%">
              📅 跳至 ${escHtml(d.day)} 詳細時間軸 →
            </button>
          </div>
        </aside>
      </div>
    `;

    // 綁定互動事件（支援滑鼠與鍵盤無障礙）
    containerEl.querySelectorAll('[data-map-day]').forEach(el => {
      const idx = parseInt(el.getAttribute('data-map-day'), 10);
      const trigger = () => {
        if (typeof cb.onSelectDay === 'function') {
          cb.onSelectDay(idx);
        } else {
          renderIcelandMapSVG(containerEl, idx, cb);
        }
      };
      el.addEventListener('click', trigger);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          trigger();
        }
      });
    });

    containerEl.querySelectorAll('[data-map-step]').forEach(btn => {
      btn.addEventListener('click', () => {
        const delta = parseInt(btn.getAttribute('data-map-step'), 10);
        const nextIdx = Math.max(0, Math.min(MAP_NODES.length - 1, safeIdx + delta));
        if (typeof cb.onSelectDay === 'function') {
          cb.onSelectDay(nextIdx);
        } else {
          renderIcelandMapSVG(containerEl, nextIdx, cb);
        }
      });
    });

    const jumpBtn = containerEl.querySelector('[data-map-jump]');
    if (jumpBtn) {
      jumpBtn.addEventListener('click', () => {
        if (typeof cb.onJumpToDay === 'function') cb.onJumpToDay(safeIdx);
      });
    }
  }

  // ===== 2. 第 3 頁單日標題旁迷你冰島亮點縮圖 =====
  function renderMiniIcelandSVG(dayKey) {
    const node = MAP_NODES.find(n => n.day === dayKey) || MAP_NODES[0];
    const color = REGION_META[node.seg].color;
    const segPaths = ROUTE_SEGMENTS.map(seg => {
      const active = seg.days.includes(node.idx);
      return `<path d="${seg.d}" fill="none" stroke="${active ? seg.color : 'var(--svg-land-stroke)'}" stroke-width="${active ? 7 : 3}" stroke-linecap="round" opacity="${active ? 1 : 0.45}"${seg.dashed ? ' stroke-dasharray="10 8"' : ''} />`;
    }).join('');

    return `
      <svg class="mini-map-svg" viewBox="80 70 550 350" role="img" aria-label="${escHtml(node.day + ' 位於 ' + node.spot)}">
        <path d="${ICELAND_COAST_PATH}" fill="var(--svg-land)" stroke="var(--svg-land-stroke)" stroke-width="4" />
        ${segPaths}
        <circle cx="${node.x}" cy="${node.y}" r="22" fill="${color}" opacity="0.28" />
        <circle cx="${node.x}" cy="${node.y}" r="12" fill="${color}" stroke="#FFFFFF" stroke-width="4" />
        <text x="615" y="405" text-anchor="end" font-size="38" font-weight="800" fill="${color}">${escHtml(node.day)}</text>
      </svg>
    `;
  }

  // ===== 3. 每日自駕里程 SVG 長條圖（300 km 紅線） =====
  function renderKmChartSVG(containerEl, daysData) {
    if (!containerEl || !Array.isArray(daysData) || !daysData.length) return;
    const W = 600, H = 264;
    const padL = 42, padR = 16, padT = 26, padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxVal = 420;
    const stepX = plotW / daysData.length;
    const barW = Math.min(28, stepX * 0.62);
    const yOf = v => padT + plotH - (Math.min(v, maxVal) / maxVal) * plotH;

    const gridLines = [0, 100, 200, 300, 400].map(v => {
      const y = yOf(v).toFixed(1);
      return `
        <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--svg-axis)" stroke-width="1" />
        <text x="${padL - 7}" y="${Number(y) + 4}" text-anchor="end" font-size="10.5" fill="var(--text-muted)">${v}</text>
      `;
    }).join('');

    const y300 = yOf(300).toFixed(1);
    const bars = daysData.map((d, i) => {
      const km = Number(d.km || 0);
      const cx = padL + stepX * i + stepX / 2;
      const x = cx - barW / 2;
      const y = yOf(km);
      const bh = Math.max(km > 0 ? 4 : 2, padT + plotH - y);
      const fill = km > 300 ? '#B86228' : (km === 0 ? '#707D8B' : '#0E667A');
      const valLabel = km > 0 ? String(km) : (d.day === 'D9' ? '團車' : '步行');
      return `
        <g class="km-bar-g" data-idx="${i}" tabindex="0" style="cursor:pointer">
          <rect x="${(cx - stepX / 2).toFixed(1)}" y="${padT}" width="${stepX.toFixed(1)}" height="${plotH + padB}" fill="transparent" />
          <rect class="bar-rect" x="${x.toFixed(1)}" y="${(padT + plotH - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="${fill}" opacity="0.92" />
          <text x="${cx.toFixed(1)}" y="${(padT + plotH - bh - 5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="${km > 300 ? 'var(--amber)' : 'var(--svg-label)'}">${valLabel}</text>
          <text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-label)">${escHtml(d.day)}</text>
        </g>
      `;
    }).join('');

    containerEl.innerHTML = `
      <div class="chart-readout">
        <span class="km-hover-info">游標移至各日長條查看里程與車程細節</span>
        <span class="pill pill-rose" style="font-size:11px;padding:2px 8px">紅線 300 km</span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="每日自駕里程長條圖">
        ${gridLines}
        <line x1="${padL}" y1="${y300}" x2="${W - padR}" y2="${y300}" stroke="#A4383F" stroke-width="2" stroke-dasharray="6 4" />
        <rect x="${W - padR - 86}" y="${Number(y300) - 19}" width="84" height="16" rx="4" fill="#A4383F" opacity="0.9" />
        <text x="${W - padR - 44}" y="${Number(y300) - 8}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FFFFFF">300 km 紅線</text>
        ${bars}
      </svg>
    `;

    const infoEl = containerEl.querySelector('.km-hover-info');
    containerEl.querySelectorAll('.km-bar-g').forEach(g => {
      const idx = parseInt(g.getAttribute('data-idx'), 10);
      const d = daysData[idx];
      const show = () => {
        const warn = d.kmWarning ? `｜⚠️ ${d.kmWarning}` : '';
        infoEl.innerHTML = `<strong class="text-strong">${escHtml(d.day)} ${escHtml(d.date)}</strong>：<span class="${d.km > 300 ? 'text-amber' : 'text-cyan'}" style="font-weight:800">${d.km} km</span>（${escHtml(d.driveTime)}）${escHtml(warn)}`;
        g.querySelector('.bar-rect').setAttribute('opacity', '1');
      };
      const hide = () => {
        g.querySelector('.bar-rect').setAttribute('opacity', '0.92');
      };
      g.addEventListener('mouseenter', show);
      g.addEventListener('focus', show);
      g.addEventListener('mouseleave', hide);
      g.addEventListener('blur', hide);
    });
  }

  // ===== 4. 每日預估步數 SVG 長條圖（12,000 警戒 / 15,000 上限） =====
  function renderStepsChartSVG(containerEl, daysData) {
    if (!containerEl || !Array.isArray(daysData) || !daysData.length) return;
    const W = 600, H = 264;
    const padL = 46, padR = 16, padT = 26, padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxVal = 16500;
    const stepX = plotW / daysData.length;
    const barW = Math.min(28, stepX * 0.62);
    const yOf = v => padT + plotH - (Math.min(v, maxVal) / maxVal) * plotH;

    const gridLines = [0, 5000, 10000, 15000].map(v => {
      const y = yOf(v).toFixed(1);
      const lbl = v === 0 ? '0' : `${v / 1000}k`;
      return `
        <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--svg-axis)" stroke-width="1" />
        <text x="${padL - 7}" y="${Number(y) + 4}" text-anchor="end" font-size="10.5" fill="var(--text-muted)">${lbl}</text>
      `;
    }).join('');

    const y12k = yOf(12000).toFixed(1);
    const y15k = yOf(15000).toFixed(1);

    const bars = daysData.map((d, i) => {
      const steps = Number(d.steps || 0);
      const cx = padL + stepX * i + stepX / 2;
      const x = cx - barW / 2;
      const y = yOf(steps);
      const bh = Math.max(4, padT + plotH - y);
      const isAlert = steps >= 12000;
      const fill = isAlert ? '#B86228' : '#2B6B57';
      const valLbl = steps >= 1000 ? `${(steps / 1000).toFixed(steps % 1000 === 0 ? 0 : 1)}k` : String(steps);
      return `
        <g class="steps-bar-g" data-idx="${i}" tabindex="0" style="cursor:pointer">
          <rect x="${(cx - stepX / 2).toFixed(1)}" y="${padT}" width="${stepX.toFixed(1)}" height="${plotH + padB}" fill="transparent" />
          <rect class="bar-rect" x="${x.toFixed(1)}" y="${(padT + plotH - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="${fill}" opacity="0.92" />
          <text x="${cx.toFixed(1)}" y="${(padT + plotH - bh - 5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="${isAlert ? 'var(--amber)' : 'var(--svg-label)'}">${valLbl}</text>
          <text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-label)">${escHtml(d.day)}</text>
        </g>
      `;
    }).join('');

    containerEl.innerHTML = `
      <div class="chart-readout">
        <span class="steps-hover-info">游標移至各日長條查看步數強度（D7→D8→D9 完全錯開）</span>
        <span class="pill pill-emerald" style="font-size:11px;padding:2px 8px">零連續超標</span>
      </div>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="每日預估步數長條圖">
        ${gridLines}
        <line x1="${padL}" y1="${y12k}" x2="${W - padR}" y2="${y12k}" stroke="#B86228" stroke-width="1.8" stroke-dasharray="5 4" />
        <text x="${W - padR - 4}" y="${Number(y12k) - 4}" text-anchor="end" font-size="9.5" font-weight="800" fill="#B86228">12,000 警戒</text>
        <line x1="${padL}" y1="${y15k}" x2="${W - padR}" y2="${y15k}" stroke="#A4383F" stroke-width="1.8" stroke-dasharray="3 3" />
        <text x="${W - padR - 4}" y="${Number(y15k) - 4}" text-anchor="end" font-size="9.5" font-weight="800" fill="#A4383F">15,000 上限</text>
        ${bars}
      </svg>
    `;

    const infoEl = containerEl.querySelector('.steps-hover-info');
    containerEl.querySelectorAll('.steps-bar-g').forEach(g => {
      const idx = parseInt(g.getAttribute('data-idx'), 10);
      const d = daysData[idx];
      const show = () => {
        infoEl.innerHTML = `<strong class="text-strong">${escHtml(d.day)} ${escHtml(d.date)}</strong>：<span class="${d.steps >= 12000 ? 'text-amber' : 'text-emerald'}" style="font-weight:800">${Number(d.steps).toLocaleString()} 步</span>（${escHtml(d.stepsNote || '')}）`;
        g.querySelector('.bar-rect').setAttribute('opacity', '1');
      };
      const hide = () => {
        g.querySelector('.bar-rect').setAttribute('opacity', '0.92');
      };
      g.addEventListener('mouseenter', show);
      g.addEventListener('focus', show);
      g.addEventListener('mouseleave', hide);
      g.addEventListener('blur', hide);
    });
  }

  // ===== 5. 單人旅費結構 SVG 甜甜圈圖＋互動圖例 =====
  function renderBudgetDonutSVG(containerEl, items, totalTwd) {
    if (!containerEl || !Array.isArray(items)) return;
    const sum = Number(totalTwd) || items.reduce((acc, it) => acc + (Number(it.twd) || 0), 0) || 1;
    const cx = 100, cy = 100, r = 72, strokeW = 28;
    const circ = 2 * Math.PI * r;

    let offset = 0;
    const slices = items.map((it, idx) => {
      const val = Math.max(0, Number(it.twd) || 0);
      const pct = (val / sum) * 100;
      const len = (val / sum) * circ;
      const dashArray = `${Math.max(0, len - 1.5).toFixed(2)} ${(circ - Math.max(0, len - 1.5)).toFixed(2)}`;
      const dashOffset = (-offset).toFixed(2);
      offset += len;
      const shortName = it.shortLabel || String(it.label || '').split('（')[0];
      return { idx, val, pct, dashArray, dashOffset, color: it.color || '#0E667A', shortName, fullLabel: it.label };
    });

    const circlesHtml = slices.map(s => {
      if (s.val <= 0) return '';
      return `<circle class="donut-seg" data-slice="${s.idx}" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${strokeW}" stroke-dasharray="${s.dashArray}" stroke-dashoffset="${s.dashOffset}" transform="rotate(-90 ${cx} ${cy})" style="cursor:pointer;transition:opacity 0.18s,stroke-width 0.18s" />`;
    }).join('');

    const legendHtml = slices.map(s => `
      <div class="donut-legend-item" data-slice="${s.idx}" tabindex="0">
        <div class="flex-row gap-2" style="min-width:0">
          <span class="donut-dot" style="background:${s.color}"></span>
          <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--text-body);font-weight:600">${escHtml(s.shortName)}</span>
        </div>
        <span style="font-weight:800;color:var(--text-strong);white-space:nowrap">${s.pct.toFixed(1)}%</span>
      </div>
    `).join('');

    containerEl.innerHTML = `
      <div class="donut-layout">
        <svg viewBox="0 0 200 200" style="width:196px;height:196px;max-width:100%" role="img" aria-label="單人旅費結構占比圓餅圖">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--bg-elevated)" stroke-width="${strokeW}" />
          ${circlesHtml}
          <circle cx="${cx}" cy="${cy}" r="${r - strokeW / 2 - 1}" fill="var(--svg-donut-ring)" opacity="0.92" />
          <text class="donut-center-label" x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--text-muted)">每人總預算</text>
          <text class="donut-center-val" x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="16" font-weight="800" fill="var(--cyan)">NT$${Math.round(sum).toLocaleString()}</text>
          <text class="donut-center-pct" x="${cx}" y="${cy + 31}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text-muted)">100%</text>
        </svg>
        <div class="donut-legend">${legendHtml}</div>
      </div>
    `;

    const cLabel = containerEl.querySelector('.donut-center-label');
    const cVal = containerEl.querySelector('.donut-center-val');
    const cPct = containerEl.querySelector('.donut-center-pct');
    const segEls = containerEl.querySelectorAll('.donut-seg');
    const legEls = containerEl.querySelectorAll('.donut-legend-item');

    function highlightSlice(idx) {
      const s = slices[idx];
      if (!s) return;
      cLabel.textContent = s.shortName;
      cVal.textContent = `NT$${Math.round(s.val).toLocaleString()}`;
      cPct.textContent = `${s.pct.toFixed(1)}%`;
      segEls.forEach(el => {
        const match = parseInt(el.getAttribute('data-slice'), 10) === idx;
        el.style.opacity = match ? '1' : '0.32';
        el.setAttribute('stroke-width', match ? String(strokeW + 4) : String(strokeW));
      });
      legEls.forEach(el => {
        el.classList.toggle('active', parseInt(el.getAttribute('data-slice'), 10) === idx);
      });
    }

    function resetSlice() {
      cLabel.textContent = '每人總預算';
      cVal.textContent = `NT$${Math.round(sum).toLocaleString()}`;
      cPct.textContent = '100%';
      segEls.forEach(el => {
        el.style.opacity = '1';
        el.setAttribute('stroke-width', String(strokeW));
      });
      legEls.forEach(el => el.classList.remove('active'));
    }

    containerEl.querySelectorAll('[data-slice]').forEach(el => {
      const idx = parseInt(el.getAttribute('data-slice'), 10);
      el.addEventListener('mouseenter', () => highlightSlice(idx));
      el.addEventListener('focus', () => highlightSlice(idx));
      el.addEventListener('mouseleave', resetSlice);
      el.addEventListener('blur', resetSlice);
    });
  }

  // ===== 6. 無圖片或離線降級之優雅視覺卡片 =====
  function renderFallbackThumbHTML(preview) {
    const p = preview || {};
    const pal = Array.isArray(p.palette) && p.palette.length >= 2 ? p.palette : ['#0E7490', '#0F172A'];
    const emoji = p.emoji || '🇮🇸';
    const title = p.title || '冰島實景預覽';
    const caption = p.caption || '';
    return `
      <div class="thumb-fallback" style="background:linear-gradient(135deg, ${escHtml(pal[0])} 0%, ${escHtml(pal[1])} 100%)">
        <div class="thumb-fallback-emoji" aria-hidden="true">${escHtml(emoji)}</div>
        <div class="thumb-fallback-title">${escHtml(title)}</div>
        ${caption ? `<div class="thumb-fallback-caption">${escHtml(caption)}</div>` : ''}
      </div>
    `;
  }

  // 掛載到全域 window 供 app.js 呼叫
  window.renderIcelandMapSVG = renderIcelandMapSVG;
  window.renderMiniIcelandSVG = renderMiniIcelandSVG;
  window.renderKmChartSVG = renderKmChartSVG;
  window.renderStepsChartSVG = renderStepsChartSVG;
  window.renderBudgetDonutSVG = renderBudgetDonutSVG;
  window.renderFallbackThumbHTML = renderFallbackThumbHTML;
})();
