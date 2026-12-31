'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../server');
const { parseYoudaoExplain } = require('../lib/dictionary');
const { mergeStates, parseYoudaoFullJson } = require('../public/storage');

async function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordbox-test-'));
  const { server } = createApp({ dataDir: tmpDir, enableOnlineLookup: false });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

test('parseYoudaoExplain splits multi-POS Chinese definitions cleanly', () => {
  const parsed = parseYoudaoExplain('n. 苹果；苹果树; adj. 苹果似的');
  assert.deepEqual(parsed, [
    { pos: 'n.', zh: '苹果；苹果树' },
    { pos: 'adj.', zh: '苹果似的' },
  ]);
});

test('parseYoudaoFullJson extracts complete untruncated meanings, phonetics, word forms, and bilingual examples', () => {
  const sample = {
    ec: {
      word: {
        'return-phrase': 'update',
        usphone: 'ˌʌpˈdeɪt',
        ukphone: 'ˌʌpˈdeɪt',
        trs: [
          { pos: 'v.', tran: '为……增加最新信息，更新；使现代化' },
          { pos: 'n.', tran: '最新报道，最新消息；（计算机软件的）更新；新型，新版' },
        ],
        wfs: [{ wf: { name: '过去式', value: 'updated' } }],
      },
    },
    blng_sents_part: {
      'sentence-pair': [
        { sentence: 'Please update your app.', 'sentence-translation': '请更新你的应用。' },
      ],
    },
  };
  const res = parseYoudaoFullJson(sample, 'update');
  assert.equal(res.word, 'update');
  assert.equal(res.phonetic, '/ˌʌpˈdeɪt/');
  assert.equal(res.meanings.length, 2);
  assert.ok(res.meanings[1].zh.includes('（计算机软件的）更新；新型，新版'));
  assert.equal(res.wordForms[0].value, 'updated');
  assert.equal(res.examples[0].zh, '请更新你的应用。');
});

test('mergeStates merges Android and PC offline changes without losing data', () => {
  const phoneState = {
    version: 2,
    words: [
      {
        id: 'w-phone',
        word: 'resilient',
        primaryZh: 'adj. 有韧性的',
        createdAt: '2026-12-28T08:00:00.000Z',
        updatedAt: '2026-12-28T08:00:00.000Z',
      },
      {
        id: 'w-shared',
        word: 'ephemeral',
        primaryZh: 'adj. 短暂的',
        note: '手机旧笔记',
        createdAt: '2026-12-28T07:00:00.000Z',
        updatedAt: '2026-12-28T07:30:00.000Z',
      },
    ],
    deleted: {
      'w-deleted': '2026-12-28T09:00:00.000Z',
    },
    dailyReviews: {
      '2026-12-28': { total: 6, correct: 5 },
    },
    updatedAt: '2026-12-28T09:00:00.000Z',
  };

  const pcState = {
    version: 2,
    words: [
      {
        id: 'w-pc',
        word: 'concise',
        primaryZh: 'adj. 简明的',
        createdAt: '2026-12-28T08:30:00.000Z',
        updatedAt: '2026-12-28T08:30:00.000Z',
      },
      {
        id: 'w-shared',
        word: 'ephemeral',
        primaryZh: 'adj. 短暂的；转瞬即逝的',
        note: '电脑更新后的笔记',
        createdAt: '2026-12-28T07:00:00.000Z',
        updatedAt: '2026-12-28T08:45:00.000Z',
      },
      {
        id: 'w-deleted',
        word: 'abandon',
        primaryZh: 'v. 放弃',
        createdAt: '2026-12-28T06:00:00.000Z',
        updatedAt: '2026-12-28T06:00:00.000Z',
      },
    ],
    deleted: {},
    dailyReviews: {
      '2026-12-28': { total: 10, correct: 8 },
    },
    updatedAt: '2026-12-28T08:45:00.000Z',
  };

  const merged = mergeStates(phoneState, pcState);
  const wordsByText = Object.fromEntries(merged.words.map((w) => [w.word, w]));

  assert.equal(merged.words.length, 3);
  assert.ok(wordsByText.resilient, 'keeps phone-only word');
  assert.ok(wordsByText.concise, 'keeps pc-only word');
  assert.equal(wordsByText.ephemeral.note, '电脑更新后的笔记', 'keeps newer edit');
  assert.equal(wordsByText.abandon, undefined, 'respects deletion tombstone');
  assert.deepEqual(merged.dailyReviews['2026-12-28'], { total: 10, correct: 8 });
});

test('POST /api/sync synchronizes words across two devices via cloud space', async () => {
  const srv = await startTestServer();
  try {
    // Device 1 (Android) pushes resilient
    const res1 = await fetch(`${srv.baseUrl}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spaceId: 'test-space-001',
        state: {
          version: 2,
          words: [
            {
              id: 'android-1',
              word: 'resilient',
              primaryZh: 'adj. 有韧性的',
              createdAt: '2026-12-29T01:00:00.000Z',
              updatedAt: '2026-12-29T01:00:00.000Z',
            },
          ],
          deleted: {},
          dailyReviews: {},
        },
      }),
    });
    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.state.words.length, 1);

    // Device 2 (PC) pushes concise and should receive BOTH concise + resilient
    const res2 = await fetch(`${srv.baseUrl}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spaceId: 'test-space-001',
        state: {
          version: 2,
          words: [
            {
              id: 'pc-1',
              word: 'concise',
              primaryZh: 'adj. 简明的',
              createdAt: '2026-12-29T02:00:00.000Z',
              updatedAt: '2026-12-29T02:00:00.000Z',
            },
          ],
          deleted: {},
          dailyReviews: {},
        },
      }),
    });
    assert.equal(res2.status, 200);
    const data2 = await res2.json();
    const syncedWords = data2.state.words.map((w) => w.word).sort();
    assert.deepEqual(syncedWords, ['concise', 'resilient']);
  } finally {
    await srv.close();
  }
});

test('full end-to-end flow: lookup -> notebook CRUD -> multiple-choice quiz -> mastery', async () => {
  const srv = await startTestServer();
  try {
    const lookupRes = await fetch(`${srv.baseUrl}/api/lookup?word=resilient`);
    assert.equal(lookupRes.status, 200);
    const lookupData = await lookupRes.json();
    assert.equal(lookupData.found, true);
    assert.equal(lookupData.word, 'resilient');
    assert.equal(lookupData.inNotebook, false);
    assert.ok(lookupData.primaryZh.includes('韧性'));

    const suggestRes = await fetch(`${srv.baseUrl}/api/suggest?q=res`);
    const suggestData = await suggestRes.json();
    assert.ok(suggestData.suggestions.some((s) => s.word === 'resilient'));

    const addRes = await fetch(`${srv.baseUrl}/api/words`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        word: lookupData.word,
        phonetic: lookupData.phonetic,
        meanings: lookupData.meanings,
        primaryZh: lookupData.primaryZh,
        examples: lookupData.examples,
        notebook: '雅思核心',
      }),
    });
    assert.equal(addRes.status, 201);
    const added = await addRes.json();
    assert.equal(added.alreadyExists, false);
    assert.equal(added.word.notebook, '雅思核心');
    assert.equal(added.word.mastery, 'new');

    const dupRes = await fetch(`${srv.baseUrl}/api/words`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ word: 'Resilient', primaryZh: '有韧性的' }),
    });
    assert.equal(dupRes.status, 200);
    const dupData = await dupRes.json();
    assert.equal(dupData.alreadyExists, true);
    assert.equal(dupData.word.id, added.word.id);

    const quizRes = await fetch(`${srv.baseUrl}/api/quiz?count=5&mode=smart`);
    const quizData = await quizRes.json();
    assert.equal(quizData.questions.length, 1);
    const q = quizData.questions[0];
    assert.equal(q.word, 'resilient');
    assert.equal(q.options.length, 4);
    assert.equal(q.options.filter((o) => o.isCorrect).length, 1);
    assert.equal(new Set(q.options.map((o) => o.text)).size, 4);

    const wrongRes = await fetch(`${srv.baseUrl}/api/quiz/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wordId: added.word.id, correct: false }),
    });
    const wrongData = await wrongRes.json();
    assert.equal(wrongData.word.wrongCount, 1);
    assert.equal(wrongData.word.streak, 0);
    assert.equal(wrongData.word.mastery, 'learning');

    let latestWord = wrongData.word;
    for (let i = 0; i < 3; i++) {
      const okRes = await fetch(`${srv.baseUrl}/api/quiz/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wordId: added.word.id, correct: true }),
      });
      latestWord = (await okRes.json()).word;
    }
    assert.equal(latestWord.correctCount, 3);
    assert.equal(latestWord.streak, 3);
    assert.equal(latestWord.mastery, 'mastered');

    const statsRes = await fetch(`${srv.baseUrl}/api/stats`);
    const stats = await statsRes.json();
    assert.equal(stats.totalWords, 1);
    assert.equal(stats.masteredCount, 1);
    assert.equal(stats.todayReviewed, 4);
    assert.equal(stats.accuracy, 75);

    const importRes = await fetch(`${srv.baseUrl}/api/words/import-starter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notebook: '默认单词本' }),
    });
    const importData = await importRes.json();
    assert.equal(importData.addedCount, 11);

    const patchRes = await fetch(`${srv.baseUrl}/api/words/${added.word.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note: '词根 sil = jump back' }),
    });
    const patchData = await patchRes.json();
    assert.equal(patchData.word.note, '词根 sil = jump back');

    const delRes = await fetch(`${srv.baseUrl}/api/words/${added.word.id}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);

    const htmlRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('词匣 WordBox'));
  } finally {
    await srv.close();
  }
});
