

    // ==================== 0. 基礎工具函式（零外部依賴） ====================
    const STORAGE_KEY = 'iceland_2027_plan_v4';

    function escapeHtml(str) {
      if (str === null || str === undefined) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function escapeAttr(str) {
      return escapeHtml(str);
    }

    function ensureIceland(placeQuery) {
      if (!placeQuery) return '';
      const trimmed = String(placeQuery).trim();
      return /iceland/i.test(trimmed) ? trimmed : `${trimmed}, Iceland`;
    }

    function buildDirUrl(origin, dest, waypoints = [], options = {}) {
      const mode = options.travelMode || 'driving';
      const avoid = options.avoid ? `&avoid=${encodeURIComponent(options.avoid)}` : '';
      const cleanWps = (waypoints || []).filter(Boolean);
      const wpParam = cleanWps.length
        ? `&waypoints=${cleanWps.map(w => encodeURIComponent(ensureIceland(w))).join('%7C')}`
        : '';
      return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(ensureIceland(origin))}&destination=${encodeURIComponent(ensureIceland(dest))}${wpParam}&travelmode=${encodeURIComponent(mode)}${avoid}`;
    }

    function buildPlaceUrl(placeQuery) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ensureIceland(placeQuery))}`;
    }

    function buildSplitDirButtons(origin, dest, waypoints = [], options = {}) {
      const cleanWps = (waypoints || []).filter(Boolean);
      if (cleanWps.length <= 3) return '';
      const mid = Math.ceil(cleanWps.length / 2);
      const splitPoint = cleanWps[mid - 1];
      const part1Url = buildDirUrl(origin, splitPoint, cleanWps.slice(0, mid - 1), options);
      const part2Url = buildDirUrl(splitPoint, dest, cleanWps.slice(mid), options);
      return `
        <a href="${escapeAttr(part1Url)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm" title="手機網頁版限 3 個中途點，可使用分段導航">📱 前半段 ↗</a>
        <a href="${escapeAttr(part2Url)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm" title="手機網頁版限 3 個中途點，可使用分段導航">📱 後半段 ↗</a>
      `;
    }

    function placeLinkPill(query, label = '📍 Maps') {
      if (!query) return '';
      return `<a href="${escapeAttr(buildPlaceUrl(query))}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()" class="map-pill">${escapeHtml(label)}</a>`;
    }

    function handleCardKeydown(event, fn) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        fn();
      }
    }

    function formatCleanLodgingName(opt) {
      if (!opt) return '';
      if (opt.cleanName) return opt.cleanName;
      return String(opt.name || '')
        .replace(/^★\s*/, '')
        .replace(/（[^）]*(首選|鎖定|備案|新推)[^）]*）/g, '')
        .replace(/・首選/g, '')
        .trim();
    }

    function getNightKeyForDay(dayKey) {
      if (dayKey === 'D13') return null;
      if (dayKey === 'D8' || dayKey === 'D9') return 'D8D9';
      return dayKey;
    }

    function getPrevNightKeyForDay(dayKey) {
      const idx = DAYS_DATA.findIndex(d => d.day === dayKey);
      if (idx <= 0) return null;
      const prevDayKey = DAYS_DATA[idx - 1].day;
      return getNightKeyForDay(prevDayKey);
    }

    function getLodgingGroup(nightKey) {
      return LODGING_DATA.find(n => n.key === nightKey) || null;
    }

    function getSelectedLodging(nightKey) {
      const night = getLodgingGroup(nightKey);
      if (!night) return null;
      const idx = Math.min(Math.max(appState.selectedLodging[nightKey] || 0, 0), night.options.length - 1);
      const opt = night.options[idx];
      return {
        ...opt,
        index: idx,
        nightKey: night.key,
        nights: night.nights,
        isSelfCook: opt.isSelfCookOverride !== null && opt.isSelfCookOverride !== undefined ? opt.isSelfCookOverride : night.isSelfCook,
        cleanName: formatCleanLodgingName(opt)
      };
    }

    const TOTAL_KM = DAYS_DATA.reduce((sum, d) => sum + (d.km || 0), 0);

    // ==================== 1. 全站狀態管理與雙層持久化（URL Hash + localStorage） ====================
    function createDefaultState() {
      const selectedLodging = {};
      const lodgingStatus = {};
      const lodgingNotes = {};
      LODGING_DATA.forEach(n => {
        selectedLodging[n.key] = 0;
        lodgingStatus[n.key] = (n.locked || (n.options[0] && n.options[0].bookedInfo)) ? 'booked' : 'pending';
        lodgingNotes[n.key] = '';
      });
      return {
        currentSlide: 1,
        activeDayIndex: 0,
        mapSelectedDayIdx: 0,
        expandAllDays: false,
        openDrawers: new Set(),
        expandedLockedNights: new Set(),
        selectedLodging,
        lodgingStatus,
        lodgingNotes,
        lodgingFilter: 'all',
        boatMode: 'primary',
        selectedCore: new Set(CORE_ACTIVITIES.map(a => a.id)),
        selectedSprings: new Set(),
        selectedMuseums: new Set(),
        replacePerlanWithVolcano: true,
        foodDay: 'all',
        foodCat: 'all',
        foodRegion: 'all',
        foodBookingOnly: false,
        pickedRestaurants: {},
        diningStyle: 'balanced',
        exchangeRate: 0.261,
        lightTheme: true,
        foodSearch: '',
        projectionMode: false,
        showNotes: false
      };
    }

    let appState = createDefaultState();

    function serializeState() {
      return {
        v: 2,
        sl: appState.currentSlide,
        di: appState.activeDayIndex,
        lg: appState.selectedLodging,
        ls: appState.lodgingStatus,
        ln: appState.lodgingNotes,
        bm: appState.boatMode,
        sc: Array.from(appState.selectedCore),
        sp: Array.from(appState.selectedSprings),
        sm: Array.from(appState.selectedMuseums),
        rp: appState.replacePerlanWithVolcano ? 1 : 0,
        pr: appState.pickedRestaurants,
        ds: appState.diningStyle,
        er: Number(appState.exchangeRate.toFixed(3)),
        lt: appState.lightTheme ? 1 : 0,
        pm: appState.projectionMode ? 1 : 0,
        sn: appState.showNotes ? 1 : 0
      };
    }

    function applySerializedState(data) {
      if (!data || typeof data !== 'object') return false;
      const fresh = createDefaultState();

      if (Number.isInteger(data.sl) && data.sl >= 1 && data.sl <= SLIDES.length) fresh.currentSlide = data.sl;
      if (Number.isInteger(data.di) && data.di >= 0 && data.di < DAYS_DATA.length) {
        fresh.activeDayIndex = data.di;
        fresh.mapSelectedDayIdx = data.di;
      }

      if (data.lg && typeof data.lg === 'object') {
        LODGING_DATA.forEach(n => {
          const val = parseInt(data.lg[n.key], 10);
          if (!isNaN(val) && val >= 0 && val < n.options.length) {
            fresh.selectedLodging[n.key] = val;
          }
        });
      }

      if (data.ls && typeof data.ls === 'object') {
        LODGING_DATA.forEach(n => {
          const st = data.ls[n.key];
          if (['pending', 'decided', 'booked'].includes(st)) {
            fresh.lodgingStatus[n.key] = n.locked ? 'booked' : st;
          }
        });
      }

      if (data.ln && typeof data.ln === 'object') {
        LODGING_DATA.forEach(n => {
          if (typeof data.ln[n.key] === 'string') {
            fresh.lodgingNotes[n.key] = data.ln[n.key].slice(0, 120);
          }
        });
      }

      if (BOAT_MODES.some(m => m.id === data.bm)) fresh.boatMode = data.bm;

      if (Array.isArray(data.sc)) {
        const validCore = new Set(CORE_ACTIVITIES.map(a => a.id));
        fresh.selectedCore = new Set(data.sc.filter(id => validCore.has(id)));
      }
      if (Array.isArray(data.sp)) {
        const validSpr = new Set(OPTIONAL_SPRINGS.map(s => s.id));
        fresh.selectedSprings = new Set(data.sp.filter(id => validSpr.has(id)));
      }
      if (Array.isArray(data.sm)) {
        const validMus = new Set(OPTIONAL_MUSEUMS.map(m => m.id));
        fresh.selectedMuseums = new Set(data.sm.filter(id => validMus.has(id)));
      }
      if (data.rp !== undefined) fresh.replacePerlanWithVolcano = Boolean(data.rp);

      if (data.pr && typeof data.pr === 'object') {
        const validRest = new Set(RESTAURANTS_DATA.map(r => r.id));
        Object.keys(data.pr).forEach(slotKey => {
          if (validRest.has(data.pr[slotKey])) fresh.pickedRestaurants[slotKey] = data.pr[slotKey];
        });
      }

      if (DINING_ISK[data.ds]) fresh.diningStyle = data.ds;
      const er = parseFloat(data.er);
      if (!isNaN(er) && er >= 0.20 && er <= 0.35) fresh.exchangeRate = er;

      fresh.lightTheme = Boolean(data.lt);
      fresh.projectionMode = Boolean(data.pm);
      fresh.showNotes = Boolean(data.sn);

      appState = fresh;
      return true;
    }

    function encodeObjBase64Url(obj) {
      const json = JSON.stringify(obj);
      const utf8 = encodeURIComponent(json).replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode(parseInt(p1, 16)));
      return btoa(utf8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function decodeBase64UrlObj(str) {
      let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const bin = atob(b64);
      const pct = Array.prototype.map.call(bin, c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('');
      return JSON.parse(decodeURIComponent(pct));
    }

    let hashWriteTimer = null;
    function persistState(immediateHash = false) {
      const payload = serializeState();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (e) {
        // file:// 或無痕模式可能阻擋 localStorage，自動降級為 URL Hash 保存
      }

      const writeHash = () => {
        try {
          const encoded = encodeObjBase64Url(payload);
          const nextHash = `#s=${encoded}`;
          if (window.location.hash !== nextHash) {
            history.replaceState(null, '', nextHash);
          }
        } catch (e) {
          // 忽略極端受限環境
        }
      };

      if (immediateHash) {
        clearTimeout(hashWriteTimer);
        writeHash();
      } else {
        clearTimeout(hashWriteTimer);
        hashWriteTimer = setTimeout(writeHash, 180);
      }
    }

    function loadPersistedState() {
      // 1. 優先讀取分享連結 URL Hash (#s=...)
      const hash = window.location.hash || '';
      if (hash.startsWith('#s=')) {
        try {
          const parsed = decodeBase64UrlObj(hash.slice(3));
          if (applySerializedState(parsed)) {
            return 'hash';
          }
        } catch (e) {
          // Hash 損毀則降級讀取 localStorage
        }
      }

      // 2. 次優先讀取 localStorage
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (applySerializedState(parsed)) {
            return 'storage';
          }
        }
      } catch (e) {
        // 無痕或受限模式靜默略過
      }
      return 'default';
    }

    function copyShareUrl() {
      persistState(true);
      const isFileProto = window.location.protocol === 'file:';
      const msg = isFileProto
        ? '已複製表決連結（含狀態 Hash）！若對方用本機開啟，請傳送同份 HTML 或直接貼第 7 頁 LINE 摘要。'
        : '已複製「目前表決狀態」專屬分享連結，旅伴點開即可看到相同選項！';
      copyTextWithToast(window.location.href, msg);
    }

    function resetAllState() {
      if (!window.confirm('確定要將所有住宿、活動、餐廳拍板、匯率與群組備註重設為預設推薦方案嗎？')) return;
      appState = createDefaultState();
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
      try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) {}
      applyRootDisplayModes();
      syncRateControls();
      const fsInp = document.getElementById('food-search-input'); if (fsInp) fsInp.value = appState.foodSearch || '';
      renderAll();
      goToSlide(1, false);
      showToast('已重設所有表決選項為預設推薦方案！');
    }

    // ==================== 2. 主題、投影簡報模式、主揪備忘與列印控制 ====================
    function applyRootDisplayModes() {
      const root = document.documentElement;
      const isDark = !appState.lightTheme;
      root.classList.toggle('dark-theme', isDark);
      root.classList.toggle('light-theme', appState.lightTheme);
      root.classList.toggle('projection-mode', appState.projectionMode);
      root.classList.toggle('show-notes', appState.showNotes);

      const btnProj = document.getElementById('btn-projection');
      const btnTheme = document.getElementById('btn-theme');
      const btnNotes = document.getElementById('btn-notes');
      if (btnProj) {
        btnProj.setAttribute('aria-pressed', String(appState.projectionMode));
        btnProj.classList.toggle('active', appState.projectionMode);
      }
      if (btnTheme) {
        btnTheme.setAttribute('aria-pressed', String(isDark));
        btnTheme.innerHTML = isDark
          ? '<span aria-hidden="true">☀</span><span class="btn-text-hide-xs"> 冰川淺色</span>'
          : '<span aria-hidden="true">☾</span><span class="btn-text-hide-xs"> 極夜深色</span>';
      }
      if (btnNotes) {
        btnNotes.setAttribute('aria-pressed', String(appState.showNotes));
        btnNotes.classList.toggle('active', appState.showNotes);
      }
    }

    function toggleToolsMenu(forceState) {
      const pop = document.getElementById('tools-popover');
      const btn = document.getElementById('btn-tools-menu');
      if (!pop) return;
      const next = typeof forceState === 'boolean' ? forceState : !pop.classList.contains('open');
      pop.classList.toggle('open', next);
      if (btn) btn.setAttribute('aria-expanded', String(next));
    }

    document.addEventListener('click', (e) => {
      const wrap = document.querySelector('.tools-menu-wrap');
      if (wrap && !wrap.contains(e.target)) {
        toggleToolsMenu(false);
      }
    });

    function toggleProjectionMode() {
      appState.projectionMode = !appState.projectionMode;
      applyRootDisplayModes();
      persistState();
      showToast(appState.projectionMode ? '已開啟「投影簡報模式」（放大字級、提亮對比）' : '已切換回標準檢視模式');
    }

    function toggleLightTheme() {
      appState.lightTheme = !appState.lightTheme;
      applyRootDisplayModes();
      persistState();
      showToast(appState.lightTheme ? '已切換為「冰川淺色」編輯主題' : '已切換為「玄武岩極夜」深色主題');
    }

    function togglePresenterNotes() {
      appState.showNotes = !appState.showNotes;
      applyRootDisplayModes();
      persistState();
      showToast(appState.showNotes ? '已顯示「主揪講解備忘」（按 N 可隨時隱藏）' : '已隱藏主揪講解備忘');
    }

    function printFullPlan() {
      window.print();
    }

    // 列印前自動展開全部 13 天與物流抽屜，列印後恢復
    let prePrintExpandState = null;
    window.addEventListener('beforeprint', () => {
      prePrintExpandState = appState.expandAllDays;
      if (!appState.expandAllDays) {
        appState.expandAllDays = true;
        renderDayCards();
      }
      const printMeta = document.getElementById('print-meta-line');
      if (printMeta) {
        const now = new Date();
        const stamp = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
        printMeta.textContent = `2027/09/15 (三) – 09/27 (一)｜4 人自駕 Kia Sorento 4x4｜匯率 1 ISK = ${appState.exchangeRate.toFixed(3)} NT$｜匯出日期：${stamp}`;
      }
    });

    window.addEventListener('afterprint', () => {
      if (prePrintExpandState !== null && prePrintExpandState !== appState.expandAllDays) {
        appState.expandAllDays = prePrintExpandState;
        renderDayCards();
        renderDayPills();
      }
      prePrintExpandState = null;
    });

    // ==================== 3. 導覽、翻頁、快捷鍵與防誤觸觸控滑動 ====================
    function renderSlideTabs() {
      const nav = document.getElementById('slide-tabs');
      if (!nav) return;
      nav.innerHTML = SLIDES.map(s => {
        const active = s.id === appState.currentSlide;
        return `<button type="button" data-slide-tab="${s.id}" onclick="goToSlide(${s.id})" class="tab-btn ${active ? 'active' : ''}" aria-current="${active ? 'page' : 'false'}">${escapeHtml(s.short || s.title)}</button>`;
      }).join('');
      const activeBtn = nav.querySelector('.tab-btn.active');
      if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
        activeBtn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      }
    }

    function goToSlide(num, shouldPersist = true) {
      if (num < 1 || num > SLIDES.length) return;
      appState.currentSlide = num;
      document.querySelectorAll('.slide-section').forEach(el => el.classList.remove('active'));
      const target = document.getElementById(`slide-${num}`);
      if (target) target.classList.add('active');

      const pct = (num / SLIDES.length) * 100;
      const bar = document.getElementById('top-progress-bar');
      if (bar) bar.style.width = `${pct}%`;

      const pi = document.getElementById('page-indicator');
      if (pi) pi.textContent = `${num} / ${SLIDES.length}`;

      const fpl = document.getElementById('footer-page-label');
      if (fpl) fpl.textContent = `第 ${num} / ${SLIDES.length} 頁`;

      const isFirst = num === 1;
      const isLast = num === SLIDES.length;
      ['btn-prev-top', 'btn-prev-bottom'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.disabled = isFirst;
      });
      ['btn-next-top', 'btn-next-bottom'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.disabled = isLast;
      });

      renderSlideTabs();
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (num === 2) {
        renderSlide2ChartsAndMap();
      } else if (num === 7) {
        renderBudget();
      }

      if (shouldPersist) persistState();
    }

    function changeSlide(delta) {
      goToSlide(appState.currentSlide + delta);
    }

    function jumpToDay(idx) {
      if (idx < 0 || idx >= DAYS_DATA.length) return;
      appState.expandAllDays = false;
      appState.activeDayIndex = idx;
      appState.mapSelectedDayIdx = idx;
      const btn = document.getElementById('btn-toggle-expand');
      if (btn) btn.textContent = '📑 切換為：全部展開總覽模式';
      renderDayPills();
      renderDayCards();
      goToSlide(3);
    }

    function jumpToDayByKey(dayKey) {
      const normalized = String(dayKey || '').split(/[–-]/)[0].trim();
      const idx = DAYS_DATA.findIndex(d => d.day === normalized);
      if (idx >= 0) jumpToDay(idx);
    }

    function jumpToLodging(nightKey) {
      if (!nightKey) return;
      const group = getLodgingGroup(nightKey);
      if (!group) return;
      if (group.locked) {
        appState.expandedLockedNights.add(nightKey);
        if (appState.lodgingFilter === 'open') appState.lodgingFilter = 'all';
      } else if (appState.lodgingFilter === 'locked') {
        appState.lodgingFilter = 'all';
      }
      renderLodgingVoting();
      goToSlide(4);
      setTimeout(() => scrollToLodgingNight(nightKey), 80);
    }

    function scrollToLodgingNight(nightKey) {
      const el = document.getElementById(`lodging-night-${nightKey}`);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.classList.add('card-highlight');
      setTimeout(() => {
        const group = getLodgingGroup(nightKey);
        if (group && !group.locked) el.classList.remove('card-highlight');
      }, 1500);
    }

    function jumpToFoodDay(dayKey) {
      appState.foodDay = dayKey;
      appState.foodRegion = 'all';
      appState.foodCat = 'all';
      appState.foodBookingOnly = false;
      renderFoodGuide();
      goToSlide(5);
    }

    // 全域快捷鍵（忽略 Alt/Ctrl/Meta 修飾鍵與輸入框焦點）
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const modal = document.getElementById('preview-modal');
        if (modal && modal.classList.contains('open')) {
          closePreviewModal();
          return;
        }
      }
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      if (e.key === 'ArrowRight') {
        changeSlide(1);
      } else if (e.key === 'ArrowLeft') {
        changeSlide(-1);
      } else if (e.key >= '1' && e.key <= '7') {
        goToSlide(parseInt(e.key, 10));
      } else if (e.key === '[' && appState.currentSlide === 3) {
        selectDay(Math.max(0, appState.activeDayIndex - 1));
      } else if (e.key === ']' && appState.currentSlide === 3) {
        selectDay(Math.min(DAYS_DATA.length - 1, appState.activeDayIndex + 1));
      } else if (e.key === 'p' || e.key === 'P') {
        toggleProjectionMode();
      } else if (e.key === 'l' || e.key === 'L') {
        toggleLightTheme();
      } else if (e.key === 'n' || e.key === 'N') {
        togglePresenterNotes();
      }
    });

    // 觸控左右滑動翻頁（防誤觸：略過橫向捲動容器、滑桿、按鈕與彈窗）
    (function setupTouchSwipe() {
      let startX = 0;
      let startY = 0;
      let tracking = false;

      document.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) { tracking = false; return; }
        const t = e.target;
        if (t && t.closest && t.closest('.table-wrap, .tab-bar, .modal-backdrop, input, select, textarea, button, a')) {
          tracking = false;
          return;
        }
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        tracking = true;
      }, { passive: true });

      document.addEventListener('touchend', (e) => {
        if (!tracking || !e.changedTouches.length) return;
        tracking = false;
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 68 && Math.abs(dx) > Math.abs(dy) * 1.8) {
          if (dx < 0) changeSlide(1);
          else changeSlide(-1);
        }
      }, { passive: true });
    })();

    // ==================== 4. Lightbox 實景預覽彈窗 ====================
    let lastModalTrigger = null;

    function safeFallbackThumb(preview) {
      if (typeof renderFallbackThumbHTML === 'function') {
        return renderFallbackThumbHTML(preview);
      }
      const p = preview || {};
      const c1 = (p.palette && p.palette[0]) || '#0e7490';
      const c2 = (p.palette && p.palette[1]) || '#0f172a';
      return `<div style="min-height:220px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:24px;text-align:center;background:linear-gradient(135deg,${c1},${c2});color:#f8fafc;">
        <div style="font-size:3rem;">${escapeHtml(p.emoji || '🇮🇸')}</div>
        <strong>${escapeHtml(p.title || '冰島實景')}</strong>
      </div>`;
    }

    function openPreviewModal(preview) {
      const modal = document.getElementById('preview-modal');
      const titleEl = document.getElementById('modal-title');
      const mediaBox = document.getElementById('modal-media-box');
      const capEl = document.getElementById('modal-caption');
      if (!modal || !preview) return;

      lastModalTrigger = document.activeElement;
      titleEl.textContent = preview.title || '實景預覽';
      capEl.textContent = preview.caption || '';
      mediaBox.innerHTML = '';

      if (preview.imgUrl) {
        const img = document.createElement('img');
        img.src = preview.imgUrl;
        img.alt = preview.title || '實景預覽';
        img.style.width = '100%';
        img.style.maxHeight = '56vh';
        img.style.objectFit = 'cover';
        img.style.borderRadius = '12px';
        img.style.display = 'block';
        img.onerror = () => {
          mediaBox.innerHTML = safeFallbackThumb(preview);
        };
        mediaBox.appendChild(img);
      } else {
        mediaBox.innerHTML = safeFallbackThumb(preview);
      }

      modal.classList.add('open');
      const closeBtn = document.getElementById('modal-close-btn');
      if (closeBtn) closeBtn.focus();
    }

    function closePreviewModal() {
      const modal = document.getElementById('preview-modal');
      if (modal) modal.classList.remove('open');
      if (lastModalTrigger && typeof lastModalTrigger.focus === 'function') {
        lastModalTrigger.focus();
      }
      lastModalTrigger = null;
    }

    function handleModalBackdropClick(e) {
      if (e.target && e.target.id === 'preview-modal') {
        closePreviewModal();
      }
    }

    function openPreviewByRef(kind, keyOrId, optIdx) {
      let preview = null;
      if (kind === 'day') {
        const d = DAYS_DATA.find(item => item.day === keyOrId);
        preview = d && d.preview;
      } else if (kind === 'lodging') {
        const night = getLodgingGroup(keyOrId);
        const opt = night && night.options[optIdx];
        preview = (opt && opt.preview) || {
          title: opt ? formatCleanLodgingName(opt) : '住宿預覽',
          caption: opt ? `${opt.config}｜${opt.note}` : '',
          palette: ['#0f766e', '#0f172a'],
          emoji: '🏡'
        };
      } else if (kind === 'core') {
        const item = CORE_ACTIVITIES.find(a => a.id === keyOrId);
        preview = item && item.preview;
      } else if (kind === 'spring') {
        const item = OPTIONAL_SPRINGS.find(s => s.id === keyOrId);
        preview = item && item.preview;
      } else if (kind === 'museum') {
        const item = OPTIONAL_MUSEUMS.find(m => m.id === keyOrId);
        preview = item && item.preview;
      }
      if (preview) openPreviewModal(preview);
    }

    function openGlacierPreview() {
      const d7 = DAYS_DATA.find(d => d.day === 'D7');
      openPreviewModal((d7 && d7.preview) || {
        title: 'Glacier Adventure 5–6h 進階冰川探險',
        caption: 'Breiðamerkurjökull 東側冰舌・8 人極小團含冰隙垂降與雙冰斧初階冰攀',
        palette: ['#0284c7', '#0f172a'],
        emoji: '🧊'
      });
    }

    // ==================== 5. 第 1 頁：提案總覽與動態摘要 ====================
    function syncTotalKmLabels() {
      document.querySelectorAll('.total-km-text').forEach(el => {
        el.textContent = TOTAL_KM.toLocaleString();
      });
    }

    function renderSlide1Static() {
      const hlEl = document.getElementById('highlights-strip');
      if (hlEl && typeof HIGHLIGHTS_STRIP !== 'undefined') {
        hlEl.innerHTML = HIGHLIGHTS_STRIP.map(h => `
          <div class="card-sub stack-sm" role="button" tabindex="0" onclick="jumpToDayByKey('${escapeAttr(h.day)}')" onkeydown="handleCardKeydown(event, () => jumpToDayByKey('${escapeAttr(h.day)}'))">
            <div class="flex-between gap-2">
              <span>${escapeHtml(h.icon)}</span>
              <span class="pill pill-cyan">${escapeHtml(h.day)}</span>
            </div>
            <strong>${escapeHtml(h.title)}</strong>
            <p>${escapeHtml(h.subtitle)}</p>
          </div>
        `).join('');
      }

      const dcEl = document.getElementById('decision-checklist');
      if (dcEl && typeof DECISION_CHECKLIST !== 'undefined') {
        dcEl.innerHTML = DECISION_CHECKLIST.map(c => `
          <div class="card-sub stack-sm" role="button" tabindex="0" onclick="goToSlide(${Number(c.targetSlide)})" onkeydown="handleCardKeydown(event, () => goToSlide(${Number(c.targetSlide)}))">
            <span class="pill pill-emerald">決策 #${escapeHtml(c.num)}</span>
            <strong>${escapeHtml(c.title)}</strong>
            <p>${escapeHtml(c.desc)}</p>
            <span class="link-pill">${escapeHtml(c.actionLabel)} →</span>
          </div>
        `).join('');
      }

      const whyEl = document.getElementById('faq-whys-grid');
      if (whyEl && typeof FAQ_WHYS !== 'undefined') {
        whyEl.innerHTML = FAQ_WHYS.map(item => `
          <div class="faq-item stack-sm">
            <strong>❓ ${escapeHtml(item.q)}</strong>
            <p>${escapeHtml(item.a)}</p>
          </div>
        `).join('');
      }

      const qaEl = document.getElementById('practical-qa-grid');
      if (qaEl && typeof PRACTICAL_QA !== 'undefined') {
        qaEl.innerHTML = PRACTICAL_QA.map(item => `
          <div class="faq-item stack-sm">
            <div class="flex-row gap-2">
              <span>${escapeHtml(item.icon)}</span>
              <strong>${escapeHtml(item.title)}</strong>
            </div>
            <p>${escapeHtml(item.summary)}</p>
            <ul>
              ${(item.points || []).map(pt => `<li>${escapeHtml(pt)}</li>`).join('')}
            </ul>
          </div>
        `).join('');
      }

      const btEl = document.getElementById('booking-timeline-grid');
      if (btEl && typeof BOOKING_TIMELINE !== 'undefined') {
        btEl.innerHTML = BOOKING_TIMELINE.map(b => {
          const pillCls = b.color === 'rose' ? 'pill-rose' : b.color === 'amber' ? 'pill-amber' : b.color === 'cyan' ? 'pill-cyan' : 'pill-emerald';
          return `
            <div class="card-sub stack-sm">
              <div class="flex-between flex-wrap gap-2">
                <strong>${escapeHtml(b.timing)}</strong>
                <span class="pill ${pillCls}">${escapeHtml(b.badge)}</span>
              </div>
              <ul>
                ${(b.items || []).map(it => `<li>${escapeHtml(it)}</li>`).join('')}
              </ul>
            </div>
          `;
        }).join('');
      }
    }

    function renderSlide1Dynamic() {
      const d2 = getSelectedLodging('D2');
      const d7 = getSelectedLodging('D7');
      const d10 = getSelectedLodging('D10');
      const boatObj = BOAT_MODES.find(m => m.id === appState.boatMode) || BOAT_MODES[0];
      const hasSilfra = appState.selectedCore.has('act_silfra');
      const hasVolcano = appState.selectedMuseums.has('mus_volcano') && appState.replacePerlanWithVolcano;

      const pillsEl = document.getElementById('hero-dynamic-pills');
      if (pillsEl) {
        pillsEl.innerHTML = [
          `<span class="pill pill-emerald">✔ D2 ${escapeHtml(d2 ? d2.cleanName : '')}</span>`,
          `<span class="pill pill-cyan">✔ D7 5–6h 冰川＋${escapeHtml(boatObj.id === 'primary' ? '傑古沙龍快艇' : '小冰河湖快艇')}＋${escapeHtml(d7 ? d7.cleanName : '')}</span>`,
          `<span class="pill pill-amber">✔ D10 ${escapeHtml(d10 ? d10.cleanName : '')}${d10 && d10.side === 'east' ? '（東側）' : '（西側自煮）'}</span>`,
          `<span class="pill ${hasSilfra ? 'pill-cyan' : 'pill-slate'}">${hasSilfra ? '✔ D11 DIVE.IS Silfra 浮潛' : '○ D11 浮潛已取消'}</span>`,
          hasVolcano ? `<span class="pill pill-purple">🔥 D12 岩漿庫取代珍珠樓</span>` : ''
        ].filter(Boolean).join('');
      }

      // 計算待討論晚數與自煮/外食配比
      let pendingCount = 0;
      let selfCookNights = 0;
      let dineOutNights = 0;
      LODGING_DATA.forEach(n => {
        if (!n.locked && appState.lodgingStatus[n.key] === 'pending') pendingCount += 1;
        const sel = getSelectedLodging(n.key);
        if (sel && sel.isSelfCook) selfCookNights += n.nights;
        else dineOutNights += n.nights;
      });

      const pendingEl = document.getElementById('s1-pending-count');
      if (pendingEl) pendingEl.textContent = pendingCount > 0 ? `待討論 ${pendingCount} 組` : '全部已拍板 🎉';

      const footerPending = document.getElementById('footer-pending-badge');
      if (footerPending) footerPending.textContent = pendingCount > 0 ? `待討論 ${pendingCount} 組` : '住宿全拍板 ✔';

      const cookEl = document.getElementById('s1-cook-ratio');
      if (cookEl) cookEl.textContent = `${selfCookNights} 自煮 / ${dineOutNights} 外食`;

      const carTwdEl = document.getElementById('car-rental-twd');
      if (carTwdEl) {
        carTwdEl.textContent = `/ 約 NT$${Math.round(FIXED_COSTS.carIsk * appState.exchangeRate).toLocaleString()}`;
      }
    }

    // ==================== 6. 動態路線計算（跨第 2 頁與第 3 頁共用） ====================
    function getDynamicRouteForDay(d) {
      let origin = d.origin;
      let destination = d.destination;
      let waypoints = Array.isArray(d.waypoints) ? [...d.waypoints] : [];
      let routeAdjusted = false;

      const curNightKey = getNightKeyForDay(d.day);
      const prevNightKey = getPrevNightKeyForDay(d.day);
      const curStay = curNightKey ? getSelectedLodging(curNightKey) : null;
      const prevStay = prevNightKey ? getSelectedLodging(prevNightKey) : null;

      // 出發點：D1(機場)、D9(高地團集合)、D13(機場飯店) 不覆蓋，其餘若前晚改選非首選則動態替換
      if (!['D1', 'D9', 'D13'].includes(d.day) && prevStay && prevStay.index > 0 && prevStay.mapQuery) {
        origin = prevStay.mapQuery;
        routeAdjusted = true;
      }

      // 終點：D9(高地)、D12(機場還車)、D13(航廈) 不覆蓋，其餘若當晚改選非首選則動態替換
      if (!['D9', 'D12', 'D13'].includes(d.day) && curStay && curStay.index > 0 && curStay.mapQuery) {
        destination = curStay.mapQuery;
        routeAdjusted = true;
      }

      // D7 遊船備案切換
      if (d.day === 'D7' && appState.boatMode === 'backup') {
        const backupBoat = BOAT_MODES.find(m => m.id === 'backup');
        if (backupBoat && Array.isArray(backupBoat.waypointsOverride) && backupBoat.waypointsOverride.length) {
          waypoints = [...backupBoat.waypointsOverride];
        } else if (!waypoints.some(w => /fjallsarlon/i.test(w))) {
          waypoints.push('Fjallsarlon');
        }
        routeAdjusted = true;
      }

      // D12 岩漿庫取代珍珠樓
      if (d.day === 'D12' && appState.selectedMuseums.has('mus_volcano') && appState.replacePerlanWithVolcano) {
        waypoints = waypoints.map(w => (/perlan/i.test(w) ? 'Inside the Volcano' : w));
        routeAdjusted = true;
      }

      return { origin, destination, waypoints, routeAdjusted, curStay, prevStay };
    }

    // ==================== 7. 第 2 頁：互動 SVG 環島圖、SVG 圖表與路徑總表 ====================
    function renderSlide2Map() {
      const mapEl = document.getElementById('iceland-map-container');
      if (mapEl && typeof renderIcelandMapSVG === 'function') {
        renderIcelandMapSVG(mapEl, appState.mapSelectedDayIdx, {
          getSelectedLodging,
          onSelectDay: (idx) => {
            appState.mapSelectedDayIdx = idx;
            renderSlide2Map();
          },
          onJumpToDay: (idx) => {
            jumpToDay(idx);
          }
        });
      }
    }

    function renderSlide2ChartsAndMap() {
      renderSlide2Map();
      const kmEl = document.getElementById('km-chart-container');
      if (kmEl && typeof renderKmChartSVG === 'function') {
        renderKmChartSVG(kmEl, DAYS_DATA);
      }
      const stEl = document.getElementById('steps-chart-container');
      if (stEl && typeof renderStepsChartSVG === 'function') {
        renderStepsChartSVG(stEl, DAYS_DATA);
      }
    }

    function renderMapsOverviewTable() {
      const tbody = document.getElementById('maps-overview-tbody');
      if (!tbody) return;
      tbody.innerHTML = DAYS_DATA.map((d, idx) => {
        const route = getDynamicRouteForDay(d);
        const dirUrl = buildDirUrl(route.origin, route.destination, route.waypoints, { travelMode: d.travelMode });
        const splitHint = route.waypoints.length > 3 ? `<div><small>${route.waypoints.length} 中途點（第 3 頁附手機分段）</small></div>` : '';
        const adjBadge = route.routeAdjusted ? `<span class="pill pill-amber">已依表決調整</span>` : '';
        return `
          <tr>
            <td>
              <button type="button" class="pill-btn" onclick="jumpToDay(${idx})" title="點擊前往第 3 頁檢視 ${escapeAttr(d.day)} 詳情">
                <strong>${escapeHtml(d.day)}</strong> ${escapeHtml(d.date)}
              </button>
            </td>
            <td>
              <div>${escapeHtml(d.wpSummary)} ${adjBadge}</div>
            </td>
            <td>
              <span class="pill ${d.km > 300 ? 'pill-amber' : 'pill-cyan'}">${d.km} km</span>
              <small>(${escapeHtml(d.driveTime)})</small>
            </td>
            <td>
              <span class="pill ${d.stepsAlert ? 'pill-amber' : 'pill-emerald'}">${d.steps.toLocaleString()} 步</span>
            </td>
            <td>
              <a href="${escapeAttr(dirUrl)}" target="_blank" rel="noopener noreferrer" class="map-pill">
                ${d.travelMode === 'walking' ? '🚶 步行路線 ↗' : '🗺️ 開啟路徑 ↗'}
              </a>
              ${splitHint}
            </td>
          </tr>
        `;
      }).join('');
    }

    // ==================== 8. 第 3 頁：D1–D13 時間軸（主線＋迷你 SVG＋SSOT 三餐＋可折疊後勤） ====================
    function renderDayPills() {
      const el = document.getElementById('day-pills');
      if (!el) return;
      el.innerHTML = DAYS_DATA.map((d, idx) => {
        const active = !appState.expandAllDays && idx === appState.activeDayIndex;
        return `<button type="button" role="tab" aria-selected="${active ? 'true' : 'false'}" onclick="selectDay(${idx})" class="tab-btn ${active ? 'active' : ''}">${escapeHtml(d.day)} <small>${escapeHtml(d.date.split(' ')[0])}</small></button>`;
      }).join('');

      const activeBtn = el.querySelector('.tab-btn.active');
      if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
        activeBtn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      }
    }

    function selectDay(idx) {
      if (idx < 0 || idx >= DAYS_DATA.length) return;
      appState.expandAllDays = false;
      appState.activeDayIndex = idx;
      appState.mapSelectedDayIdx = idx;
      const btn = document.getElementById('btn-toggle-expand');
      if (btn) btn.textContent = '📑 切換為：全部展開總覽模式';
      renderDayPills();
      renderDayCards();
      persistState();
    }

    function toggleExpandAllDays() {
      appState.expandAllDays = !appState.expandAllDays;
      const btn = document.getElementById('btn-toggle-expand');
      if (btn) {
        btn.textContent = appState.expandAllDays ? '🎯 切換為：單日專注模式' : '📑 切換為：全部展開總覽模式';
      }
      renderDayPills();
      renderDayCards();
    }

    function toggleDayDrawer(dayKey) {
      if (appState.openDrawers.has(dayKey)) appState.openDrawers.delete(dayKey);
      else appState.openDrawers.add(dayKey);
      const body = document.getElementById(`drawer-body-${dayKey}`);
      const toggle = document.getElementById(`drawer-toggle-${dayKey}`);
      const isOpen = appState.openDrawers.has(dayKey);
      if (body) body.classList.toggle('open', isOpen);
      if (toggle) {
        toggle.setAttribute('aria-expanded', String(isOpen));
        toggle.textContent = isOpen ? '📦 收合當日後勤、超市、溫泉與天候備案 ▴' : '📦 展開當日後勤（超市、溫泉、天候應變與分段導航） ▾';
      }
    }

    function renderMealOptionRow(r, slotKey) {
      const rate = appState.exchangeRate;
      const twd = Math.round(r.priceIsk * rate);
      const isPicked = appState.pickedRestaurants[slotKey] === r.id;
      const tierPill = r.cat === 'brunch'
        ? '<span class="pill pill-cyan">早午餐</span>'
        : r.tier === 'primary'
          ? '<span class="pill pill-amber">主打</span>'
          : '<span class="pill pill-emerald">平實</span>';
      const bookPill = r.booking === 'required'
        ? `<span class="pill pill-rose">${escapeHtml(r.bookingLabel || '必預約')}</span>`
        : r.booking === 'recommended'
          ? `<span class="pill pill-amber">${escapeHtml(r.bookingLabel || '建議預約')}</span>`
          : '';
      return `
        <div class="card-sub stack-sm ${isPicked ? 'card-highlight' : ''}">
          <div class="flex-between flex-wrap gap-2">
            <div class="flex-wrap gap-2">
              ${tierPill}
              <strong>${escapeHtml(r.name)}</strong>
              ${bookPill}
            </div>
            <div class="flex-row gap-2">
              ${placeLinkPill(r.mapQuery)}
              <button type="button" class="pill-btn no-print ${isPicked ? 'active' : ''}" onclick="togglePickRestaurant('${escapeAttr(r.id)}')" aria-pressed="${isPicked ? 'true' : 'false'}">
                ${isPicked ? '★ 已拍板' : '☆ 拍板'}
              </button>
            </div>
          </div>
          <p>${escapeHtml(r.desc)}</p>
          <div class="flex-between flex-wrap gap-2">
            <small>ISK ${r.priceIsk.toLocaleString()} / ${escapeHtml(r.priceUnit || '人')}（≈NT$${twd.toLocaleString()}）</small>
            ${r.hours ? `<small>🕒 ${escapeHtml(r.hours)}</small>` : ''}
          </div>
        </div>
      `;
    }

    function buildDayCardHTML(d) {
      const route = getDynamicRouteForDay(d);
      const dirUrl = buildDirUrl(route.origin, route.destination, route.waypoints, { travelMode: d.travelMode });
      const splitBtns = buildSplitDirButtons(route.origin, route.destination, route.waypoints, { travelMode: d.travelMode });
      const altBtn = d.altOrigin
        ? `<a href="${escapeAttr(buildDirUrl(d.altOrigin, d.altDestination, d.altWaypoints, { avoid: d.altAvoid }))}" target="_blank" rel="noopener noreferrer" class="btn btn-amber btn-sm">${d.altAvoid ? '🛣️' : '🔀'} ${escapeHtml(d.altMapLabel)}</a>`
        : '';

      const prevNightKey = getPrevNightKeyForDay(d.day);
      const curStay = route.curStay;
      const prevStay = route.prevStay;
      const nightKey = getNightKeyForDay(d.day);

      const isSelfCookToday = curStay && curStay.isSelfCookOverride !== null && curStay.isSelfCookOverride !== undefined
        ? curStay.isSelfCookOverride
        : d.isSelfCook;

      const dinnerRuleText = (curStay && curStay.isSelfCookOverride === true && !d.isSelfCook)
        ? '改選 Airbnb 自煮（須自備早晚餐）'
        : d.dinnerRule;

      const stayBadge = curStay
        ? `<button type="button" class="pill-btn no-print" onclick="jumpToLodging('${escapeAttr(nightKey)}')" title="點擊前往第 4 頁檢視或更換當晚住宿">🏡 當晚表決：${escapeHtml(curStay.cleanName)} ↗</button>
           <span class="pill pill-slate print-only">🏡 當晚住宿：${escapeHtml(curStay.cleanName)}</span>`
        : '';

      const miniSvg = typeof renderMiniIcelandSVG === 'function' ? renderMiniIcelandSVG(d.day) : '';
      const previewBtn = d.preview
        ? `<button type="button" class="link-pill no-print" onclick="openPreviewByRef('day', '${escapeAttr(d.day)}')">🖼️ 當日實景</button>`
        : '';

      // 動態連動警示條（住宿變更、快艇備案、岩漿庫取代）
      const dynamicAlerts = [];
      if (curStay && curStay.impactWarning) {
        dynamicAlerts.push(`<div class="card-warn">⚠️ <strong>當晚住宿連動提醒（${escapeHtml(curStay.cleanName)}）：</strong>${escapeHtml(curStay.impactWarning)}</div>`);
      }
      if (prevStay && prevNightKey !== nightKey && prevStay.nextDayImpact) {
        dynamicAlerts.push(`<div class="card-warn">⚠️ <strong>前晚住宿影響（${escapeHtml(prevStay.cleanName)}）：</strong>${escapeHtml(prevStay.nextDayImpact)}</div>`);
      }
      if (d.day === 'D7' && appState.boatMode === 'backup') {
        const backupBoat = BOAT_MODES.find(m => m.id === 'backup');
        if (backupBoat) {
          dynamicAlerts.push(`<div class="card-highlight">🚤 <strong>目前切換為小冰河湖備案（${escapeHtml(backupBoat.title)}）：</strong>${escapeHtml(backupBoat.timelineSummary || backupBoat.detail)}</div>`);
        }
      }
      if (d.day === 'D12' && appState.selectedMuseums.has('mus_volcano') && appState.replacePerlanWithVolcano) {
        dynamicAlerts.push(`<div class="card-warn">🌋 <strong>D12 上午已切換為 Inside the Volcano 岩漿庫（取代珍珠樓）：</strong>08:30 出發、含接駁約 5–6h，請務必預留 16:30 KEF 還車緩衝！</div>`);
      }

      // SSOT 三餐資料（來自 RESTAURANTS_DATA）
      const dayRests = RESTAURANTS_DATA.filter(r => r.dayKey === d.day);
      const lunchRests = dayRests.filter(r => r.mealSlot === 'lunch' || r.mealSlot === 'brunch');
      const dinnerRests = dayRests.filter(r => r.mealSlot === 'dinner');
      const marketRests = dayRests.filter(r => r.mealSlot === 'supermarket');

      const breakfastWarn = (prevStay && prevStay.specs && prevStay.specs.breakfastWarn)
        ? `<div class="pill pill-amber">⚠️ 前晚改選 ${escapeHtml(prevStay.cleanName)}，未必含完整早餐</div>`
        : '';

      const isDrawerOpen = appState.openDrawers.has(d.day);

      return `
        <article class="card stack-md">
          <div class="card-header-band flex-between flex-wrap gap-3">
            <div class="flex-row gap-3">
              ${miniSvg ? `<div class="no-print" aria-hidden="true">${miniSvg}</div>` : ''}
              <div class="stack-sm">
                <div class="flex-wrap gap-2">
                  <span class="pill pill-cyan">${escapeHtml(d.day)}</span>
                  <span class="pill pill-slate">${escapeHtml(d.date)}</span>
                  <span class="pill ${isSelfCookToday ? 'pill-emerald' : 'pill-amber'}">${escapeHtml(dinnerRuleText)}</span>
                  ${stayBadge}
                  ${previewBtn}
                </div>
                <h3>${escapeHtml(d.title)}</h3>
              </div>
            </div>
            <div class="flex-wrap gap-2">
              <span class="pill ${d.km > 300 ? 'pill-amber' : 'pill-cyan'}">🚗 ${d.km} km (${escapeHtml(d.driveTime)})</span>
              <span class="pill ${d.stepsAlert ? 'pill-amber' : 'pill-emerald'}">👟 ${d.steps.toLocaleString()} 步・${escapeHtml(d.stepsNote)}</span>
            </div>
          </div>

          ${d.presenterNote ? `<div class="presenter-note">💡 <strong>主揪講解備忘：</strong>${escapeHtml(d.presenterNote)}</div>` : ''}

          <div class="flex-wrap gap-2">
            <a href="${escapeAttr(dirUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
              ${escapeHtml(d.mapBtnLabel || '🗺️ Google Maps 當日路徑 ↗')}
            </a>
            ${route.routeAdjusted ? `<span class="pill pill-amber">🔄 起訖／中途點已依目前表決自動更新</span>` : ''}
            ${d.kmWarning ? `<span class="pill pill-amber">⚠️ ${escapeHtml(d.kmWarning)}</span>` : ''}
            ${dayRests.length ? `<button type="button" class="btn btn-ghost btn-sm no-print" onclick="jumpToFoodDay('${escapeAttr(d.day)}')">🍽️ 去第 5 頁看本日全部餐廳 (${dayRests.length})</button>` : ''}
          </div>

          ${d.glacierNote ? `<div class="card-highlight">${escapeHtml(d.glacierNote)}</div>` : ''}
          ${dynamicAlerts.join('')}

          <!-- 主線行程時間軸 -->
          <div class="stack-sm">
            <h4>⏱️ 當日主線時間軸</h4>
            <ol class="timeline-list">
              ${(d.timeline || []).map(step => `
                <li class="timeline-item ${step.highlight ? 'card-highlight' : ''}">
                  <span class="tl-time">${escapeHtml(step.time || '')}</span>
                  <div class="tl-body flex-between flex-wrap gap-2">
                    <span>${escapeHtml(step.text)}</span>
                    ${placeLinkPill(step.query)}
                  </div>
                </li>
              `).join('')}
            </ol>
          </div>

          <!-- SSOT 動態三餐規劃 -->
          <div class="stack-sm">
            <h4>🍽️ 當日三餐規劃（即時連動第 5 頁餐廳拍板）</h4>
            <div class="grid-3">
              <div class="card-sub stack-sm">
                <div class="flex-between gap-2">
                  <strong>☀️ 早餐</strong>
                  ${placeLinkPill(d.breakfastQuery)}
                </div>
                <p>${escapeHtml(d.breakfastText || '依當晚住宿安排')}</p>
                ${breakfastWarn}
              </div>

              <div class="card-sub stack-sm">
                <strong>🌤️ 午餐／早午餐</strong>
                ${lunchRests.length
                  ? lunchRests.map(r => renderMealOptionRow(r, `${d.day}_${r.mealSlot}`)).join('')
                  : '<p>機上／自備行動糧或彈性輕食</p>'}
              </div>

              <div class="card-sub stack-sm">
                <strong>🌙 晚餐${isSelfCookToday ? '（自煮共餐）' : ''}</strong>
                ${isSelfCookToday && d.selfCookDinnerNote
                  ? `<div class="card-highlight"><p>🍳 ${escapeHtml(d.selfCookDinnerNote)}</p></div>`
                  : ''}
                ${dinnerRests.length
                  ? dinnerRests.map(r => renderMealOptionRow(r, `${d.day}_dinner`)).join('')
                  : (!isSelfCookToday ? '<p>機上或自理餐食</p>' : '')}
              </div>
            </div>
          </div>

          <!-- 可折疊後勤與備案抽屜 -->
          <div class="stack-sm">
            <button id="drawer-toggle-${escapeAttr(d.day)}" type="button" class="drawer-toggle no-print" onclick="toggleDayDrawer('${escapeAttr(d.day)}')" aria-expanded="${isDrawerOpen ? 'true' : 'false'}">
              ${isDrawerOpen ? '📦 收合當日後勤、超市、溫泉與天候備案 ▴' : '📦 展開當日後勤（超市、溫泉、天候應變與分段導航） ▾'}
            </button>
            <div id="drawer-body-${escapeAttr(d.day)}" class="drawer-body ${isDrawerOpen ? 'open' : ''} stack-sm">
              <div class="grid-3">
                <div class="card-sub stack-sm">
                  <div class="flex-between gap-2">
                    <strong>🛒 順路超市採買</strong>
                    ${placeLinkPill(d.supermarket && d.supermarket.query)}
                  </div>
                  <p>${escapeHtml((d.supermarket && d.supermarket.text) || '無須採買')}</p>
                  ${marketRests.map(m => `<div class="flex-between gap-2"><small>${escapeHtml(m.name)}</small>${placeLinkPill(m.mapQuery)}</div>`).join('')}
                </div>
                <div class="card-sub stack-sm">
                  <strong>♨️ 隨緣溫泉選配</strong>
                  <p>${escapeHtml(d.spring || '無')}</p>
                </div>
                <div class="card-sub stack-sm">
                  <strong>🌧️ 天候應變備案</strong>
                  <p>${escapeHtml(d.rainBackup || '')}</p>
                </div>
              </div>
              ${(splitBtns || altBtn) ? `
                <div class="flex-wrap gap-2 no-print">
                  ${splitBtns}
                  ${altBtn}
                </div>
              ` : ''}
            </div>
          </div>
        </article>
      `;
    }

    function renderDayCards() {
      const container = document.getElementById('day-cards-container');
      if (!container) return;
      container.innerHTML = appState.expandAllDays
        ? DAYS_DATA.map(d => buildDayCardHTML(d)).join('')
        : buildDayCardHTML(DAYS_DATA[appState.activeDayIndex]);
    }

    // ==================== 9. 第 4 頁：12 晚住宿互動表決板 ====================
    function getPrimaryLodgingTotalIsk() {
      const primaryPicks = (typeof LODGING_PRESETS !== 'undefined' && LODGING_PRESETS.primary && LODGING_PRESETS.primary.picks) || {};
      return LODGING_DATA.reduce((sum, n) => {
        const idx = primaryPicks[n.key] || 0;
        const opt = n.options[idx] || n.options[0];
        return sum + opt.priceIsk * n.nights;
      }, 0);
    }

    function getCurrentLodgingTotalIsk() {
      return LODGING_DATA.reduce((sum, n) => {
        const opt = n.options[appState.selectedLodging[n.key] || 0];
        return sum + opt.priceIsk * n.nights;
      }, 0);
    }

    function selectLodgingOption(nightKey, idx) {
      const group = getLodgingGroup(nightKey);
      if (!group || group.locked) return;
      appState.selectedLodging[nightKey] = idx;
      renderLodgingVoting();
      renderSlide1Dynamic();
      renderMapsOverviewTable();
      renderSlide2Map();
      renderDayCards();
      renderBudget();
      persistState();

      // 恢復鍵盤焦點至剛選取的房源卡
      const focusTarget = document.querySelector(`[data-lodging-focus="${nightKey}_${idx}"]`);
      if (focusTarget && typeof focusTarget.focus === 'function') {
        focusTarget.focus({ preventScroll: true });
      }
    }

    function applyLodgingPreset(presetKey) {
      if (typeof LODGING_PRESETS === 'undefined' || !LODGING_PRESETS[presetKey]) return;
      const preset = LODGING_PRESETS[presetKey];
      LODGING_DATA.forEach(n => {
        if (!n.locked && preset.picks && preset.picks[n.key] !== undefined) {
          const val = preset.picks[n.key];
          if (val >= 0 && val < n.options.length) {
            appState.selectedLodging[n.key] = val;
          }
        }
      });
      renderLodgingVoting();
      renderSlide1Dynamic();
      renderMapsOverviewTable();
      renderSlide2Map();
      renderDayCards();
      renderBudget();
      persistState();
      showToast(`已一鍵套用「${preset.label}」住宿組合！`);
    }

    function setLodgingFilter(filterKey) {
      appState.lodgingFilter = filterKey;
      renderLodgingVoting();
    }

    function toggleLockedNight(nightKey) {
      if (appState.expandedLockedNights.has(nightKey)) appState.expandedLockedNights.delete(nightKey);
      else appState.expandedLockedNights.add(nightKey);
      renderLodgingVoting();
    }

    function setLodgingStatus(nightKey, statusVal) {
      appState.lodgingStatus[nightKey] = statusVal;
      renderSlide1Dynamic();
      renderBudget();
      persistState();
    }

    function setLodgingNote(nightKey, noteVal) {
      appState.lodgingNotes[nightKey] = String(noteVal || '').slice(0, 120);
      renderBudget();
      persistState();
    }

    function renderSpecChips(specs) {
      if (!specs) return '';
      const chips = [];
      if (specs.beds) chips.push(`<span class="spec-chip ${specs.bedsWarn ? 'warn' : ''}">🛏️ ${escapeHtml(specs.beds)}</span>`);
      if (specs.baths) chips.push(`<span class="spec-chip ${specs.bathsWarn ? 'warn' : ''}">🚿 ${escapeHtml(specs.baths)}</span>`);
      if (specs.breakfast) chips.push(`<span class="spec-chip ${specs.breakfastWarn ? 'warn' : ''}">🍳 ${escapeHtml(specs.breakfast)}</span>`);
      if (specs.hotTub) chips.push(`<span class="spec-chip">♨️ ${escapeHtml(specs.hotTub)}</span>`);
      if (specs.laundry) chips.push(`<span class="spec-chip">🧺 ${escapeHtml(specs.laundry)}</span>`);
      if (specs.nextDrive) chips.push(`<span class="spec-chip">🚗 ${escapeHtml(specs.nextDrive)}</span>`);
      if (specs.bookingTip) chips.push(`<span class="spec-chip">📌 ${escapeHtml(specs.bookingTip)}</span>`);
      return `<div class="spec-row">${chips.join('')}</div>`;
    }

    function renderLodgingVoting() {
      const rate = appState.exchangeRate;
      const curTotalIsk = getCurrentLodgingTotalIsk();
      const primTotalIsk = getPrimaryLodgingTotalIsk();
      const curTotalTwd = Math.round(curTotalIsk * rate);
      const diffPrimaryIsk = curTotalIsk - primTotalIsk;
      const diffPrimaryTwd = Math.round(diffPrimaryIsk * rate);

      const liveIskEl = document.getElementById('lodging-live-isk');
      const liveTwdEl = document.getElementById('lodging-live-twd');
      const diffEl = document.getElementById('lodging-diff-primary');
      if (liveIskEl) liveIskEl.textContent = `ISK ${curTotalIsk.toLocaleString()}`;
      if (liveTwdEl) liveTwdEl.textContent = `NT$${curTotalTwd.toLocaleString()}`;
      if (diffEl) {
        if (diffPrimaryIsk < 0) {
          diffEl.className = 'delta-badge delta-save';
          diffEl.textContent = `比全首選省 NT$${Math.abs(diffPrimaryTwd).toLocaleString()} / 人`;
        } else if (diffPrimaryIsk > 0) {
          diffEl.className = 'delta-badge delta-add';
          diffEl.textContent = `比全首選 +NT$${diffPrimaryTwd.toLocaleString()} / 人`;
        } else {
          diffEl.className = 'delta-badge delta-base';
          diffEl.textContent = '與全首選相同';
        }
      }

      // Presets bar
      const presetsBar = document.getElementById('lodging-presets-bar');
      if (presetsBar && typeof LODGING_PRESETS !== 'undefined') {
        presetsBar.innerHTML = Object.keys(LODGING_PRESETS).map(k => {
          const p = LODGING_PRESETS[k];
          const isMatch = LODGING_DATA.every(n => n.locked || appState.selectedLodging[n.key] === (p.picks[n.key] || 0));
          return `<button type="button" class="pill-btn ${isMatch ? 'active' : ''}" onclick="applyLodgingPreset('${escapeAttr(k)}')" title="${escapeAttr(p.desc)}">${escapeHtml(p.label)}</button>`;
        }).join('');
      }

      // Filter bar
      const filterBar = document.getElementById('lodging-filter-bar');
      const openCount = LODGING_DATA.filter(n => !n.locked).length;
      const lockedCount = LODGING_DATA.filter(n => n.locked).length;
      if (filterBar) {
        const filters = [
          { id: 'all', label: `全部 (${LODGING_DATA.length})` },
          { id: 'open', label: `僅看待表決 (${openCount})` },
          { id: 'locked', label: `已鎖定 (${lockedCount})` }
        ];
        filterBar.innerHTML = filters.map(f => `
          <button type="button" class="pill-btn ${appState.lodgingFilter === f.id ? 'active' : ''}" onclick="setLodgingFilter('${f.id}')">${f.label}</button>
        `).join('');
      }

      // Quick jump bar
      const jumpBar = document.getElementById('lodging-jump-bar');
      if (jumpBar) {
        jumpBar.innerHTML = LODGING_DATA.map(n => `
          <button type="button" class="tab-btn" onclick="scrollToLodgingNight('${escapeAttr(n.key)}')">${escapeHtml(n.key)}${n.locked ? ' 🔒' : ''}</button>
        `).join('');
      }

      const visibleNights = LODGING_DATA.filter(n => {
        if (appState.lodgingFilter === 'open') return !n.locked;
        if (appState.lodgingFilter === 'locked') return n.locked;
        return true;
      });

      const container = document.getElementById('lodging-voting-container');
      if (!container) return;

      container.innerHTML = visibleNights.map(night => {
        const selIdx = appState.selectedLodging[night.key] || 0;
        const selOpt = night.options[selIdx];
        const baseOpt = night.options[0];

        // 已鎖定晚（D5 / D12）在「全部」模式下預設精簡折疊
        if (night.locked && appState.lodgingFilter === 'all' && !appState.expandedLockedNights.has(night.key)) {
          const twd = Math.round(selOpt.priceIsk * rate);
          return `
            <div id="lodging-night-${escapeAttr(night.key)}" class="locked-strip flex-between flex-wrap gap-3">
              <div class="flex-wrap gap-2">
                <span class="pill pill-emerald">🔒 已鎖定</span>
                <strong>${escapeHtml(night.label)}</strong>
                <span>→ ${escapeHtml(formatCleanLodgingName(selOpt))}</span>
                <span class="pill pill-cyan">ISK ${selOpt.priceIsk.toLocaleString()} (≈NT$${twd.toLocaleString()})</span>
              </div>
              <div class="flex-wrap gap-2">
                ${(selOpt.links || []).map(lk => `<a href="${escapeAttr(lk.url)}" target="_blank" rel="noopener noreferrer" class="link-pill">${escapeHtml(lk.label)} ↗</a>`).join('')}
                ${placeLinkPill(selOpt.mapQuery)}
                <button type="button" class="btn btn-ghost btn-sm no-print" onclick="toggleLockedNight('${escapeAttr(night.key)}')">展開詳情 ▾</button>
              </div>
            </div>
          `;
        }

        const gridCls = (night.options.length === 5 || night.options.length === 6)
          ? 'grid-lodging-3'
          : night.options.length >= 4
            ? 'grid-lodging-4'
            : night.options.length === 3
              ? 'grid-lodging-3'
              : night.options.length === 2
                ? 'grid-lodging-2'
                : 'grid-lodging-1';

        const curStatus = appState.lodgingStatus[night.key] || (night.locked ? 'booked' : 'pending');
        const curNote = appState.lodgingNotes[night.key] || '';

        const impactBanner = (selOpt.impactWarning || selOpt.nextDayImpact)
          ? `<div class="card-warn">⚠️ <strong>連動影響提醒：</strong>${escapeHtml([selOpt.impactWarning, selOpt.nextDayImpact].filter(Boolean).join('｜'))}</div>`
          : '';

        return `
          <section id="lodging-night-${escapeAttr(night.key)}" class="card stack-sm">
            <div class="flex-between flex-wrap gap-3">
              <div class="flex-wrap gap-2">
                <h3>${escapeHtml(night.label)}</h3>
                <span class="pill ${night.isSelfCook ? 'pill-emerald' : 'pill-amber'}">${escapeHtml(night.type)}</span>
                ${night.nights > 1 ? `<span class="pill pill-purple">連住 ${night.nights} 晚</span>` : ''}
              </div>

              <div class="flex-wrap gap-2 no-print">
                ${night.locked
                  ? `<span class="pill pill-emerald">🔒 已鎖定</span>${appState.lodgingFilter === 'all' ? `<button type="button" class="btn btn-ghost btn-sm" onclick="toggleLockedNight('${escapeAttr(night.key)}')">收合 ▴</button>` : ''}`
                  : `
                    <select class="status-select" aria-label="${escapeAttr(night.key)} 決策進度" onchange="setLodgingStatus('${escapeAttr(night.key)}', this.value)">
                      <option value="pending" ${curStatus === 'pending' ? 'selected' : ''}>🟡 待討論</option>
                      <option value="decided" ${curStatus === 'decided' ? 'selected' : ''}>🟢 已拍板</option>
                      <option value="booked" ${curStatus === 'booked' ? 'selected' : ''}>🔵 已下訂</option>
                    </select>
                    <input type="text" class="note-input" maxlength="120" value="${escapeAttr(curNote)}" placeholder="群組備註（同步至 LINE 摘要）" aria-label="${escapeAttr(night.key)} 討論備註" oninput="setLodgingNote('${escapeAttr(night.key)}', this.value)" />
                  `}
              </div>
            </div>

            ${impactBanner}

            <div class="${gridCls}">
              ${night.options.map((opt, idx) => {
                const isSel = idx === selIdx;
                const twd = Math.round(opt.priceIsk * rate);
                const multiTotalIsk = opt.priceIsk * night.nights;
                const multiTotalTwd = Math.round(multiTotalIsk * rate);
                const firstUrl = (opt.links && opt.links.length) ? opt.links[0].url : '';

                // 與首選之單人總價差
                const diffIsk = (opt.priceIsk - baseOpt.priceIsk) * night.nights;
                const diffTwd = Math.round(diffIsk * rate);
                const nightsHint = night.nights > 1 ? `(${night.nights}晚)` : '';
                let deltaBadge = '<span class="delta-badge delta-base">基準首選</span>';
                if (idx > 0) {
                  if (diffIsk < 0) deltaBadge = `<span class="delta-badge delta-save">省 NT$${Math.abs(diffTwd).toLocaleString()}${nightsHint}</span>`;
                  else if (diffIsk > 0) deltaBadge = `<span class="delta-badge delta-add">+NT$${diffTwd.toLocaleString()}${nightsHint}</span>`;
                  else deltaBadge = '<span class="delta-badge delta-base">與首選同價</span>';
                }

                return `
                  <div class="vote-card ${isSel ? 'selected' : ''} ${night.locked ? 'locked' : ''} stack-sm"
                       data-lodging-focus="${escapeAttr(night.key)}_${idx}"
                       role="button"
                       tabindex="0"
                       aria-pressed="${isSel ? 'true' : 'false'}"
                       onclick="selectLodgingOption('${escapeAttr(night.key)}', ${idx})"
                       onkeydown="handleCardKeydown(event, () => selectLodgingOption('${escapeAttr(night.key)}', ${idx}))">

                    <div class="flex-between gap-2">
                      <strong>${escapeHtml(opt.name)}</strong>
                      <span class="pill ${isSel ? 'pill-cyan' : 'pill-slate'}">${isSel ? '✓ 已選' : '選擇'}</span>
                    </div>

                    <div class="flex-wrap gap-2">
                      <span class="pill pill-slate">${escapeHtml(opt.badge)}</span>
                      ${deltaBadge}
                    </div>

                    ${opt.bookedInfo ? `
                      <div class="booked-strip">
                        <div class="booked-strip-head">
                          <span>📌 已預訂｜4 人含稅 NT$${opt.bookedInfo.totalTwd.toLocaleString()}</span>
                        </div>
                        <div class="booked-strip-cancel">如不考慮，最遲 ${escapeHtml(opt.bookedInfo.cancelDeadline)} 前免費取消</div>
                      </div>
                    ` : ''}

                    ${renderSpecChips(opt.specs)}

                    <p><small>${escapeHtml(opt.config)}</small></p>
                    <div class="card-sub"><small>${escapeHtml(opt.note)}</small></div>

                    <div class="flex-wrap gap-2">
                      ${(opt.links || []).map(lk => `<a href="${escapeAttr(lk.url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" onkeydown="event.stopPropagation()" class="link-pill">${escapeHtml(lk.label)} ↗</a>`).join('')}
                      ${placeLinkPill(opt.mapQuery)}
                      <button type="button" class="link-pill no-print" onclick="event.stopPropagation(); openPreviewByRef('lodging', '${escapeAttr(night.key)}', ${idx})" onkeydown="event.stopPropagation()">🖼️ 實景</button>
                      ${firstUrl ? `<button type="button" class="link-pill no-print" data-copy-url="${escapeAttr(firstUrl)}" data-copy-msg="已複製住宿網址！" onclick="event.stopPropagation(); copyFromAttr(this)" onkeydown="event.stopPropagation()" title="複製房源網址">📋 複製</button>` : ''}
                    </div>

                    <div class="flex-between flex-wrap gap-2">
                      <span>單人每晚</span>
                      <strong>ISK ${opt.priceIsk.toLocaleString()} <small>(≈NT$${twd.toLocaleString()})</small></strong>
                    </div>
                    ${night.nights > 1 ? `
                      <div class="flex-between flex-wrap gap-2">
                        <span>${night.nights} 晚合計／人</span>
                        <strong>ISK ${multiTotalIsk.toLocaleString()} <small>(≈NT$${multiTotalTwd.toLocaleString()})</small></strong>
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          </section>
        `;
      }).join('');
    }

    // ==================== 10. 第 5 頁：拆店美食指南與拍板互動 ====================
    const FOOD_CATS = [
      { id: 'all', label: '全部' },
      { id: 'main', label: '主打午晚餐' },
      { id: 'budget', label: '平實快速' },
      { id: 'brunch', label: '早午餐' },
      { id: 'supermarket', label: '超市採買' }
    ];
    const FOOD_REGIONS = [
      { id: 'all', label: '全部區段' },
      { id: 'nw', label: '西北部 (D1–D4)' },
      { id: 'se', label: '東南部 (D5–D7)' },
      { id: 'sg', label: '南岸黃金圈 (D8–D10)' },
      { id: 'rk', label: '雷市與機場 (D11–D12)' }
    ];
    const FOOD_DAYS = ['all', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12'];

    function setFoodDay(dayKey) {
      appState.foodDay = dayKey;
      if (dayKey !== 'all') appState.foodRegion = 'all';
      renderFoodGuide();
    }

    function setFoodCat(id) {
      appState.foodCat = id;
      renderFoodGuide();
    }

    function setFoodRegion(id) {
      appState.foodRegion = id;
      if (id !== 'all') appState.foodDay = 'all';
      renderFoodGuide();
    }

    function toggleFoodBookingOnly() {
      appState.foodBookingOnly = !appState.foodBookingOnly;
      renderFoodGuide();
    }

    function setFoodSearch(val) {
      appState.foodSearch = val || '';
      renderFoodGuide();
    }

    function togglePickRestaurant(restId) {
      const rest = RESTAURANTS_DATA.find(r => r.id === restId);
      if (!rest || rest.mealSlot === 'supermarket') return;
      const slotKey = `${rest.dayKey}_${rest.mealSlot}`;
      if (appState.pickedRestaurants[slotKey] === restId) {
        delete appState.pickedRestaurants[slotKey];
        showToast(`已取消「${rest.name}」的本餐拍板`);
      } else {
        appState.pickedRestaurants[slotKey] = restId;
        showToast(`已將「${rest.name}」設為 ${rest.dayKey} 本餐拍板！`);
      }
      renderFoodGuide();
      renderDayCards();
      renderBudget();
      persistState();
    }

    function toggleRemovedShops() {
      const drawer = document.getElementById('removed-shops-drawer');
      const toggle = document.getElementById('removed-shops-toggle');
      if (!drawer || !toggle) return;
      const next = !drawer.classList.contains('open');
      drawer.classList.toggle('open', next);
      toggle.setAttribute('aria-expanded', String(next));
    }

    function renderRemovedShopsLog() {
      const countEl = document.getElementById('removed-shops-count');
      const listEl = document.getElementById('removed-shops-list');
      if (!listEl || typeof REMOVED_SHOPS_LOG === 'undefined') return;
      if (countEl) countEl.textContent = String(REMOVED_SHOPS_LOG.length);
      listEl.innerHTML = REMOVED_SHOPS_LOG.map(item => `
        <div class="card-sub stack-sm">
          <div class="flex-between gap-2">
            <strong>${escapeHtml(item.name)}</strong>
            <span class="pill pill-rose">${escapeHtml(item.day)}</span>
          </div>
          <p><small>${escapeHtml(item.reason)}</small></p>
        </div>
      `).join('');
    }

    function renderFoodGuide() {
      const rate = appState.exchangeRate;

      const dayBar = document.getElementById('food-day-filters');
      if (dayBar) {
        dayBar.innerHTML = FOOD_DAYS.map(dk => `
          <button type="button" class="tab-btn ${appState.foodDay === dk ? 'active' : ''}" onclick="setFoodDay('${dk}')">${dk === 'all' ? '全部天數' : dk}</button>
        `).join('');
      }

      const catBar = document.getElementById('food-cat-filters');
      if (catBar) {
        catBar.innerHTML = FOOD_CATS.map(c => `
          <button type="button" class="pill-btn ${appState.foodCat === c.id ? 'active' : ''}" onclick="setFoodCat('${c.id}')">${escapeHtml(c.label)}</button>
        `).join('');
      }

      const regBar = document.getElementById('food-region-filters');
      if (regBar) {
        regBar.innerHTML = FOOD_REGIONS.map(r => `
          <button type="button" class="pill-btn ${appState.foodRegion === r.id ? 'active' : ''}" onclick="setFoodRegion('${r.id}')">${escapeHtml(r.label)}</button>
        `).join('');
      }

      const bookBtn = document.getElementById('food-booking-only-btn');
      if (bookBtn) {
        bookBtn.classList.toggle('active', appState.foodBookingOnly);
        bookBtn.setAttribute('aria-pressed', String(appState.foodBookingOnly));
      }

      const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const q = norm(appState.foodSearch).trim();
      const filtered = RESTAURANTS_DATA.filter(item => {
        const matchDay = appState.foodDay === 'all' || item.dayKey === appState.foodDay;
        const matchCat = appState.foodCat === 'all' || item.cat === appState.foodCat;
        const matchReg = appState.foodRegion === 'all' || item.region === appState.foodRegion;
        const matchBook = !appState.foodBookingOnly || item.booking === 'required' || item.booking === 'recommended';
        const matchSearch = !q || norm([item.name, item.town, item.regionLabel, item.mustOrder, item.note, item.dayKey, item.priceText]
          .filter(Boolean).join(' ')).includes(q);
        return matchDay && matchCat && matchReg && matchBook && matchSearch;
      });

      const statsEl = document.getElementById('food-stats-badge');
      if (statsEl) {
        const pickedCount = Object.keys(appState.pickedRestaurants).length;
        statsEl.textContent = `顯示 ${filtered.length} / ${RESTAURANTS_DATA.length} 家｜已拍板 ${pickedCount} 餐`;
      }

      const catPillMap = {
        main: 'pill-amber',
        budget: 'pill-emerald',
        brunch: 'pill-cyan',
        supermarket: 'pill-purple'
      };
      const mealLabelMap = {
        lunch: '午餐',
        dinner: '晚餐',
        brunch: '早午餐',
        supermarket: '超市'
      };
      const bookingPillMap = {
        required: 'pill-rose',
        recommended: 'pill-amber',
        no_booking: 'pill-purple',
        walkin: 'pill-emerald',
        none: 'pill-slate'
      };

      const grid = document.getElementById('food-guide-grid');
      if (!grid) return;

      if (!filtered.length) {
        grid.innerHTML = `<div class="card">此篩選條件下無對應店家，請放寬單日、類別或預約篩選條件。</div>`;
        return;
      }

      grid.innerHTML = filtered.map(item => {
        const twd = Math.round(item.priceIsk * rate);
        const slotKey = `${item.dayKey}_${item.mealSlot}`;
        const isPicked = appState.pickedRestaurants[slotKey] === item.id;
        const canPick = item.mealSlot !== 'supermarket';

        return `
          <article class="food-card ${isPicked ? 'picked' : ''} stack-sm">
            <div class="flex-between flex-wrap gap-2">
              <div class="flex-wrap gap-2">
                <span class="pill ${catPillMap[item.cat] || 'pill-slate'}">${escapeHtml(mealLabelMap[item.mealSlot] || item.mealSlot)}</span>
                ${item.bookingLabel ? `<span class="pill ${bookingPillMap[item.booking] || 'pill-slate'}">${escapeHtml(item.bookingLabel)}</span>` : ''}
              </div>
              <button type="button" class="pill-btn no-print" onclick="jumpToDayByKey('${escapeAttr(item.dayKey)}')" title="點擊跳回第 3 頁 ${escapeAttr(item.dayKey)} 時間軸">
                ${escapeHtml(item.dayLabel)} ↗
              </button>
            </div>

            <h4>${escapeHtml(item.name)}</h4>
            <p>${escapeHtml(item.desc)}</p>

            ${(item.tags && item.tags.length) ? `<div class="spec-row">${item.tags.map(t => `<span class="spec-chip">${escapeHtml(t)}</span>`).join('')}</div>` : ''}
            ${item.hours ? `<small>🕒 ${escapeHtml(item.hours)}</small>` : ''}
            ${item.warn ? `<div class="card-sub"><small>${escapeHtml(item.warn)}</small></div>` : ''}

            <div class="flex-between flex-wrap gap-2">
              <strong>ISK ${item.priceIsk.toLocaleString()} <small>/ ${escapeHtml(item.priceUnit || '人')} (≈NT$${twd.toLocaleString()})</small></strong>
            </div>

            <div class="flex-wrap gap-2">
              ${placeLinkPill(item.mapQuery, '📍 Maps')}
              ${item.bookingUrl ? `<a href="${escapeAttr(item.bookingUrl)}" target="_blank" rel="noopener noreferrer" class="link-pill">📅 官網／訂位 ↗</a>` : ''}
              ${canPick ? `
                <button type="button" class="pill-btn no-print ${isPicked ? 'active' : ''}" onclick="togglePickRestaurant('${escapeAttr(item.id)}')" aria-pressed="${isPicked ? 'true' : 'false'}">
                  ${isPicked ? '★ 已拍板本餐' : '⭐ 設為本餐拍板'}
                </button>
              ` : ''}
            </div>
          </article>
        `;
      }).join('');
    }

    // ==================== 11. 第 6 頁：核心體驗、D7 快艇、溫泉與天候應變（修復巢狀 label Bug） ====================
    function setBoatMode(id) {
      appState.boatMode = id;
      renderSlide6();
      renderSlide1Dynamic();
      renderMapsOverviewTable();
      renderDayCards();
      renderBudget();
      persistState();

      const focusEl = document.querySelector(`[data-boat-focus="${id}"]`);
      if (focusEl && typeof focusEl.focus === 'function') focusEl.focus({ preventScroll: true });
    }

    function toggleSetItem(setName, id) {
      const targetSet = appState[setName];
      if (!targetSet) return;
      if (targetSet.has(id)) targetSet.delete(id);
      else targetSet.add(id);

      renderSlide6();
      renderSlide1Dynamic();
      renderMapsOverviewTable();
      renderDayCards();
      renderBudget();
      persistState();

      const chk = document.getElementById(`chk-${id}`);
      if (chk && typeof chk.focus === 'function') chk.focus({ preventScroll: true });
    }

    function toggleReplacePerlan(checked) {
      appState.replacePerlanWithVolcano = Boolean(checked);
      renderSlide6();
      renderSlide1Dynamic();
      renderMapsOverviewTable();
      renderDayCards();
      renderBudget();
      persistState();

      const subChk = document.getElementById('chk-replace-perlan');
      if (subChk && typeof subChk.focus === 'function') subChk.focus({ preventScroll: true });
    }

    function renderSlide6() {
      const rate = appState.exchangeRate;
      const gTwdEl = document.getElementById('glacier-adv-twd');
      if (gTwdEl) gTwdEl.textContent = `≈ NT$${Math.round(GLACIER_ADV_ISK * rate).toLocaleString()} / 人`;

      const boatGrid = document.getElementById('boat-options-grid');
      if (boatGrid) {
        const boatDiffTwd = Math.round((BOAT_MODES[0].priceIsk - BOAT_MODES[1].priceIsk) * rate);
        boatGrid.innerHTML = BOAT_MODES.map(m => {
          const active = appState.boatMode === m.id;
          const twd = Math.round(m.priceIsk * rate);
          const badgeText = m.id === 'backup' ? `省 NT$${boatDiffTwd.toLocaleString()} / 人・免費停車` : m.badge;
          return `
            <div class="vote-card ${active ? 'selected' : ''} stack-sm"
                 data-boat-focus="${escapeAttr(m.id)}"
                 role="button"
                 tabindex="0"
                 aria-pressed="${active ? 'true' : 'false'}"
                 onclick="setBoatMode('${escapeAttr(m.id)}')"
                 onkeydown="handleCardKeydown(event, () => setBoatMode('${escapeAttr(m.id)}'))">
              <div class="flex-between flex-wrap gap-2">
                <strong>${escapeHtml(m.title)}</strong>
                <span class="pill ${active ? 'pill-cyan' : 'pill-slate'}">${escapeHtml(badgeText)}</span>
              </div>
              <p>${escapeHtml(m.detail)}</p>
              <div class="flex-between flex-wrap gap-2">
                ${placeLinkPill(m.mapQuery)}
                <strong>ISK ${m.priceIsk.toLocaleString()}（≈NT$${twd.toLocaleString()}）</strong>
              </div>
            </div>
          `;
        }).join('');
      }

      const volcanoReplacedPerlan = appState.selectedMuseums.has('mus_volcano') && appState.replacePerlanWithVolcano;

      // 徹底修復巢狀 <label> Bug：外層改用 <div>，每個 checkbox 獨立對應自己的 <label for="...">
      const buildCheckCard = (item, setName, previewKind) => {
        const checked = appState[setName].has(item.id);
        const twd = Math.round(item.priceIsk * rate);
        const isPerlanReplaced = item.id === 'act_perlan' && volcanoReplacedPerlan;

        const extraVolcano = item.id === 'mus_volcano' && checked ? `
          <div class="card-sub flex-row gap-2">
            <input id="chk-replace-perlan" type="checkbox" ${appState.replacePerlanWithVolcano ? 'checked' : ''} onchange="toggleReplacePerlan(this.checked)" />
            <label for="chk-replace-perlan">勾選此項時自動取代 D12 珍珠樓（折抵 ISK 7,300）</label>
          </div>
        ` : '';

        return `
          <div class="check-card ${checked ? 'checked' : ''} ${isPerlanReplaced ? 'replaced' : ''} stack-sm">
            <div class="flex-between gap-2">
              <div class="flex-row gap-2">
                <input id="chk-${escapeAttr(item.id)}" type="checkbox" ${checked ? 'checked' : ''} onchange="toggleSetItem('${setName}', '${escapeAttr(item.id)}')" />
                <label for="chk-${escapeAttr(item.id)}"><strong>${escapeHtml(item.name)}</strong></label>
              </div>
              <div class="flex-row gap-2">
                ${placeLinkPill(item.mapQuery)}
                ${item.preview ? `<button type="button" class="link-pill no-print" onclick="openPreviewByRef('${previewKind}', '${escapeAttr(item.id)}')">🖼️ 實景</button>` : ''}
              </div>
            </div>

            <label for="chk-${escapeAttr(item.id)}">
              <p><small>${escapeHtml(item.desc)}</small></p>
              ${item.prereq ? `<div class="pill pill-amber">⚠️ ${escapeHtml(item.prereq)}</div>` : ''}
            </label>

            <div class="flex-between flex-wrap gap-2">
              ${isPerlanReplaced
                ? `<span class="pill pill-purple">🔥 已由岩漿庫取代（不重複計費）</span><del>ISK ${item.priceIsk.toLocaleString()}</del>`
                : `<strong>ISK ${item.priceIsk.toLocaleString()} <small>(≈NT$${twd.toLocaleString()})</small></strong>`}
            </div>
            ${extraVolcano}
          </div>
        `;
      };

      const coreEl = document.getElementById('core-activities-list');
      const sprEl = document.getElementById('optional-springs-list');
      const musEl = document.getElementById('optional-museums-list');
      if (coreEl) coreEl.innerHTML = CORE_ACTIVITIES.map(a => buildCheckCard(a, 'selectedCore', 'core')).join('');
      if (sprEl) sprEl.innerHTML = OPTIONAL_SPRINGS.map(s => buildCheckCard(s, 'selectedSprings', 'spring')).join('');
      if (musEl) musEl.innerHTML = OPTIONAL_MUSEUMS.map(m => buildCheckCard(m, 'selectedMuseums', 'museum')).join('');

      const weatherTbody = document.getElementById('weather-matrix-tbody');
      if (weatherTbody) {
        weatherTbody.innerHTML = WEATHER_BACKUPS.map(row => `
          <tr>
            <td><strong>${escapeHtml(row.day)}</strong></td>
            <td><span class="pill pill-amber">${escapeHtml(row.trigger)}</span></td>
            <td>${escapeHtml(row.action)}</td>
          </tr>
        `).join('');
      }
    }

    // ==================== 12. 第 7 頁：即時試算器、SVG 甜甜圈圖與全動態 LINE 摘要 ====================
    function syncRateControls() {
      const rate = appState.exchangeRate;
      const slider = document.getElementById('exchange-rate-slider');
      const label = document.getElementById('exchange-rate-label');
      const badge = document.getElementById('global-rate-badge');
      if (slider) slider.value = rate.toFixed(3);
      if (label) label.textContent = rate.toFixed(3);
      if (badge) badge.textContent = `1 ISK = ${rate.toFixed(3)} NT$`;
    }

    // 效能優化：拖曳過程僅重繪第 7 頁與全域徽章；放開時才同步重繪第 4/5/6 頁與保存
    function onRateInput(val) {
      const parsed = parseFloat(val);
      if (isNaN(parsed) || parsed <= 0) return;
      appState.exchangeRate = parsed;
      syncRateControls();
      renderSlide1Dynamic();
      renderBudget();
    }

    function onRateCommit(val) {
      const parsed = parseFloat(val);
      if (isNaN(parsed) || parsed <= 0) return;
      appState.exchangeRate = parsed;
      syncRateControls();
      renderLodgingVoting();
      renderFoodGuide();
      renderSlide6();
      renderDayCards();
      renderBudget();
      persistState();
    }

    function setDiningStyle(style) {
      if (!DINING_ISK[style]) return;
      appState.diningStyle = style;
      renderBudget();
      persistState();
    }

    function renderBudget() {
      const rate = appState.exchangeRate;

      document.querySelectorAll('.dining-btn').forEach(btn => {
        const active = btn.dataset.style === appState.diningStyle;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });

      // 1. 12 晚住宿合計
      let lodgingIsk = 0;
      const lodgingLines = [];
      const statusTextMap = { pending: '', decided: ' [已拍板]', booked: ' [已下訂]' };
      LODGING_DATA.forEach(n => {
        const opt = n.options[appState.selectedLodging[n.key] || 0];
        lodgingIsk += opt.priceIsk * n.nights;
        const cleanName = formatCleanLodgingName(opt);
        const stTag = n.locked ? ' [鎖定]' : (statusTextMap[appState.lodgingStatus[n.key]] || '');
        const cancelStr = opt.bookedInfo ? `（已預訂 NT$${opt.bookedInfo.totalTwd.toLocaleString()}｜最遲 ${opt.bookedInfo.cancelDeadline} 前免費取消）` : '';
        const noteStr = (appState.lodgingNotes[n.key] || '').trim();
        lodgingLines.push(`・${n.key}: ${cleanName}${stTag}${cancelStr}${noteStr ? `（備註：${noteStr}）` : ''}`);
      });

      // 2. 核心活動 + D7 冰川 + D7 快艇
      const boatObj = BOAT_MODES.find(m => m.id === appState.boatMode) || BOAT_MODES[0];
      const volcanoChecked = appState.selectedMuseums.has('mus_volcano');
      const perlanReplaced = volcanoChecked && appState.replacePerlanWithVolcano;

      let coreIsk = GLACIER_ADV_ISK + boatObj.priceIsk;
      const includedCoreNames = ['D7 5–6h 進階冰川', boatObj.id === 'primary' ? 'D7 傑古沙龍快艇' : 'D7 小冰河湖快艇'];
      const excludedCoreNames = [];
      let activeCoreCount = 0;

      CORE_ACTIVITIES.forEach(a => {
        if (appState.selectedCore.has(a.id)) {
          if (a.id === 'act_perlan' && perlanReplaced) {
            return;
          }
          coreIsk += a.priceIsk;
          includedCoreNames.push(a.name);
          activeCoreCount += 1;
        } else {
          excludedCoreNames.push(a.name);
        }
      });

      // 3. 選配溫泉與展館
      let optIsk = 0;
      const optLines = [];
      OPTIONAL_SPRINGS.forEach(s => {
        if (appState.selectedSprings.has(s.id)) {
          optIsk += s.priceIsk;
          optLines.push(`・${s.name} (ISK ${s.priceIsk.toLocaleString()})`);
        }
      });
      OPTIONAL_MUSEUMS.forEach(m => {
        if (appState.selectedMuseums.has(m.id)) {
          optIsk += m.priceIsk;
          const extra = (m.id === 'mus_volcano' && perlanReplaced) ? '【已自動取代 D12 珍珠樓，折抵 ISK 7,300】' : '';
          optLines.push(`・${m.name} (ISK ${m.priceIsk.toLocaleString()})${extra}`);
        }
      });

      // 4. 餐飲
      const diningIsk = DINING_ISK[appState.diningStyle];
      const styleLabel = appState.diningStyle === 'gourmet' ? '美食升級' : appState.diningStyle === 'budget' ? '精省平實' : '均衡標準';

      const coreSubNote = excludedCoreNames.length
        ? `（已排除 ${excludedCoreNames.length} 項）`
        : perlanReplaced
          ? '（珍珠樓由岩漿庫取代）'
          : `（${activeCoreCount}/${CORE_ACTIVITIES.length} 項全選）`;

      const items = [
        { label: '國際來回機票（已實付）', shortLabel: '機票', isk: null, twd: FIXED_COSTS.flightTwd, color: '#6C7885' },
        { label: '自駕租車 11 天（Kia Sorento 4x4・已確認）', shortLabel: '租車', isk: FIXED_COSTS.carIsk, twd: Math.round(FIXED_COSTS.carIsk * rate), color: '#0E667A' },
        { label: `油資、停車與門票（依 ${TOTAL_KM.toLocaleString()} km 四人平分估算）`, shortLabel: '油資停車', isk: FIXED_COSTS.fuelParkIsk, twd: Math.round(FIXED_COSTS.fuelParkIsk * rate), color: '#4A8BA3' },
        { label: '12 晚住宿總計（即時連動第 4 頁表決）', shortLabel: '12晚住宿', isk: lodgingIsk, twd: Math.round(lodgingIsk * rate), color: '#2B6B57' },
        { label: `必選體驗：冰川＋${boatObj.id === 'primary' ? '傑古沙龍快艇' : '小冰河湖備案'}${coreSubNote}`, shortLabel: '必選體驗', isk: coreIsk, twd: Math.round(coreIsk * rate), color: '#B86228' },
        { label: `隨緣溫泉與選配展館（共 ${optLines.length} 項）`, shortLabel: '溫泉展館', isk: optIsk, twd: Math.round(optIsk * rate), color: '#52667A' },
        { label: `13 天餐飲與超市採買（${styleLabel}）`, shortLabel: '13天餐飲', isk: diningIsk, twd: Math.round(diningIsk * rate), color: '#A4383F' }
      ];

      const totalIsk = FIXED_COSTS.carIsk + FIXED_COSTS.fuelParkIsk + lodgingIsk + coreIsk + optIsk + diningIsk;
      const totalTwd = items.reduce((sum, i) => sum + i.twd, 0);
      // 四人總預算改依總 ISK × 4 精算，避免單人分項四捨五入誤差被放大 4 倍
      const fourPersonTwd = Math.round(totalIsk * 4 * rate) + FIXED_COSTS.flightTwd * 4;

      const listEl = document.getElementById('budget-breakdown-list');
      if (listEl) {
        listEl.innerHTML = items.map(i => `
          <div class="card-sub flex-between gap-3">
            <div class="flex-row gap-2">
              <span style="width:10px;height:10px;border-radius:50%;display:inline-block;flex-shrink:0;background:${i.color};"></span>
              <span>${escapeHtml(i.label)}</span>
            </div>
            <div style="text-align:right;white-space:nowrap;">
              <strong>NT$${i.twd.toLocaleString()}</strong>
              <div><small>${i.isk !== null ? `ISK ${i.isk.toLocaleString()}` : '台幣實付'}</small></div>
            </div>
          </div>
        `).join('');
      }

      const iskEl = document.getElementById('budget-total-isk');
      const twdEl = document.getElementById('budget-total-twd');
      const fourEl = document.getElementById('budget-four-twd');
      if (iskEl) iskEl.textContent = `當地花費合計 ISK ${totalIsk.toLocaleString()}（匯率 ${rate.toFixed(3)}・分項四捨五入加總）`;
      if (twdEl) twdEl.textContent = `NT$${totalTwd.toLocaleString()}`;
      if (fourEl) fourEl.textContent = `NT$${fourPersonTwd.toLocaleString()}`;

      // 同步第 1 頁與底部浮條即時預算
      const s1Twd = document.getElementById('s1-per-person-twd');
      const s1Four = document.getElementById('s1-four-twd');
      const footerTwd = document.getElementById('footer-per-person-twd');
      if (s1Twd) s1Twd.textContent = `NT$${totalTwd.toLocaleString()}`;
      if (s1Four) s1Four.textContent = `四人合計約 NT$${fourPersonTwd.toLocaleString()} → 點看明細`;
      if (footerTwd) footerTwd.textContent = `NT$${totalTwd.toLocaleString()}`;
      const headerTwd = document.getElementById('header-per-person-twd');
      if (headerTwd) headerTwd.textContent = `NT$${totalTwd.toLocaleString()}`;

      // 渲染純內聯 SVG 甜甜圈圖
      const donutEl = document.getElementById('budget-donut-container');
      if (donutEl && typeof renderBudgetDonutSVG === 'function') {
        renderBudgetDonutSVG(donutEl, items, totalTwd);
      }

      // 動態組裝 LINE 群組表決摘要（絕不寫死與表決矛盾的選項）
      const d7Stay = getSelectedLodging('D7');
      const d10Stay = getSelectedLodging('D10');
      const hasSilfra = appState.selectedCore.has('act_silfra');
      const d10SideLabel = d10Stay && d10Stay.side === 'east' ? '東側黃金圈' : '西側自煮';

      // 已拍板餐廳與必預約提醒
      const pickedRestLines = Object.keys(appState.pickedRestaurants).map(slotKey => {
        const r = RESTAURANTS_DATA.find(item => item.id === appState.pickedRestaurants[slotKey]);
        if (!r) return null;
        const reqTag = r.booking === 'required' ? '（⚠️必提早訂位）' : r.booking === 'recommended' ? '（建議訂位）' : '';
        return `・${r.dayKey} ${r.mealSlot === 'dinner' ? '晚餐' : r.mealSlot === 'brunch' ? '早午餐' : '午餐'}：${r.name}${reqTag}`;
      }).filter(Boolean);

      const mustBookFallback = RESTAURANTS_DATA
        .filter(r => r.booking === 'required')
        .map(r => `${r.dayKey} ${r.name}`);

      const summaryLines = [
        '🇮🇸【2027 冰島 13 天順時針環島｜互動表決摘要】',
        `📅 日期：2027/09/15 (三) – 09/27 (一)｜4 人（Kia Sorento 4x4・約 ${TOTAL_KM.toLocaleString()} km）`,
        '✨ 目前關鍵定案：',
        `  • D7：Glacier Adventure 5–6h 冰川＋${boatObj.id === 'primary' ? '傑古沙龍 17:10 快艇' : '小冰河湖快艇備案'}＋${d7Stay ? d7Stay.cleanName : ''}`,
        `  • D10–D11：D10 住 ${d10Stay ? d10Stay.cleanName : ''}（${d10SideLabel}）｜D11 ${hasSilfra ? 'DIVE.IS Silfra 浮潛直進雷市' : '不參加浮潛，直接進雷市慢遊'}`,
        ...(perlanReplaced ? ['  • D12：已勾選 Inside the Volcano 岩漿庫並自動取代珍珠樓（折抵 ISK 7,300）'] : []),
        `💰 每人預估總旅費：約 NT$${totalTwd.toLocaleString()}（四人精算總預算約 NT$${fourPersonTwd.toLocaleString()}｜匯率 ${rate.toFixed(3)}）`,
        `🍽️ 餐飲風格：${styleLabel}（ISK ${diningIsk.toLocaleString()}）`,
        '',
        '🎯【核心體驗確認】',
        `・已納入：${includedCoreNames.join('、')}`,
        ...(excludedCoreNames.length ? [`・已排除（不計費）：${excludedCoreNames.join('、')}`] : []),
        '',
        '🏡【目前勾選之 12 晚住宿】',
        ...lodgingLines,
        '',
        '🍽️【拍板與必預約餐廳】',
        ...(pickedRestLines.length
          ? pickedRestLines
          : [`・尚未指定個別拍板餐廳（必提前預約提醒：${mustBookFallback.join('、')}）`]),
        '',
        '♨️【已勾選隨緣溫泉與選配展館】',
        ...(optLines.length ? optLines : ['・目前無勾選額外選配']),
        '',
        '※ 實際房價、活動場次、餐廳供餐與營業時間需以各官網最新公告為準。'
      ];

      const preEl = document.getElementById('summary-preview-text');
      if (preEl) preEl.textContent = summaryLines.join('\n');
    }

    // ==================== 13. 剪貼簿與 Toast 通知（修復 execCommand 回傳檢查與 iOS 選取） ====================
    function fallbackCopyText(text, successMsg = '已複製到剪貼簿！') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '0';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try { ta.setSelectionRange(0, text.length); } catch (e) {}
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      document.body.removeChild(ta);
      showToast(ok ? successMsg : '自動複製受瀏覽器限制，請手動選取文字複製。');
    }

    function copyTextWithToast(text, successMsg = '已複製到剪貼簿！') {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text)
          .then(() => showToast(successMsg))
          .catch(() => fallbackCopyText(text, successMsg));
      } else {
        fallbackCopyText(text, successMsg);
      }
    }

    function copyFromAttr(btnEl) {
      if (!btnEl) return;
      const url = btnEl.getAttribute('data-copy-url') || '';
      const msg = btnEl.getAttribute('data-copy-msg') || '已複製網址！';
      if (url) copyTextWithToast(url, msg);
    }

    function copySummaryToClipboard() {
      const preEl = document.getElementById('summary-preview-text');
      const text = preEl ? preEl.textContent : '';
      copyTextWithToast(text, '已複製 LINE 群組表決摘要，可直接貼上討論！');
    }

    let toastTimer = null;
    function showToast(msg) {
      const box = document.getElementById('toast-box');
      const msgEl = document.getElementById('toast-message');
      if (!box || !msgEl) return;
      msgEl.textContent = msg;
      box.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        box.classList.remove('show');
      }, 2800);
    }

    // ==================== 14. 全站初始化 ====================
    function renderAll() {
      syncTotalKmLabels();
      renderSlide1Static();
      renderSlide1Dynamic();
      renderSlideTabs();
      renderMapsOverviewTable();
      renderSlide2ChartsAndMap();
      renderDayPills();
      renderDayCards();
      renderLodgingVoting();
      renderFoodGuide();
      renderRemovedShopsLog();
      renderSlide6();
      renderBudget();
    }

    window.addEventListener('DOMContentLoaded', () => {
      const source = loadPersistedState();
      applyRootDisplayModes();
      syncRateControls();
      renderAll();
      goToSlide(appState.currentSlide, false);
      if (source === 'hash') {
        showToast('已從分享連結載入表決狀態！');
      }
    });

