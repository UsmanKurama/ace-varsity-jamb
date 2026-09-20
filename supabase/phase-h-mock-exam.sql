-- ============================================================
-- ACE VARSITY JAMB — PHASE H: JAMB MOCK EXAM
-- Run AFTER phase-a-schema-fixed.sql (needs practice_sessions,
-- practice_session_subjects, practice_session_questions, questions,
-- subjects) and AFTER phase-d-gamification.sql (needs the
-- session_type column + the mocks_* achievements, which already
-- exist and just start unlocking once real mock sessions complete).
--
-- Adds a dedicated, secure RPC for the JAMB Mock Exam:
--   - user picks exactly 3 elective subjects
--   - Use of English is added automatically (4 subjects total)
--   - 40 questions per elective, 60 for Use of English (180 total)
--   - questions are pulled from the full question bank across every
--     difficulty tier (a real JAMB paper isn't labelled by difficulty),
--     freshly randomised — both which questions and their order —
--     on every attempt
--   - duration is fixed to exactly 1 hour or 2 hours
-- Everything downstream (get_session_questions, submit_answer,
-- complete_practice_session, get_practice_result, get_session_review)
-- is already generic and needs no changes — a mock session is just a
-- practice_sessions row with session_type = 'mock'.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Allow a 'mixed' difficulty value for mock sessions, since a
--    mock exam deliberately draws from all three difficulty tiers
--    rather than being scoped to one.
-- ------------------------------------------------------------
alter table public.practice_sessions drop constraint if exists practice_sessions_difficulty_check;
alter table public.practice_sessions add constraint practice_sessions_difficulty_check
  check (difficulty in ('easy', 'moderate', 'advanced', 'mixed'));

-- ------------------------------------------------------------
-- 2. create_mock_session — validates rules, adds Use of English
--    automatically, assigns 40/40/40/60 randomised questions, never
--    exposes correct answers. Mirrors create_practice_session's
--    security model exactly (SECURITY DEFINER, explicit search_path,
--    independent auth.uid() check).
-- ------------------------------------------------------------
create or replace function public.create_mock_session(
  p_elective_subject_ids uuid[],
  p_duration_minutes int
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session_id uuid;
  v_english_id uuid;
  v_all_subject_ids uuid[];
  v_subj uuid;
  v_subj_slug text;
  v_subj_name text;
  v_target_per_subject int;
  v_pos int := 0;
  v_distinct_count int;
  v_available_count int;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_duration_minutes not in (60, 120) then
    raise exception 'Mock exam duration must be either 1 hour or 2 hours';
  end if;

  if p_elective_subject_ids is null or array_length(p_elective_subject_ids, 1) is distinct from 3 then
    raise exception 'You must select exactly 3 elective subjects for a mock exam';
  end if;

  select count(distinct x) into v_distinct_count from unnest(p_elective_subject_ids) x;
  if v_distinct_count <> 3 then
    raise exception 'Please select 3 different subjects';
  end if;

  select id into v_english_id from public.subjects where slug = 'english';
  if v_english_id is null then
    raise exception 'Use of English is not configured';
  end if;

  if v_english_id = any(p_elective_subject_ids) then
    raise exception 'Use of English is added automatically — choose 3 other subjects';
  end if;

  -- Use of English always comes first, matching the real JAMB paper order.
  v_all_subject_ids := array[v_english_id] || p_elective_subject_ids;

  insert into public.practice_sessions
    (user_id, difficulty, duration_seconds, status, started_at, expires_at, session_type)
  values
    (v_user_id, 'mixed', p_duration_minutes * 60, 'active', now(),
     now() + make_interval(mins => p_duration_minutes), 'mock')
  returning id into v_session_id;

  foreach v_subj in array v_all_subject_ids loop
    insert into public.practice_session_subjects (session_id, subject_id) values (v_session_id, v_subj);

    select slug, name into v_subj_slug, v_subj_name from public.subjects where id = v_subj;

    select count(*) into v_available_count from public.questions where subject_id = v_subj;
    if v_available_count = 0 then
      raise exception 'No questions are available for % yet — please choose a different subject', v_subj_name;
    end if;

    -- 60 for Use of English, 40 for every elective. Pulled from every
    -- difficulty tier combined and freshly shuffled on every attempt.
    v_target_per_subject := case when v_subj_slug = 'english' then 60 else 40 end;

    insert into public.practice_session_questions (session_id, question_id, subject_id, "position")
    select v_session_id, q.id, v_subj, row_number() over (order by random()) + v_pos
    from (
      select id from public.questions
      where subject_id = v_subj
      order by random()
      limit v_target_per_subject
    ) q;

    select coalesce(max("position"), v_pos) into v_pos from public.practice_session_questions where session_id = v_session_id;
  end loop;

  return v_session_id;
end;
$$;

grant execute on function public.create_mock_session(uuid[], int) to authenticated;

-- ------------------------------------------------------------
-- 3. get_session_status — add session_type so the exam page can show
--    "JAMB Mock Exam" instead of "Mixed Practice" as its title.
--    Signature (input args) is unchanged; only the output columns
--    grow, so the function must be dropped and recreated.
-- ------------------------------------------------------------
drop function if exists public.get_session_status(uuid);

create or replace function public.get_session_status(p_session_id uuid)
returns table (
  id uuid,
  difficulty text,
  status text,
  started_at timestamptz,
  expires_at timestamptz,
  seconds_remaining int,
  session_type text
)
language sql
security definer
set search_path = public
as $$
  select
    s.id, s.difficulty, s.status, s.started_at, s.expires_at,
    greatest(0, extract(epoch from (s.expires_at - now()))::int) as seconds_remaining,
    coalesce(s.session_type, 'practice') as session_type
  from public.practice_sessions s
  where s.id = p_session_id and s.user_id = auth.uid();
$$;

grant execute on function public.get_session_status(uuid) to authenticated;
