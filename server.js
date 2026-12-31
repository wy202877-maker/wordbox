'use strict';

const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { URL } = require('node:url');
const { createDictionaryService } = require('./lib/dictionary');
const { createVocabStore } = require('./lib/store');
const { mergeStates } = require('./public/storage');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...corsHeaders(),
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 5 * 1024 * 1024) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function safeSpaceFile(spacesDir, spaceId) {
  const clean = String(spaceId || '').trim();
  const safe = clean.replace(/[^a-zA-Z0-9_\-\u4e00-\u9fa5]/g, '_').slice(0, 64);
  if (!safe || safe.length < 3) return null;
  return path.join(spacesDir, `${safe}.json`);
}

function createApp({
  dataDir = path.join(__dirname, 'data'),
  publicDir = path.join(__dirname, 'public'),
  enableOnlineLookup = true,
  syncToken = process.env.SYNC_TOKEN || '',
} = {}) {
  const store = createVocabStore(path.join(dataDir, 'vocab.json'));
  const spacesDir = path.join(dataDir, 'spaces');
  const dictionary = createDictionaryService({
    cacheFile: path.join(dataDir, 'lookup-cache.json'),
    enableOnline: enableOnlineLookup,
  });

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = decodeURIComponent(url.pathname);
      const method = req.method || 'GET';

      if (method === 'OPTIONS') {
        res.writeHead(204, corsHeaders());
        res.end();
        return;
      }

      // --- API Routes ---
      if (pathname === '/api/health' && method === 'GET') {
        return sendJson(res, 200, { ok: true, service: 'wordbox-server' });
      }

      // 真人单词发音代理与本地缓存（支持美音 us / 英音 uk）
      if (pathname === '/api/tts' && method === 'GET') {
        const rawWord = String(url.searchParams.get('word') || '').trim();
        const accent = url.searchParams.get('accent') === 'uk' ? 'uk' : 'us';
        if (!rawWord || rawWord.length > 80) {
          return sendJson(res, 400, { error: '无效的单词参数' });
        }

        const safeName = rawWord.toLowerCase().replace(/[^a-z0-9\-_ ]/g, '').trim().replace(/\s+/g, '_');
        const audioDir = path.join(dataDir, 'audio-cache');
        const cachePath = safeName ? path.join(audioDir, `${accent}_${safeName}.mp3`) : null;

        if (cachePath && fs.existsSync(cachePath)) {
          res.writeHead(200, {
            'Content-Type': 'audio/mpeg',
            'Cache-Control': 'public, max-age=604800',
            ...corsHeaders(),
          });
          fs.createReadStream(cachePath).pipe(res);
          return;
        }

        if (!enableOnlineLookup) {
          return sendJson(res, 503, { error: '离线模式下未缓存该单词发音' });
        }

        const typeCode = accent === 'uk' ? 1 : 2;
        const ttsUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(rawWord)}&type=${typeCode}`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          const upstream = await fetch(ttsUrl, {
            signal: controller.signal,
            headers: { 'User-Agent': 'WordBox-VocabApp/1.1' },
          });
          if (!upstream.ok) {
            return sendJson(res, 502, { error: '获取在线发音失败' });
          }
          const buf = Buffer.from(await upstream.arrayBuffer());
          if (buf.length < 256) {
            return sendJson(res, 502, { error: '发音音频为空' });
          }
          if (cachePath) {
            try {
              fs.mkdirSync(audioDir, { recursive: true });
              fs.writeFileSync(cachePath, buf);
            } catch {
              // ignore cache write failure
            }
          }
          res.writeHead(200, {
            'Content-Type': 'audio/mpeg',
            'Content-Length': buf.length,
            'Cache-Control': 'public, max-age=604800',
            ...corsHeaders(),
          });
          res.end(buf);
          return;
        } catch {
          return sendJson(res, 504, { error: '在线发音请求超时' });
        } finally {
          clearTimeout(timer);
        }
      }

      // 电脑端 Supabase 云同步同源代理（绕过桌面浏览器代理/跨域/内嵌标签页外网拦截）
      if (pathname === '/api/supabase-sync' && method === 'POST') {
        const body = await readJsonBody(req);
        const baseUrl = String(body?.supabaseUrl || '').trim().replace(/\/+$/, '');
        const apiKey = String(body?.supabaseAnonKey || '').trim();
        const spaceId = String(body?.spaceId || '').trim();
        const incomingState = body?.state || {};

        if (!baseUrl || !apiKey || !spaceId) {
          return sendJson(res, 400, { error: '请填写完整的 Supabase URL、Key 和同步口令' });
        }
        if (spaceId.length < 6) {
          return sendJson(res, 400, { error: '同步空间口令长度至少需要 6 位' });
        }
        if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(baseUrl)) {
          return sendJson(res, 400, { error: '无效的 Supabase URL' });
        }

        const headers = {
          apikey: apiKey,
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'x-wordbox-space-id': spaceId,
        };

        const fetchWithTimeout = async (targetUrl, opts) => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 12000);
          try {
            return await fetch(targetUrl, { ...opts, signal: controller.signal });
          } finally {
            clearTimeout(timer);
          }
        };

        try {
          const getUrl = `${baseUrl}/rest/v1/wordbox_sync?space_id=eq.${encodeURIComponent(spaceId)}&select=payload,updated_at`;
          const getRes = await fetchWithTimeout(getUrl, { method: 'GET', headers });
          if (!getRes.ok) {
            const errText = await getRes.text().catch(() => '');
            return sendJson(res, 502, { error: `Supabase 读取失败 (${getRes.status})：${errText.slice(0, 140)}` });
          }
          const rows = await getRes.json();
          const remotePayload = Array.isArray(rows) && rows.length > 0 ? rows[0].payload : null;
          const merged = remotePayload ? mergeStates(incomingState, remotePayload) : mergeStates(incomingState, {});

          const upsertUrl = `${baseUrl}/rest/v1/wordbox_sync?on_conflict=space_id`;
          const postRes = await fetchWithTimeout(upsertUrl, {
            method: 'POST',
            headers: {
              ...headers,
              Prefer: 'resolution=merge-duplicates,return=minimal',
            },
            body: JSON.stringify({
              space_id: spaceId,
              payload: merged,
              updated_at: merged.updatedAt || new Date().toISOString(),
            }),
          });
          if (!postRes.ok) {
            const errText = await postRes.text().catch(() => '');
            return sendJson(res, 502, { error: `Supabase 写入失败 (${postRes.status})：${errText.slice(0, 140)}` });
          }

          return sendJson(res, 200, { ok: true, state: merged });
        } catch (err) {
          return sendJson(res, 504, { error: `连接 Supabase 失败：${err.message || '网络超时'}` });
        }
      }

      // 跨端云同步接口（可直接部署到 Render / Railway / VPS）
      if (pathname === '/api/sync' && method === 'POST') {
        if (syncToken) {
          const auth = req.headers.authorization || '';
          if (auth !== `Bearer ${syncToken}`) {
            return sendJson(res, 401, { error: '同步密钥校验失败' });
          }
        }
        const body = await readJsonBody(req);
        const spaceFile = safeSpaceFile(spacesDir, body?.spaceId);
        if (!spaceFile) {
          return sendJson(res, 400, { error: '请提供至少 3 位的同步口令 (spaceId)' });
        }

        let remoteState = null;
        if (fs.existsSync(spaceFile)) {
          try {
            remoteState = JSON.parse(fs.readFileSync(spaceFile, 'utf8'));
          } catch {
            remoteState = null;
          }
        }

        const incomingState = body?.state || {};
        const merged = remoteState ? mergeStates(incomingState, remoteState) : mergeStates(incomingState, {});
        fs.mkdirSync(spacesDir, { recursive: true });
        fs.writeFileSync(spaceFile, JSON.stringify(merged, null, 2), 'utf8');
        return sendJson(res, 200, { ok: true, state: merged });
      }

      if (pathname === '/api/lookup' && method === 'GET') {
        const word = url.searchParams.get('word') || '';
        const preferFullOnline = url.searchParams.get('full') === '1';
        const result = await dictionary.lookup(word, { preferFullOnline });
        const saved = result.word ? store.getWordByText(result.word) : null;
        return sendJson(res, 200, {
          ...result,
          inNotebook: Boolean(saved),
          savedWordId: saved?.id || null,
          savedNotebook: saved?.notebook || null,
        });
      }

      if (pathname === '/api/suggest' && method === 'GET') {
        const q = url.searchParams.get('q') || '';
        const { words } = store.listWords();
        const suggestions = dictionary.suggest(q, words, 8);
        return sendJson(res, 200, { suggestions });
      }

      if (pathname === '/api/words' && method === 'GET') {
        const notebook = url.searchParams.get('notebook') || 'all';
        const status = url.searchParams.get('status') || 'all';
        const search = url.searchParams.get('search') || '';
        return sendJson(res, 200, store.listWords({ notebook, status, search }));
      }

      if (pathname === '/api/words' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.addWord(body);
        if (result.error) {
          return sendJson(res, result.status || 400, { error: result.error });
        }
        return sendJson(res, result.status || 201, result);
      }

      if (pathname === '/api/words/import-starter' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.importStarterWords(body?.notebook);
        return sendJson(res, 200, result);
      }

      const wordIdMatch = pathname.match(/^\/api\/words\/([^/]+)$/);
      if (wordIdMatch) {
        const wordId = wordIdMatch[1];
        if (method === 'PATCH') {
          const body = await readJsonBody(req);
          const result = store.updateWord(wordId, body);
          if (result.error) {
            return sendJson(res, result.status || 400, { error: result.error });
          }
          return sendJson(res, 200, result);
        }
        if (method === 'DELETE') {
          const result = store.deleteWord(wordId);
          if (result.error) {
            return sendJson(res, result.status || 404, { error: result.error });
          }
          return sendJson(res, 200, result);
        }
      }

      if (pathname === '/api/quiz' && method === 'GET') {
        const count = url.searchParams.get('count') || '10';
        const mode = url.searchParams.get('mode') || 'smart';
        const notebook = url.searchParams.get('notebook') || 'all';
        const idsParam = url.searchParams.get('wordIds');
        const wordIds = idsParam ? idsParam.split(',').filter(Boolean) : null;
        const quiz = store.generateQuiz({ count, mode, notebook, wordIds });
        return sendJson(res, 200, quiz);
      }

      if (pathname === '/api/quiz/answer' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.recordAnswer(body);
        if (result.error) {
          return sendJson(res, result.status || 400, { error: result.error });
        }
        return sendJson(res, 200, result);
      }

      if (pathname === '/api/stats' && method === 'GET') {
        return sendJson(res, 200, store.getStats());
      }

      if (pathname.startsWith('/api/')) {
        return sendJson(res, 404, { error: 'API endpoint not found' });
      }

      // --- Static Files ---
      const safeRelPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const filePath = path.resolve(publicDir, safeRelPath);
      if (!filePath.startsWith(path.resolve(publicDir))) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      // 可选本地预置同步配置：开源仓库首次克隆不存在该文件时返回空脚本，避免控制台报错
      if (safeRelPath === 'sync-defaults.local.js' && !fs.existsSync(filePath)) {
        res.writeHead(200, {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'no-cache',
        });
        res.end('/* optional local sync defaults not configured */\n');
        return;
      }

      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        const extraHeaders =
          ext === '.html' || ext === '.js' || ext === '.css'
            ? { 'Cache-Control': 'no-cache, must-revalidate' }
            : {};
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          ...extraHeaders,
        });
        fs.createReadStream(filePath).pipe(res);
        return;
      }

      const indexFile = path.join(publicDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(indexFile).pipe(res);
        return;
      }

      res.writeHead(404);
      res.end('Not Found');
    } catch (err) {
      sendJson(res, 500, { error: err.message || 'Internal Server Error' });
    }
  });

  return { server, store, dictionary };
}

function getLanIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = process.env.HOST || '0.0.0.0';
  const { server } = createApp();
  server.listen(PORT, HOST, () => {
    console.log(`WordBox 记单词应用已启动:`);
    console.log(`  本机访问: http://127.0.0.1:${PORT}`);
    for (const ip of getLanIps()) {
      console.log(`  局域网访问: http://${ip}:${PORT}`);
    }
  });
}

module.exports = { createApp };
