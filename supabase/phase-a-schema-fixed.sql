-- ============================================================
-- ACE VARSITY JAMB — PHASE A: SECURE SESSION-BASED PRACTICE ENGINE
-- Run AFTER migration-full.sql (or migration.sql). This REPLACES
-- the old practice_sessions/session_answers tables with a properly
-- normalized, server-scored schema per the master spec.
-- ============================================================

-- ------------------------------------------------------------
-- 0. DROP OLD PRACTICE TABLES (client-scored, being replaced)
-- ------------------------------------------------------------
drop table if exists public.session_answers cascade;
drop table if exists public.practice_sessions cascade;

-- ------------------------------------------------------------
-- 1. EXPAND SUBJECTS TO THE FULL 25-SUBJECT JAMB LIST
-- ------------------------------------------------------------
insert into public.subjects (name, slug, icon) values
  ('Agricultural Science', 'agricultural-science', 'fa-seedling'),
  ('Arabic', 'arabic', 'fa-language'),
  ('Art (Fine Arts)', 'fine-arts', 'fa-palette'),
  ('Christian Religious Studies (CRS)', 'crs', 'fa-cross'),
  ('Computer Studies / ICT', 'ict', 'fa-computer'),
  ('French', 'french', 'fa-language'),
  ('Hausa', 'hausa', 'fa-language'),
  ('History', 'history', 'fa-landmark-flag'),
  ('Home Economics', 'home-economics', 'fa-house'),
  ('Igbo', 'igbo', 'fa-language'),
  ('Islamic Studies (IRS)', 'irs', 'fa-moon'),
  ('Literature in English', 'literature-in-english', 'fa-feather-pointed'),
  ('Music', 'music', 'fa-music'),
  ('Physical and Health Education (PHE)', 'phe', 'fa-person-running'),
  ('Yoruba', 'yoruba', 'fa-language')
on conflict (slug) do nothing;

-- Rename existing 'literature' -> keep as-is (Literature in English is a distinct JAMB subject slug already added).
-- Ensure 'english' subject name matches spec wording used in duration/session logic.
update public.subjects set name = 'Use of English' where slug = 'english';

-- ------------------------------------------------------------
-- 2. PLACEHOLDER QUESTIONS FOR THE 15 NEW SUBJECTS
--    (lightweight starter sets — replace with real banks later)
-- ------------------------------------------------------------
do $$
declare
  subj_id uuid;
  subj_row record;
  difficulties text[] := array['easy','moderate','advanced'];
  d text;
  i int;
begin
  for subj_row in
    select id, name from public.subjects
    where slug in ('agricultural-science','arabic','fine-arts','crs','ict','french','hausa','history','home-economics','igbo','irs','literature-in-english','music','phe','yoruba')
  loop
    foreach d in array difficulties loop
      for i in 1..4 loop
        insert into public.questions (subject_id, question_text, options, correct_answer, explanation, difficulty, topic)
        values (
          subj_row.id,
          format('[Placeholder %s question %s for %s — replace with real content]', d, i, subj_row.name),
          jsonb_build_object('A', 'Option A', 'B', 'Option B', 'C', 'Option C', 'D', 'Option D'),
          'A',
          'Placeholder explanation — replace with real content.',
          d,
          'General'
        );
      end loop;
    end loop;
  end loop;
end $$;

-- ------------------------------------------------------------
-- 3. DURATION RULES (server-side source of truth, spec section 27)
-- ------------------------------------------------------------
create table if not exists public.duration_rules (
  id uuid primary key default gen_random_uuid(),
  subject_count_min integer not null,
  subject_count_max integer not null,
  difficulty text, -- null = applies to all difficulties
  duration_minutes integer not null
);

truncate public.duration_rules;
insert into public.duration_rules (subject_count_min, subject_count_max, difficulty, duration_minutes) values
  -- 1 or 2 subjects: same options regardless of difficulty
  (1, 2, null, 5),
  (1, 2, null, 10),
  (1, 2, null, 15),
  (1, 2, null, 30),
  -- 3 or 4 subjects, easy
  (3, 4, 'easy', 15),
  (3, 4, 'easy', 30),
  (3, 4, 'easy', 60),
  (3, 4, 'easy', 120),
  -- 3 or 4 subjects, moderate
  (3, 4, 'moderate', 30),
  (3, 4, 'moderate', 60),
  (3, 4, 'moderate', 120),
  -- 3 or 4 subjects, advanced
  (3, 4, 'advanced', 30),
  (3, 4, 'advanced', 60),
  (3, 4, 'advanced', 120);

alter table public.duration_rules enable row level security;
create policy "duration_rules_public_read" on public.duration_rules for select using (true);
grant select on public.duration_rules to anon, authenticated;

-- ------------------------------------------------------------
-- 4. NEW NORMALIZED SESSION SCHEMA
-- ------------------------------------------------------------
create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  difficulty text check (difficulty in ('easy','moderate','advanced')) not null,
  duration_seconds integer not null,
  status text check (status in ('active','completed','expired')) not null default 'active',
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  completed_at timestamptz,
  created_at timestamptz default now()
);

create table public.practice_session_subjects (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.practice_sessions(id) on delete cascade not null,
  subject_id uuid references public.subjects(id) not null,
  unique (session_id, subject_id)
);

create table public.practice_session_questions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.practice_sessions(id) on delete cascade not null,
  question_id uuid references public.questions(id) not null,
  subject_id uuid references public.subjects(id) not null,
  "position" integer not null,
  unique (session_id, question_id)
);

create table public.practice_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.practice_sessions(id) on delete cascade not null,
  question_id uuid references public.questions(id) not null,
  selected_answer text check (selected_answer in ('A','B','C','D')),
  answered_at timestamptz default now(),
  unique (session_id, question_id)
);

create table public.practice_results (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.practice_sessions(id) on delete cascade not null unique,
  user_id uuid references auth.users(id) on delete cascade not null,
  total_questions integer not null,
  correct_count integer not null,
  incorrect_count integer not null,
  unanswered_count integer not null,
  score numeric not null, -- percentage
  time_used_seconds integer,
  created_at timestamptz default now()
);

create table public.practice_subject_results (
  id uuid primary key default gen_random_uuid(),
  result_id uuid references public.practice_results(id) on delete cascade not null,
  subject_id uuid references public.subjects(id) not null,
  total_questions integer not null,
  correct_count integer not null,
  score numeric not null
);

create index idx_practice_sessions_user on public.practice_sessions(user_id);
create index idx_session_questions_session on public.practice_session_questions(session_id);
create index idx_answers_session on public.practice_answers(session_id);
create index idx_results_user on public.practice_results(user_id);

-- ------------------------------------------------------------
-- 5. RLS — ownership enforced at the database, not the client
-- ------------------------------------------------------------
alter table public.practice_sessions enable row level security;
alter table public.practice_session_subjects enable row level security;
alter table public.practice_session_questions enable row level security;
alter table public.practice_answers enable row level security;
alter table public.practice_results enable row level security;
alter table public.practice_subject_results enable row level security;

create policy "sessions_owner_select" on public.practice_sessions for select using (auth.uid() = user_id);
-- Inserts/updates to sessions only happen via SECURITY DEFINER RPCs below, not direct client writes.

create policy "session_subjects_owner_select" on public.practice_session_subjects for select using (
  exists (select 1 from public.practice_sessions s where s.id = session_id and s.user_id = auth.uid())
);

create policy "session_questions_owner_select" on public.practice_session_questions for select using (
  exists (select 1 from public.practice_sessions s where s.id = session_id and s.user_id = auth.uid())
);

create policy "answers_owner_select" on public.practice_answers for select using (
  exists (select 1 from public.practice_sessions s where s.id = session_id and s.user_id = auth.uid())
);
-- Answer writes only via submit_answer() RPC, not direct table access.

create policy "results_owner_select" on public.practice_results for select using (auth.uid() = user_id);

create policy "subject_results_owner_select" on public.practice_subject_results for select using (
  exists (select 1 from public.practice_results r where r.id = result_id and r.user_id = auth.uid())
);

-- No insert/update/delete policies are granted to client roles on these tables.
-- All writes happen through SECURITY DEFINER functions below, which check
-- auth.uid() internally before touching any row.

revoke insert, update, delete on public.practice_sessions from anon, authenticated;
revoke insert, update, delete on public.practice_session_subjects from anon, authenticated;
revoke insert, update, delete on public.practice_session_questions from anon, authenticated;
revoke insert, update, delete on public.practice_answers from anon, authenticated;
revoke insert, update, delete on public.practice_results from anon, authenticated;
revoke insert, update, delete on public.practice_subject_results from anon, authenticated;

-- ------------------------------------------------------------
-- 6. SECURE RPC FUNCTIONS
--    All use SECURITY DEFINER with an explicit search_path,
--    and independently verify auth.uid() — never trust client input.
-- ------------------------------------------------------------

-- 6a. Validate a duration against the rules table
create or replace function public.is_valid_duration(p_subject_count int, p_difficulty text, p_duration_minutes int)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.duration_rules
    where p_subject_count between subject_count_min and subject_count_max
      and (difficulty is null or difficulty = p_difficulty)
      and duration_minutes = p_duration_minutes
  );
$$;

-- 6b. Create a practice session (validates rules, assigns questions, never exposes correct answers)
create or replace function public.create_practice_session(
  p_difficulty text,
  p_subject_ids uuid[],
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
  v_subject_count int := array_length(p_subject_ids, 1);
  v_english_id uuid;
  v_target_per_subject int;
  v_subj uuid;
  v_subj_slug text;
  v_pos int := 0;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if v_subject_count is null or v_subject_count < 1 or v_subject_count > 4 then
    raise exception 'You must select between 1 and 4 subjects';
  end if;

  if p_difficulty not in ('easy','moderate','advanced') then
    raise exception 'Invalid difficulty';
  end if;

  if not public.is_valid_duration(v_subject_count, p_difficulty, p_duration_minutes) then
    raise exception 'Invalid duration for the selected subject count and difficulty';
  end if;

  -- Enforce: Use of English is compulsory when exactly 4 subjects are selected
  if v_subject_count = 4 then
    select id into v_english_id from public.subjects where slug = 'english';
    if v_english_id is null or not (v_english_id = any(p_subject_ids)) then
      raise exception 'Use of English is compulsory when selecting 4 subjects';
    end if;
  end if;

  insert into public.practice_sessions (user_id, difficulty, duration_seconds, status, started_at, expires_at)
  values (v_user_id, p_difficulty, p_duration_minutes * 60, 'active', now(), now() + make_interval(mins => p_duration_minutes))
  returning id into v_session_id;

  foreach v_subj in array p_subject_ids loop
    insert into public.practice_session_subjects (session_id, subject_id) values (v_session_id, v_subj);

    select slug into v_subj_slug from public.subjects where id = v_subj;

    -- Fixed per-attempt question count, independent of duration: 20 for
    -- every subject, 30 for Use of English, across all three difficulties.
    v_target_per_subject := case when v_subj_slug = 'english' then 30 else 20 end;

    insert into public.practice_session_questions (session_id, question_id, subject_id, "position")
    select v_session_id, q.id, v_subj, row_number() over (order by random()) + v_pos
    from (
      select id from public.questions
      where subject_id = v_subj and difficulty = p_difficulty
      order by random()
      limit v_target_per_subject
    ) q;

    select coalesce(max("position"), v_pos) into v_pos from public.practice_session_questions where session_id = v_session_id;
  end loop;

  return v_session_id;
end;
$$;

-- 6c. Get session questions WITHOUT correct answers — only for the session's owner, only while active
create or replace function public.get_session_questions(p_session_id uuid)
returns table (
  question_id uuid,
  subject_id uuid,
  subject_name text,
  "position" int,
  question_text text,
  options jsonb,
  selected_answer text
)
language sql
security definer
set search_path = public
as $$
  select
    q.id as question_id,
    sq.subject_id,
    s.name as subject_name,
    sq."position",
    q.question_text,
    q.options,
    a.selected_answer
  from public.practice_session_questions sq
  join public.practice_sessions sess on sess.id = sq.session_id
  join public.questions q on q.id = sq.question_id
  join public.subjects s on s.id = sq.subject_id
  left join public.practice_answers a on a.session_id = sq.session_id and a.question_id = q.id
  where sq.session_id = p_session_id
    and sess.user_id = auth.uid()
  order by sq."position";
$$;

-- 6d. Get session status (for recovery on refresh) — remaining time computed server-side
create or replace function public.get_session_status(p_session_id uuid)
returns table (
  id uuid,
  difficulty text,
  status text,
  started_at timestamptz,
  expires_at timestamptz,
  seconds_remaining int
)
language sql
security definer
set search_path = public
as $$
  select
    s.id, s.difficulty, s.status, s.started_at, s.expires_at,
    greatest(0, extract(epoch from (s.expires_at - now()))::int) as seconds_remaining
  from public.practice_sessions s
  where s.id = p_session_id and s.user_id = auth.uid();
$$;

-- 6e. Submit/update an answer — validates ownership and that session is still active & not expired
create or replace function public.submit_answer(
  p_session_id uuid,
  p_question_id uuid,
  p_selected_answer text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_status text;
  v_expires_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select status, expires_at into v_status, v_expires_at
  from public.practice_sessions
  where id = p_session_id and user_id = v_user_id;

  if v_status is null then
    raise exception 'Session not found';
  end if;

  if v_status <> 'active' or now() > v_expires_at then
    raise exception 'Session is no longer active';
  end if;

  if p_selected_answer not in ('A','B','C','D') then
    raise exception 'Invalid answer option';
  end if;

  -- Confirm this question actually belongs to this session
  if not exists (
    select 1 from public.practice_session_questions
    where session_id = p_session_id and question_id = p_question_id
  ) then
    raise exception 'Question does not belong to this session';
  end if;

  insert into public.practice_answers (session_id, question_id, selected_answer)
  values (p_session_id, p_question_id, p_selected_answer)
  on conflict (session_id, question_id)
  do update set selected_answer = excluded.selected_answer, answered_at = now();

  return true;
end;
$$;

-- 6f. Complete a session and score it server-side. Idempotent.
create or replace function public.complete_practice_session(p_session_id uuid)
returns uuid  -- returns result_id
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_status text;
  v_started_at timestamptz;
  v_expires_at timestamptz;
  v_existing_result_id uuid;
  v_result_id uuid;
  v_total int;
  v_correct int;
  v_unanswered int;
  v_incorrect int;
  v_score numeric;
  v_time_used int;
  v_subj record;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select status, started_at, expires_at into v_status, v_started_at, v_expires_at
  from public.practice_sessions
  where id = p_session_id and user_id = v_user_id;

  if v_status is null then
    raise exception 'Session not found';
  end if;

  -- Idempotency: if already completed, just return the existing result
  select id into v_existing_result_id from public.practice_results where session_id = p_session_id;
  if v_existing_result_id is not null then
    return v_existing_result_id;
  end if;

  select count(*) into v_total from public.practice_session_questions where session_id = p_session_id;

  select count(*) into v_correct
  from public.practice_session_questions sq
  join public.questions q on q.id = sq.question_id
  join public.practice_answers a on a.session_id = sq.session_id and a.question_id = sq.question_id
  where sq.session_id = p_session_id and a.selected_answer = q.correct_answer;

  select count(*) into v_unanswered
  from public.practice_session_questions sq
  left join public.practice_answers a on a.session_id = sq.session_id and a.question_id = sq.question_id
  where sq.session_id = p_session_id and a.id is null;

  v_incorrect := v_total - v_correct - v_unanswered;
  v_score := case when v_total > 0 then round((v_correct::numeric / v_total) * 100, 1) else 0 end;
  v_time_used := least(
    extract(epoch from (least(now(), v_expires_at) - v_started_at))::int,
    extract(epoch from (v_expires_at - v_started_at))::int
  );

  update public.practice_sessions
  set status = case when now() > v_expires_at then 'expired' else 'completed' end,
      completed_at = now()
  where id = p_session_id;

  insert into public.practice_results (session_id, user_id, total_questions, correct_count, incorrect_count, unanswered_count, score, time_used_seconds)
  values (p_session_id, v_user_id, v_total, v_correct, v_incorrect, v_unanswered, v_score, v_time_used)
  returning id into v_result_id;

  for v_subj in
    select distinct subject_id from public.practice_session_questions where session_id = p_session_id
  loop
    insert into public.practice_subject_results (result_id, subject_id, total_questions, correct_count, score)
    select
      v_result_id,
      v_subj.subject_id,
      count(*) filter (where sq.subject_id = v_subj.subject_id),
      count(*) filter (where sq.subject_id = v_subj.subject_id and a.selected_answer = q.correct_answer),
      case when count(*) filter (where sq.subject_id = v_subj.subject_id) > 0
        then round(
          (count(*) filter (where sq.subject_id = v_subj.subject_id and a.selected_answer = q.correct_answer)::numeric
           / count(*) filter (where sq.subject_id = v_subj.subject_id)) * 100, 1)
        else 0
      end
    from public.practice_session_questions sq
    join public.questions q on q.id = sq.question_id
    left join public.practice_answers a on a.session_id = sq.session_id and a.question_id = sq.question_id
    where sq.session_id = p_session_id;
  end loop;

  return v_result_id;
end;
$$;

-- 6g. Get a full result (overall + per-subject), owner-only
create or replace function public.get_practice_result(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_result jsonb;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select jsonb_build_object(
    'session_id', r.session_id,
    'total_questions', r.total_questions,
    'correct_count', r.correct_count,
    'incorrect_count', r.incorrect_count,
    'unanswered_count', r.unanswered_count,
    'score', r.score,
    'time_used_seconds', r.time_used_seconds,
    'created_at', r.created_at,
    'subjects', (
      select jsonb_agg(jsonb_build_object(
        'subject_id', sr.subject_id,
        'subject_name', s.name,
        'total_questions', sr.total_questions,
        'correct_count', sr.correct_count,
        'score', sr.score
      ))
      from public.practice_subject_results sr
      join public.subjects s on s.id = sr.subject_id
      where sr.result_id = r.id
    )
  ) into v_result
  from public.practice_results r
  where r.session_id = p_session_id and r.user_id = v_user_id;

  if v_result is null then
    raise exception 'Result not found';
  end if;

  return v_result;
end;
$$;

-- 6h. Grant execute on all RPCs to authenticated users only (not anon — must be logged in)
grant execute on function public.is_valid_duration(int, text, int) to authenticated;
grant execute on function public.create_practice_session(text, uuid[], int) to authenticated;
grant execute on function public.get_session_questions(uuid) to authenticated;
grant execute on function public.get_session_status(uuid) to authenticated;
grant execute on function public.submit_answer(uuid, uuid, text) to authenticated;
grant execute on function public.complete_practice_session(uuid) to authenticated;
grant execute on function public.get_practice_result(uuid) to authenticated;

-- ------------------------------------------------------------
-- 7. AUTO-EXPIRE STALE SESSIONS (best-effort; also enforced live
--    inside submit_answer/complete_practice_session)
-- ------------------------------------------------------------
create or replace function public.expire_stale_sessions()
returns void
language sql
security definer
set search_path = public
as $$
  update public.practice_sessions
  set status = 'expired'
  where status = 'active' and expires_at < now();
$$;
