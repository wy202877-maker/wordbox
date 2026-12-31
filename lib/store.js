'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { BUILTIN_DICT, STARTER_WORDS } = require('../data/builtin-dict');
const { summarizeChineseMeaning } = require('./dictionary');

const DEFAULT_NOTEBOOK = '默认单词本';

function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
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

function createVocabStore(dataFile) {
  function readState() {
    if (!fs.existsSync(dataFile)) {
      return {
        words: [],
        reviewHistory: [],
        dailyReviews: {},
      };
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
      return {
        words: Array.isArray(parsed.words) ? parsed.words : [],
        reviewHistory: Array.isArray(parsed.reviewHistory) ? parsed.reviewHistory : [],
        dailyReviews: parsed.dailyReviews && typeof parsed.dailyReviews === 'object' ? parsed.dailyReviews : {},
      };
    } catch {
      return { words: [], reviewHistory: [], dailyReviews: {} };
    }
  }

  function writeState(state) {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify(state, null, 2), 'utf8');
  }

  function listWords({ notebook, status, search } = {}) {
    const state = readState();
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

    const notebooks = [...new Set([DEFAULT_NOTEBOOK, ...state.words.map((w) => w.notebook || DEFAULT_NOTEBOOK)])];

    return {
      words: words.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
      total: state.words.length,
      notebooks,
    };
  }

  function getWordByText(wordText) {
    const key = String(wordText || '').trim().toLowerCase();
    if (!key) return null;
    const state = readState();
    return state.words.find((w) => w.word.toLowerCase() === key) || null;
  }

  function addWord(payload) {
    const wordText = String(payload?.word || '').trim();
    if (!wordText) {
      return { error: '单词不能为空', status: 400 };
    }

    const meanings =
      Array.isArray(payload.meanings) && payload.meanings.length > 0
        ? payload.meanings
            .map((m) => ({
              pos: String(m.pos || '').trim(),
              zh: String(m.zh || '').trim(),
            }))
            .filter((m) => m.zh)
        : payload.primaryZh
          ? [{ pos: '', zh: String(payload.primaryZh).trim() }]
          : [];

    const primaryZh = String(payload.primaryZh || summarizeChineseMeaning(meanings)).trim();
    if (!primaryZh) {
      return { error: '请提供中文释义', status: 400 };
    }

    const state = readState();
    const existingIdx = state.words.findIndex(
      (w) => w.word.toLowerCase() === wordText.toLowerCase()
    );

    if (existingIdx !== -1) {
      const existing = state.words[existingIdx];
      return {
        word: existing,
        alreadyExists: true,
        status: 200,
      };
    }

    const now = new Date().toISOString();
    const newWord = {
      id: crypto.randomUUID(),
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
      lastReviewedAt: null,
      nextReviewAt: now,
    };

    state.words.unshift(newWord);
    writeState(state);
    return { word: newWord, alreadyExists: false, status: 201 };
  }

  function updateWord(id, updates) {
    const state = readState();
    const idx = state.words.findIndex((w) => w.id === id);
    if (idx === -1) {
      return { error: '未找到该单词', status: 404 };
    }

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
    if (typeof updates.phonetic === 'string') {
      target.phonetic = updates.phonetic.trim();
    }
    if (typeof updates.note === 'string') {
      target.note = updates.note.trim();
    }
    if (typeof updates.notebook === 'string' && updates.notebook.trim()) {
      target.notebook = updates.notebook.trim();
    }
    if (updates.resetProgress) {
      target.correctCount = 0;
      target.wrongCount = 0;
      target.streak = 0;
      target.mastery = 'new';
      target.nextReviewAt = new Date().toISOString();
    }

    state.words[idx] = target;
    writeState(state);
    return { word: target, status: 200 };
  }

  function deleteWord(id) {
    const state = readState();
    const idx = state.words.findIndex((w) => w.id === id);
    if (idx === -1) {
      return { error: '未找到该单词', status: 404 };
    }
    const [removed] = state.words.splice(idx, 1);
    writeState(state);
    return { deleted: removed, status: 200 };
  }

  function importStarterWords(notebook = DEFAULT_NOTEBOOK) {
    const state = readState();
    const existingSet = new Set(state.words.map((w) => w.word.toLowerCase()));
    const added = [];
    const now = new Date().toISOString();

    for (const key of STARTER_WORDS) {
      if (existingSet.has(key)) continue;
      const entry = BUILTIN_DICT[key];
      if (!entry) continue;
      const item = {
        id: crypto.randomUUID(),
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
        lastReviewedAt: null,
        nextReviewAt: now,
      };
      state.words.push(item);
      added.push(item);
      existingSet.add(key);
    }

    if (added.length > 0) {
      writeState(state);
    }
    return { addedCount: added.length, total: state.words.length, words: added };
  }

  function generateQuiz({ count = 10, mode = 'smart', notebook = 'all', wordIds = null } = {}) {
    const state = readState();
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

    if (pool.length === 0) {
      return { questions: [], totalAvailable: 0 };
    }

    // 智能排序：到期未掌握 / 错词优先，再加一点随机扰动避免每次顺序完全死板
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
              const due = w.nextReviewAt ? new Date(w.nextReviewAt).getTime() <= nowMs : true;
              if (due) s += 20;
              return s + Math.random() * 15;
            };
            return score(b) - score(a);
          })
        : shuffle(pool);

    const limit = count === 'all' ? ranked.length : Math.max(1, Math.min(Number(count) || 10, ranked.length));
    const selected = ranked.slice(0, limit);

    // 构造干扰项候选池（优先来自用户单词本，不够则从内置词典补充）
    const userDistractorPool = state.words.map((w) => ({
      word: w.word.toLowerCase(),
      text: w.primaryZh,
    }));
    const builtinDistractorPool = Object.values(BUILTIN_DICT).map((item) => ({
      word: item.word.toLowerCase(),
      text: summarizeChineseMeaning(item.meanings),
    }));

    const questions = selected.map((target) => {
      const correctText = target.primaryZh;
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
      if (distractors.length < 3) {
        pickFrom(builtinDistractorPool);
      }

      const options = shuffle([
        { id: 'correct', text: correctText, isCorrect: true },
        ...distractors.map((text, idx) => ({
          id: `d_${idx}`,
          text,
          isCorrect: false,
        })),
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

    return {
      questions,
      totalAvailable: pool.length,
    };
  }

  function recordAnswer({ wordId, correct }) {
    const state = readState();
    const idx = state.words.findIndex((w) => w.id === wordId);
    if (idx === -1) {
      return { error: '未找到该单词', status: 404 };
    }

    const w = { ...state.words[idx] };
    const now = new Date();
    const isCorrect = Boolean(correct);

    if (isCorrect) {
      w.correctCount = (w.correctCount || 0) + 1;
      w.streak = (w.streak || 0) + 1;
    } else {
      w.wrongCount = (w.wrongCount || 0) + 1;
      w.streak = 0;
    }

    w.mastery = computeMastery(w);
    w.lastReviewedAt = now.toISOString();

    // 简明间隔重复：答错 10 分钟后可重温；连对 1/2/3+ 次分别间隔 12h / 2d / 5d
    const intervalHours = !isCorrect
      ? 0.16
      : w.streak === 1
        ? 12
        : w.streak === 2
          ? 48
          : 120;
    w.nextReviewAt = new Date(now.getTime() + intervalHours * 3600 * 1000).toISOString();

    state.words[idx] = w;

    const key = todayKey(now);
    const dayStat = state.dailyReviews[key] || { total: 0, correct: 0 };
    dayStat.total += 1;
    if (isCorrect) dayStat.correct += 1;
    state.dailyReviews[key] = dayStat;

    state.reviewHistory.push({
      wordId: w.id,
      word: w.word,
      correct: isCorrect,
      at: now.toISOString(),
    });
    if (state.reviewHistory.length > 500) {
      state.reviewHistory = state.reviewHistory.slice(-500);
    }

    writeState(state);
    return { word: w, today: dayStat, status: 200 };
  }

  function getStats() {
    const state = readState();
    const totalWords = state.words.length;
    const masteredCount = state.words.filter((w) => w.mastery === 'mastered').length;
    const learningCount = state.words.filter((w) => w.mastery === 'learning').length;
    const newCount = state.words.filter((w) => w.mastery === 'new').length;
    const mistakesCount = state.words.filter((w) => (w.wrongCount || 0) > 0 && w.mastery !== 'mastered').length;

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

  return {
    listWords,
    getWordByText,
    addWord,
    updateWord,
    deleteWord,
    importStarterWords,
    generateQuiz,
    recordAnswer,
    getStats,
  };
}

module.exports = {
  createVocabStore,
  DEFAULT_NOTEBOOK,
};
