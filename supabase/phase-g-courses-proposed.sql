-- ============================================================
-- PHASE G (PROPOSED — NOT APPLIED): COURSE DISCOVERY
-- "What Do You Want to Study?" — /what-to-study/
-- ============================================================
-- STATUS: This file has NOT been run against the project's Supabase
-- database. It is a proposal so the "What Do You Want to Study?" page
-- can move from its current frontend mock data
-- (js/data/courses-data.js) to real, verified data without changing
-- its component/rendering code — only the data source.
--
-- Do NOT run this until:
--   1. Someone has reviewed it against the actual JAMB brochure /
--      IBASS guidance for the current admission year, and
--   2. Real institution + subject-combination data is ready to seed
--      (this file creates structure only — it seeds nothing).
--
-- Shape mirrors js/data/courses-data.js 1:1 so the swap is mechanical:
--   course_categories   <-> window.COURSE_CATEGORIES
--   courses             <-> window.COURSES_DATA
--   course_subject_requirements <-> course.subjectRequirement.subjects
--   institutions         <-> window.SAMPLE_INSTITUTIONS
--   institution_courses  <-> course.institutionIds
--   course_careers        <-> course.careers
--
-- Run this once in the Supabase SQL editor, once approved. Safe to re-run
-- (uses `if not exists`), but it will NOT retroactively verify data
-- that's already been inserted with verified = false.
-- ============================================================

-- ---------- COURSE CATEGORIES ("fields") ----------
create table if not exists public.course_categories (
  id text primary key,             -- e.g. 'computing-tech'
  name text not null,              -- e.g. 'Computing & Technology'
  icon text,                       -- Font Awesome class, e.g. 'fa-laptop-code'
  color text,                      -- hex accent color
  sort_order integer default 0,
  created_at timestamptz default now()
);

-- ---------- COURSES ----------
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  category_id text references public.course_categories(id) on delete set null,
  aliases text[] default '{}',
  keywords text[] default '{}',
  short_description text,
  about text,
  -- Has this course's data (description + all its requirement rows)
  -- been checked against an official JAMB/IBASS source? Default false
  -- on purpose — flipping this to true without a recorded source is
  -- exactly the mistake this schema exists to prevent.
  verified boolean not null default false,
  source text,                     -- citation for verified rows, e.g. "JAMB Brochure 2026, p.42"
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_courses_category on public.courses(category_id);

-- ---------- COURSE CAREERS ----------
create table if not exists public.course_careers (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses(id) on delete cascade,
  career_title text not null,
  sort_order integer default 0
);

create index if not exists idx_course_careers_course on public.course_careers(course_id);

-- ---------- COURSE SUBJECT REQUIREMENTS ----------
-- One row per requirement "group" for a course (mirrors the
-- `subjectRequirement.subjects[]` array in courses-data.js). A group is
-- either a single compulsory subject, or a set of subjects where the
-- candidate needs only one (an "alternative" group).
create table if not exists public.course_subject_requirements (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses(id) on delete cascade,
  requirement_type text not null check (requirement_type in ('compulsory', 'alternative')),
  note text,                       -- e.g. "one relevant science subject"
  sort_order integer default 0
);

create index if not exists idx_course_subj_req_course on public.course_subject_requirements(course_id);

-- Options within a requirement group. A 'compulsory' group has exactly
-- one row here; an 'alternative' group has 2+ rows (candidate needs
-- only one of them).
create table if not exists public.course_subject_requirement_options (
  id uuid primary key default gen_random_uuid(),
  requirement_id uuid references public.course_subject_requirements(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete cascade
);

create index if not exists idx_course_subj_req_opt_req on public.course_subject_requirement_options(requirement_id);
create index if not exists idx_course_subj_req_opt_subj on public.course_subject_requirement_options(subject_id);

-- ---------- INSTITUTIONS ----------
create table if not exists public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  state text,
  institution_type text check (institution_type in ('Federal', 'State', 'Private')),
  created_at timestamptz default now()
);

-- ---------- INSTITUTION <-> COURSE (with institution-specific overrides) ----------
-- This is the row the product principle in the brief calls for:
-- "the architecture must support institution-specific requirements."
-- A row here means "this institution offers this course." If an
-- institution's actual requirement differs from the course's general
-- sample requirement, record that difference in override_note /
-- override_source rather than editing the shared course row.
create table if not exists public.institution_courses (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid references public.institutions(id) on delete cascade,
  course_id uuid references public.courses(id) on delete cascade,
  o_level_requirements text,       -- free text, e.g. "5 credits including English & Maths"
  special_requirements text,       -- e.g. UTME cut-off, post-UTME screening notes
  override_note text,              -- institution-specific deviation from the sample UTME combo
  verified boolean not null default false,
  source text,
  created_at timestamptz default now(),
  unique (institution_id, course_id)
);

create index if not exists idx_institution_courses_institution on public.institution_courses(institution_id);
create index if not exists idx_institution_courses_course on public.institution_courses(course_id);

-- ============================================================
-- ROW LEVEL SECURITY — all public read-only, same pattern as
-- public.subjects / public.materials in migration.sql
-- ============================================================
alter table public.course_categories enable row level security;
alter table public.courses enable row level security;
alter table public.course_careers enable row level security;
alter table public.course_subject_requirements enable row level security;
alter table public.course_subject_requirement_options enable row level security;
alter table public.institutions enable row level security;
alter table public.institution_courses enable row level security;

create policy "course_categories_public_read" on public.course_categories for select using (true);
create policy "courses_public_read" on public.courses for select using (true);
create policy "course_careers_public_read" on public.course_careers for select using (true);
create policy "course_subject_requirements_public_read" on public.course_subject_requirements for select using (true);
create policy "course_subject_requirement_options_public_read" on public.course_subject_requirement_options for select using (true);
create policy "institutions_public_read" on public.institutions for select using (true);
create policy "institution_courses_public_read" on public.institution_courses for select using (true);

-- No insert/update/delete policies are defined for anon/authenticated —
-- writes are intended to go through the Supabase dashboard/service role
-- (i.e. a human or an admin tool checking sources), not the public site.
