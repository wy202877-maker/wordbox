/**
 * 词匣 WordBox — Cloudflare Workers + KV 免费全天候云同步后端
 *
 * 部署步骤：
 * 1. 安装 wrangler 并登录：npx wrangler login
 * 2. 创建 KV 命名空间：npx wrangler kv namespace create WORDBOX_KV
 * 3. 将返回的 id 填入 cloud/wrangler.toml 中
 * 4. 部署：npx wrangler deploy --config cloud/wrangler.toml
 */

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders() },
  });
}

function ts(iso) {
  if (!iso) return 0;
  const n = Date.parse(iso);
  return Number.isNaN(n) ? 0 : n;
}

function mergeStates(local = {}, remote = {}) {
  const deleted = { ...(local.deleted || {}) };
  for (const [id, delAt] of Object.entries(remote.deleted || {})) {
    if (!deleted[id] || ts(delAt) > ts(deleted[id])) deleted[id] = delAt;
  }

  const byId = new Map();
  for (const w of local.words || []) {
    if (w && w.id) byId.set(w.id, w);
  }
  for (const w of remote.words || []) {
    if (!w || !w.id) continue;
    const prev = byId.get(w.id);
    if (!prev || ts(w.updatedAt) > ts(prev.updatedAt)) {
      byId.set(w.id, w);
    }
  }

  const byWord = new Map();
  for (const w of byId.values()) {
    const delAt = deleted[w.id];
    if (delAt && ts(delAt) >= ts(w.updatedAt)) continue;
    const key = String(w.word || '').trim().toLowerCase();
    const prev = byWord.get(key);
    if (!prev || ts(w.updatedAt) > ts(prev.updatedAt)) {
      byWord.set(key, w);
    }
  }

  const dailyReviews = { ...(local.dailyReviews || {}) };
  for (const [day, stat] of Object.entries(remote.dailyReviews || {})) {
    if (!stat) continue;
    const cur = dailyReviews[day] || { total: 0, correct: 0 };
    dailyReviews[day] = {
      total: Math.max(Number(cur.total) || 0, Number(stat.total) || 0),
      correct: Math.max(Number(cur.correct) || 0, Number(stat.correct) || 0),
    };
  }

  return {
    version: 2,
    words: [...byWord.values()],
    deleted,
    dailyReviews,
    updatedAt: new Date(Math.max(ts(local.updatedAt), ts(remote.updatedAt), Date.now())).toISOString(),
  };
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    const url = new URL(request.url);
    if (url.pathname === '/api/health') {
      return jsonResponse({ ok: true, service: 'wordbox-cloudflare-sync' });
    }

    if (url.pathname === '/api/sync' && request.method === 'POST') {
      if (env.SYNC_TOKEN) {
        const auth = request.headers.get('Authorization') || '';
        if (auth !== `Bearer ${env.SYNC_TOKEN}`) {
          return jsonResponse({ error: '同步密钥校验失败' }, 401);
        }
      }

      const body = await request.json().catch(() => null);
      const spaceId = String(body?.spaceId || '').trim();
      if (!spaceId || spaceId.length < 3) {
        return jsonResponse({ error: '同步口令长度至少 3 位' }, 400);
      }

      const kvKey = `space:${spaceId}`;
      const remoteRaw = await env.WORDBOX_KV.get(kvKey);
      const remoteState = remoteRaw ? JSON.parse(remoteRaw) : null;
      const merged = remoteState ? mergeStates(body.state || {}, remoteState) : body.state || {};
      await env.WORDBOX_KV.put(kvKey, JSON.stringify(merged));

      return jsonResponse({ ok: true, state: merged });
    }

    return jsonResponse({ error: 'Not Found' }, 404);
  },
};
