'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { BUILTIN_DICT } = require('../data/builtin-dict');
const { parseYoudaoExplain, parseYoudaoFullJson, summarizeChineseMeaning } = require('../public/storage');

async function fetchJsonWithTimeout(url, timeoutMs = 4200) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 WordBox/1.2',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function queryYoudaoFull(word) {
  const url = `https://dict.youdao.com/jsonapi_s?doctype=json&jsonversion=4&q=${encodeURIComponent(word)}&le=en`;
  const data = await fetchJsonWithTimeout(url, 4200);
  if (!data) return null;
  return parseYoudaoFullJson(data, word);
}

async function queryYoudaoSuggest(word) {
  const url = `https://dict.youdao.com/suggest?num=5&ver=3.0&doctype=json&cache=false&le=en&q=${encodeURIComponent(word)}`;
  const data = await fetchJsonWithTimeout(url, 3200);
  const entries = data?.data?.entries;
  if (!Array.isArray(entries) || entries.length === 0) return null;

  const exact = entries.find((e) => String(e.entry || '').toLowerCase() === word.toLowerCase());
  const chosen = exact || entries[0];
  if (!chosen || !chosen.explain) return null;

  return {
    matchedWord: chosen.entry,
    exact: Boolean(exact),
    meanings: parseYoudaoExplain(chosen.explain),
  };
}

async function queryFreeDictionary(word) {
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`;
  const data = await fetchJsonWithTimeout(url, 3500);
  if (!Array.isArray(data) || data.length === 0) return null;

  const entry = data[0];
  let phonetic = entry.phonetic || '';
  let audio = '';
  if (Array.isArray(entry.phonetics)) {
    for (const p of entry.phonetics) {
      if (!phonetic && p.text) phonetic = p.text;
      if (!audio && p.audio) audio = p.audio;
    }
  }

  const enDefinitions = [];
  const examples = [];
  if (Array.isArray(entry.meanings)) {
    for (const m of entry.meanings) {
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
      const pos = posMap[m.partOfSpeech] || m.partOfSpeech || '';
      if (Array.isArray(m.definitions)) {
        for (const d of m.definitions.slice(0, 2)) {
          if (d.definition) enDefinitions.push({ pos, en: d.definition });
          if (d.example && examples.length < 2) examples.push({ en: d.example, zh: '' });
        }
      }
    }
  }

  return {
    word: entry.word || word,
    phonetic,
    audio,
    enDefinitions: enDefinitions.slice(0, 4),
    examples,
  };
}

async function queryMyMemory(word) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(word)}&langpair=en|zh-CN`;
  const data = await fetchJsonWithTimeout(url, 3500);
  const translated = data?.responseData?.translatedText;
  if (!translated || translated.toLowerCase() === word.toLowerCase()) return null;
  if (/MYMEMORY WARNING/i.test(translated)) return null;
  return [{ pos: '', zh: translated.trim() }];
}

function hasTruncatedMeaning(entry) {
  if (!entry) return false;
  if (/\.\.\.|…$/.test(String(entry.primaryZh || '').trim())) return true;
  if (Array.isArray(entry.meanings)) {
    return entry.meanings.some((m) => /\.\.\.|…$/.test(String(m?.zh || '').trim()));
  }
  return false;
}

function createDictionaryService({ cacheFile, enableOnline = true } = {}) {
  let cache = {};
  if (cacheFile && fs.existsSync(cacheFile)) {
    try {
      cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')) || {};
    } catch {
      cache = {};
    }
  }

  function saveCache() {
    if (!cacheFile) return;
    try {
      fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
      fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 2), 'utf8');
    } catch {
      // Ignore cache write errors
    }
  }

  async function lookup(rawWord, { preferFullOnline = false } = {}) {
    const query = String(rawWord || '').trim();
    if (!query) {
      return { found: false, word: '', error: '请输入要查询的英语单词' };
    }
    const key = query.toLowerCase();

    // 1. 内置离线词典（毫秒级响应）
    if (!preferFullOnline && BUILTIN_DICT[key]) {
      const item = BUILTIN_DICT[key];
      return {
        found: true,
        source: 'builtin',
        word: item.word,
        phonetic: item.phonetic || '',
        audio: '',
        meanings: item.meanings,
        primaryZh: summarizeChineseMeaning(item.meanings),
        wordForms: [],
        enDefinitions: [],
        examples: item.examples || [],
      };
    }

    // 2. 本地在线查询缓存（自动跳过旧版带省略号截断的缓存）
    if (!preferFullOnline && cache[key] && !hasTruncatedMeaning(cache[key])) {
      return {
        ...cache[key],
        source: 'cache',
      };
    }

    // 3. 在线完整词典查询（优先有道完整版 jsonapi_s，绝不截断；Free Dictionary & MyMemory 补充/兜底）
    if (enableOnline) {
      const [youdaoFull, freeDict] = await Promise.all([
        queryYoudaoFull(query),
        queryFreeDictionary(key),
      ]);

      let meanings = youdaoFull?.meanings || [];
      let matchedWord = youdaoFull?.word || freeDict?.word || query;
      let phonetic = youdaoFull?.phonetic || freeDict?.phonetic || '';
      let examples =
        youdaoFull?.examples && youdaoFull.examples.length > 0
          ? youdaoFull.examples
          : freeDict?.examples || [];
      let wordForms = youdaoFull?.wordForms || [];

      if (meanings.length === 0) {
        const suggestRes = await queryYoudaoSuggest(key);
        if (suggestRes && suggestRes.exact && suggestRes.meanings.length > 0) {
          meanings = suggestRes.meanings;
          matchedWord = suggestRes.matchedWord || matchedWord;
        }
      }

      if (meanings.length === 0) {
        const mm = await queryMyMemory(query);
        if (mm && mm.length > 0) meanings = mm;
      }

      if (meanings.length > 0 || freeDict) {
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
              ? summarizeChineseMeaning(meanings)
              : freeDict?.enDefinitions?.[0]?.en || '',
          wordForms,
          enDefinitions: freeDict?.enDefinitions || [],
          examples,
        };

        cache[key] = result;
        saveCache();
        return result;
      }
    }

    // 4. 离线/未命中时提供拼写相近词建议
    const related = suggest(key, [], 5);
    return {
      found: false,
      word: query,
      source: enableOnline ? 'not_found' : 'offline',
      message: enableOnline
        ? `未在词典中找到 “${query}”，你可以检查拼写或手动添加到单词本。`
        : `内置离线词典未收录 “${query}”，你可以直接手动填写中文释义并加入单词本。`,
      suggestions: related,
    };
  }

  function suggest(prefix, savedWords = [], limit = 8) {
    const q = String(prefix || '').trim().toLowerCase();
    if (!q) return [];

    const map = new Map();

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
    lookup,
    suggest,
    parseYoudaoExplain,
    parseYoudaoFullJson,
    summarizeChineseMeaning,
  };
}

module.exports = {
  createDictionaryService,
  parseYoudaoExplain,
  parseYoudaoFullJson,
  summarizeChineseMeaning,
};
