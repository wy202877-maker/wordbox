-- 词匣 WordBox 云同步建表脚本（Supabase 免费版 · 启用 Header 级 RLS 隔离与 initplan 优化）
-- 使用方式：打开 Supabase 项目 -> 左侧 SQL Editor -> New Query -> 粘贴并点击 Run

create table if not exists public.wordbox_sync (
  space_id text primary key check (char_length(space_id) >= 6 and char_length(space_id) <= 128),
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

grant usage on schema public to anon, authenticated;
grant select, insert, update on public.wordbox_sync to anon, authenticated;

alter table public.wordbox_sync enable row level security;

drop policy if exists "allow_wordbox_sync_rw" on public.wordbox_sync;
drop policy if exists "wordbox_sync_select_by_space_header" on public.wordbox_sync;
drop policy if exists "wordbox_sync_insert_by_space_header" on public.wordbox_sync;
drop policy if exists "wordbox_sync_update_by_space_header" on public.wordbox_sync;

create policy "wordbox_sync_select_by_space_header"
  on public.wordbox_sync
  for select
  to anon, authenticated
  using (
    space_id = (select (coalesce(current_setting('request.headers', true), '{}')::jsonb ->> 'x-wordbox-space-id'))
  );

create policy "wordbox_sync_insert_by_space_header"
  on public.wordbox_sync
  for insert
  to anon, authenticated
  with check (
    char_length(space_id) >= 6
    and space_id = (select (coalesce(current_setting('request.headers', true), '{}')::jsonb ->> 'x-wordbox-space-id'))
  );

create policy "wordbox_sync_update_by_space_header"
  on public.wordbox_sync
  for update
  to anon, authenticated
  using (
    space_id = (select (coalesce(current_setting('request.headers', true), '{}')::jsonb ->> 'x-wordbox-space-id'))
  )
  with check (
    char_length(space_id) >= 6
    and space_id = (select (coalesce(current_setting('request.headers', true), '{}')::jsonb ->> 'x-wordbox-space-id'))
  );
