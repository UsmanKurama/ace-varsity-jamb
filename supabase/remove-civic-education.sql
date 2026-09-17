-- ============================================================
-- REMOVE CIVIC EDUCATION FROM SUPABASE (one-time cleanup)
-- ============================================================
-- Context: neither supabase/migration.sql nor
-- supabase/phase-a-schema.sql ever seeded a "Civic Education" /
-- 'civic-education' subject row — both seed exactly the 25 subjects
-- the site now uses. So there is nothing to remove in THIS repo's
-- schema/seed files.
--
-- This script exists only in case your live database has a
-- 'civic-education' subject row that was added some other way (e.g.
-- manually via the Supabase dashboard, or a migration not included
-- in this repo) — possibly with its own question bank and session
-- history attached.
--
-- It's written defensively: every block only runs if the
-- table/column it targets actually exists, so it's safe to run
-- as-is even if your database doesn't have every table listed here.
-- Run it once in the Supabase SQL editor. It is idempotent — running
-- it again after Civic Education is already gone does nothing.
-- ============================================================

do $$
declare
  v_subject_id uuid;
  v_table text;
  v_tables text[] := array[
    'questions',
    'practice_sessions',
    'saved_questions',
    'practice_session_subjects',
    'practice_session_questions',
    'practice_subject_results'
  ];
begin
  select id into v_subject_id
  from public.subjects
  where slug = 'civic-education'
  limit 1;

  if v_subject_id is null then
    raise notice 'No civic-education subject row found — nothing to remove.';
    return;
  end if;

  raise notice 'Removing civic-education (id: %) and all rows that reference it...', v_subject_id;

  foreach v_table in array v_tables loop
    if to_regclass('public.' || v_table) is not null
       and exists (
         select 1 from information_schema.columns
         where table_schema = 'public' and table_name = v_table and column_name = 'subject_id'
       )
    then
      execute format('delete from public.%I where subject_id = $1', v_table) using v_subject_id;
      raise notice 'Cleared subject_id rows from %', v_table;
    end if;
  end loop;

  delete from public.subjects where id = v_subject_id;
  raise notice 'Removed civic-education from public.subjects.';
end $$;
