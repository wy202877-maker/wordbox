(() => {
  'use strict';

  const RECENT_STORAGE_KEY = 'wordbox_recent_searches_v1';
  const Dict = window.WordBoxDict || { BUILTIN_DICT: {}, STARTER_WORDS: [] };
  const Storage = window.WordBoxStorage;
  const SyncLib = window.WordBoxSync;

  const localStore = Storage.createLocalStore();

  let hasLocalApiServer = false;

  const state = {
    activeTab: 'lookup',
    currentLookup: null,
    recentSearches: loadRecentSearches(),
    words: [],
    notebooks: [Storage.DEFAULT_NOTEBOOK],
    notebookFilters: {
      search: '',
      status: 'all',
      notebook: 'all',
    },
    stats: localStore.getStats(),
    quizConfig: {
      mode: 'smart',
      count: '10',
      notebook: 'all',
      autoSpeak: true,
    },
    quiz: {
      active: false,
      questions: [],
      index: 0,
      answered: false,
      correctCount: 0,
      history: [],
    },
    syncDraftProvider: 'supabase',
    expandedWordIds: new Set(),
    suggestTimer: null,
    suggestIndex: -1,
    suggestions: [],
  };

  // --- DOM Helpers ---
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => [...document.querySelectorAll(sel)];

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, type = 'default') {
    const container = $('#toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type === 'success' ? 'is-success' : type === 'error' ? 'is-error' : ''}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2400);
  }

  // --- 云同步客户端 ---
  const cloudSync = SyncLib.createCloudSyncClient({
    store: localStore,
    isLocalServer: () => hasLocalApiServer,
    onStatusChange(status, label, detail) {
      const dot = $('#sync-status-dot');
      const text = $('#sync-status-text');
      const pill = $('#open-sync-btn');
      if (dot) {
        dot.className = `sync-dot is-${status}`;
      }
      if (text) {
        text.textContent = label || '云同步';
      }
      if (pill) {
        pill.title = detail ? `同步失败：${detail}` : '跨端云同步设置（手机与电脑全天候互通）';
      }
      if (status === 'synced') {
        refreshAllUI();
      }
      updateSyncLastTimeLabel();
    },
  });

  function updateSyncLastTimeLabel() {
    const cfg = cloudSync.loadSyncConfig();
    const el = $('#sync-last-time');
    if (!el) return;
    const lastErr = cloudSync.getLastError();
    if (lastErr) {
      el.textContent = `最近一次同步失败：${lastErr}`;
      el.style.color = 'var(--danger)';
      return;
    }
    el.style.color = '';
    if (cfg.provider === 'none' || !cloudSync.isEnabled()) {
      el.textContent = '当前为本地存储模式，配置云同步后手机与电脑可全天候自动互通';
    } else if (cfg.lastSyncedAt) {
      const d = new Date(cfg.lastSyncedAt);
      const timeStr = `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
      el.textContent = `已启用 ${cfg.provider === 'supabase' ? 'Supabase' : '自定义云服务'} 同步 · 上次同步：${timeStr}`;
    } else {
      el.textContent = `已配置 ${cfg.provider === 'supabase' ? 'Supabase' : '自定义云服务'}，点击“立即同步”开始合并数据`;
    }
  }

  function afterLocalMutation() {
    refreshAllUI();
    cloudSync.scheduleSync(1000);
  }

  // --- 在线查词引擎（优先内置词典 -> 本地缓存 -> 服务端代理 / 直连在线词典） ---
  async function fetchJsonWithTimeout(url, timeoutMs = 4000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function readLookupCache() {
    try {
      return JSON.parse(localStorage.getItem(Storage.CACHE_KEY) || '{}') || {};
    } catch {
      return {};
    }
  }

  function writeLookupCache(key, value) {
    try {
      const cache = readLookupCache();
      cache[key] = value;
      // 最多保留 300 条本地查词缓存
      const keys = Object.keys(cache);
      if (keys.length > 300) {
        delete cache[keys[0]];
      }
      localStorage.setItem(Storage.CACHE_KEY, JSON.stringify(cache));
    } catch {
      // ignore
    }
  }

  function hasTruncatedMeaning(entry) {
    if (!entry) return false;
    if (/\.\.\.|…$/.test(String(entry.primaryZh || '').trim())) return true;
    if (Array.isArray(entry.meanings)) {
      return entry.meanings.some((m) => /\.\.\.|…$/.test(String(m?.zh || '').trim()));
    }
    return false;
  }

  async function lookupDirectOnline(query) {
    const key = query.toLowerCase();

    // 优先使用有道完整词典接口 jsonapi_s（返回完整无截断多词性中文释义、美/英音标、词形变化与双语例句）
    const youdaoFullPromise = fetchJsonWithTimeout(
      `https://dict.youdao.com/jsonapi_s?doctype=json&jsonversion=4&q=${encodeURIComponent(query)}&le=en`,
      4200
    ).then((data) => (data ? Storage.parseYoudaoFullJson(data, query) : null));

    const freeDictPromise = fetchJsonWithTimeout(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(key)}`,
      3500
    ).then((data) => {
      if (!Array.isArray(data) || data.length === 0) return null;
      const entry = data[0];
      let phonetic = entry.phonetic || '';
      let audio = '';
      for (const p of entry.phonetics || []) {
        if (!phonetic && p.text) phonetic = p.text;
        if (!audio && p.audio) audio = p.audio;
      }
      const posMap = {
        noun: 'n.',
        verb: 'v.',
        adjective: 'adj.',
        adverb: 'adv.',
        preposition: 'prep.',
        conjunction: 'conj.',
        pronoun: 'pron.',
        interjection: 'int.',
      };
      const enDefinitions = [];
      const examples = [];
      for (const m of entry.meanings || []) {
        const pos = posMap[m.partOfSpeech] || m.partOfSpeech || '';
        for (const d of (m.definitions || []).slice(0, 2)) {
          if (d.definition) enDefinitions.push({ pos, en: d.definition });
          if (d.example && examples.length < 2) examples.push({ en: d.example, zh: '' });
        }
      }
      return {
        word: entry.word || query,
        phonetic,
        audio,
        enDefinitions: enDefinitions.slice(0, 4),
        examples,
      };
    });

    const [youdaoFull, freeDict] = await Promise.all([youdaoFullPromise, freeDictPromise]);
    let meanings = youdaoFull?.meanings || [];
    let matchedWord = youdaoFull?.word || freeDict?.word || query;
    let phonetic = youdaoFull?.phonetic || freeDict?.phonetic || '';
    let examples =
      youdaoFull?.examples && youdaoFull.examples.length > 0
        ? youdaoFull.examples
        : freeDict?.examples || [];
    let wordForms = youdaoFull?.wordForms || [];

    if (meanings.length === 0) {
      const suggestData = await fetchJsonWithTimeout(
        `https://dict.youdao.com/suggest?num=5&ver=3.0&doctype=json&cache=false&le=en&q=${encodeURIComponent(key)}`,
        3200
      );
      const entries = suggestData?.data?.entries;
      if (Array.isArray(entries) && entries.length > 0) {
        const exact = entries.find((e) => String(e.entry || '').toLowerCase() === key);
        if (exact && exact.explain) {
          meanings = Storage.parseYoudaoExplain(exact.explain);
          matchedWord = exact.entry || matchedWord;
        }
      }
    }

    if (meanings.length === 0) {
      const mmData = await fetchJsonWithTimeout(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(query)}&langpair=en|zh-CN`,
        3500
      );
      const translated = mmData?.responseData?.translatedText;
      if (translated && translated.toLowerCase() !== key && !/MYMEMORY WARNING/i.test(translated)) {
        meanings = [{ pos: '', zh: translated.trim() }];
      }
    }

    if (meanings.length === 0 && !freeDict) {
      return null;
    }

    const result = {
      found: true,
      source: 'online',
      word: matchedWord || query,
      phonetic,
      audio: freeDict?.audio || '',
      meanings:
        meanings.length > 0
          ? meanings
          : [{ pos: '', zh: '（暂未获取到中文释义，可自定义编辑）' }],
      primaryZh:
        meanings.length > 0
          ? Storage.summarizeChineseMeaning(meanings)
          : freeDict?.enDefinitions?.[0]?.en || '',
      wordForms,
      enDefinitions: freeDict?.enDefinitions || [],
      examples,
    };
    writeLookupCache(key, result);
    return result;
  }

  async function lookupWordUnified(rawWord, { forceOnline = false } = {}) {
    const query = String(rawWord || '').trim();
    const key = query.toLowerCase();
    if (!query) return { found: false, word: '', message: '请输入要查询的英语单词' };

    const decorateSaved = (res) => {
      const saved = res.word ? localStore.getWordByText(res.word) : null;
      return {
        ...res,
        inNotebook: Boolean(saved),
        savedWordId: saved?.id || null,
        savedNotebook: saved?.notebook || null,
        savedWordObj: saved || null,
      };
    };

    // 1. 内置离线词典（毫秒级响应）
    if (!forceOnline && Dict.BUILTIN_DICT[key]) {
      const item = Dict.BUILTIN_DICT[key];
      return decorateSaved({
        found: true,
        source: 'builtin',
        word: item.word,
        phonetic: item.phonetic || '',
        audio: '',
        meanings: item.meanings,
        primaryZh: Storage.summarizeChineseMeaning(item.meanings),
        wordForms: [],
        enDefinitions: [],
        examples: item.examples || [],
      });
    }

    // 2. 本地在线查询缓存（自动跳过旧版截断缓存）
    const cache = readLookupCache();
    if (!forceOnline && cache[key] && !hasTruncatedMeaning(cache[key])) {
      return decorateSaved({ ...cache[key], source: 'cache' });
    }

    // 3. 如当前运行在本地/云端 Node 服务端下，优先走 /api/lookup 代理（无跨域限制）
    if (hasLocalApiServer) {
      const fullFlag = forceOnline ? '&full=1' : '';
      const serverData = await fetchJsonWithTimeout(
        `/api/lookup?word=${encodeURIComponent(query)}${fullFlag}`,
        5000
      );
      if (serverData && serverData.found) {
        writeLookupCache(key, serverData);
        return decorateSaved(serverData);
      }
    }

    // 4. 直连在线完整词典（Android APK 内由 CapacitorHttp 原生转发，无 CORS 限制）
    const online = await lookupDirectOnline(query);
    if (online) {
      return decorateSaved(online);
    }

    return decorateSaved({
      found: false,
      word: query,
      source: 'not_found',
      message: `未在词典中找到 “${query}”，你可以检查拼写、检查网络连接，或直接手动填写中文释义加入单词本。`,
      suggestions: localStore.suggest(key, 5),
    });
  }

  // --- 真人发音（支持美音 US / 英音 UK，多源自动回退，适配 Linux / Windows / Android APK） ---
  const ACCENT_KEY = 'wordbox_preferred_accent_v1';
  let preferredAccent = (() => {
    try {
      return localStorage.getItem(ACCENT_KEY) === 'uk' ? 'uk' : 'us';
    } catch {
      return 'us';
    }
  })();

  let currentAudio = null;
  let activeSpeakBtn = null;

  function setPreferredAccent(accent) {
    preferredAccent = accent === 'uk' ? 'uk' : 'us';
    try {
      localStorage.setItem(ACCENT_KEY, preferredAccent);
    } catch {
      // ignore
    }
  }

  function clearSpeakingVisual() {
    if (activeSpeakBtn) {
      activeSpeakBtn.classList.remove('is-speaking');
      activeSpeakBtn = null;
    }
  }

  function playAudioUrl(url) {
    return new Promise((resolve, reject) => {
      if (currentAudio) {
        currentAudio.pause();
        currentAudio.onended = null;
        currentAudio.onerror = null;
        currentAudio = null;
      }
      const audio = new Audio();
      audio.preload = 'auto';
      audio.src = url;
      currentAudio = audio;

      let settled = false;
      const done = (ok, err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        if (ok) resolve();
        else reject(err || new Error('audio failed'));
      };

      const timeoutId = setTimeout(() => {
        if (audio.paused && audio.readyState < 2) {
          audio.pause();
          done(false, new Error('audio timeout'));
        }
      }, 4500);

      audio.onplaying = () => done(true);
      audio.onended = () => clearSpeakingVisual();
      audio.onerror = () => done(false, new Error('audio error'));

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise.then(() => done(true)).catch((err) => done(false, err));
      }
    });
  }

  function speakWithTTS(word, accent = 'us') {
    if (!('speechSynthesis' in window)) return false;
    try {
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      if (!voices || voices.length === 0) return false;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(word);
      utter.lang = accent === 'uk' ? 'en-GB' : 'en-US';
      utter.rate = 0.92;
      utter.onend = () => clearSpeakingVisual();
      utter.onerror = () => clearSpeakingVisual();
      window.speechSynthesis.speak(utter);
      return true;
    } catch {
      return false;
    }
  }

  async function speakWord(word, audioUrl = '', opts = {}) {
    const clean = String(word || '').trim();
    if (!clean) return;
    const accent = opts.accent || preferredAccent;
    const triggerBtn = opts.triggerBtn || null;
    const silentError = Boolean(opts.silentError);

    if (opts.accent) {
      setPreferredAccent(opts.accent);
    }

    clearSpeakingVisual();
    if (triggerBtn) {
      activeSpeakBtn = triggerBtn;
      triggerBtn.classList.add('is-speaking');
    }

    const typeCode = accent === 'uk' ? 1 : 2;
    const candidates = [];
    if (hasLocalApiServer) {
      candidates.push(`/api/tts?word=${encodeURIComponent(clean)}&accent=${accent}`);
    }
    candidates.push(`https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(clean)}&type=${typeCode}`);
    if (audioUrl) {
      candidates.push(audioUrl);
    }

    for (const url of candidates) {
      try {
        await playAudioUrl(url);
        return;
      } catch {
        // try next source
      }
    }

    if (speakWithTTS(clean, accent)) {
      return;
    }

    clearSpeakingVisual();
    if (!silentError) {
      showToast('发音播放失败：请检查网络连接或设备音量', 'error');
    }
  }

  // --- 最近查词缓存 ---
  function loadRecentSearches() {
    try {
      const parsed = JSON.parse(localStorage.getItem(RECENT_STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
    } catch {
      return [];
    }
  }

  function saveRecentSearch(word, zh) {
    const clean = String(word || '').trim();
    if (!clean) return;
    state.recentSearches = [
      { word: clean, zh: zh || '' },
      ...state.recentSearches.filter((item) => item.word.toLowerCase() !== clean.toLowerCase()),
    ].slice(0, 12);
    try {
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(state.recentSearches));
    } catch {
      // ignore
    }
    renderRecentSearches();
  }

  function renderRecentSearches() {
    const section = $('#recent-searches-section');
    const list = $('#recent-searches-list');
    if (state.recentSearches.length === 0) {
      section.classList.add('hidden');
      return;
    }
    section.classList.remove('hidden');
    list.innerHTML = state.recentSearches
      .map(
        (item) =>
          `<button type="button" class="chip" data-recent-word="${escapeHtml(item.word)}">${escapeHtml(item.word)}</button>`
      )
      .join('');
  }

  // --- 视图切换 ---
  function switchTab(tab) {
    state.activeTab = tab;
    $$('.nav-tab, .mobile-tab').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === tab);
    });
    $$('.view').forEach((view) => {
      view.classList.toggle('is-active', view.id === `view-${tab}`);
    });

    if (tab === 'notebook') {
      refreshNotebook();
    } else if (tab === 'review') {
      refreshStats();
      refreshNotebookSelects();
    }
  }

  // --- UI 刷新 ---
  function refreshStats() {
    const stats = localStore.getStats();
    state.stats = stats;
    $('#nav-word-count').textContent = stats.totalWords;
    $('#header-today-count').textContent = stats.todayReviewed;
    $('#stat-total-words').textContent = stats.totalWords;
    $('#stat-mastered-words').textContent = stats.masteredCount;
    $('#stat-today-reviewed').textContent = stats.todayReviewed;
    $('#stat-accuracy').textContent = `${stats.accuracy}%`;
  }

  function refreshNotebook() {
    const data = localStore.listWords({
      notebook: state.notebookFilters.notebook,
      status: state.notebookFilters.status,
      search: state.notebookFilters.search,
    });
    state.words = data.words || [];
    state.notebooks = data.notebooks || [Storage.DEFAULT_NOTEBOOK];
    $('#nav-word-count').textContent = data.total ?? state.words.length;
    $('#notebook-summary').textContent = `共收集 ${data.total ?? state.words.length} 个单词${
      state.words.length !== data.total ? `，当前筛选显示 ${state.words.length} 个` : ''
    }`;
    refreshNotebookSelects();
    renderNotebookList();
  }

  function refreshAllUI() {
    refreshStats();
    refreshNotebook();
    if (state.currentLookup && state.currentLookup.found) {
      const saved = localStore.getWordByText(state.currentLookup.word);
      state.currentLookup = {
        ...state.currentLookup,
        inNotebook: Boolean(saved),
        savedWordId: saved?.id || null,
        savedNotebook: saved?.notebook || null,
      };
      renderLookupResult(state.currentLookup);
    }
  }

  function refreshNotebookSelects() {
    const notebooks = state.notebooks.length > 0 ? state.notebooks : [Storage.DEFAULT_NOTEBOOK];

    const fillSelect = (el, currentVal, includeAll = true) => {
      if (!el) return;
      const options = includeAll
        ? [
            `<option value="all">全部词本</option>`,
            ...notebooks.map((nb) => `<option value="${escapeHtml(nb)}">${escapeHtml(nb)}</option>`),
          ]
        : notebooks.map((nb) => `<option value="${escapeHtml(nb)}">${escapeHtml(nb)}</option>`);
      el.innerHTML = options.join('');
      if (notebooks.includes(currentVal) || (includeAll && currentVal === 'all')) {
        el.value = currentVal;
      }
    };

    fillSelect($('#notebook-category-select'), state.notebookFilters.notebook, true);
    fillSelect($('#quiz-notebook-select'), state.quizConfig.notebook, true);

    const datalist = $('#notebook-datalist');
    if (datalist) {
      datalist.innerHTML = notebooks.map((nb) => `<option value="${escapeHtml(nb)}"></option>`).join('');
    }
  }

  // --- 查词渲染 ---
  async function performLookup(rawWord) {
    const word = String(rawWord || '').trim();
    if (!word) {
      showToast('请输入要查询的英语单词');
      return;
    }

    hideSuggestDropdown();
    $('#lookup-input').value = word;
    $('#lookup-clear-btn').classList.remove('hidden');

    const area = $('#lookup-result-area');
    area.innerHTML = `<div class="card dict-card"><p style="margin:0;color:var(--ink-muted);">正在查询 “${escapeHtml(word)}”...</p></div>`;

    try {
      const result = await lookupWordUnified(word);
      state.currentLookup = result;
      renderLookupResult(result);
      if (result.found) {
        saveRecentSearch(result.word, result.primaryZh);
      }
    } catch (err) {
      area.innerHTML = `<div class="card not-found-card"><h3>查询出错</h3><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  function renderLookupResult(result) {
    const area = $('#lookup-result-area');
    if (!result) {
      area.innerHTML = '';
      return;
    }

    if (!result.found) {
      const suggestionsHtml =
        Array.isArray(result.suggestions) && result.suggestions.length > 0
          ? `<div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
              <span style="font-size:13px;color:var(--ink-muted);">你是不是想找：</span>
              ${result.suggestions
                .map(
                  (s) =>
                    `<button type="button" class="chip" data-quick-word="${escapeHtml(s.word)}">${escapeHtml(s.word)}</button>`
                )
                .join('')}
            </div>`
          : '';

      area.innerHTML = `
        <div class="card not-found-card">
          <h3>未找到 “${escapeHtml(result.word)}”</h3>
          <p>${escapeHtml(result.message || '未命中词典记录，你可以直接填写中文释义并加入单词本。')}</p>
          <form id="inline-manual-add-form" class="inline-add-form">
            <input id="inline-word" type="text" value="${escapeHtml(result.word)}" placeholder="英语单词" required />
            <input id="inline-zh" type="text" placeholder="输入中文释义（如：n. 例子）" required />
            <button class="btn btn-primary" type="submit">加入单词本</button>
          </form>
          ${suggestionsHtml}
        </div>
      `;

      $('#inline-manual-add-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const w = $('#inline-word').value.trim();
        const zh = $('#inline-zh').value.trim();
        if (!w || !zh) return;
        const added = localStore.addWord({ word: w, primaryZh: zh });
        if (added.error) {
          showToast(added.error, 'error');
          return;
        }
        showToast(`已将 “${w}” 加入单词本`, 'success');
        afterLocalMutation();
        performLookup(w);
      });
      return;
    }

    const sourceLabel =
      result.source === 'builtin'
        ? '内置离线词典'
        : result.source === 'online'
          ? '在线词典'
          : '本地缓存';

    const meaningsHtml = (result.meanings || [])
      .map(
        (m) => `
        <li class="dict-meaning-row">
          ${m.pos ? `<span class="pos-tag">${escapeHtml(m.pos)}</span>` : ''}
          <span>${escapeHtml(m.zh)}</span>
        </li>
      `
      )
      .join('');

    const examplesHtml =
      Array.isArray(result.examples) && result.examples.length > 0
        ? `
        <div class="dict-section-title">双语例句</div>
        <div class="example-list">
          ${result.examples
            .map(
              (ex) => `
            <div class="example-item">
              <p class="example-en">${escapeHtml(ex.en)}</p>
              ${ex.zh ? `<p class="example-zh">${escapeHtml(ex.zh)}</p>` : ''}
            </div>
          `
            )
            .join('')}
        </div>
      `
        : '';

    const enDefsHtml =
      Array.isArray(result.enDefinitions) && result.enDefinitions.length > 0
        ? `
        <div class="dict-section-title">英英释义</div>
        <ul class="dict-meanings">
          ${result.enDefinitions
            .slice(0, 3)
            .map(
              (d) => `
            <li class="dict-meaning-row" style="font-size:14px;color:var(--ink-secondary);">
              ${d.pos ? `<span class="pos-tag">${escapeHtml(d.pos)}</span>` : ''}
              <span>${escapeHtml(d.en)}</span>
            </li>
          `
            )
            .join('')}
        </ul>
      `
        : '';

    const wordFormsHtml =
      Array.isArray(result.wordForms) && result.wordForms.length > 0
        ? `
        <div class="word-forms-row">
          ${result.wordForms
            .map(
              (wf) =>
                `<span class="word-form-pill">${escapeHtml(wf.name)} <strong>${escapeHtml(wf.value)}</strong></span>`
            )
            .join('')}
        </div>
      `
        : '';

    const needsUpgradeSaved =
      result.inNotebook &&
      result.savedWordObj &&
      (hasTruncatedMeaning(result.savedWordObj) ||
        (!result.savedWordObj.phonetic && result.phonetic) ||
        ((result.savedWordObj.examples || []).length === 0 && (result.examples || []).length > 0));

    const notebookOptions = state.notebooks
      .map((nb) => `<option value="${escapeHtml(nb)}">${escapeHtml(nb)}</option>`)
      .join('');

    const actionHtml = result.inNotebook
      ? `
        <button id="lookup-saved-btn" class="btn btn-secondary" type="button">✓ 已在单词本</button>
        ${needsUpgradeSaved ? `<button id="lookup-upgrade-btn" class="repair-btn" type="button">更新为完整释义</button>` : ''}
        <button id="lookup-remove-btn" class="text-btn" type="button">从单词本移除</button>
      `
      : `
        <button id="lookup-add-btn" class="btn btn-primary" type="button">+ 加入单词本</button>
        <label class="dict-notebook-picker">
          <span>词本</span>
          <select id="lookup-notebook-select">${notebookOptions}</select>
        </label>
      `;

    area.innerHTML = `
      <article class="card dict-card">
        <div class="dict-card-head">
          <div>
            <h2 class="dict-word-title">${escapeHtml(result.word)}</h2>
            <div class="dict-phonetic-row">
              ${result.phonetic ? `<span class="phonetic">${escapeHtml(result.phonetic)}</span>` : ''}
              <button id="lookup-speak-us-btn" class="speak-btn" type="button" title="朗读美式发音">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
                <span>美音</span>
              </button>
              <button id="lookup-speak-uk-btn" class="speak-btn" type="button" title="朗读英式发音">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
                <span>英音</span>
              </button>
              <span class="source-pill">${sourceLabel}</span>
            </div>
          </div>
          <div class="dict-actions">
            ${actionHtml}
          </div>
        </div>

        <ul class="dict-meanings">
          ${meaningsHtml}
        </ul>

        ${wordFormsHtml}
        ${examplesHtml}
        ${enDefsHtml}
      </article>
    `;

    $('#lookup-speak-us-btn')?.addEventListener('click', (e) => {
      speakWord(result.word, result.audio, { accent: 'us', triggerBtn: e.currentTarget });
    });

    $('#lookup-speak-uk-btn')?.addEventListener('click', (e) => {
      speakWord(result.word, result.audio, { accent: 'uk', triggerBtn: e.currentTarget });
    });

    $('#lookup-upgrade-btn')?.addEventListener('click', () => {
      if (!result.savedWordId) return;
      localStore.updateWord(result.savedWordId, {
        phonetic: result.phonetic,
        meanings: result.meanings,
        primaryZh: result.primaryZh,
        examples: result.examples,
        wordForms: result.wordForms,
      });
      showToast(`已将 “${result.word}” 更新为完整释义`, 'success');
      afterLocalMutation();
    });

    $('#lookup-add-btn')?.addEventListener('click', () => {
      const nb = $('#lookup-notebook-select')?.value || Storage.DEFAULT_NOTEBOOK;
      const res = localStore.addWord({
        word: result.word,
        phonetic: result.phonetic,
        audio: result.audio,
        meanings: result.meanings,
        primaryZh: result.primaryZh,
        examples: result.examples,
        notebook: nb,
      });
      if (res.error) {
        showToast(res.error, 'error');
        return;
      }
      state.currentLookup = {
        ...result,
        inNotebook: true,
        savedWordId: res.word?.id,
        savedNotebook: res.word?.notebook,
      };
      showToast(`已将 “${result.word}” 加入${nb}`, 'success');
      afterLocalMutation();
    });

    $('#lookup-saved-btn')?.addEventListener('click', () => switchTab('notebook'));

    $('#lookup-remove-btn')?.addEventListener('click', () => {
      if (!result.savedWordId) return;
      localStore.deleteWord(result.savedWordId);
      state.currentLookup = {
        ...result,
        inNotebook: false,
        savedWordId: null,
      };
      showToast(`已将 “${result.word}” 移出单词本`);
      afterLocalMutation();
    });
  }

  // --- 输入联想 ---
  function hideSuggestDropdown() {
    $('#suggest-dropdown').classList.add('hidden');
    state.suggestIndex = -1;
    state.suggestions = [];
  }

  function updateSuggestions(query) {
    const q = String(query || '').trim();
    if (!q) {
      hideSuggestDropdown();
      return;
    }
    state.suggestions = localStore.suggest(q, 8);
    state.suggestIndex = -1;
    renderSuggestions();
  }

  function renderSuggestions() {
    const box = $('#suggest-dropdown');
    if (state.suggestions.length === 0) {
      box.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    box.innerHTML = state.suggestions
      .map(
        (s, idx) => `
        <button type="button" class="suggest-item ${idx === state.suggestIndex ? 'is-selected' : ''}" data-suggest-word="${escapeHtml(s.word)}" role="option">
          <span class="suggest-word">${escapeHtml(s.word)}</span>
          <span class="suggest-zh">${escapeHtml(s.zh)}</span>
          ${s.inNotebook ? `<span class="suggest-saved-tag">已收藏</span>` : ''}
        </button>
      `
      )
      .join('');
  }

  // --- 单词本渲染 ---
  function masteryBadgeHtml(mastery) {
    if (mastery === 'mastered') return '<span class="badge badge-mastered">已掌握</span>';
    if (mastery === 'learning') return '<span class="badge badge-learning">学习中</span>';
    return '<span class="badge badge-new">新词</span>';
  }

  function renderNotebookList() {
    const list = $('#notebook-list');
    if (state.words.length === 0) {
      const hasFilters =
        state.notebookFilters.search.trim() ||
        state.notebookFilters.status !== 'all' ||
        state.notebookFilters.notebook !== 'all';

      list.innerHTML = hasFilters
        ? `
        <div class="card empty-state">
          <h3>没有符合筛选条件的单词</h3>
          <p>试试清空搜索关键词或切换筛选状态。</p>
        </div>
      `
        : `
        <div class="card empty-state">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
          </div>
          <h3>你的单词本还是空的</h3>
          <p>去“查词”搜索并收藏不认识的英语单词，或一键导入 12 个精选示例词立刻体验复习。</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary" data-empty-action="lookup">去查词收藏</button>
            <button type="button" class="btn btn-secondary" data-empty-action="starter">导入 12 个示例词</button>
          </div>
        </div>
      `;
      return;
    }

    list.innerHTML = state.words
      .map((w) => {
        const meanings =
          Array.isArray(w.meanings) && w.meanings.length > 0
            ? w.meanings
            : [{ pos: '', zh: w.primaryZh || '' }];
        const fullTextLen = meanings.reduce((acc, m) => acc + String(m.zh || '').length, 0);
        const hasExamples = Array.isArray(w.examples) && w.examples.length > 0;
        const canExpand = fullTextLen > 68 || meanings.length > 2 || hasExamples;
        const isExpanded = state.expandedWordIds.has(w.id);
        const isTruncatedOld = hasTruncatedMeaning(w);

        const meaningsBlockHtml = isExpanded
          ? `
            <ul class="word-card-meanings">
              ${meanings
                .map(
                  (m) => `
                <li class="word-card-meaning-item">
                  ${m.pos ? `<span class="pos-tag">${escapeHtml(m.pos)}</span>` : ''}
                  <span>${escapeHtml(m.zh)}</span>
                </li>
              `
                )
                .join('')}
            </ul>
            ${
              hasExamples
                ? `<div class="example-item" style="margin-top:4px;">
                    <p class="example-en" style="font-size:13px;">${escapeHtml(w.examples[0].en)}</p>
                    ${w.examples[0].zh ? `<p class="example-zh" style="font-size:12px;">${escapeHtml(w.examples[0].zh)}</p>` : ''}
                  </div>`
                : ''
            }
          `
          : `
            <p class="word-card-zh">${escapeHtml(
              canExpand
                ? Storage.summarizeChineseMeaning(meanings, { maxItems: 2, maxLen: 68 })
                : w.primaryZh || Storage.summarizeChineseMeaning(meanings)
            )}</p>
          `;

        const controlsHtml =
          canExpand || isTruncatedOld
            ? `
            <div class="word-card-expand-row">
              ${
                canExpand
                  ? `<button class="expand-toggle-btn" type="button" data-action="toggle-expand" data-id="${escapeHtml(w.id)}">${
                      isExpanded ? '收起释义 ▴' : '展开完整释义 ▾'
                    }</button>`
                  : ''
              }
              ${
                isTruncatedOld
                  ? `<button class="repair-btn" type="button" data-action="repair" data-id="${escapeHtml(w.id)}" title="重新拉取完整无截断释义与音标">补全完整释义</button>`
                  : ''
              }
            </div>
          `
            : '';

        return `
        <article class="card word-card" data-word-id="${escapeHtml(w.id)}">
          <div class="word-card-top">
            <div>
              <h3 class="word-card-title">${escapeHtml(w.word)}</h3>
              <div class="word-card-phonetic">
                ${w.phonetic ? `<span>${escapeHtml(w.phonetic)}</span>` : ''}
                <button class="speak-btn speak-btn-sm" type="button" data-action="speak" data-word="${escapeHtml(w.word)}" data-audio="${escapeHtml(w.audio || '')}" title="朗读发音">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
                  <span>发音</span>
                </button>
              </div>
            </div>
            ${masteryBadgeHtml(w.mastery)}
          </div>

          ${meaningsBlockHtml}
          ${controlsHtml}
          ${w.note ? `<p class="word-card-note">笔记：${escapeHtml(w.note)}</p>` : ''}

          <div class="word-card-footer">
            <div class="word-card-meta">
              <span>${escapeHtml(w.notebook || Storage.DEFAULT_NOTEBOOK)}</span>
              <span>·</span>
              <span>对 ${w.correctCount || 0} / 错 ${w.wrongCount || 0}</span>
            </div>
            <div class="word-card-btns">
              <button class="icon-btn" type="button" data-action="edit" data-id="${escapeHtml(w.id)}" title="编辑">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </button>
              <button class="icon-btn btn-danger-ghost" type="button" data-action="delete" data-id="${escapeHtml(w.id)}" title="删除">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </div>
        </article>
      `;
      })
      .join('');
  }

  // --- 添加 / 编辑弹窗 ---
  function openWordModal(wordObj = null) {
    const modal = $('#word-modal');
    const isEdit = Boolean(wordObj);
    $('#word-modal-title').textContent = isEdit ? `编辑单词：${wordObj.word}` : '手动添加单词';
    $('#modal-word-id').value = isEdit ? wordObj.id : '';
    $('#modal-word-input').value = isEdit ? wordObj.word : '';
    $('#modal-word-input').disabled = isEdit;
    $('#modal-phonetic-input').value = isEdit ? wordObj.phonetic || '' : '';
    $('#modal-zh-input').value = isEdit ? wordObj.primaryZh || '' : '';
    $('#modal-notebook-input').value = isEdit ? wordObj.notebook || Storage.DEFAULT_NOTEBOOK : Storage.DEFAULT_NOTEBOOK;
    $('#modal-note-input').value = isEdit ? wordObj.note || '' : '';
    $('#modal-reset-progress-btn').classList.toggle('hidden', !isEdit);
    modal.classList.remove('hidden');
    setTimeout(() => {
      (isEdit ? $('#modal-zh-input') : $('#modal-word-input')).focus();
    }, 30);
  }

  // --- 云同步弹窗 ---
  function setSyncProviderUI(provider) {
    state.syncDraftProvider = provider;
    $$('[data-sync-provider]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.syncProvider === provider);
    });
    $('#sync-fields-shared').classList.toggle('hidden', provider === 'none');
    $('#sync-fields-supabase').classList.toggle('hidden', provider !== 'supabase');
    $('#sync-fields-custom').classList.toggle('hidden', provider !== 'custom');
  }

  function openSyncModal() {
    const cfg = cloudSync.loadSyncConfig();
    $('#supabase-sql-box').textContent = cloudSync.SUPABASE_SETUP_SQL;
    $('#sync-space-id').value = cfg.spaceId || '';
    $('#sync-supabase-url').value = cfg.supabaseUrl || '';
    $('#sync-supabase-key').value = cfg.supabaseAnonKey || '';
    $('#sync-custom-url').value = cfg.customServerUrl || '';
    $('#sync-custom-token').value = cfg.customToken || '';
    $('#import-config-code-input').value = '';
    setSyncProviderUI(cfg.provider === 'none' ? 'supabase' : cfg.provider);
    updateSyncLastTimeLabel();
    $('#sync-modal').classList.remove('hidden');
  }

  function closeModalById(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  // --- 选义复习 ---
  function showReviewPanel(panelName) {
    $('#review-setup-panel').classList.toggle('hidden', panelName !== 'setup');
    $('#review-active-panel').classList.toggle('hidden', panelName !== 'active');
    $('#review-summary-panel').classList.toggle('hidden', panelName !== 'summary');
  }

  function startQuiz({ wordIds = null } = {}) {
    const data = localStore.generateQuiz(
      Array.isArray(wordIds) && wordIds.length > 0
        ? { wordIds, count: 'all' }
        : {
            mode: state.quizConfig.mode,
            count: state.quizConfig.count,
            notebook: state.quizConfig.notebook,
          }
    );

    if (!data.questions || data.questions.length === 0) {
      if (state.stats.totalWords === 0) {
        showToast('单词本里还没有单词，请先查词添加或导入示例词库');
        switchTab('notebook');
      } else {
        showToast('当前筛选模式下暂无待复习单词，试试切换为“智能复习”或“全部随机”');
      }
      return;
    }

    state.quiz = {
      active: true,
      questions: data.questions,
      index: 0,
      answered: false,
      correctCount: 0,
      history: [],
    };
    showReviewPanel('active');
    renderCurrentQuestion();
  }

  function renderCurrentQuestion() {
    const q = state.quiz.questions[state.quiz.index];
    if (!q) return finishQuiz();

    state.quiz.answered = false;
    const total = state.quiz.questions.length;
    const currentNum = state.quiz.index + 1;

    $('#quiz-progress-text').textContent = `${currentNum} / ${total}`;
    $('#quiz-progress-bar').style.width = `${Math.round(((currentNum - 1) / total) * 100)}%`;
    $('#quiz-live-correct').textContent = state.quiz.correctCount;

    const badge = $('#quiz-mastery-badge');
    badge.className = `badge badge-${q.mastery || 'new'}`;
    badge.textContent = q.mastery === 'mastered' ? '已掌握' : q.mastery === 'learning' ? '学习中' : '新词';

    $('#quiz-word').textContent = q.word;
    $('#quiz-phonetic').textContent = q.phonetic || '';
    $('#quiz-phonetic').classList.toggle('hidden', !q.phonetic);

    const optionsEl = $('#quiz-options');
    optionsEl.innerHTML = q.options
      .map(
        (opt, idx) => `
        <button type="button" class="quiz-option" data-opt-index="${idx}">
          <span class="option-key">${idx + 1}</span>
          <span class="option-text">${escapeHtml(opt.text)}</span>
        </button>
      `
      )
      .join('');

    $('#quiz-feedback').classList.add('hidden');
    $('#quiz-next-btn').textContent = currentNum === total ? '查看复习报告 (Enter) →' : '下一题 (Enter) →';

    if (state.quizConfig.autoSpeak) {
      speakWord(q.word, q.audio, {
        accent: preferredAccent,
        triggerBtn: preferredAccent === 'uk' ? $('#quiz-speak-uk-btn') : $('#quiz-speak-us-btn'),
        silentError: true,
      });
    }
  }

  function selectQuizOption(optIndex) {
    if (!state.quiz.active || state.quiz.answered) return;
    const q = state.quiz.questions[state.quiz.index];
    if (!q || !q.options[optIndex]) return;

    state.quiz.answered = true;
    const picked = q.options[optIndex];
    const isCorrect = Boolean(picked.isCorrect);

    if (isCorrect) state.quiz.correctCount += 1;
    $('#quiz-live-correct').textContent = state.quiz.correctCount;

    const total = state.quiz.questions.length;
    $('#quiz-progress-bar').style.width = `${Math.round(((state.quiz.index + 1) / total) * 100)}%`;

    $$('#quiz-options .quiz-option').forEach((btn, idx) => {
      btn.disabled = true;
      const opt = q.options[idx];
      if (opt.isCorrect) {
        btn.classList.add('is-correct');
      } else if (idx === optIndex) {
        btn.classList.add('is-wrong');
      } else {
        btn.classList.add('is-dimmed');
      }
    });

    state.quiz.history.push({
      wordId: q.wordId,
      word: q.word,
      primaryZh: q.primaryZh,
      pickedText: picked.text,
      correct: isCorrect,
    });

    const statusEl = $('#quiz-feedback-status');
    statusEl.className = `feedback-status ${isCorrect ? 'is-correct' : 'is-wrong'}`;
    statusEl.textContent = isCorrect ? '回答正确！记忆又牢固了一步' : '选错了，记住它的正确释义：';

    const ex = q.examples?.[0];
    const fullMeaningsHtml =
      Array.isArray(q.meanings) && q.meanings.length > 0
        ? `<ul class="word-card-meanings" style="margin:6px 0 10px;">
            ${q.meanings
              .map(
                (m) => `
              <li class="word-card-meaning-item">
                ${m.pos ? `<span class="pos-tag">${escapeHtml(m.pos)}</span>` : ''}
                <span>${escapeHtml(m.zh)}</span>
              </li>
            `
              )
              .join('')}
          </ul>`
        : `<div style="margin-bottom:8px;color:var(--ink);font-weight:600;">${escapeHtml(q.word)} — ${escapeHtml(q.primaryZh)}</div>`;

    $('#quiz-feedback-details').innerHTML = `
      ${fullMeaningsHtml}
      ${
        ex
          ? `<div class="example-item"><p class="example-en">${escapeHtml(ex.en)}</p>${
              ex.zh ? `<p class="example-zh">${escapeHtml(ex.zh)}</p>` : ''
            }</div>`
          : ''
      }
      ${q.note ? `<p style="margin:8px 0 0;font-size:13px;">我的笔记：${escapeHtml(q.note)}</p>` : ''}
    `;
    $('#quiz-feedback').classList.remove('hidden');

    localStore.recordAnswer({ wordId: q.wordId, correct: isCorrect });
    afterLocalMutation();
  }

  function nextQuestion() {
    if (!state.quiz.active || !state.quiz.answered) return;
    if (state.quiz.index + 1 >= state.quiz.questions.length) {
      finishQuiz();
    } else {
      state.quiz.index += 1;
      renderCurrentQuestion();
    }
  }

  function finishQuiz() {
    state.quiz.active = false;
    const total = state.quiz.history.length;
    const correct = state.quiz.correctCount;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    const mistakes = state.quiz.history.filter((h) => !h.correct);

    $('#summary-accuracy-text').textContent = `${accuracy}%`;
    $('#summary-headline').textContent =
      accuracy === 100
        ? '全对通关！太棒了'
        : accuracy >= 80
          ? '表现非常出色！'
          : accuracy >= 60
            ? '稳步提升中！'
            : '发现薄弱词就是收获！';
    $('#summary-subtext').textContent = `本组共复习 ${total} 个单词，答对 ${correct} 个，答错 ${mistakes.length} 个。`;

    const retryBtn = $('#retry-mistakes-btn');
    retryBtn.classList.toggle('hidden', mistakes.length === 0);
    retryBtn.dataset.mistakeIds = mistakes.map((m) => m.wordId).join(',');

    const sorted = [...mistakes, ...state.quiz.history.filter((h) => h.correct)];
    $('#summary-results-list').innerHTML = sorted
      .map(
        (item) => `
        <div class="summary-row ${item.correct ? '' : 'is-wrong'}">
          <div class="summary-row-left">
            <span class="summary-row-word">${escapeHtml(item.word)}</span>
            <span class="summary-row-zh">${escapeHtml(item.primaryZh)}</span>
          </div>
          <span class="badge ${item.correct ? 'badge-mastered' : 'badge-learning'}" style="${
            item.correct ? '' : 'background:var(--danger);color:#fff;'
          }">${item.correct ? '答对' : '待巩固'}</span>
        </div>
      `
      )
      .join('');

    showReviewPanel('summary');
    refreshStats();
    cloudSync.scheduleSync(300);
  }

  // --- 事件绑定 ---
  function bindEvents() {
    $$('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    $$('[data-tab-jump]').forEach((el) => {
      el.addEventListener('click', () => switchTab(el.dataset.tabJump));
    });

    // 查词表单与联想
    const lookupInput = $('#lookup-input');
    const clearBtn = $('#lookup-clear-btn');

    $('#lookup-form').addEventListener('submit', (e) => {
      e.preventDefault();
      performLookup(lookupInput.value);
    });

    lookupInput.addEventListener('input', () => {
      const val = lookupInput.value;
      clearBtn.classList.toggle('hidden', !val);
      clearTimeout(state.suggestTimer);
      state.suggestTimer = setTimeout(() => updateSuggestions(val), 100);
    });

    lookupInput.addEventListener('keydown', (e) => {
      if (state.suggestions.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.suggestIndex = (state.suggestIndex + 1) % state.suggestions.length;
        renderSuggestions();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.suggestIndex =
          (state.suggestIndex - 1 + state.suggestions.length) % state.suggestions.length;
        renderSuggestions();
      } else if (e.key === 'Enter' && state.suggestIndex >= 0) {
        e.preventDefault();
        const chosen = state.suggestions[state.suggestIndex];
        if (chosen) performLookup(chosen.word);
      } else if (e.key === 'Escape') {
        hideSuggestDropdown();
      }
    });

    clearBtn.addEventListener('click', () => {
      lookupInput.value = '';
      clearBtn.classList.add('hidden');
      hideSuggestDropdown();
      lookupInput.focus();
    });

    $('#suggest-dropdown').addEventListener('click', (e) => {
      const item = e.target.closest('[data-suggest-word]');
      if (item) performLookup(item.dataset.suggestWord);
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#lookup-form')) hideSuggestDropdown();
    });

    document.addEventListener('click', (e) => {
      const quick = e.target.closest('[data-quick-word]');
      if (quick) {
        performLookup(quick.dataset.quickWord);
        return;
      }
      const recent = e.target.closest('[data-recent-word]');
      if (recent) performLookup(recent.dataset.recentWord);
    });

    $('#clear-recent-btn').addEventListener('click', () => {
      state.recentSearches = [];
      localStorage.removeItem(RECENT_STORAGE_KEY);
      renderRecentSearches();
    });

    // 单词本工具栏
    $('#notebook-search-input').addEventListener('input', (e) => {
      state.notebookFilters.search = e.target.value;
      refreshNotebook();
    });

    $$('[data-status-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.notebookFilters.status = btn.dataset.statusFilter;
        $$('[data-status-filter]').forEach((b) => b.classList.toggle('is-active', b === btn));
        refreshNotebook();
      });
    });

    $('#notebook-category-select').addEventListener('change', (e) => {
      state.notebookFilters.notebook = e.target.value;
      refreshNotebook();
    });

    const handleImportStarter = () => {
      const res = localStore.importStarterWords(Storage.DEFAULT_NOTEBOOK);
      if (res.addedCount > 0) {
        showToast(`成功导入 ${res.addedCount} 个精选示例词！`, 'success');
        afterLocalMutation();
      } else {
        showToast('示例词库已全部在你的单词本中了');
      }
    };

    $('#import-starter-btn').addEventListener('click', handleImportStarter);
    $('#open-manual-add-btn').addEventListener('click', () => openWordModal(null));

    $('#notebook-list').addEventListener('click', (e) => {
      const emptyBtn = e.target.closest('[data-empty-action]');
      if (emptyBtn) {
        if (emptyBtn.dataset.emptyAction === 'lookup') {
          switchTab('lookup');
          $('#lookup-input').focus();
        } else if (emptyBtn.dataset.emptyAction === 'starter') {
          handleImportStarter();
        }
        return;
      }

      const actionBtn = e.target.closest('[data-action]');
      if (!actionBtn) return;
      const action = actionBtn.dataset.action;

      if (action === 'speak') {
        speakWord(actionBtn.dataset.word, actionBtn.dataset.audio, { triggerBtn: actionBtn });
      } else if (action === 'toggle-expand') {
        const id = actionBtn.dataset.id;
        if (state.expandedWordIds.has(id)) {
          state.expandedWordIds.delete(id);
        } else {
          state.expandedWordIds.add(id);
        }
        renderNotebookList();
      } else if (action === 'repair') {
        const id = actionBtn.dataset.id;
        const wordObj = state.words.find((w) => w.id === id);
        if (!wordObj) return;
        actionBtn.disabled = true;
        actionBtn.textContent = '补全中...';
        lookupWordUnified(wordObj.word, { forceOnline: true })
          .then((res) => {
            if (res && res.found && !hasTruncatedMeaning(res)) {
              localStore.updateWord(id, {
                phonetic: res.phonetic || wordObj.phonetic,
                meanings: res.meanings,
                primaryZh: res.primaryZh,
                examples: res.examples && res.examples.length > 0 ? res.examples : wordObj.examples,
                wordForms: res.wordForms,
              });
              state.expandedWordIds.add(id);
              showToast(`已补全 “${wordObj.word}” 的完整释义！`, 'success');
              afterLocalMutation();
            } else {
              showToast('暂未获取到更完整的在线释义，请检查网络或手动编辑', 'error');
              renderNotebookList();
            }
          })
          .catch(() => {
            showToast('补全释义失败，请检查网络连接', 'error');
            renderNotebookList();
          });
      } else if (action === 'edit') {
        const wordObj = state.words.find((w) => w.id === actionBtn.dataset.id);
        if (wordObj) openWordModal(wordObj);
      } else if (action === 'delete') {
        const id = actionBtn.dataset.id;
        const wordObj = state.words.find((w) => w.id === id);
        if (!wordObj) return;
        localStore.deleteWord(id);
        showToast(`已删除 “${wordObj.word}”`);
        afterLocalMutation();
      }
    });

    // 关闭弹窗
    $$('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', () => closeModalById(el.dataset.closeModal));
    });

    // 添加/编辑单词表单
    $('#word-modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = $('#modal-word-id').value;
      const payload = {
        word: $('#modal-word-input').value.trim(),
        phonetic: $('#modal-phonetic-input').value.trim(),
        primaryZh: $('#modal-zh-input').value.trim(),
        notebook: $('#modal-notebook-input').value.trim() || Storage.DEFAULT_NOTEBOOK,
        note: $('#modal-note-input').value.trim(),
      };

      const res = id ? localStore.updateWord(id, payload) : localStore.addWord(payload);
      if (res.error) {
        showToast(res.error, 'error');
        return;
      }
      showToast(
        id ? '已更新单词信息' : res.alreadyExists ? `“${payload.word}” 已在单词本中` : `已添加 “${payload.word}”`,
        'success'
      );
      closeModalById('word-modal');
      afterLocalMutation();
    });

    $('#modal-reset-progress-btn').addEventListener('click', () => {
      const id = $('#modal-word-id').value;
      if (!id) return;
      localStore.updateWord(id, { resetProgress: true });
      showToast('已重置该单词的掌握进度');
      closeModalById('word-modal');
      afterLocalMutation();
    });

    // 云同步弹窗交互
    $('#open-sync-btn').addEventListener('click', openSyncModal);

    $$('[data-sync-provider]').forEach((btn) => {
      btn.addEventListener('click', () => setSyncProviderUI(btn.dataset.syncProvider));
    });

    $('#copy-sql-btn').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(cloudSync.SUPABASE_SETUP_SQL);
        showToast('建表 SQL 已复制到剪贴板', 'success');
      } catch {
        showToast('请手动选中上方 SQL 复制');
      }
    });

    $('#copy-config-code-btn').addEventListener('click', async () => {
      const draft = readSyncFormDraft();
      if (draft.provider === 'none' || !draft.spaceId) {
        showToast('请先填写同步配置和空间口令再复制配置码', 'error');
        return;
      }
      try {
        const code = cloudSync.encodeConfigCode(draft);
        await navigator.clipboard.writeText(code);
        showToast('配置码已复制！粘贴到另一台设备即可一键配对', 'success');
      } catch {
        const code = cloudSync.encodeConfigCode(draft);
        window.prompt('复制以下配置码到另一台设备：', code);
      }
    });

    $('#apply-config-code-btn').addEventListener('click', async () => {
      const code = $('#import-config-code-input').value.trim();
      if (!code) {
        showToast('请先粘贴 WB1:... 配置码');
        return;
      }
      try {
        const decoded = cloudSync.decodeConfigCode(code);
        cloudSync.saveSyncConfig(decoded);
        openSyncModal();
        showToast('配对成功，正在执行首次双向同步...', 'success');
        await cloudSync.syncNow();
        showToast('已与云端完成数据互通！', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    function readSyncFormDraft() {
      return {
        provider: state.syncDraftProvider,
        spaceId: $('#sync-space-id').value.trim(),
        supabaseUrl: $('#sync-supabase-url').value.trim(),
        supabaseAnonKey: $('#sync-supabase-key').value.trim(),
        customServerUrl: $('#sync-custom-url').value.trim(),
        customToken: $('#sync-custom-token').value.trim(),
      };
    }

    $('#sync-config-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const draft = readSyncFormDraft();
      cloudSync.saveSyncConfig(draft);

      if (draft.provider === 'none') {
        $('#sync-status-dot').className = 'sync-dot is-local';
        $('#sync-status-text').textContent = '仅本地';
        updateSyncLastTimeLabel();
        showToast('已切换为仅本地存储模式');
        closeModalById('sync-modal');
        return;
      }

      try {
        await cloudSync.syncNow();
        showToast('云同步配置已保存并完成双向同步！', 'success');
        closeModalById('sync-modal');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    $('#sync-now-btn').addEventListener('click', async () => {
      const draft = readSyncFormDraft();
      cloudSync.saveSyncConfig(draft);
      try {
        const res = await cloudSync.syncNow();
        if (res.synced) {
          showToast('已完成双向云同步！', 'success');
        } else {
          showToast('请先选择 Supabase 或自建云服务并填写配置');
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    $('#reset-sync-default-btn')?.addEventListener('click', async () => {
      cloudSync.resetSyncConfigToDefault();
      openSyncModal();
      try {
        await cloudSync.syncNow();
        showToast('已恢复默认 Supabase 配置并同步成功！', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // JSON 导出 / 导入备份
    $('#export-json-btn').addEventListener('click', () => {
      const data = localStore.getState();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wordbox-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('已导出 JSON 词库备份', 'success');
    });

    $('#import-json-input').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        localStore.mergeRemote(parsed);
        afterLocalMutation();
        showToast('已导入并智能合并词库备份！', 'success');
      } catch {
        showToast('备份文件格式无效，请选择 WordBox 导出的 JSON 文件', 'error');
      } finally {
        e.target.value = '';
      }
    });

    // 复习设置与答题交互
    $('#quiz-mode-grid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-mode]');
      if (!card) return;
      state.quizConfig.mode = card.dataset.mode;
      $$('#quiz-mode-grid [data-mode]').forEach((c) => c.classList.toggle('is-active', c === card));
    });

    $('#quiz-count-pills').addEventListener('click', (e) => {
      const pill = e.target.closest('[data-count]');
      if (!pill) return;
      state.quizConfig.count = pill.dataset.count;
      $$('#quiz-count-pills [data-count]').forEach((p) =>
        p.classList.toggle('is-active', p === pill)
      );
    });

    $('#quiz-notebook-select').addEventListener('change', (e) => {
      state.quizConfig.notebook = e.target.value;
    });

    $('#quiz-auto-speak').addEventListener('change', (e) => {
      state.quizConfig.autoSpeak = e.target.checked;
    });

    $('#start-quiz-btn').addEventListener('click', () => startQuiz());

    $('#quit-quiz-btn').addEventListener('click', () => {
      state.quiz.active = false;
      showReviewPanel('setup');
      refreshStats();
    });

    $('#quiz-speak-us-btn').addEventListener('click', (e) => {
      const q = state.quiz.questions[state.quiz.index];
      if (q) speakWord(q.word, q.audio, { accent: 'us', triggerBtn: e.currentTarget });
    });

    $('#quiz-speak-uk-btn').addEventListener('click', (e) => {
      const q = state.quiz.questions[state.quiz.index];
      if (q) speakWord(q.word, q.audio, { accent: 'uk', triggerBtn: e.currentTarget });
    });

    $('#quiz-options').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-opt-index]');
      if (btn) selectQuizOption(Number(btn.dataset.optIndex));
    });

    $('#quiz-next-btn').addEventListener('click', nextQuestion);

    $('#retry-mistakes-btn').addEventListener('click', (e) => {
      const ids = (e.currentTarget.dataset.mistakeIds || '').split(',').filter(Boolean);
      if (ids.length > 0) startQuiz({ wordIds: ids });
    });

    $('#start-another-quiz-btn').addEventListener('click', () => startQuiz());
    $('#back-to-setup-btn').addEventListener('click', () => {
      showReviewPanel('setup');
      refreshStats();
    });

    document.addEventListener('keydown', (e) => {
      if (state.activeTab !== 'review' || !state.quiz.active) return;
      if (e.target.matches('input, textarea, select')) return;

      if (!state.quiz.answered && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        selectQuizOption(Number(e.key) - 1);
      } else if (state.quiz.answered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        nextQuestion();
      } else if (e.key.toLowerCase() === 'r') {
        const q = state.quiz.questions[state.quiz.index];
        if (q) {
          speakWord(q.word, q.audio, {
            accent: preferredAccent,
            triggerBtn: preferredAccent === 'uk' ? $('#quiz-speak-uk-btn') : $('#quiz-speak-us-btn'),
          });
        }
      }
    });

    // 切回前台或重新联网时自动云同步
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && cloudSync.isEnabled()) {
        cloudSync.syncNow({ silent: true });
      }
    });
    window.addEventListener('online', () => {
      if (cloudSync.isEnabled()) {
        cloudSync.syncNow({ silent: true });
      }
    });
  }

  // --- 注册 PWA Service Worker（仅浏览器环境，跳过 Capacitor 原生容器） ---
  function registerServiceWorker() {
    const isCapacitor = Boolean(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    if (!isCapacitor && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  // --- 初始化 ---
  async function init() {
    bindEvents();
    renderRecentSearches();
    refreshAllUI();
    registerServiceWorker();

    // 探测当前是否运行在自带 /api 后端的 Node 服务下
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      const health = await fetchJsonWithTimeout('/api/health', 1200);
      if (health && health.ok) {
        hasLocalApiServer = true;
      }
    }

    if (cloudSync.isEnabled()) {
      cloudSync.syncNow({ silent: true });
    } else {
      $('#sync-status-dot').className = 'sync-dot is-local';
      $('#sync-status-text').textContent = '云同步';
    }
  }

  init();
})();
