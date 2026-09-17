-- ============================================================
-- PHASE 5: SITE-WIDE SEARCH
-- ============================================================
-- Powers the global navbar search (js/search.js). Adds full-text +
-- trigram indexes to materials/novels/profiles so lookups stay fast
-- as those tables grow, and a single SECURITY DEFINER RPC,
-- search_site(), that the client calls once per keystroke instead of
-- querying materials/novels/profiles directly.
--
-- Why an RPC instead of client-side .from() queries:
--  1. profiles: the existing "profiles_public_read_basic" policy
--     (see migration.sql) is row-level only — it does not restrict
--     which COLUMNS anon/authenticated can read, so a direct
--     `.from('profiles').select('*')` would leak email/phone/
--     parent_contact/jamb_year to anyone. search_site() only ever
--     selects the same safe, already-public columns used by the
--     existing get_public_profile() RPC (phase-c-follows.sql), and
--     only for users who have actually set a public username.
--  2. One round trip: three separate client queries (users,
--     materials, novels) become one network call per keystroke,
--     which matters a lot on the mobile connections most JAMB
--     candidates are searching from.
--
-- Run this once in the Supabase SQL editor. Safe to re-run.
-- ============================================================

-- ---------- Extension for fast partial/substring matching ----------
-- Powers the trigram (gin_trgm_ops) indexes below, which is what makes
-- `ilike '%query%'` fast at scale instead of a sequential scan.
create extension if not exists pg_trgm;

-- ============================================================
-- MATERIALS: full-text + trigram indexes
-- ============================================================
alter table public.materials
  add column if not exists search_vector tsvector
  generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(subject_name, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(category, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(content, '')), 'D')
  ) stored;

create index if not exists materials_search_vector_idx
  on public.materials using gin (search_vector);

create index if not exists materials_title_trgm_idx
  on public.materials using gin (title gin_trgm_ops);

-- ============================================================
-- NOVELS: full-text + trigram indexes
-- ============================================================
alter table public.novels
  add column if not exists search_vector tsvector
  generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(author, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(summary, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'D')
  ) stored;

create index if not exists novels_search_vector_idx
  on public.novels using gin (search_vector);

create index if not exists novels_title_trgm_idx
  on public.novels using gin (title gin_trgm_ops);

-- ============================================================
-- PROFILES: trigram indexes for username / full_name lookup
-- ============================================================
-- Only used inside search_site() below (SECURITY DEFINER, safe-column
-- allowlist) — never exposed for a direct client-side select.
create index if not exists profiles_username_trgm_idx
  on public.profiles using gin (username gin_trgm_ops)
  where username is not null;

create index if not exists profiles_full_name_trgm_idx
  on public.profiles using gin (full_name gin_trgm_ops)
  where full_name is not null;

-- ============================================================
-- search_site(): one call, three ranked result sets
-- ============================================================
create or replace function public.search_site(p_query text, p_limit int default 6)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_query text := trim(coalesce(p_query, ''));
  v_like  text;
  v_ts    tsquery;
  v_users jsonb;
  v_materials jsonb;
  v_novels jsonb;
begin
  -- Guard: don't do any work for empty/too-short queries, and cap the
  -- per-category limit so a malicious huge p_limit can't be used to
  -- pull the whole table.
  if v_query is null or length(v_query) < 2 then
    return jsonb_build_object(
      'users', '[]'::jsonb,
      'materials', '[]'::jsonb,
      'novels', '[]'::jsonb
    );
  end if;
  p_limit := least(greatest(coalesce(p_limit, 6), 1), 20);
  v_like := '%' || v_query || '%';

  begin
    v_ts := plainto_tsquery('english', v_query);
  exception when others then
    v_ts := null;
  end;

  -- ---------- USERS (public profiles only) ----------
  -- Safe-column allowlist, mirrors get_public_profile(). Only users
  -- who set a username (i.e. opted into a public profile) and are not
  -- soft-deleted are searchable.
  select coalesce(jsonb_agg(row_to_json(u)), '[]'::jsonb) into v_users
  from (
    select
      p.username,
      p.full_name,
      p.avatar_url,
      coalesce(p.is_premium, false) as is_premium
    from public.profiles p
    where p.username is not null
      and coalesce(p.is_deleted, false) = false
      and (p.username ilike v_like or p.full_name ilike v_like)
    order by
      case
        when lower(p.username) = lower(v_query) then 0
        when p.username ilike v_query || '%' then 1
        when p.full_name ilike v_query || '%' then 2
        else 3
      end,
      p.username asc
    limit p_limit
  ) u;

  -- ---------- MATERIALS ----------
  select coalesce(jsonb_agg(row_to_json(m)), '[]'::jsonb) into v_materials
  from (
    select
      m.client_key,
      m.title,
      m.category,
      m.subject_name,
      m.icon,
      m.color,
      m.description
    from public.materials m
    -- client_key is what /materials/?item= deep-links on (js/pages/materials.js
    -- uses client_key as the material's public id) — skip rows without one
    -- rather than leak the raw uuid into a URL the deep-link code doesn't expect.
    where m.client_key is not null
      and (
        m.title ilike v_like
        or m.description ilike v_like
        or m.subject_name ilike v_like
        or (v_ts is not null and m.search_vector @@ v_ts)
      )
    order by
      case when m.title ilike v_query || '%' then 0 else 1 end,
      ts_rank(m.search_vector, v_ts) desc nulls last,
      m.downloads desc nulls last
    limit p_limit
  ) m2;

  -- ---------- NOVELS ----------
  select coalesce(jsonb_agg(row_to_json(n)), '[]'::jsonb) into v_novels
  from (
    select
      n.client_key,
      n.title,
      n.author,
      n.cover_emoji,
      n.color,
      n.description
    from public.novels n
    -- same reasoning as materials.client_key above
    where n.client_key is not null
      and (
        n.title ilike v_like
        or n.author ilike v_like
        or n.description ilike v_like
        or (v_ts is not null and n.search_vector @@ v_ts)
      )
    order by
      case when n.title ilike v_query || '%' then 0 else 1 end,
      ts_rank(n.search_vector, v_ts) desc nulls last,
      n.views desc nulls last
    limit p_limit
  ) n2;

  return jsonb_build_object(
    'users', v_users,
    'materials', v_materials,
    'novels', v_novels
  );
end;
$$;

-- Anyone (including logged-out visitors) can search.
grant execute on function public.search_site(text, int) to anon, authenticated;

-- ============================================================
-- NOTES
-- ============================================================
-- 1. Subjects, syllabus topics, and static site pages (About, FAQ,
--    Practice levels, etc.) are NOT part of this RPC — they're small,
--    already-shipped client-side data (js/data/subjects-data.js,
--    js/data/syllabus-data.js) or fixed routes, so js/search.js
--    indexes those in the browser instead of round-tripping to
--    Postgres for content that never changes per-request.
-- 2. Raw question text isn't searchable here on purpose: there's no
--    page that displays a single question outside of an active
--    practice session, so a question-text search result would have
--    nowhere useful to link to. Subject search (client-side) plus
--    each subject's live question-count stats (get_subject_question_stats,
--    already used on /subjects/) covers "JAMB subjects and questions"
--    in a way that's actually actionable.
-- 3. If/when a real blog (articles table) or a universities table is
--    added, extend search_site() with another branch following the
--    same pattern (safe columns, ilike + tsvector, capped limit) and
--    add a matching category in js/search.js's CATEGORY_META.
-- ============================================================
