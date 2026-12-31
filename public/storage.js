(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./builtin-dict'));
  } else {
    root.WordBoxStorage = factory(root.WordBoxDict);
  }
})(typeof self !== 'undefined' ? self : this, function (Dict) {
  'use strict';

  const DEFAULT_NOTEBOOK = '默认单词本';
  const STORAGE_KEY = 'wordbox_state_v2';
  const CACHE_KEY = 'wordbox_lookup_cache_v3';

  function todayKey(date) {
    const d = date ? new Date(date) : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'wb_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
  }

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function summarizeChineseMeaning(meanings, { maxItems = 4, maxLen = 0 } = {}) {
    if (!Array.isArray(meanings) || meanings.length === 0) return '';
    // 过滤掉纯人名条目作为主摘要（完整列表仍保留展示）
    const primaryList = meanings.filter((m) => !/^【名】/.test(String(m?.zh || '').trim()));
    const list = primaryList.length > 0 ? primaryList : meanings;
    const joined = list
      .slice(0, maxItems)
      .map((m) => (m.pos ? `${m.pos} ${m.zh}` : m.zh))
      .join('；');
    if (maxLen > 0 && joined.length > maxLen) {
      return joined.slice(0, maxLen).replace(/[；;，,、\s]+$/, '') + '…';
    }
    return joined;
  }

  /**
   * 构造选义测验按钮的简洁释义（避免单个选项长达数百字，同时绝不在中间截断词语）
   */
  function summarizeForQuizOption(wordObj) {
    const meanings = Array.isArray(wordObj?.meanings) && wordObj.meanings.length > 0
      ? wordObj.meanings
      : [{ pos: '', zh: String(wordObj?.primaryZh || '') }];
    const filtered = meanings.filter((m) => !/^【名】/.test(String(m?.zh || '').trim()));
    const list = filtered.length > 0 ? filtered : meanings;

    const parts = [];
    for (const m of list.slice(0, 2)) {
      const clauses = String(m.zh || '').split(/[；;]/).map((s) => s.trim()).filter(Boolean);
      const concise = clauses.slice(0, 3).join('；');
      if (concise) {
        parts.push(m.pos ? `${m.pos} ${concise}` : concise);
      }
    }
    const text = parts.join('；') || String(wordObj?.primaryZh || '');
    return text.length > 72 ? text.slice(0, 72).replace(/[；;，,、\s]+$/, '') + '…' : text;
  }

  /**
   * 解析有道完整词典接口 (jsonapi_s?jsonversion=4) 返回的完整无截断释义、音标、词形与双语例句
   */
  function parseYoudaoFullJson(data, fallbackWord = '') {
    if (!data || typeof data !== 'object') return null;

    const ecWord = data?.ec?.word;
    const meanings = [];
    if (Array.isArray(ecWord?.trs)) {
      for (const t of ecWord.trs) {
        if (!t) continue;
        const pos = String(t.pos || '').trim();
        let zh = String(t.tran || '').trim();
        if (!zh && Array.isArray(t.tr)) {
          zh = t.tr
            .map((x) => (Array.isArray(x?.l?.i) ? x.l.i.join('') : ''))
            .filter(Boolean)
            .join('；')
            .trim();
        }
        if (zh) {
          meanings.push({ pos, zh });
        }
      }
    }

    // 句子或短语翻译兜底 (fanyi)
    if (meanings.length === 0 && data?.fanyi?.tran) {
      meanings.push({ pos: '', zh: String(data.fanyi.tran).trim() });
    }

    if (meanings.length === 0) return null;

    const usphone = ecWord?.usphone ? `/${String(ecWord.usphone).replace(/^\/|\/$/g, '')}/` : '';
    const ukphone = ecWord?.ukphone ? `/${String(ecWord.ukphone).replace(/^\/|\/$/g, '')}/` : '';
    const phonetic = usphone || ukphone || '';

    const examples = [];
    const pairs = data?.blng_sents_part?.['sentence-pair'];
    if (Array.isArray(pairs)) {
      for (const p of pairs.slice(0, 3)) {
        const en = String(p?.sentence || '').trim();
        const zh = String(p?.['sentence-translation'] || '').trim();
        if (en) examples.push({ en, zh });
      }
    }

    const wordForms = [];
    if (Array.isArray(ecWord?.wfs)) {
      for (const item of ecWord.wfs) {
        const name = String(item?.wf?.name || '').trim();
        const value = String(item?.wf?.value || '').trim();
        if (name && value) wordForms.push({ name, value });
      }
    }

    return {
      word: String(ecWord?.['return-phrase'] || fallbackWord || '').trim() || fallbackWord,
      phonetic,
      usphone,
      ukphone,
      meanings,
      examples,
      wordForms,
    };
  }

  function parseYoudaoExplain(explain) {
    if (!explain || typeof explain !== 'string') return [];
    const cleaned = explain.trim();
    if (!cleaned) return [];
    const posRegex = /\b(n|v|vt|vi|adj|adv|prep|conj|pron|int|art|num|abbr)\.\s*/gi;
    const matches = [...cleaned.matchAll(posRegex)];
    if (matches.length === 0) return [{ pos: '', zh: cleaned }];

    const meanings = [];
    for (let i = 0; i < matches.length; i++) {
      const start = matches[i].index + matches[i][0].length;
      const end = i + 1 < matches.length ? matches[i + 1].index : cleaned.length;
      const pos = `${matches[i][1].toLowerCase()}.`;
      const zh = cleaned.slice(start, end).replace(/[;；,\s]+$/, '').trim();
      if (zh) meanings.push({ pos, zh });
    }
    return meanings.length > 0 ? meanings : [{ pos: '', zh: cleaned }];
  }

  function computeMastery(word) {
    if ((word.correctCount || 0) === 0 && (word.wrongCount || 0) === 0) {
      return 'new';
    }
    if ((word.streak || 0) >= 3 && (word.correctCount || 0) >= 3) {
      return 'mastered';
    }
    return 'learning';
  }

  function createEmptyState() {
    return {
      version: 2,
      words: [],
      deleted: {}, // { [wordId]: deletedAtIso }
      dailyReviews: {}, // { 'YYYY-MM-DD': { total, correct } }
      updatedAt: new Date(0).toISOString(),
    };
  }

  function normalizeState(raw) {
    const base = createEmptyState();
    if (!raw || typeof raw !== 'object') return base;
    const words = Array.isArray(raw.words)
      ? raw.words
          .filter((w) => w && w.id && w.word)
          .map((w) => ({
            ...w,
            updatedAt: w.updatedAt || w.lastReviewedAt || w.createdAt || new Date().toISOString(),
            notebook: w.notebook || DEFAULT_NOTEBOOK,
            mastery: w.mastery || computeMastery(w),
          }))
      : [];
    const deleted = raw.deleted && typeof raw.deleted === 'object' ? { ...raw.deleted } : {};
    const dailyReviews =
      raw.dailyReviews && typeof raw.dailyReviews === 'object' ? { ...raw.dailyReviews } : {};

    return {
      version: 2,
      words,
      deleted,
      dailyReviews,
      updatedAt: raw.updatedAt || new Date().toISOString(),
    };
  }

  function ts(iso) {
    if (!iso) return 0;
    const t = Date.parse(iso);
    return Number.isNaN(t) ? 0 : t;
  }

  /**
   * 跨端双向合并算法（Last-Write-Wins + 删除墓碑 + 按词去重）
   * 保证安卓手机与电脑离线各自增删改查、背词后合并不会互相覆盖丢失数据。
   */
  function mergeStates(localRaw, remoteRaw) {
    const local = normalizeState(localRaw);
    const remote = normalizeState(remoteRaw);

    // 1. 合并删除墓碑（保留最新的删除时间）
    const mergedDeleted = { ...local.deleted };
    for (const [id, delAt] of Object.entries(remote.deleted)) {
      if (!mergedDeleted[id] || ts(delAt) > ts(mergedDeleted[id])) {
        mergedDeleted[id] = delAt;
      }
    }

    // 2. 按 id 合并单词（取 updatedAt 较新的一方）
    const byId = new Map();
    for (const w of local.words) {
      byId.set(w.id, w);
    }
    for (const w of remote.words) {
      const existing = byId.get(w.id);
      if (!existing) {
        byId.set(w.id, w);
      } else {
        const localTime = ts(existing.updatedAt);
        const remoteTime = ts(w.updatedAt);
        if (remoteTime > localTime) {
          byId.set(w.id, w);
        } else if (remoteTime === localTime) {
          // 同一时间戳时保留练习次数更多的一方
          const localAttempts = (existing.correctCount || 0) + (existing.wrongCount || 0);
          const remoteAttempts = (w.correctCount || 0) + (w.wrongCount || 0);
          if (remoteAttempts > localAttempts) {
            byId.set(w.id, w);
          }
        }
      }
    }

    // 3. 过滤掉比自身 updatedAt 更新的删除墓碑
    const surviving = [];
    for (const w of byId.values()) {
      const delAt = mergedDeleted[w.id];
      if (delAt && ts(delAt) >= ts(w.updatedAt)) {
        continue;
      }
      surviving.push(w);
    }

    // 4. 如果两端离线各自添加了同一个英文单词（不同 id），按小写词形去重，保留较新的记录
    const byWordText = new Map();
    for (const w of surviving) {
      const key = String(w.word || '').trim().toLowerCase();
      const prev = byWordText.get(key);
      if (!prev) {
        byWordText.set(key, w);
      } else if (ts(w.updatedAt) > ts(prev.updatedAt)) {
        byWordText.set(key, w);
      }
    }

    // 5. 合并每日复习统计（取每日更大值，避免跨端丢计数）
    const mergedDaily = { ...local.dailyReviews };
    for (const [day, stat] of Object.entries(remote.dailyReviews)) {
      if (!stat || typeof stat !== 'object') continue;
      const cur = mergedDaily[day];
      if (!cur) {
        mergedDaily[day] = { total: Number(stat.total) || 0, correct: Number(stat.correct) || 0 };
      } else {
        mergedDaily[day] = {
          total: Math.max(Number(cur.total) || 0, Number(stat.total) || 0),
          correct: Math.max(Number(cur.correct) || 0, Number(stat.correct) || 0),
        };
      }
    }

    const latestTs = Math.max(ts(local.updatedAt), ts(remote.updatedAt), Date.now());
    return {
      version: 2,
      words: [...byWordText.values()].sort((a, b) => ts(b.createdAt) - ts(a.createdAt)),
      deleted: mergedDeleted,
      dailyReviews: mergedDaily,
      updatedAt: new Date(latestTs).toISOString(),
    };
  }

  /**
   * 创建本地优先的词库存储实例（浏览器 / Android APK 直接使用 localStorage）
   */
  function createLocalStore(adapter) {
    const BUILTIN_DICT = (Dict && Dict.BUILTIN_DICT) || {};
    const STARTER_WORDS = (Dict && Dict.STARTER_WORDS) || [];

    const io = adapter || {
      read() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          return raw ? normalizeState(JSON.parse(raw)) : createEmptyState();
        } catch {
          return createEmptyState();
        }
      },
      write(state) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch {
          // ignore quota error
        }
      },
    };

    function getState() {
      return normalizeState(io.read());
    }

    function setState(nextState) {
      const normalized = normalizeState(nextState);
      io.write(normalized);
      return normalized;
    }

    function mergeRemote(remoteState) {
      const merged = mergeStates(getState(), remoteState);
      io.write(merged);
      return merged;
    }

    function listWords({ notebook, status, search } = {}) {
      const state = getState();
      let words = state.words;

      if (notebook && notebook !== 'all') {
        words = words.filter((w) => (w.notebook || DEFAULT_NOTEBOOK) === notebook);
      }
      if (status && status !== 'all') {
        words = words.filter((w) => w.mastery === status);
      }
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        words = words.filter(
          (w) =>
            w.word.toLowerCase().includes(q) ||
            (w.primaryZh || '').toLowerCase().includes(q) ||
            (w.note || '').toLowerCase().includes(q)
        );
      }

      const notebooks = [
        ...new Set([DEFAULT_NOTEBOOK, ...state.words.map((w) => w.notebook || DEFAULT_NOTEBOOK)]),
      ];

      return {
        words: [...words].sort((a, b) => ts(b.createdAt) - ts(a.createdAt)),
        total: state.words.length,
        notebooks,
      };
    }

    function getWordByText(wordText) {
      const key = String(wordText || '').trim().toLowerCase();
      if (!key) return null;
      return getState().words.find((w) => w.word.toLowerCase() === key) || null;
    }

    function addWord(payload) {
      const wordText = String(payload?.word || '').trim();
      if (!wordText) return { error: '单词不能为空', status: 400 };

      const meanings =
        Array.isArray(payload.meanings) && payload.meanings.length > 0
          ? payload.meanings
              .map((m) => ({ pos: String(m.pos || '').trim(), zh: String(m.zh || '').trim() }))
              .filter((m) => m.zh)
          : payload.primaryZh
            ? [{ pos: '', zh: String(payload.primaryZh).trim() }]
            : [];

      const primaryZh = String(payload.primaryZh || summarizeChineseMeaning(meanings)).trim();
      if (!primaryZh) return { error: '请提供中文释义', status: 400 };

      const state = getState();
      const existing = state.words.find((w) => w.word.toLowerCase() === wordText.toLowerCase());
      if (existing) {
        return { word: existing, alreadyExists: true, status: 200 };
      }

      const now = new Date().toISOString();
      const newWord = {
        id: payload.id || generateId(),
        word: wordText,
        phonetic: String(payload.phonetic || '').trim(),
        audio: String(payload.audio || '').trim(),
        meanings: meanings.length > 0 ? meanings : [{ pos: '', zh: primaryZh }],
        primaryZh,
        examples: Array.isArray(payload.examples) ? payload.examples.slice(0, 3) : [],
        note: String(payload.note || '').trim(),
        notebook: String(payload.notebook || DEFAULT_NOTEBOOK).trim() || DEFAULT_NOTEBOOK,
        correctCount: 0,
        wrongCount: 0,
        streak: 0,
        mastery: 'new',
        createdAt: now,
        updatedAt: now,
        lastReviewedAt: null,
        nextReviewAt: now,
      };

      state.words.unshift(newWord);
      state.updatedAt = now;
      io.write(state);
      return { word: newWord, alreadyExists: false, status: 201 };
    }

    function updateWord(id, updates) {
      const state = getState();
      const idx = state.words.findIndex((w) => w.id === id);
      if (idx === -1) return { error: '未找到该单词', status: 404 };

      const now = new Date().toISOString();
      const target = { ...state.words[idx] };
      if (typeof updates.primaryZh === 'string' && updates.primaryZh.trim()) {
        target.primaryZh = updates.primaryZh.trim();
        if (!Array.isArray(updates.meanings)) {
          target.meanings = [{ pos: '', zh: target.primaryZh }];
        }
      }
      if (Array.isArray(updates.meanings) && updates.meanings.length > 0) {
        target.meanings = updates.meanings;
        target.primaryZh = summarizeChineseMeaning(updates.meanings) || target.primaryZh;
      }
      if (typeof updates.phonetic === 'string') target.phonetic = updates.phonetic.trim();
      if (typeof updates.examples !== 'undefined' && Array.isArray(updates.examples)) {
        target.examples = updates.examples.slice(0, 3);
      }
      if (typeof updates.wordForms !== 'undefined' && Array.isArray(updates.wordForms)) {
        target.wordForms = updates.wordForms;
      }
      if (typeof updates.note === 'string') target.note = updates.note.trim();
      if (typeof updates.notebook === 'string' && updates.notebook.trim()) {
        target.notebook = updates.notebook.trim();
      }
      if (updates.resetProgress) {
        target.correctCount = 0;
        target.wrongCount = 0;
        target.streak = 0;
        target.mastery = 'new';
        target.nextReviewAt = now;
      }
      target.updatedAt = now;

      state.words[idx] = target;
      state.updatedAt = now;
      io.write(state);
      return { word: target, status: 200 };
    }

    function deleteWord(id) {
      const state = getState();
      const idx = state.words.findIndex((w) => w.id === id);
      if (idx === -1) return { error: '未找到该单词', status: 404 };

      const now = new Date().toISOString();
      const [removed] = state.words.splice(idx, 1);
      state.deleted[id] = now;
      state.updatedAt = now;
      io.write(state);
      return { deleted: removed, status: 200 };
    }

    function importStarterWords(notebook = DEFAULT_NOTEBOOK) {
      const state = getState();
      const existingSet = new Set(state.words.map((w) => w.word.toLowerCase()));
      const added = [];
      const now = new Date().toISOString();

      for (const key of STARTER_WORDS) {
        if (existingSet.has(key)) continue;
        const entry = BUILTIN_DICT[key];
        if (!entry) continue;
        const item = {
          id: generateId(),
          word: entry.word,
          phonetic: entry.phonetic || '',
          audio: '',
          meanings: entry.meanings,
          primaryZh: summarizeChineseMeaning(entry.meanings),
          examples: entry.examples || [],
          note: '',
          notebook: notebook || DEFAULT_NOTEBOOK,
          correctCount: 0,
          wrongCount: 0,
          streak: 0,
          mastery: 'new',
          createdAt: now,
          updatedAt: now,
          lastReviewedAt: null,
          nextReviewAt: now,
        };
        state.words.push(item);
        added.push(item);
        existingSet.add(key);
      }

      if (added.length > 0) {
        state.updatedAt = now;
        io.write(state);
      }
      return { addedCount: added.length, total: state.words.length, words: added };
    }

    function generateQuiz({ count = 10, mode = 'smart', notebook = 'all', wordIds = null } = {}) {
      const state = getState();
      let pool = state.words;

      if (Array.isArray(wordIds) && wordIds.length > 0) {
        const idSet = new Set(wordIds);
        pool = pool.filter((w) => idSet.has(w.id));
      } else {
        if (notebook && notebook !== 'all') {
          pool = pool.filter((w) => (w.notebook || DEFAULT_NOTEBOOK) === notebook);
        }
        if (mode === 'mistakes') {
          const mistaken = pool.filter((w) => (w.wrongCount || 0) > 0 && w.mastery !== 'mastered');
          pool = mistaken.length > 0 ? mistaken : pool.filter((w) => (w.wrongCount || 0) > 0);
        } else if (mode === 'new') {
          pool = pool.filter((w) => w.mastery === 'new');
        } else if (mode === 'unmastered') {
          pool = pool.filter((w) => w.mastery !== 'mastered');
        }
      }

      if (pool.length === 0) return { questions: [], totalAvailable: 0 };

      const nowMs = Date.now();
      const ranked =
        mode === 'smart'
          ? [...pool].sort((a, b) => {
              const score = (w) => {
                let s = 0;
                if (w.mastery === 'learning') s += 40;
                if (w.mastery === 'new') s += 35;
                if (w.mastery === 'mastered') s -= 30;
                s += Math.min((w.wrongCount || 0) * 12, 48);
                const due = w.nextReviewAt ? ts(w.nextReviewAt) <= nowMs : true;
                if (due) s += 20;
                return s + Math.random() * 15;
              };
              return score(b) - score(a);
            })
          : shuffle(pool);

      const limit =
        count === 'all' ? ranked.length : Math.max(1, Math.min(Number(count) || 10, ranked.length));
      const selected = ranked.slice(0, limit);

      const userDistractorPool = state.words.map((w) => ({
        word: w.word.toLowerCase(),
        text: summarizeForQuizOption(w),
      }));
      const builtinDistractorPool = Object.values(BUILTIN_DICT).map((item) => ({
        word: item.word.toLowerCase(),
        text: summarizeForQuizOption(item),
      }));

      const questions = selected.map((target) => {
        const correctText = summarizeForQuizOption(target);
        const usedTexts = new Set([correctText]);
        const distractors = [];

        const pickFrom = (candidates) => {
          for (const c of shuffle(candidates)) {
            if (distractors.length >= 3) break;
            if (c.word === target.word.toLowerCase()) continue;
            if (!c.text || usedTexts.has(c.text)) continue;
            usedTexts.add(c.text);
            distractors.push(c.text);
          }
        };

        pickFrom(userDistractorPool);
        if (distractors.length < 3) pickFrom(builtinDistractorPool);

        const options = shuffle([
          { text: correctText, isCorrect: true },
          ...distractors.map((text) => ({ text, isCorrect: false })),
        ]).map((opt, idx) => ({
          key: ['A', 'B', 'C', 'D'][idx],
          text: opt.text,
          isCorrect: opt.isCorrect,
        }));

        return {
          wordId: target.id,
          word: target.word,
          phonetic: target.phonetic || '',
          audio: target.audio || '',
          meanings: target.meanings,
          primaryZh: target.primaryZh,
          examples: target.examples || [],
          note: target.note || '',
          mastery: target.mastery,
          options,
        };
      });

      return { questions, totalAvailable: pool.length };
    }

    function recordAnswer({ wordId, correct }) {
      const state = getState();
      const idx = state.words.findIndex((w) => w.id === wordId);
      if (idx === -1) return { error: '未找到该单词', status: 404 };

      const w = { ...state.words[idx] };
      const now = new Date();
      const nowIso = now.toISOString();
      const isCorrect = Boolean(correct);

      if (isCorrect) {
        w.correctCount = (w.correctCount || 0) + 1;
        w.streak = (w.streak || 0) + 1;
      } else {
        w.wrongCount = (w.wrongCount || 0) + 1;
        w.streak = 0;
      }

      w.mastery = computeMastery(w);
      w.lastReviewedAt = nowIso;
      w.updatedAt = nowIso;

      const intervalHours = !isCorrect ? 0.16 : w.streak === 1 ? 12 : w.streak === 2 ? 48 : 120;
      w.nextReviewAt = new Date(now.getTime() + intervalHours * 3600 * 1000).toISOString();
      state.words[idx] = w;

      const key = todayKey(now);
      const dayStat = state.dailyReviews[key] || { total: 0, correct: 0 };
      dayStat.total += 1;
      if (isCorrect) dayStat.correct += 1;
      state.dailyReviews[key] = dayStat;
      state.updatedAt = nowIso;

      io.write(state);
      return { word: w, today: dayStat, status: 200 };
    }

    function getStats() {
      const state = getState();
      const totalWords = state.words.length;
      const masteredCount = state.words.filter((w) => w.mastery === 'mastered').length;
      const learningCount = state.words.filter((w) => w.mastery === 'learning').length;
      const newCount = state.words.filter((w) => w.mastery === 'new').length;
      const mistakesCount = state.words.filter(
        (w) => (w.wrongCount || 0) > 0 && w.mastery !== 'mastered'
      ).length;
      const today = state.dailyReviews[todayKey()] || { total: 0, correct: 0 };
      const totalCorrect = state.words.reduce((acc, w) => acc + (w.correctCount || 0), 0);
      const totalWrong = state.words.reduce((acc, w) => acc + (w.wrongCount || 0), 0);
      const totalAttempts = totalCorrect + totalWrong;
      const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

      return {
        totalWords,
        masteredCount,
        learningCount,
        newCount,
        mistakesCount,
        todayReviewed: today.total,
        todayCorrect: today.correct,
        totalAttempts,
        accuracy,
      };
    }

    function suggest(prefix, limit = 8) {
      const q = String(prefix || '').trim().toLowerCase();
      if (!q) return [];
      const map = new Map();
      const savedWords = getState().words;

      for (const w of savedWords) {
        const k = w.word.toLowerCase();
        if (k.startsWith(q) || k.includes(q)) {
          map.set(k, {
            word: w.word,
            zh: w.primaryZh || summarizeChineseMeaning(w.meanings),
            inNotebook: true,
            score: k.startsWith(q) ? 0 : 2,
          });
        }
      }

      for (const [k, item] of Object.entries(BUILTIN_DICT)) {
        if (map.has(k)) continue;
        if (k.startsWith(q) || k.includes(q)) {
          map.set(k, {
            word: item.word,
            zh: summarizeChineseMeaning(item.meanings),
            inNotebook: false,
            score: k.startsWith(q) ? 1 : 3,
          });
        }
      }

      let cache = {};
      try {
        cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {};
      } catch {
        cache = {};
      }
      for (const [k, item] of Object.entries(cache)) {
        if (map.has(k)) continue;
        if (k.startsWith(q)) {
          map.set(k, {
            word: item.word,
            zh: item.primaryZh || summarizeChineseMeaning(item.meanings),
            inNotebook: false,
            score: 1.5,
          });
        }
      }

      return [...map.values()]
        .sort((a, b) => a.score - b.score || a.word.localeCompare(b.word))
        .slice(0, limit)
        .map(({ word, zh, inNotebook }) => ({ word, zh, inNotebook }));
    }

    return {
      getState,
      setState,
      mergeRemote,
      listWords,
      getWordByText,
      addWord,
      updateWord,
      deleteWord,
      importStarterWords,
      generateQuiz,
      recordAnswer,
      getStats,
      suggest,
    };
  }

  return {
    DEFAULT_NOTEBOOK,
    STORAGE_KEY,
    CACHE_KEY,
    createEmptyState,
    normalizeState,
    mergeStates,
    createLocalStore,
    summarizeChineseMeaning,
    summarizeForQuizOption,
    parseYoudaoExplain,
    parseYoudaoFullJson,
    computeMastery,
  };
});
