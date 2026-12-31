(function (root) {
  'use strict';

  const SYNC_CONFIG_KEY = 'wordbox_cloud_sync_config_v1';

  // 默认不预置任何个人云端密钥；如需本地预置，请配置 gitignored 的 public/sync-defaults.local.js
  const PRECONFIGURED_SYNC = (() => {
    const ext = root && root.WORDBOX_DEFAULT_SYNC && typeof root.WORDBOX_DEFAULT_SYNC === 'object'
      ? root.WORDBOX_DEFAULT_SYNC
      : null;
    return {
      provider: ext?.provider || 'none',
      spaceId: ext?.spaceId || '',
      supabaseUrl: ext?.supabaseUrl || '',
      supabaseAnonKey: ext?.supabaseAnonKey || '',
      customServerUrl: ext?.customServerUrl || '',
      customToken: ext?.customToken || '',
    };
  })();

  const SUPABASE_SETUP_SQL = `-- 在 Supabase 控制台 -> SQL Editor 中粘贴运行一次即可（Header 级 RLS 隔离）
create table if not exists public.wordbox_sync (
  space_id text primary key check (char_length(space_id) >= 6 and char_length(space_id) <= 128),
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

grant usage on schema public to anon, authenticated;
grant select, insert, update on public.wordbox_sync to anon, authenticated;

alter table public.wordbox_sync enable row level security;

create policy "wordbox_sync_select_by_space_header"
  on public.wordbox_sync for select to anon, authenticated
  using (space_id = (select (coalesce(current_setting('request.headers', true), '{}')::jsonb ->> 'x-wordbox-space-id')));

create policy "wordbox_sync_insert_by_space_header"
  on public.wordbox_sync for insert to anon, authenticated
  with check (char_length(space_id) >= 6 and space_id = (select (coalesce(current_setting('request.headers', true), '{}')::jsonb ->> 'x-wordbox-space-id')));

create policy "wordbox_sync_update_by_space_header"
  on public.wordbox_sync for update to anon, authenticated
  using (space_id = (select (coalesce(current_setting('request.headers', true), '{}')::jsonb ->> 'x-wordbox-space-id')))
  with check (char_length(space_id) >= 6 and space_id = (select (coalesce(current_setting('request.headers', true), '{}')::jsonb ->> 'x-wordbox-space-id')));`;

  function loadSyncConfig() {
    const defaults = {
      provider: PRECONFIGURED_SYNC.provider,
      spaceId: PRECONFIGURED_SYNC.spaceId,
      supabaseUrl: PRECONFIGURED_SYNC.supabaseUrl,
      supabaseAnonKey: PRECONFIGURED_SYNC.supabaseAnonKey,
      customServerUrl: PRECONFIGURED_SYNC.customServerUrl,
      customToken: PRECONFIGURED_SYNC.customToken,
      lastSyncedAt: null,
      userConfigured: false,
    };
    try {
      const saved = JSON.parse(localStorage.getItem(SYNC_CONFIG_KEY) || 'null');
      if (!saved || typeof saved !== 'object') return defaults;
      if (!saved.userConfigured && saved.provider === 'none' && !saved.supabaseUrl && !saved.customServerUrl) {
        return defaults;
      }
      return { ...defaults, ...saved };
    } catch {
      return defaults;
    }
  }

  function saveSyncConfig(cfg) {
    const current = loadSyncConfig();
    const merged = { ...current, ...cfg, userConfigured: true };
    try {
      localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
    return merged;
  }

  function encodeConfigCode(cfg) {
    const minimal = {
      p: cfg.provider,
      s: cfg.spaceId,
      su: cfg.supabaseUrl,
      sk: cfg.supabaseAnonKey,
      cu: cfg.customServerUrl,
      ct: cfg.customToken,
    };
    const json = JSON.stringify(minimal);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return 'WB1:' + btoa(bin);
  }

  function decodeConfigCode(code) {
    const clean = String(code || '').trim();
    if (!clean.startsWith('WB1:')) {
      throw new Error('无效的配置码，应以 WB1: 开头');
    }
    const bin = atob(clean.slice(4));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || !parsed.p || !parsed.s) {
      throw new Error('配置码内容不完整');
    }
    return {
      provider: parsed.p,
      spaceId: parsed.s,
      supabaseUrl: parsed.su || '',
      supabaseAnonKey: parsed.sk || '',
      customServerUrl: parsed.cu || '',
      customToken: parsed.ct || '',
    };
  }

  function resetSyncConfigToDefault() {
    const defaults = {
      provider: PRECONFIGURED_SYNC.provider,
      spaceId: PRECONFIGURED_SYNC.spaceId,
      supabaseUrl: PRECONFIGURED_SYNC.supabaseUrl,
      supabaseAnonKey: PRECONFIGURED_SYNC.supabaseAnonKey,
      customServerUrl: PRECONFIGURED_SYNC.customServerUrl,
      customToken: PRECONFIGURED_SYNC.customToken,
      lastSyncedAt: null,
      userConfigured: true,
    };
    try {
      localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(defaults));
    } catch {
      // ignore
    }
    return defaults;
  }

  function cleanBaseUrl(url) {
    return String(url || '').trim().replace(/\/+$/, '');
  }

  async function syncWithSupabaseViaProxy(cfg, localState, mergeStates) {
    const res = await fetch('/api/supabase-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        supabaseUrl: cfg.supabaseUrl,
        supabaseAnonKey: cfg.supabaseAnonKey,
        spaceId: cfg.spaceId,
        state: localState,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `本地代理同步失败 (${res.status})`);
    }
    return data.state ? mergeStates(localState, data.state) : localState;
  }

  async function syncWithSupabase(cfg, localState, mergeStates, { preferLocalProxy = false } = {}) {
    const baseUrl = cleanBaseUrl(cfg.supabaseUrl);
    const key = String(cfg.supabaseAnonKey || '').trim();
    const spaceId = String(cfg.spaceId || '').trim();
    if (!baseUrl || !key || !spaceId) {
      throw new Error('请填写完整的 Supabase URL、Publishable/Anon Key 和同步口令');
    }
    if (spaceId.length < 6) {
      throw new Error('同步空间口令长度至少需要 6 位');
    }

    // 电脑端运行在本地 server.js 下时，优先走同源代理 /api/supabase-sync（彻底避免浏览器代理/CORS/内嵌视图外网限制）
    if (preferLocalProxy) {
      try {
        return await syncWithSupabaseViaProxy(cfg, localState, mergeStates);
      } catch (proxyErr) {
        // 如果代理请求本身 404/不可用，回退直连；如果是 Supabase 明确报错则直接抛出
        if (!/404|Failed to fetch|NetworkError/i.test(String(proxyErr.message || ''))) {
          throw proxyErr;
        }
      }
    }

    const headers = {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'x-wordbox-space-id': spaceId,
    };

    // 1. 拉取云端当前空间数据（受 Header 级 RLS 保护，仅可读写本 spaceId）
    const getUrl = `${baseUrl}/rest/v1/wordbox_sync?space_id=eq.${encodeURIComponent(spaceId)}&select=payload,updated_at`;
    const getRes = await fetch(getUrl, { method: 'GET', headers });
    if (!getRes.ok) {
      const errText = await getRes.text().catch(() => '');
      throw new Error(`Supabase 读取失败 (${getRes.status})：${errText.slice(0, 140)}`);
    }
    const rows = await getRes.json();
    const remotePayload = Array.isArray(rows) && rows.length > 0 ? rows[0].payload : null;

    // 2. 双向合并本地与云端
    const merged = remotePayload ? mergeStates(localState, remotePayload) : localState;

    // 3. 写回云端（Upsert）
    const upsertUrl = `${baseUrl}/rest/v1/wordbox_sync?on_conflict=space_id`;
    const postRes = await fetch(upsertUrl, {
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
      throw new Error(`Supabase 写入失败 (${postRes.status})：${errText.slice(0, 140)}`);
    }

    return merged;
  }

  async function syncWithCustomServer(cfg, localState, mergeStates) {
    const baseUrl = cleanBaseUrl(cfg.customServerUrl);
    const spaceId = String(cfg.spaceId || '').trim();
    if (!baseUrl || !spaceId) {
      throw new Error('请填写完整的云同步服务器地址和同步口令');
    }

    const headers = { 'Content-Type': 'application/json' };
    if (cfg.customToken && cfg.customToken.trim()) {
      headers.Authorization = `Bearer ${cfg.customToken.trim()}`;
    }

    const res = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        spaceId,
        state: localState,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `云同步服务器返回错误 (${res.status})`);
    }
    return data.state ? mergeStates(localState, data.state) : localState;
  }

  function createCloudSyncClient({ store, onStatusChange, isLocalServer }) {
    let syncing = false;
    let debounceTimer = null;
    let lastError = '';

    function notify(status, message = '', detail = '') {
      if (typeof onStatusChange === 'function') {
        onStatusChange(status, message, detail);
      }
    }

    function isEnabled() {
      const cfg = loadSyncConfig();
      if (cfg.provider === 'supabase') {
        return Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey && cfg.spaceId);
      }
      if (cfg.provider === 'custom') {
        return Boolean(cfg.customServerUrl && cfg.spaceId);
      }
      return false;
    }

    async function syncNow({ silent = false } = {}) {
      const cfg = loadSyncConfig();
      if (cfg.provider === 'none') {
        lastError = '';
        notify('local', '仅本地存储');
        return { synced: false, reason: 'disabled' };
      }
      if (syncing) return { synced: false, reason: 'busy' };

      syncing = true;
      notify('syncing', '同步中...');
      try {
        const localState = store.getState();
        const mergeStates = root.WordBoxStorage.mergeStates;
        const preferLocalProxy = typeof isLocalServer === 'function' && Boolean(isLocalServer());
        let merged;

        if (cfg.provider === 'supabase') {
          merged = await syncWithSupabase(cfg, localState, mergeStates, { preferLocalProxy });
        } else if (cfg.provider === 'custom') {
          merged = await syncWithCustomServer(cfg, localState, mergeStates);
        } else {
          return { synced: false, reason: 'disabled' };
        }

        store.setState(merged);
        const nowIso = new Date().toISOString();
        lastError = '';
        saveSyncConfig({ lastSyncedAt: nowIso });
        notify('synced', '云端已同步');
        return { synced: true, state: merged, syncedAt: nowIso };
      } catch (err) {
        lastError = err.message || '网络请求失败';
        notify('error', '同步失败', lastError);
        if (!silent) throw err;
        return { synced: false, error: lastError };
      } finally {
        syncing = false;
      }
    }

    function scheduleSync(delayMs = 1200) {
      if (!isEnabled()) return;
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        syncNow({ silent: true });
      }, delayMs);
    }

    return {
      loadSyncConfig,
      saveSyncConfig,
      resetSyncConfigToDefault,
      getLastError: () => lastError,
      encodeConfigCode,
      decodeConfigCode,
      isEnabled,
      syncNow,
      scheduleSync,
      SUPABASE_SETUP_SQL,
    };
  }

  root.WordBoxSync = {
    createCloudSyncClient,
    loadSyncConfig,
    saveSyncConfig,
    encodeConfigCode,
    decodeConfigCode,
    SUPABASE_SETUP_SQL,
  };
})(typeof self !== 'undefined' ? self : this);
