-- ============================================================
-- ACE VARSITY JAMB — Supabase Schema
-- Run this once in Supabase SQL Editor (or via CLI migration)
-- ============================================================

-- ---------- PROFILES ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  jamb_year text,
  school_name text,
  avatar_url text,
  streak_days integer default 0,
  last_active_date date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ---------- SUBJECTS ----------
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  icon text,
  description text,
  created_at timestamptz default now()
);

-- ---------- QUESTIONS ----------
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid references public.subjects(id) on delete cascade,
  question_text text not null,
  options jsonb not null, -- e.g. {"A":"...","B":"...","C":"...","D":"..."}
  correct_answer text not null, -- e.g. "A"
  explanation text,
  difficulty text check (difficulty in ('easy','moderate','advanced','exam')) default 'easy',
  topic text,
  year integer,
  created_at timestamptz default now()
);

-- ---------- PRACTICE SESSIONS ----------
create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  subject_id uuid references public.subjects(id),
  difficulty text check (difficulty in ('easy','moderate','advanced','exam')),
  total_questions integer default 0,
  correct_count integer default 0,
  score numeric default 0,
  time_taken_seconds integer default 0,
  created_at timestamptz default now()
);

-- ---------- SESSION ANSWERS ----------
create table if not exists public.session_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.practice_sessions(id) on delete cascade not null,
  question_id uuid references public.questions(id),
  selected_answer text,
  is_correct boolean,
  created_at timestamptz default now()
);

-- ---------- EXAM ATTEMPTS (full mock JAMB exam, multi-subject) ----------
create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  subjects jsonb, -- list of subject ids/names included
  subject_scores jsonb, -- {"English": 65, "Maths": 70, ...}
  total_score numeric default 0,
  time_taken_seconds integer default 0,
  created_at timestamptz default now()
);

-- ---------- SAVED QUESTIONS ----------
create table if not exists public.saved_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  question_id uuid references public.questions(id) on delete cascade not null,
  created_at timestamptz default now(),
  unique (user_id, question_id)
);

-- ---------- MATERIALS ----------
create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  client_key text unique,
  title text not null,
  subject_id uuid references public.subjects(id),
  subject_name text,
  category text,
  icon text,
  color text,
  type text, -- 'pdf', 'video', 'note'
  file_url text,
  description text,
  content text,
  tags jsonb default '[]'::jsonb,
  downloads integer default 0,
  created_at timestamptz default now()
);

-- ---------- NOVELS ----------
create table if not exists public.novels (
  id uuid primary key default gen_random_uuid(),
  client_key text unique,
  title text not null,
  author text,
  year integer,
  cover_emoji text,
  color text,
  cover_url text,
  file_url text,
  description text,
  summary text,
  characters jsonb default '[]'::jsonb,
  themes jsonb default '[]'::jsonb,
  literary_devices jsonb default '[]'::jsonb,
  chapters jsonb default '[]'::jsonb,
  questions_count integer default 0,
  views integer default 0,
  created_at timestamptz default now()
);

-- ---------- RECOMMENDED TEXTS ----------
-- One row per subject, holding its official "Recommended Texts" reading
-- list (previously hardcoded as each subject's recommendedTexts array in
-- js/data/syllabus-data.js). Powers the live Recommended Materials page.
create table if not exists public.recommended_texts (
  id uuid primary key default gen_random_uuid(),
  subject_slug text not null unique,
  subject_name text not null,
  subject_icon text,
  subject_color text,
  texts jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists recommended_texts_subject_slug_idx
  on public.recommended_texts (subject_slug);

-- ---------- CONTACT MESSAGES ----------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text,
  message text not null,
  created_at timestamptz default now()
);

-- ---------- LEADERBOARD VIEW ----------
create or replace view public.leaderboard_view as
select
  p.id as user_id,
  p.full_name,
  p.avatar_url,
  count(ps.id) as total_sessions,
  coalesce(round(avg(ps.score)::numeric, 1), 0) as avg_score,
  coalesce(sum(ps.total_questions), 0) as total_questions,
  p.streak_days
from public.profiles p
left join public.practice_sessions ps on ps.user_id = p.id
group by p.id, p.full_name, p.avatar_url, p.streak_days
order by avg_score desc;

    grant select on public.leaderboard_view to anon, authenticated;
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.questions enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.session_answers enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.saved_questions enable row level security;
alter table public.materials enable row level security;
alter table public.novels enable row level security;
alter table public.recommended_texts enable row level security;
alter table public.contact_messages enable row level security;

-- Profiles: users manage only their own row
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
-- allow public read of name/avatar for leaderboard display
create policy "profiles_public_read_basic" on public.profiles for select using (true);

-- Subjects / Questions / Materials / Novels: public read-only
create policy "subjects_public_read" on public.subjects for select using (true);
create policy "questions_public_read" on public.questions for select using (true);
create policy "materials_public_read" on public.materials for select using (true);
create policy "novels_public_read" on public.novels for select using (true);
create policy "recommended_texts_public_read" on public.recommended_texts for select using (true);

-- Practice sessions: owner only
create policy "sessions_owner_all" on public.practice_sessions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Session answers: owner only (via session ownership)
create policy "session_answers_owner_select" on public.session_answers for select using (
  exists (select 1 from public.practice_sessions ps where ps.id = session_id and ps.user_id = auth.uid())
);
create policy "session_answers_owner_insert" on public.session_answers for insert with check (
  exists (select 1 from public.practice_sessions ps where ps.id = session_id and ps.user_id = auth.uid())
);

-- Exam attempts: owner only
create policy "exam_attempts_owner_all" on public.exam_attempts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Saved questions: owner only
create policy "saved_owner_all" on public.saved_questions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Contact messages: anyone can insert, nobody can read via client
create policy "contact_insert_anyone" on public.contact_messages for insert with check (true);

-- ============================================================
-- AUTO-CREATE PROFILE ON SIGNUP
-- ============================================================
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, new.raw_user_meta_data->>'full_name', new.email)
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- SEED SUBJECTS
-- ============================================================
insert into public.subjects (name, slug, icon) values
  ('English Language', 'english', 'fa-book'),
  ('Mathematics', 'mathematics', 'fa-square-root-variable'),
  ('Physics', 'physics', 'fa-atom'),
  ('Chemistry', 'chemistry', 'fa-flask'),
  ('Biology', 'biology', 'fa-dna'),
  ('Economics', 'economics', 'fa-chart-line'),
  ('Government', 'government', 'fa-landmark'),
  ('Literature', 'literature', 'fa-feather'),
  ('Geography', 'geography', 'fa-earth-africa'),
  ('Commerce', 'commerce', 'fa-briefcase')
on conflict (slug) do nothing;

-- ============================================================
-- SEED SAMPLE QUESTIONS (starter set, replace with real bank later)
-- ============================================================
do $$
declare
  subj_id uuid;
begin
  -- English Language
  select id into subj_id from public.subjects where slug = 'english';
  insert into public.questions (subject_id, question_text, options, correct_answer, explanation, difficulty, topic) values
  (subj_id, 'Choose the option that best completes the sentence: She is _____ honest woman.', '{"A":"a","B":"an","C":"the","D":"no article needed"}', 'B', '"Honest" starts with a vowel sound, so "an" is used.', 'easy', 'Grammar'),
  (subj_id, 'Identify the correctly spelt word.', '{"A":"Accomodate","B":"Accommodate","C":"Acommodate","D":"Accommadate"}', 'B', '"Accommodate" has double C and double M.', 'easy', 'Spelling'),
  (subj_id, 'Choose the antonym of "Benevolent".', '{"A":"Kind","B":"Generous","C":"Malevolent","D":"Charitable"}', 'C', '"Malevolent" means having evil intentions, the opposite of benevolent.', 'moderate', 'Vocabulary'),
  (subj_id, 'Select the option nearest in meaning to "Ubiquitous".', '{"A":"Rare","B":"Omnipresent","C":"Hidden","D":"Ancient"}', 'B', '"Ubiquitous" means present everywhere.', 'advanced', 'Vocabulary');

  -- Mathematics
  select id into subj_id from public.subjects where slug = 'mathematics';
  insert into public.questions (subject_id, question_text, options, correct_answer, explanation, difficulty, topic) values
  (subj_id, 'Simplify: 3/4 + 1/2', '{"A":"5/4","B":"1","C":"5/6","D":"3/2"}', 'A', '3/4 + 2/4 = 5/4.', 'easy', 'Fractions'),
  (subj_id, 'If x + 5 = 12, find x.', '{"A":"5","B":"6","C":"7","D":"17"}', 'C', 'x = 12 - 5 = 7.', 'easy', 'Algebra'),
  (subj_id, 'Find the value of x in: 2x² - 8 = 0', '{"A":"2","B":"±2","C":"4","D":"±4"}', 'B', '2x² = 8, x² = 4, x = ±2.', 'moderate', 'Quadratics'),
  (subj_id, 'A binary operation * is defined by a*b = a² - b. Find 3*2.', '{"A":"7","B":"1","C":"5","D":"9"}', 'A', '3² - 2 = 9 - 2 = 7.', 'advanced', 'Binary Operations');

  -- Physics
  select id into subj_id from public.subjects where slug = 'physics';
  insert into public.questions (subject_id, question_text, options, correct_answer, explanation, difficulty, topic) values
  (subj_id, 'The SI unit of force is:', '{"A":"Joule","B":"Newton","C":"Watt","D":"Pascal"}', 'B', 'Force is measured in Newtons.', 'easy', 'Units'),
  (subj_id, 'Which of these is a vector quantity?', '{"A":"Speed","B":"Mass","C":"Velocity","D":"Time"}', 'C', 'Velocity has both magnitude and direction.', 'easy', 'Mechanics'),
  (subj_id, 'A body moving with constant velocity has:', '{"A":"Zero acceleration","B":"Increasing acceleration","C":"Constant acceleration","D":"Decreasing acceleration"}', 'A', 'Constant velocity means no change in speed or direction, so acceleration is zero.', 'moderate', 'Mechanics'),
  (subj_id, 'Calculate the resistance of a wire with V=12V and I=3A.', '{"A":"4 Ω","B":"36 Ω","C":"9 Ω","D":"15 Ω"}', 'A', 'R = V/I = 12/3 = 4 Ω.', 'advanced', 'Electricity');

  -- Chemistry
  select id into subj_id from public.subjects where slug = 'chemistry';
  insert into public.questions (subject_id, question_text, options, correct_answer, explanation, difficulty, topic) values
  (subj_id, 'The chemical symbol for Sodium is:', '{"A":"So","B":"Na","C":"S","D":"Sd"}', 'B', 'Sodium''s symbol comes from Latin "Natrium".', 'easy', 'Elements'),
  (subj_id, 'Which gas is produced when a metal reacts with an acid?', '{"A":"Oxygen","B":"Hydrogen","C":"Nitrogen","D":"Carbon dioxide"}', 'B', 'Metal + acid produces hydrogen gas.', 'easy', 'Reactions'),
  (subj_id, 'What is the pH of a neutral solution?', '{"A":"0","B":"7","C":"14","D":"10"}', 'B', 'Neutral solutions have a pH of 7.', 'moderate', 'Acids and Bases'),
  (subj_id, 'The process of converting a gas directly to a solid is called:', '{"A":"Sublimation","B":"Deposition","C":"Condensation","D":"Evaporation"}', 'B', 'Deposition is gas to solid; sublimation is solid to gas.', 'advanced', 'States of Matter');

  -- Biology
  select id into subj_id from public.subjects where slug = 'biology';
  insert into public.questions (subject_id, question_text, options, correct_answer, explanation, difficulty, topic) values
  (subj_id, 'The powerhouse of the cell is the:', '{"A":"Nucleus","B":"Ribosome","C":"Mitochondrion","D":"Golgi body"}', 'C', 'Mitochondria produce ATP, energy for the cell.', 'easy', 'Cell Biology'),
  (subj_id, 'Which blood vessel carries blood away from the heart?', '{"A":"Vein","B":"Artery","C":"Capillary","D":"Venule"}', 'B', 'Arteries carry oxygenated blood away from the heart.', 'easy', 'Circulatory System'),
  (subj_id, 'Photosynthesis mainly occurs in the plant''s:', '{"A":"Roots","B":"Stem","C":"Leaves","D":"Flowers"}', 'C', 'Leaves contain chlorophyll needed for photosynthesis.', 'moderate', 'Plant Biology'),
  (subj_id, 'Which of these is an example of asexual reproduction?', '{"A":"Fertilization","B":"Budding","C":"Pollination","D":"Meiosis"}', 'B', 'Budding produces offspring without fusion of gametes.', 'advanced', 'Reproduction');

  -- Economics
  select id into subj_id from public.subjects where slug = 'economics';
  insert into public.questions (subject_id, question_text, options, correct_answer, explanation, difficulty, topic) values
  (subj_id, 'Scarcity in economics refers to:', '{"A":"Unlimited resources","B":"Limited resources with unlimited wants","C":"No demand","D":"Excess supply"}', 'B', 'Scarcity is the basic economic problem of limited resources vs unlimited wants.', 'easy', 'Basic Concepts'),
  (subj_id, 'The law of demand states that as price increases, quantity demanded:', '{"A":"Increases","B":"Decreases","C":"Stays constant","D":"Becomes zero"}', 'B', 'Price and quantity demanded are inversely related.', 'easy', 'Demand and Supply'),
  (subj_id, 'Which of these is a factor of production?', '{"A":"Profit","B":"Land","C":"Tax","D":"Interest rate"}', 'B', 'Land is one of the four factors of production.', 'moderate', 'Production'),
  (subj_id, 'Inflation is best described as:', '{"A":"Falling prices","B":"A sustained rise in general price levels","C":"Rising unemployment","D":"Currency appreciation"}', 'B', 'Inflation is a persistent increase in the general price level.', 'advanced', 'Macroeconomics');

  -- Government
  select id into subj_id from public.subjects where slug = 'government';
  insert into public.questions (subject_id, question_text, options, correct_answer, explanation, difficulty, topic) values
  (subj_id, 'The arm of government that makes laws is the:', '{"A":"Executive","B":"Judiciary","C":"Legislature","D":"Civil Service"}', 'C', 'The legislature is responsible for law-making.', 'easy', 'Arms of Government'),
  (subj_id, 'A system of government where power is shared between central and state governments is called:', '{"A":"Unitary","B":"Federal","C":"Confederal","D":"Autocratic"}', 'B', 'Federalism divides power between central and regional governments.', 'moderate', 'Systems of Government'),
  (subj_id, 'Universal adult suffrage means:', '{"A":"Only adults can be elected","B":"All adults have the right to vote","C":"Only educated adults can vote","D":"Voting is compulsory"}', 'B', 'It means all qualified adult citizens can vote.', 'moderate', 'Elections'),
  (subj_id, 'The doctrine of separation of powers was propounded by:', '{"A":"John Locke","B":"Montesquieu","C":"Karl Marx","D":"Rousseau"}', 'B', 'Montesquieu formalized the doctrine of separation of powers.', 'advanced', 'Political Theory');

  -- Literature
  select id into subj_id from public.subjects where slug = 'literature';
  insert into public.questions (subject_id, question_text, options, correct_answer, explanation, difficulty, topic) values
  (subj_id, 'A play meant to evoke laughter is called a:', '{"A":"Tragedy","B":"Comedy","C":"Elegy","D":"Epic"}', 'B', 'Comedies are light-hearted and aim to amuse.', 'easy', 'Drama'),
  (subj_id, 'A repeated consonant sound at the beginning of words is called:', '{"A":"Rhyme","B":"Alliteration","C":"Assonance","D":"Onomatopoeia"}', 'B', 'Alliteration is the repetition of initial consonant sounds.', 'moderate', 'Poetry'),
  (subj_id, 'The turning point in a plot is known as the:', '{"A":"Exposition","B":"Climax","C":"Resolution","D":"Prologue"}', 'B', 'The climax is the turning point of the story.', 'moderate', 'Prose'),
  (subj_id, 'A story told in first person uses the pronoun:', '{"A":"He","B":"They","C":"I","D":"It"}', 'C', 'First person narration uses "I" or "we".', 'easy', 'Narrative Technique');

  -- Geography
  select id into subj_id from public.subjects where slug = 'geography';
  insert into public.questions (subject_id, question_text, options, correct_answer, explanation, difficulty, topic) values
  (subj_id, 'The layer of the earth we live on is called the:', '{"A":"Core","B":"Mantle","C":"Crust","D":"Atmosphere"}', 'C', 'The crust is the outermost solid layer of the earth.', 'easy', 'Physical Geography'),
  (subj_id, 'Rainfall formed by rising warm air over mountains is called:', '{"A":"Convectional rainfall","B":"Relief rainfall","C":"Frontal rainfall","D":"Cyclonic rainfall"}', 'B', 'Relief (orographic) rainfall occurs when air is forced over mountains.', 'moderate', 'Climate'),
  (subj_id, 'The imaginary line at 0° longitude is called the:', '{"A":"Equator","B":"Tropic of Cancer","C":"Prime Meridian","D":"International Date Line"}', 'C', 'The Prime Meridian passes through Greenwich at 0° longitude.', 'easy', 'Map Reading'),
  (subj_id, 'Erosion caused by wind is called:', '{"A":"Fluvial erosion","B":"Aeolian erosion","C":"Glacial erosion","D":"Coastal erosion"}', 'B', 'Aeolian processes are wind-driven.', 'advanced', 'Physical Geography');

  -- Commerce
  select id into subj_id from public.subjects where slug = 'commerce';
  insert into public.questions (subject_id, question_text, options, correct_answer, explanation, difficulty, topic) values
  (subj_id, 'The exchange of goods and services is called:', '{"A":"Production","B":"Trade","C":"Consumption","D":"Distribution"}', 'B', 'Trade is the buying and selling of goods and services.', 'easy', 'Basic Concepts'),
  (subj_id, 'A document ordering a bank to pay a stated sum is a:', '{"A":"Invoice","B":"Cheque","C":"Receipt","D":"Ledger"}', 'B', 'A cheque instructs a bank to pay a specified amount.', 'moderate', 'Banking'),
  (subj_id, 'Buying goods in one country and selling in another is called:', '{"A":"Home trade","B":"International trade","C":"Retail trade","D":"Wholesale trade"}', 'B', 'International trade involves cross-border exchange of goods.', 'easy', 'Trade'),
  (subj_id, 'An insurance principle that prevents a person from profiting from a claim is:', '{"A":"Utmost good faith","B":"Indemnity","C":"Subrogation","D":"Contribution"}', 'B', 'Indemnity ensures the insured is restored to their pre-loss position, not profited.', 'advanced', 'Insurance');
end $$;
-- ============================================================
-- SEED MATERIALS & NOVELS (rich catalog content)
-- ============================================================

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$english-notes$q$, $q$Use of English Complete Notes$q$, $q$Use of English$q$, $q$notes$q$, $q$fa-file-alt$q$, $q$#1E3A8A$q$, 'note', $q$Comprehensive notes covering comprehension, grammar, lexis, and literature for JAMB English.$q$, $q$Detailed notes with examples and practice exercises for all English topics.$q$, $j$["English", "Grammar", "Comprehension"]$j$::jsonb, 1245)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$mathematics-notes$q$, $q$Mathematics Complete Notes$q$, $q$Mathematics$q$, $q$notes$q$, $q$fa-file-alt$q$, $q$#059669$q$, 'note', $q$Complete notes covering algebra, geometry, trigonometry, statistics, and calculus.$q$, $q$Step-by-step explanations with solved examples and practice problems.$q$, $j$["Mathematics", "Algebra", "Geometry"]$j$::jsonb, 980)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$physics-notes$q$, $q$Physics Complete Notes$q$, $q$Physics$q$, $q$notes$q$, $q$fa-file-alt$q$, $q$#7C3AED$q$, 'note', $q$Comprehensive notes covering mechanics, waves, optics, electricity, and magnetism.$q$, $q$Clear explanations with diagrams and formulas for all physics topics.$q$, $j$["Physics", "Mechanics", "Waves"]$j$::jsonb, 856)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$chemistry-notes$q$, $q$Chemistry Complete Notes$q$, $q$Chemistry$q$, $q$notes$q$, $q$fa-file-alt$q$, $q$#DC2626$q$, 'note', $q$Notes covering organic, inorganic, and physical chemistry concepts.$q$, $q$Detailed explanations with chemical equations and reaction mechanisms.$q$, $j$["Chemistry", "Organic", "Inorganic"]$j$::jsonb, 723)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$biology-notes$q$, $q$Biology Complete Notes$q$, $q$Biology$q$, $q$notes$q$, $q$fa-file-alt$q$, $q$#16A34A$q$, 'note', $q$Notes covering cell biology, genetics, ecology, physiology, and evolution.$q$, $q$Comprehensive biology notes with diagrams and key concepts explained.$q$, $j$["Biology", "Genetics", "Ecology"]$j$::jsonb, 654)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$english-summary$q$, $q$Use of English Summary$q$, $q$Use of English$q$, $q$summaries$q$, $q$fa-compress-alt$q$, $q$#1E3A8A$q$, 'note', $q$Concise summary of key English topics for quick revision before JAMB.$q$, $q$Key points and important concepts summarized for easy recall.$q$, $j$["English", "Summary", "Revision"]$j$::jsonb, 567)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$mathematics-summary$q$, $q$Mathematics Summary$q$, $q$Mathematics$q$, $q$summaries$q$, $q$fa-compress-alt$q$, $q$#059669$q$, 'note', $q$Quick revision summary of all mathematics topics with key formulas.$q$, $q$Important formulas and concepts summarized for quick revision.$q$, $j$["Mathematics", "Formulas", "Revision"]$j$::jsonb, 489)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$physics-summary$q$, $q$Physics Summary$q$, $q$Physics$q$, $q$summaries$q$, $q$fa-compress-alt$q$, $q$#7C3AED$q$, 'note', $q$Quick revision summary of physics concepts and formulas.$q$, $q$Key physics concepts and formulas for quick revision.$q$, $j$["Physics", "Formulas", "Revision"]$j$::jsonb, 432)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$english-revision$q$, $q$Use of English Revision Guide$q$, $q$Use of English$q$, $q$revision$q$, $q$fa-redo$q$, $q$#1E3A8A$q$, 'note', $q$Comprehensive revision guide with practice questions and exam tips for English.$q$, $q$Revision materials with practice exercises and exam strategies.$q$, $j$["English", "Revision", "Practice"]$j$::jsonb, 345)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$mathematics-revision$q$, $q$Mathematics Revision Guide$q$, $q$Mathematics$q$, $q$revision$q$, $q$fa-redo$q$, $q$#059669$q$, 'note', $q$Complete revision guide with practice problems and solutions for mathematics.$q$, $q$Practice problems with step-by-step solutions for revision.$q$, $j$["Mathematics", "Problems", "Solutions"]$j$::jsonb, 298)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$exam-tips-general$q$, $q$General Exam Tips for JAMB$q$, $q$All Subjects$q$, $q$tips$q$, $q$fa-lightbulb$q$, $q$#F59E0B$q$, 'note', $q$Essential exam tips and strategies to help you ace JAMB.$q$, $q$Proven strategies and tips for exam success.$q$, $j$["Exam Tips", "Strategies", "Success"]$j$::jsonb, 678)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$exam-tips-time-management$q$, $q$Time Management for JAMB$q$, $q$All Subjects$q$, $q$tips$q$, $q$fa-clock$q$, $q$#F59E0B$q$, 'note', $q$Effective time management strategies for JAMB examination.$q$, $q$How to manage your time effectively during the exam.$q$, $j$["Time Management", "Exam Strategy"]$j$::jsonb, 543)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$jamb-syllabus-resource$q$, $q$JAMB Syllabus Guide$q$, $q$All Subjects$q$, $q$resources$q$, $q$fa-link$q$, $q$#7C3AED$q$, 'note', $q$Complete guide to JAMB syllabus with topic breakdown for all subjects.$q$, $q$Detailed syllabus breakdown and topic guides.$q$, $j$["Syllabus", "Guide", "All Subjects"]$j$::jsonb, 890)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$novels-resource$q$, $q$JAMB Novels Guide$q$, $q$Literature in English$q$, $q$resources$q$, $q$fa-link$q$, $q$#B91C1C$q$, 'note', $q$Comprehensive guide to JAMB recommended novels with analysis.$q$, $q$Detailed analysis of novels with characters, themes, and literary devices.$q$, $j$["Novels", "Literature", "Analysis"]$j$::jsonb, 456)
on conflict (client_key) do nothing;

insert into public.materials (client_key, title, subject_name, category, icon, color, type, description, content, tags, downloads)
values ($q$past-questions-resource$q$, $q$JAMB Past Questions Compilation$q$, $q$All Subjects$q$, $q$resources$q$, $q$fa-link$q$, $q$#D97706$q$, 'note', $q$Compilation of past JAMB questions with answers for all subjects.$q$, $q$Past questions organized by subject with answer keys.$q$, $j$["Past Questions", "Practice", "All Subjects"]$j$::jsonb, 1200)
on conflict (client_key) do nothing;

insert into public.novels (client_key, title, author, year, cover_emoji, color, description, summary, characters, themes, literary_devices, chapters, questions_count)
values ($q$things-fall-apart$q$, $q$Things Fall Apart$q$, $q$Chinua Achebe$q$, 1958, $q$📖$q$, $q$#8B4513$q$, $q$A classic novel about the life of Okonkwo, a leader and local wrestling champion in the Igbo village of Umuofia. The novel explores the clash between traditional Igbo culture and the forces of colonialism and Christianity.$q$, $q$The novel is divided into three parts. Part One introduces Okonkwo, his family, and Igbo culture. Part Two follows Okonkwo's exile and the arrival of white missionaries. Part Three shows the collapse of traditional Igbo society and Okonkwo's tragic end.$q$, $j$[{"name": "Okonkwo", "description": "The protagonist, a respected leader in Umuofia who struggles with his father's legacy and the changing world around him."}, {"name": "Unoka", "description": "Okonkwo's father, a lazy and debt-ridden man who was a source of shame for Okonkwo."}, {"name": "Nwoye", "description": "Okonkwo's son who converts to Christianity, causing a rift with his father."}, {"name": "Ikemefuna", "description": "A boy from another village who becomes part of Okonkwo's household and is later killed."}, {"name": "Obierika", "description": "Okonkwo's close friend who questions tribal traditions and serves as a voice of reason."}]$j$::jsonb, $j$["Tradition vs. Change", "Masculinity and Femininity", "Colonialism and Its Effects", "Father-Son Relationships", "Fear and Pride", "Community and Individualism"]$j$::jsonb, $j$[{"device": "Proverbs", "description": "Achebe uses Igbo proverbs throughout the novel to convey wisdom and cultural values."}, {"device": "Symbolism", "description": "The yam symbolizes masculinity and success; the locusts symbolize colonial invaders."}, {"device": "Foreshadowing", "description": "Events are foreshadowed through dreams, visions, and warnings."}, {"device": "Irony", "description": "Dramatic irony is used in the clash between Igbo beliefs and Christian teachings."}]$j$::jsonb, $j$["Chapters 1-5: Introduction to Okonkwo and Umuofia society", "Chapters 6-13: Ikemefuna's arrival and death, Okonkwo's exile", "Chapters 14-19: Life in Mbanta, arrival of missionaries", "Chapters 20-25: Return to Umuofia, clash with colonial powers, Okonkwo's death"]$j$::jsonb, 25)
on conflict (client_key) do nothing;

insert into public.novels (client_key, title, author, year, cover_emoji, color, description, summary, characters, themes, literary_devices, chapters, questions_count)
values ($q$purple-hibiscus$q$, $q$Purple Hibiscus$q$, $q$Chimamanda Ngozi Adichie$q$, 2003, $q$🌸$q$, $q$#7B2FBE$q$, $q$A coming-of-age story about Kambili Achike, a young girl growing up in Nigeria under the tyranny of her religiously fanatical father. The novel explores themes of family, faith, freedom, and the resilience of the human spirit.$q$, $q$The novel follows Kambili as she navigates life in her father's oppressive household and discovers a world of freedom and possibility through visits to her Aunty Ifeoma's home. Political turmoil in Nigeria mirrors the domestic turmoil within her family.$q$, $j$[{"name": "Kambili Achike", "description": "The protagonist and narrator, a quiet and observant girl who finds her voice through her experiences."}, {"name": "Eugene Achike", "description": "Kambili's father, a wealthy and respected businessman who is abusive and tyrannical at home."}, {"name": "Jaja Achike", "description": "Kambili's older brother who struggles with his father's expectations and finds his own path."}, {"name": "Aunty Ifeoma", "description": "Eugene's sister, a university lecturer who provides a contrast to Eugene's oppressive household."}, {"name": "Father Amadi", "description": "A young Catholic priest who becomes a mentor and source of inspiration for Kambili."}]$j$::jsonb, $j$["Religious Fanaticism and Hypocrisy", "Freedom and Oppression", "Family and Identity", "Silence and Voice", "Post-Colonial Nigeria", "Abuse and Resilience"]$j$::jsonb, $j$[{"device": "Symbolism", "description": "The purple hibiscus symbolizes freedom and the possibility of change."}, {"device": "Metaphor", "description": "The household represents Nigeria under military rule."}, {"device": "Imagery", "description": "Vivid imagery of the Nigerian landscape and seasons throughout the novel."}, {"device": "Point of View", "description": "First-person narration through Kambili's perspective."}]$j$::jsonb, $j$["Part One: Life in Enugu under Eugene's rule", "Part Two: Visit to Aunty Ifeoma's home in Nsukka", "Part Three: Political events and family crisis", "Part Four: The aftermath and new beginnings"]$j$::jsonb, 20)
on conflict (client_key) do nothing;

insert into public.novels (client_key, title, author, year, cover_emoji, color, description, summary, characters, themes, literary_devices, chapters, questions_count)
values ($q$half-of-a-yellow-sun$q$, $q$Half of a Yellow Sun$q$, $q$Chimamanda Ngozi Adichie$q$, 2006, $q$☀️$q$, $q$#D97706$q$, $q$A powerful novel set during the Nigerian Civil War (Biafran War). The story follows the lives of several characters as they navigate love, loss, and the devastating impact of war on individuals and communities.$q$, $q$The novel follows five main characters before and during the Nigerian Civil War. It explores how war changes relationships, destroys communities, and leaves lasting scars on individuals and the nation.$q$, $j$[{"name": "Ugwu", "description": "A young boy from a village who works as a houseboy for Olanna and Odenigbo."}, {"name": "Olanna", "description": "A university lecturer from a wealthy Igbo family, the daughter of a chief."}, {"name": "Odenigbo", "description": "A revolutionary intellectual who believes in an independent Biafra."}, {"name": "Kainene", "description": "Olanna's twin sister, a sharp and independent businesswoman."}, {"name": "Richard Churchill", "description": "A British writer fascinated with Nigeria, who falls in love with Kainene."}]$j$::jsonb, $j$["War and Its Aftermath", "Love and Betrayal", "Ethnic Identity and Nationalism", "Class and Privilege", "Memory and Trauma", "The Power of Storytelling"]$j$::jsonb, $j$[{"device": "Symbolism", "description": "The half of a yellow sun symbolizes the Biafran flag and hope for independence."}, {"device": "Chronological Structure", "description": "The story alternates between before and during the war."}, {"device": "Multiple Perspectives", "description": "The story is told from the perspectives of Ugwu, Olanna, and Richard."}, {"device": "Imagery", "description": "Vivid descriptions of war, hunger, and the Nigerian landscape."}]$j$::jsonb, $j$["The Early 1960s: Life before the war", "The Mid-1960s: Rising tensions", "The War: Struggle and survival", "The Aftermath: Rebuilding and remembering"]$j$::jsonb, 22)
on conflict (client_key) do nothing;

insert into public.novels (client_key, title, author, year, cover_emoji, color, description, summary, characters, themes, literary_devices, chapters, questions_count)
values ($q$the-sunbird$q$, $q$The Sunbird$q$, $q$Wilbur Smith$q$, 1972, $q$🐦$q$, $q$#DC2626$q$, $q$An epic adventure novel set in Africa, blending historical fiction with archaeological discovery. The story follows a group of archaeologists as they uncover an ancient civilization in Botswana.$q$, $q$The novel follows an archaeological expedition in Botswana that discovers the remains of an ancient city. The team uncovers the history of a civilization that worshipped the sunbird, a mythological creature.$q$, $j$[{"name": "Dr. Ben Kazin", "description": "The protagonist, a brilliant archaeologist leading the excavation."}, {"name": "Louren Sturvesant", "description": "A wealthy patron who funds the archaeological expedition."}, {"name": "Sally Benjie", "description": "A photographer and member of the expedition team."}, {"name": "Professor William Buchanan", "description": "An archaeologist and Ben's mentor."}]$j$::jsonb, $j$["Archaeology and Discovery", "Ancient Civilizations", "Adventure and Exploration", "Love and Sacrifice", "The Nature of Power"]$j$::jsonb, $j$[{"device": "Flashback", "description": "The novel uses flashbacks to reveal the history of the ancient civilization."}, {"device": "Imagery", "description": "Rich descriptions of the African wilderness and archaeological sites."}, {"device": "Suspense", "description": "The novel builds suspense through archaeological discovery and adventure."}]$j$::jsonb, $j$["The Discovery: Finding the ancient city", "The Investigation: Uncovering the civilization's history", "The Revelation: Understanding the sunbird mystery", "The Conclusion: The expedition's legacy"]$j$::jsonb, 18)
on conflict (client_key) do nothing;

insert into public.novels (client_key, title, author, year, cover_emoji, color, description, summary, characters, themes, literary_devices, chapters, questions_count)
values ($q$native-son$q$, $q$Native Son$q$, $q$Richard Wright$q$, 1940, $q$🔥$q$, $q$#B91C1C$q$, $q$A groundbreaking novel about Bigger Thomas, a young African American man living in poverty in Chicago. The novel explores themes of racism, oppression, and the systemic forces that shape individual lives.$q$, $q$The novel follows Bigger Thomas as he navigates life in 1940s Chicago. After a series of events leads to a tragic accident, Bigger becomes a fugitive. The novel explores how racism and poverty create conditions that lead to violence.$q$, $j$[{"name": "Bigger Thomas", "description": "The protagonist, a young black man struggling against racial oppression."}, {"name": "Mary Dalton", "description": "A wealthy white woman whose death sets off a chain of events."}, {"name": "Jan Erlone", "description": "Mary's boyfriend, a white communist who challenges racial boundaries."}, {"name": "Mrs. Dalton", "description": "Mary's blind mother who represents white privilege."}, {"name": "Boris Max", "description": "Bigger's lawyer who defends him in court."}]$j$::jsonb, $j$["Racism and Oppression", "Poverty and Inequality", "Fear and Violence", "Identity and Self-Awareness", "The Justice System", "The American Dream"]$j$::jsonb, $j$[{"device": "Symbolism", "description": "The rat at the beginning symbolizes the trapped existence of Bigger and his community."}, {"device": "Foreshadowing", "description": "Early events foreshadow the tragedy that unfolds."}, {"device": "Naturalism", "description": "The novel presents characters as products of their environment."}]$j$::jsonb, $j$["Book One: Fear - Bigger's life in Chicago", "Book Two: Flight - The aftermath of the incident", "Book Three: Fate - The trial and its resolution"]$j$::jsonb, 20)
on conflict (client_key) do nothing;

insert into public.novels (client_key, title, author, year, cover_emoji, color, description, summary, characters, themes, literary_devices, chapters, questions_count)
values ($q$the-great-gatsby$q$, $q$The Great Gatsby$q$, $q$F. Scott Fitzgerald$q$, 1925, $q$🥂$q$, $q$#059669$q$, $q$A classic American novel set in the Jazz Age. The story follows the mysterious Jay Gatsby and his obsessive pursuit of Daisy Buchanan, exploring themes of wealth, class, and the American Dream.$q$, $q$The novel is narrated by Nick Carraway, who moves to West Egg, Long Island. He becomes entangled in the lives of his wealthy neighbor, Jay Gatsby, and his cousin, Daisy Buchanan. The story explores Gatsby's obsessive pursuit of Daisy and the tragic consequences of his dreams.$q$, $j$[{"name": "Jay Gatsby", "description": "The enigmatic protagonist, a wealthy man known for his lavish parties."}, {"name": "Nick Carraway", "description": "The narrator, a young man from the Midwest who moves to New York."}, {"name": "Daisy Buchanan", "description": "Gatsby's love interest, a beautiful and wealthy woman."}, {"name": "Tom Buchanan", "description": "Daisy's husband, a wealthy and arrogant man."}, {"name": "Jordan Baker", "description": "A professional golfer and friend of Daisy's."}]$j$::jsonb, $j$["The American Dream", "Wealth and Class", "Love and Obsession", "Identity and Deception", "The Past and the Present", "Moral Decay"]$j$::jsonb, $j$[{"device": "Symbolism", "description": "The green light symbolizes Gatsby's hope and dreams; the valley of ashes symbolizes moral decay."}, {"device": "Foreshadowing", "description": "The novel foreshadows tragedy through subtle clues."}, {"device": "Narrative Voice", "description": "Nick's first-person narration provides a limited but insightful perspective."}]$j$::jsonb, $j$["Chapters 1-3: Introduction to West Egg and Gatsby's parties", "Chapters 4-6: Gatsby's past and his relationship with Daisy", "Chapters 7-9: The climax and tragic conclusion"]$j$::jsonb, 18)
on conflict (client_key) do nothing;

insert into public.novels (client_key, title, author, year, cover_emoji, color, description, summary, characters, themes, literary_devices, chapters, questions_count)
values ($q$infinite-grace$q$, $q$Infinite Grace$q$, $q$Chigozie Obioma$q$, 2015, $q$🌟$q$, $q$#1E3A8A$q$, $q$A powerful novel set in Nigeria, exploring the themes of family, faith, and the supernatural. The story follows a family's struggle to save their mentally ill son, leading them to question their beliefs and values.$q$, $q$The novel tells the story of Chinonso, a young man who makes a great sacrifice to win the heart of Ndali. The story explores themes of love, loss, and the supernatural in contemporary Nigeria.$q$, $j$[{"name": "Chinonso", "description": "The protagonist, a young man who sacrifices everything for love."}, {"name": "Ndali", "description": "A young woman who becomes the object of Chinonso's affections."}, {"name": "Chinonso's Father", "description": "A traditional man who struggles with his son's choices."}]$j$::jsonb, $j$["Love and Sacrifice", "Faith and Doubt", "Tradition vs. Modernity", "The Supernatural", "Family Dynamics"]$j$::jsonb, $j$[{"device": "Symbolism", "description": "Various symbols represent the conflict between tradition and modernity."}, {"device": "Magical Realism", "description": "The novel blends realistic and supernatural elements."}]$j$::jsonb, $j$["Part One: The Meeting", "Part Two: The Sacrifice", "Part Three: The Consequences"]$j$::jsonb, 15)
on conflict (client_key) do nothing;

insert into public.novels (client_key, title, author, year, cover_emoji, color, description, summary, characters, themes, literary_devices, chapters, questions_count)
values ($q$the-woman-in-the-window$q$, $q$The Woman in the Window$q$, $q$A.J. Finn$q$, 2018, $q$👁️$q$, $q$#7C3AED$q$, $q$A psychological thriller about Dr. Anna Fox, a woman suffering from agoraphobia who becomes entangled in a mystery she witnesses from her window. The novel explores themes of trauma, perception, and reality.$q$, $q$The novel follows Anna Fox, a child psychologist who has been confined to her home due to agoraphobia. Her life changes when she witnesses a crime across the street, leading her to question what is real and what is imagined.$q$, $j$[{"name": "Dr. Anna Fox", "description": "The protagonist, a psychologist suffering from agoraphobia."}, {"name": "Jane Russell", "description": "A neighbor who becomes part of the mystery."}, {"name": "David", "description": "Anna's husband."}]$j$::jsonb, $j$["Trauma and Recovery", "Perception and Reality", "Isolation and Connection", "Memory and Truth"]$j$::jsonb, $j$[{"device": "Unreliable Narrator", "description": "Anna's perspective is compromised by her trauma and medication."}, {"device": "Suspense", "description": "The novel builds suspense through Anna's discovery and investigation."}]$j$::jsonb, $j$["Part One: The Incident", "Part Two: The Investigation", "Part Three: The Revelation"]$j$::jsonb, 15)
on conflict (client_key) do nothing;


-- ---------- SEED RECOMMENDED TEXTS (per-subject reading lists) ----------
-- Seed recommended_texts from js/data/syllabus-data.js (recommendedTexts per subject)

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$english$q$, $q$Use of English$q$, $q$fa-book-open$q$, $q$#B91C1C$q$, $j$["Adedimeji, M. A (2021) Doses of Grammar. Patigi: Ahman Pategi University Press.", "Attah, M. O. (2013). Practice in Spoken English for Intermediate and Advanced Learners. Maiduguri: University of Maiduguri Press.", "Bamgbose, A. (2002). English Lexis and Structure for Senior Secondary Schools and Colleges (Revised Edition). Ibadan: Heinemann.", "Banjo, A., Adeniran A., Akano, A. and Onoga, U. (2004) New Oxford Secondary English Course Book Six for Senior Secondary Schools. Ibadan: University Press Plc.", "Caesar, O. J. (2003). Essential Oral English for Schools and Colleges. Lagos: Tonad Publishers Limited.", "Jones, D. (2011). Cambridge English Pronouncing Dictionary. Cambridge: Cambridge University Press.", "Egbe, D. I (1996). Mastering English Usage and Communication Skills. Lagos: Tisons.", "Elugbe, B. (2000). Oral English for Schools and Colleges. Ibadan: Heinemann.", "Grant, N. J. H., Nnamonu, S. and Jowitt, D. (1998) Senior English Project 3. (New Edition) Harlow: Longman.", "Idowu, O. O., Sogbesan, T. S., Adofo, A. K., Burgess, D. F. and Burgess, L. J. (1998) Round-up English: A Complete Guide, Lagos: Longman.", "Idris, U. (2001). Oral English at Your Fingertips for Schools and Colleges. Lagos: M. Youngbrain Publishers.", "Igiligi, E. C. and Ogenyi, S. O. (2010) Grammar and Composition in the G.S.M. Age.", "Khadija Abubakar Jalli – The Life Changer (approved reading text)."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$mathematics$q$, $q$Mathematics$q$, $q$fa-calculator$q$, $q$#059669$q$, $j$["Adelodun A. A. (2000) Distinction in Mathematics: Comprehensive Revision Text, (3rd Edition) Ado–Ekiti: FNPL.", "Anyebe, J. A. B. (1998) Basic Mathematics for Senior Secondary Schools and Remedial Students in Higher Institutions, Lagos: Kenny Moore.", "Channon, J. B. Smith, A. M. (2001) New General Mathematics for West Africa SSS 1 to 3, Lagos: Longman.", "David–Osuagwu, M. et al. (2000) New School Mathematics for Senior Secondary Schools, Onitsha: Africana - FIRST Publishers.", "Egbe. E et al (2000) Further Mathematics, Onitsha: Africana – FIRST Publishers", "Ibude, S. O. et al. (2003) Algebra and Calculus for Schools and Colleges: LINCEL Publishers.", "Tuttuh–Adegun M. R. et al. (1997) Further Mathematics Project Books 1 to 3, Ibadan: NPS Educational"]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$physics$q$, $q$Physics$q$, $q$fa-atom$q$, $q$#1D4ED8$q$, $j$["Ike, E.E. (2014). Essential Principles of Physics, Jos: ENIC Publishers.", "Ike, E.E. (2014). Numerical Problems and Solutions in Physics, Jos: ENIC Publishers.", "Nelkon, M. (1977). Fundamentals of Physics, Great Britain: Hart Davis Education.", "Nelkon, M. and Parker (1989). Advanced Level Physics, (Sixth Edition): Heinemann.", "Okeke, P.N. and Anyakoha, M.W. (2000). Senior Secondary School Physics, Lagos: Pacific Printers.", "Olumuyiwa, A. and Ogunkoya, O. O. (1992). Comprehensive Certificate Physics, Ibadan: University Press Plc.", "Orokpo, J.A. (2025). Ultimate UTME Preparatory Series Physics. Peridot Publishers and Printing Services Limited, Nasarawa State, Nigeria."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$chemistry$q$, $q$Chemistry$q$, $q$fa-flask$q$, $q$#7C2D12$q$, $j$["Ababio, O. Y. (2009). New School Chemistry for Senior Secondary Schools (Fourth edition), Onitsha: Africana FIRST Publishers Limited.", "Bajah, S.T., Teibo, B. O., Onwu, G. and Obikwere, A. Book 1 (1999). Senior Secondary Chemistry, Books 2 and 3 (2000). Lagos: Longman.", "Ojokuku, G. O. (2012). Understanding Chemistry for Schools and Colleges, (Revised Edition), Zaria: Press-On Chemresources.", "Odesina, I. A. (2008). Essential: Chemistry for Senior Secondary Schools, (2nd Edition), Lagos: Tonad Publishers Limited.", "Uche, I. O., Adenuga, I. J. and Iwuagwu, S. L. (2003). Countdown to WASSCE/SSCE, NECO, JME Chemistry, Ibadan: Evans."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$biology$q$, $q$Biology$q$, $q$fa-dna$q$, $q$#16A34A$q$, $j$["Ndu, F.O. C. Ndu, Abun A. and Aina J.O. (2001) Senior Secondary School Biology: Books 1-3, Lagos: Longman", "Odunfa, S.A. (2001) Essential of Biology, Ibadan: Heinemann", "Ogunniyi M.B. Adebisi A.A. and Okojie J.A. (2000) Biology for Senior Secondary Schools: Books 1 – 3, Macmillan", "Ramalingam, S.T. (2018) Modern Biology, SS Science Series. New Edition, AFP", "Stan. (2004) Biology for Senior Secondary Schools. Revised Edition, Ibadan: Heinemann", "Stone R.H. and Cozens, A.B.C. (1982) Biology for West African Schools. Longman", "Usua, E.J. (1997) Handbook of practical Biology 2nd Edition, University Press, Limited", "Idodo–Umeh, G (2015) College Biology. Idodo–Umeh Publishers Ltd.", "Micheal, M.C. (2018) Essential Biology for Senior Secondary Schools. TONAD Publishers Ltd."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$agricultural-science$q$, $q$Agricultural Science$q$, $q$fa-seedling$q$, $q$#65A30D$q$, $j$["Adeniyi, M. O. et al (1999) Countdown to Senior Secondary Certificate Examination Agricultural Science, Ibadan: Evans", "Akinsanmi, O. (2000) Junior Secondary Agricultural Science, UK: Longman.", "Akinsanmi, O. (2000) Senior Secondary Agricultural Science, UK: Longman.", "Anthonio, Q. B. O. (1999) General Agriculture for West Africa, London: George Allen", "Are, L. A. et al (2010) Comprehensive Certificate Agricultural Science for Senior Secondary Schools, University Press Plc.", "Egbuna, C. K. et al (2014) Extension Modern Agricultural Science for Senior Secondary Schools (2010), Extension Publication", "Emmanuel C. A. (2003) A Dictionary of Agriculture, Benue: Agitab Publisher Makurdi", "Falusi, A. O. and Adeleye, I. O. A (2000) Agricultural Science for Junior Secondary Schools Books 1-3, Ibadan: Onibonoje", "Komolafe, M. F., Adegbola, A. A., Are, L. A. and Ashaye, T. I. (2004) Agricultural Science for Senior Secondary Schools 1, 2 and 3, Ibadan: University Press Ltd.", "Philips T. A. (1986) Agricultural Notebook, Lagos: Longman", "STAN (1999) Agricultural Science for Senior Secondary Schools, Lagos: Longman", "Daramola A. M. et al (1999) Exam Focus Agricultural Science for SSCE and JME"]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$economics$q$, $q$Economics$q$, $q$fa-chart-line$q$, $q$#B45309$q$, $j$["Aderinto, A.A et al (1996) Economics: Exam Focus, Ibadan: University Press Plc.", "Black, J. (1997) Oxford Dictionary of Economics. Oxford: Oxford University Press", "Eyiyere, D.O. (1980) Economics Made Easy, Benin City, Quality Publishers Ltd.", "Fajana, F. et al (1999) Countdown to SSCE/JME Economics Ibadan: Evans", "Falodun, A.B. et al (1997) Round-up Economics, Lagos: Longman", "Kountsoyiannis, A. (1979) Modern Microeconomics, London: Macmillan", "Lipsey, R.G. (1997) An Introduction to Positive Economics, Oxford: Oxford University Press.", "Samuelson, P and Nordhaus, W. (1989) Economics, Singapore: McGraw-Hill", "Udu E and Agu G.A. (2005) New System Economics: a Senior Secondary Course, Ibadan: Africana FIRST Publishers Ltd.", "Wannacott and Wannacott (1979) Economics, New York: McGraw-Hill.", "Brownson-oton Richard (2010) What is Micro-Economics? Niky Printing and Publishing coy.", "Brownson-oton Richard (2010) What is Macro-Economics? Niky Printing and Publishing coy."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$government$q$, $q$Government$q$, $q$fa-landmark$q$, $q$#0369A1$q$, $j$["Adigwe, F (1985) Essentials of Government for West Africa, Ibadan: University Press Plc.", "Anifowose, R and Enemuo, F. C. (eds)(1999) Elements of Politics, Lagos; Malthouse Press Limited.", "Appadorai, A. (1978) The Substance of Politics, London: Oxford University Press.", "Ball, A. R. (1983) Modern Politics and Government, London: Macmillan.", "Ofoegbu, R. (1977) Government for the Certificate Year, London: George Allen and Unwin.", "Olawale, J. B (1987) New Topics on Ordinary Level Government, Ilesha: Jola Publishing.", "Oyediran, O. Nwosu, H., Takaya, B., Anifowoshe, R., Femi, B., Godwill, O. and Adigun, A. (1990) Government for Senior Secondary Schools, Books 1, 2 and 3, Ibadan: Longman.", "Oyeneye, I., Onyenwenu, M. and Olusunde, B. E. (2000) Round-Up Government for Senior Secondary School Certifcate Examination: A Complete Guide, Ibadan: Longman.", "Oyovbaire, S., Ogunna, A. E. C., Amucheazi, E. C., Coker, H. O. and Oshuntuyi, O. (2001) Countdown to Senior Secondary Certificate Examination: Government, Ibadan: Evans."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$literature-in-english$q$, $q$Literature in English$q$, $q$fa-book$q$, $q$#7C3AED$q$, $j$["Obafemi, O. and Agoi (eds) Of Shadows and Rainbows – Musings in Times of Covid (An Anthology of poems, plays and short stories), PEN Nigeria, Online.", "Hayward, J. (ed.) (1968) The Penguin Book of English Verse, London: Penguin.", "Johnson, R., Ker, D., Maduka, C., Obafemi, O. (eds.) (1996) New Poetry from Africa, Ibadan: UP Plc.", "Kermode, F. (1964) Oxford Anthology of English Literature, Vol. II, London: OUP.", "Nduke Ofiono and Odoh Diego Okenyodo (eds), Camouflage: Best of Contemporary Writing from Nigeria, an anthology of new Nigerian writers, Mace Books Association, 2021, New edition.", "Parker, E.W. (ed.) (1980) A Pageant of Longer Poems, London: Longman.", "Senanu, K. E. and Vincent, T. (eds.) (1993) A Selection of African Poetry, Lagos: Longman.", "Soyinka, W. (ed.) (1987) Poems of Black Africa, Ibadan: Heinemann.", "Abrams, M. H. (1981) A Glossary of Literary Terms, (4th Edition), New York: Holt Rinehart and Winston.", "Emeaba, O. E. (1982) A Dictionary of Literature, Aba: Inteks Press.", "Murphy, M. J. (1972) Understanding Unseen: An Introduction to English Poetry and the English Novel for Overseas Students, George Allen and Unwin Ltd."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$crs$q$, $q$Christian Religious Studies$q$, $q$fa-cross$q$, $q$#7C3AED$q$, $j$["Adetunji, P.G. et al (2000) Exam Focus Christian Religious Knowledge for WASSCE and SSCE Ibadan: University Press Plc.", "Adeyemo, I. O. et al (1998) Christian Religious Knowledge for Secondary Schools Books 1–3, Ibadan: Onibonoje", "Adeyinka, A. A. et al (1991) Christian Religious Knowledge for Senior Secondary Schools, Book 1–3, Lagos: Longman.", "Adigwe, H.A et al (2004) Christian Religious Knowledge for Senior Secondary Schools. Onitsha. Africana Publishers.", "Aghaeghuna, E. O. N. (1988) Senior Secondary School Christian Religious Knowledge: Themes from Selected Epistles, Vol 1–III, Awka, Jet Publishers.", "Dopamu, A. et al (1990) Christian Religious Knowledge for Senior Secondary Schools Books 1–3, Lagos: Nelson.", "Ilori, J. A. et al (1980) Christian Religious Knowledge for Senior Secondary Schools Books 1–3, Ibadan: Evans.", "Izuchukwu, A.E. et al (1997) Round-Up for Senior Secondary Certificate Examination Christian Religious Knowledge: A Complete Guide. Lagos: Longman.", "Throckmorton, B.H, Jr. (ed) (1966) Gospel Parallels: A Synopsis of the First Three Gospels. New York; Thomas Nelson.", "THE BIBLE: Revised Standard Version, Stonechill Green: Bible Society Publishing House (1971)."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$geography$q$, $q$Geography$q$, $q$fa-globe-africa$q$, $q$#0891B2$q$, $j$["Adeleke, B.O. Areola .O. 2002 and Leong, G.C. Certificate Physical and Human Geography for Senior Secondary School (West African Edition), Ibadan: Oxford.", "Balogun, O.Y. (2009) Senior Secondary Atlas, Nigeria: Longman, Nigeria.", "Bradshaw, M. et al (2004) Contemporary World Regional Geography, New York: McGraw Hill.", "Bunet, R.B and Okunrotifa, P.O.(1999) General Geography in Diagrams for West Africa, China: Longman.", "Collins New Secondary Atlas, Macmillan.", "Emiela, S.A. (2014) Senior Secondary Geography (New Syllabus Edition), Geographical Bureau Nig. Ltd.", "Fellman, D. et al (2005) Introduction to Geography (Seventh Edition) New York: McGraw Hill.", "Getis, A. et al (2004) Introduction to Geography (Ninth Edition) New York: McGraw Hill.", "Iloeje, N. P(1999) A New Geography of West Africa, Hong Kong: Longman.", "Iloeje, N.P(1982) A New Geography of Nigeria (New Education), Hong Kong: London.", "Iwena, O.A. (2018) Essential Geography for Senior Secondary Schools. Ibafo, Nigeria: Tonad Publishers Limited.", "Nimako, D.A. (2000) Map Reading of West Africa, Essex: Longman.", "Okunrotifa, P.O. and Michael S. (2000) A Regional Geography of Africa (New Edition), Essex: London.", "Udo, R.K(1970) Geographical Regions of Nigeria, London: Longman.", "Waugh, D. (1995) Geography an Integrated Approach (Second Edition), China: Nelson.", "Adegoke, M.A (2013), A Comprehensive Text on Physical, Human and Regional Geography."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$commerce$q$, $q$Commerce$q$, $q$fa-shop$q$, $q$#EA580C$q$, $j$["Anderson, D. J. (1978) Commerce for West Africa, London: Macmillan.", "Ahukannah, L. I. et al (1992) Commerce for Secondary Schools Onitsha: Africana – First Publishers.", "Asaolu, A. and Igwe, P. M. (2005) New Syllabus Commerce for Secondary Schools Books 1–3 (Second Edition) Ibadan: Evans.", "Babatunde, A. H. (1999) Handbook on Commerce for Schools and Colleges, (First Edition), Global Publications.", "Eriki, P. O. (1998) Working with Computer, Benin: Bofic Publishers.", "French, C. S. (2000) Computer Science, (Fifth Edition), Britain: Ashford.", "Igwe, P. M. et al (2004) Countdown to WASSCE/SSCE/NECO/JME Commerce, Ibadan: Evans.", "Nwachukwu, C. C. (1999) Management Theory and Practice, Onitsha: Africana – First Publishers.", "Odedokun, M. O. et al (1999) Commerce for Senior Secondary Schools, Books 1–3, Lagos: Longman.", "Odoom, F. F. (1998) Commerce for Senior Secondary Schools, Books 1–3, Ibadan: Onibonoje.", "Onu, A. J. C. (2000) Marketing Today, Abuja: Precious Treasures Ltd.", "Pallister, J. and Isaacs, A. (eds) (2002) A Dictionary of Business (Third Edition), Oxford: Oxford University Press.", "Ubaka, O. A., (2012), Commerce Simplified for SSS 1–3, WAEC, NECO, JAMB & NABTEB EXAMS, Garki, Abuja: Andyson Millennium Concepts Ltd."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$accounts$q$, $q$Principles of Accounting$q$, $q$fa-file-invoice-dollar$q$, $q$#0F766E$q$, $j$["Adekunle, K.O. (2014). Bounty Financial Accounting for Schools and College, Ibadan: Bounty Press Ltd.", "Agbasiere, E.A., Ufot C.I and Olugbenga T.E. (2015). New age Financial Accounting SSS Text Books, Anambra: New Age Press Ltd.", "Ayodele A. (2015). Financial Accounting for Schools and Colleges, Ibadan: Spectrum Books Ltd.", "Ekwue K. C. (2010). Principles of Accounts, Book 1 & 2, Onitsha: Adson Publishing Company.", "Femi L. (2013). Simplified and Amplified Financial Accounting.", "Frankwood and Alan S. (2002). Frankwood's Business Accounting, Prentice Hall International Edition.", "Hassan M. M. (2001). Government Accounting, Lagos: Malthouse Press Limited.", "Ibrahim, R.A and Kazeem R. A (2018). Essential Financial Accounting for Senior Secondary Schools (sixth edition), Ogun State: Tonad Publishers Limited.", "Igben, R. O. (2004). Financial Accounting Made Simple (Vol. I) Lagos: Roi Publishers.", "ICAN (2021). Foundation Level Financial Accounting Study Text, Lagos: Institute of Chartered Accountants of Nigeria.", "Ono, D.I., Oshunnira, M. and Ozurigbo, P.M. (2015). Financial Accounting for Senior Secondary Schools, Ibadan: Hebn Publishers Plc."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$ict$q$, $q$Computer Studies$q$, $q$fa-computer$q$, $q$#2563EB$q$, $j$["Addan Emmanuel (2013). My Computer for Senior Secondary Schools 1, 2, 3 with Practical Training CD. Valueplus Publication Limited.", "Adebisi, A. J. (2013). Fundamentals of Computer Studies, Nigeria: Expert Consults.", "Brookshear, J. G. (1991). Computer Science: An Overview. Benjamin-Cummings Publishing Co. Inc.", "Chiemeke Stella C., Souley Boukari, Olumide B. Longe; Computer Studies for Senior Secondary Schools; University Press Plc.", "Doyle, S (1995). Computer Studies for You, USA: Nelson Thomas Ltd, 2nd Edition.", "Driscoll, T. & Dolden R. (1998). Computer Studies and Information Technology (The Motivate Series), Nigeria: Macmillan Education.", "Ojo D. J. (2018). Senior Secondary School Certificate Examination on Data Processing. Past Questions and Answers (2014–2020). TONAD Publishers Limited.", "Otuka J. O. E. Akande A. F. and Iginla S. I. (2019): New Computer Studies 1-3; LearnAfrica"]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$history$q$, $q$History$q$, $q$fa-scroll$q$, $q$#78716C$q$, $j$["Abba, A (2006) The Politics of Mallam Aminu Kano, Kaduna Vanguard and Publishers.", "Ayandele, A. E. et al (1986) The Making of Modern Africa, The Twentieth Century Vol 2., Longman.", "Ajayi and Crowther (1971) History of West Africa Vol. I, London, Longman.", "Ajayi and Crowther (1974) History of West Africa Vol. II, London, Longman", "Akinloye, S. A. (1976) Emergent African States: Topics in Twentieth Century African History, Longman.", "Akinyemi, A. B., Agbi, S. O. and Otunbanjo, A. O. (eds) (1989) Nigeria since Independence: The First 25 years. (International Relations) Vol x, Heinemann. Ibadan.", "Anene J. C. and Brown, G (1966) African in the 19th and 20th centuries, Ibadan: University Press.", "Anene J. C. (1966) Southern Nigeria in Transition, 1885–1906, Cambridge: University Press.", "Barkindo, B. et al (1989) Africa and the Wider World, Vol. 1. Lagos: Longman.", "Barkindo, B. et al (1996) Africa and the Wider World, Vols. 2 and 3, Lagos: Longman", "Boahen, A (1969) The Revolutionary years: Africa since 1800 Longman publishers.", "Celeman, J. S. (1986) Nigeria: Background to Nationalism, Benin: Broburg and Wistrom.", "Crowther, M. West Africa: An introduction to its History, Longman, 1977.", "Crowther, M. Nigeria: An introduction to its History, London: Longman, 1979.", "Dike, K. O. (1956) Trade and Politics in the Niger Delta, London: Oxford University Press.", "Falola, T. et al (1989) History of Nigeria Vol. I, Lagos: Longman.", "Falola T. et al (1989) History of Nigeria Vols. 2 and 3, Lagos: Longman.", "Hallet, R. (1975) Africa since 1875, Ibadan: Heinemann.", "Hopkins, A. G. (1973) An Economic History of West Africa, Longman.", "Ikime, O (1977) The Fall of Nigeria: The British Conquest, London: Heinemann.", "Ikime, O. (ed) (1980) Ground work of Nigerian History, Ibadan: Heinemann.", "Iseihei, E. (1983) A History of Nigeria, London: Longman.", "Jorre, J. D. (1972) The Nigeria Civil War, London: Hordder and Stoughton.", "Okafor, I. (1989) History for Senior Secondary Schools, Onitsha, Jet Publishers.", "Oliver, T. and Afmore, A. (1996) Africa since 1880 (Fourth Edition) New York: Cambridge University Press.", "Olusanya G. O. (1973) The Second World War and Politics in Nigeria, 1939–1953, Ibadan: Evans.", "Omolewa, M. (1986) Certificate History of Nigeria, Lagos: Longman.", "Onwubiko, K. (1983) School Certificate History of West Africa, Onitsha: African–First Publishers.", "Thompson, L. A. (2000) History of South Africa, Yale: Yale University Press."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$music$q$, $q$Music$q$, $q$fa-music$q$, $q$#9333EA$q$, $j$["Adesipe, A.E. (2025). Essential Music for Senior Secondary Schools with Introduction to Artificial Intelligence. Tonad Publishers, Mowe Ibafo, Ogun State, Nigeria.", "Adesipe, A.E. (2025). Artificial Intelligence in African Music and Instrumental Technology, Amazon Kindle Direct Publishing.", "Adesipe, A.E. (2024). History of Nigerian Folksongs, ADLEK Printing Press, Ilorin Kwara State, Nigeria.", "Adesipe, A.E. (2024). Nigerian Festivals and Traditional Instruments, Amazon Kindle Direct Publishing.", "Adesipe, A.E. (2025). African Music and Instrumental Technology, Amazon Kindle Direct Publishing.", "Akpabot, S.E. (1986). Foundation of Traditional Music. Ibadan Spectrum Books, Nigeria.", "Agu, C.C. (1999). Forms and Analysis of African Music. Enugu: New Generation Books, Nigeria.", "Echezona, W. W. C. (1981). Nigerian Musical Instruments, Enugu: Apollo Publishing Ltd. Nigeria.", "Ekwueme, Lucy. U. (2007). Songs for Happy Little People, Lagos: West African Book Publisher Limited.", "Hosier, (1961). Instruments of the Orchestra Oxford: Oxford University Press.", "Kamien Roger (2008). Music An Appreciation. New York McGraw Hill Book Company.", "Kennedy, M. (1985). The Concise Oxford Dictionary of Music, (Third Edition), London: Oxford University Press.", "Kitson, C. H. (1978). Elementary Harmony Book 2, London: Oxford University Press.", "Kofoworola, Z. O. And Lateef, Y. (1987). Hausa performing Arts and Music, Lagos: Nigeria Magazine.", "Mensah, A. A. (Undated) Folksongs for Schools, Accra.", "Mensah, I.T. (1990) Understanding Music. Books 1-3. Otuamic Publications.", "Nketia J. H. K. (1973). African Music in Ghana, Folksongs of Ghana. University Press, Accra Ghana.", "Osunniyi, J.A. (1994). An Easy Way to Learning Music, Lagos: Jac-Ola Printing Press, Nigeria.", "Robert Manford et al (1990). Music for Senior Secondary Schools. H. Gangaram Bombay.", "Vidal, A.O. (2012). Selected Topics on Nigerian Music. Ile-Ife: Imef African Music Publishers, Nigeria."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$french$q$, $q$French$q$, $q$fa-language$q$, $q$#1E3A8A$q$, $j$["Adeleke, J. (2018). A Short French Grammar, 5th Edition, Badagry: Success Printers.", "Adeniyi, E.A. (2006). Contes Nigérians II, Revised Edition, Ilorin: Adek Graphic Productions.", "Ajiboye, T. (2014). Companion to French Grammar (4th Edition), Ibadan: Cleavoketa Books.", "Ajiboye, T. (2012). Nouvel Horizon, Book 4, New Revised Edition, Ibadan: Bounty Press.", "Hatier (1980). Le Nouveau Bescherelle: L'Art de Conjuguer, Ibadan: Spectrum Book Ltd.", "Maice, G. et Merlo, G. (1998). Grammaire progressive du français (Niveau intermédiaire), Paris: Clé International.", "Mazauric, C. et Sirejols, E. (2006). On y va! Book 3, Ibadan: Spectrum Books Ltd.", "Ojo, S. A. (2000). A Comprehensive Revision Handbook of French Grammar, Ibadan: Agoro Publishing Company.", "Ajiboye, T. (2010). An Introduction to Practice in Oral French, Ibadan: Bounty Press.", "Girod, R. and Grand-Clement, F. (1979). Comment vivent les Français, Paris: Hachette.", "Mbuko, L. (2000). French Essays on Culture and Civilisation for Schools and Colleges, Ibadan: Bounty Press.", "Any good French/English or French dictionary."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$arabic$q$, $q$Arabic$q$, $q$fa-language$q$, $q$#0F766E$q$, $j$["Bashir Ahmad Muhyiddeen and al-Mirdawi Mukhtar al-Mirdawi, al-Mutāla'ah al-Wāḍihah, Kano, Nigeria: Tan Alami and Sons Company.", "Sayyid Hamzah Malik (2005), al-Inshā' al-'Arabi al-Mutawassit (li al-Madāris ath-Thanawiyyah), Ibadan: University Press Plc.", "Abdul-Fattah Sabri and Ali Omar Bek, al-Qirā'ah ar-Rashīdah, Vol.1-4, Cairo: Dār al-Ma'ārif.", "Abdullahi at-Tayyib, Samīr at-Talāmīdh, Vol.1-2, Khartoum: Maktab an-Nashr.", "Gharb T. Zariyya (1999), Kayfa Taktub al-Inshā', Kano, Nigeria: Bayero University Press.", "Muhammad al-Awwal Abubakar and others, al-'Arabiyyah al-Muyassarah al-Jadīdah lil-Marhalah ath-Thanawiyyah, Ibadan: Dār Spectrum for Printing and Publishing.", "Muhammad Badee Sharif, Salim Hakeem and al-Hajj Hussein Adamu: al-'Arabiyyah al-Jadīdah fī Nījīriyā, Vol.1-3, Ikeja, Lagos: Longman.", "Adekilekun, A. L. A.: Learning Arabic Language, Ilorin.", "Balogun, I. A. B. and Oseni Z. I. (1982) A Modern Arabic Course Book 1, Lagos: Islamic Publications Bureau.", "Haywood, J. A. and Nahmad, H. M. (1965), A New Arabic Grammar of the Written Language, London: Lund Humphries.", "Malik, S. H. A. (1982) A Guide to Arabic Composition, Books I & II, Lagos: I.P.B.", "Arabic newspapers, magazines and journals.", "Ali al-Jarim and Mustafa Amin, an-Nahw al-Wāḍih li Madāris al-Marhalah al-ūlaa, Vol.1-3, Cairo: Dār al-Ma'ārif.", "Muhammad Ajrum as-Sanhaji, Matn al-Ājrūmiyyah, Cairo.", "Muhammad Muhyiddeen Abdul-Hameed, at-Tuhfah as-Saniyyah bi Sharh al-Muqaddimah al-Ājrūmiyyah, Beirut: Dār al-Fikr.", "Ahmad al-Iskandari and others, al-Mufassal fī Tārīkh al-Adab al-'Arabi, Cairo: al-Ma'ārif al-'Umūmiyyah.", "Zakariyya Hussein (2004), al-Ma'dubah al-Adabiyyah lil-Ālib al-'Arabiyyah fī Ifrīqiyyā, Auchi: Dār an-Nūr.", "Abdullahi ibn Muhammad ibn Fodio, Tazyīn al-Waraqāt, Ibadan: Ibadan University Press.", "Abdul-Wahhab Danladi Shi'ath (2009), ash-Shi'r al-'Arabi an-Nījīri bayna al-Māḍī wal-Ḩāḍir, Niger State, Nigeria: Peak Printing Press.", "Isa Alabi Abubakar (Dr.), Dīwān ar-Riyāḍ, Iwo, Nigeria: an-Nahār.", "Murtada Bidmasi (1997), Mustaqbal al-Lughah al-'Arabiyyah fī Nījīriyā, Lagos: Islamic Publishing House.", "Siddiq Farouk Abur-Rida, Mukhtārāt min Tawjīhāt al-Minbar li ash-Shaykh Ādam Abdullāhi al-Ilori, Cairo: Ma'rifah Press.", "Muhammad Thalis Mi Angwa (2006), Limādhā Yakrahūnanā, 2nd ed., Kano: Sumbash Press."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$hausa$q$, $q$Hausa$q$, $q$fa-language$q$, $q$#B91C1C$q$, $j$["Almajir, T.S. et al. (2016) Idioms in English – Hausa, Zaria; ABU, Press", "Galadanci, M.K.M. (1976), Introduction to Hausa Grammar, Zaria: Longman", "Junju, M.H. (1980), Rayayyen Nahawun Hausa, Zaria: NNPC", "Muhammad, Y.M. (2005), Fassarar Hausa, Zaria: ABU Press", "Sani, M.A.Z. (1999), Tsarin Sauti Da Nahawun Hausa, Ibadan: UP Plc", "Sani, M.A.Z. et al (2000), Exam Focus: Hausa Language, Ibadan: UP Plc", "Skinner, N. (1977), Grammar of Hausa, Zaria: NNPC", "Yahaya, I.Y. et al (1992), Darussan Hausa Don manyan makarantun sakandare 1–3, Ibadan: UP Plc", "Bichi, A.Y. (1979), Waƙoƙin Bikin Aure, Lagos: Nelson", "Dangambo, A. (1984), Rabe–Raben Adabin Baka da Muhimmancinsa Ga Rayuwar Hausawa, Kano: Triumph Publishing Company", "Gusau, S.M. (1991), Makaɗa Da Mawaƙan Hausa, Kaduna: Fisbas Media Service", "Madauci, I. et al (1992), Hausa Customs, Zaria: ABU Press", "Bargery G.P. (1951), A Hausa – English Dictionary and English-Hausa Vocabulary London: OUP", "Newman, R.M. (1997), An English-Hausa Dictionary, Ibadan: Longman", "Set texts (UTME 2022–2025): Prose – Turmin Danya (Katsina, S. I., NNPC, Zaria, 2011); Drama – Abin Da Kamar Wuya (Bugaje, H. M., ABU Press Ltd, Zaria, 2018); Poetry – Waƙoƙin Hausa (Wali, N.S. da wasu, NNPC, Zaria, 1982); Oral Prose – Mu Sha Dariya (Tofa, B. O., NNPC, Zaria, 2018); Oral Drama – Wasannin Tashe (Umar, M. B., NNPC, Zaria, 2009); Oral Poetry – Jagoran Nazarin Waƙar Baka (Gusau, S. M., Benchmark Publishers Ltd, 2003)."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$igbo$q$, $q$Igbo$q$, $q$fa-language$q$, $q$#15803D$q$, $j$["Agụ-Ọ fọdile, M.C. (2007). Nkụzi Asụsụ Igbo N’ụzọ Dị Mfe Maka Ndị Sinịọ Sekọndịrị Nke Atọ. Ibadan: Austin Modest Publishers.", "Ụba – Mgbemena, A. (2006): Ntọala Usoroasụsụ Igbo. Ibadan: Gold Press Ltd.", "Ofili, D. N., Anozie C. C. and Chukwu, A. O. (2012): Lingwistiiki Sayensị Asụsụ II. Enugu: Computer Edge Publishers.", "Ezikeojiaku, P. A., Okebalama, C. N., Onweluzo, C. N. and Ekwe B. U. (1991). Ule Igbo Maka Sinịọ Sekọndịrị. Ibadan: University Press Plc.", "Anọzie, C. C. (2003). Igbo Kwenu: Akụkọ na Omenala ndị Igbo. Enugu: Computer Edge Publishers.", "Ikekeonwu, C., Ezikeojiaku, P. A., Ubani, A. and Ugoji, J. (1999). Fonọlọji na Grama Igbo. Ibadan: University Press Plc.", "Emenanjọ, E. N., Dike, O. N., Agomo S. N. and Ezeuko, R. O. (1999). Exam Focus Maka WASSCE Na UTME. Ibadan: University Press Plc.", "Ọ fọmata, C. E. (2005): Ndezu Ụtọasụsụ Igbo. Enugu: Format Publishers (Nig.) Ltd.", "Nzeakọ, J. U. T. (1972). Omenala Ndị Igbo. Ibadan: Longman (Nig.) Ltd.", "Okoye, O. F. S., Ofoegbu, N. F. and Ezidiegwu, B. L. (1997). Ọ gbara Ọ hụrụ Ụtọasụsụ Igbo maka Sinịọ Sekọndịrị. Onitsha: Houston Publishers Ltd.", "Osuagwu, B. I. N. (1979). Ndị Igbo na Omenala Ha. Nigeria: Macmillan.", "Ubesie, T. U. (1978). Ọ dịnala Ndị Igbo. Ibadan: Oxford University Press.", "Umeh, I. O. A., Onyekaonwu, G. O., Nwadike, I. U. and Okeke I. O. (1992). Ụtọasụsụ na Agụmagụ Igbo nke Sinịọ Sekọndịrị Sukul. Ibadan: Evans."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$yoruba$q$, $q$Yorùbá$q$, $q$fa-language$q$, $q$#166534$q$, $j$["Abíọ́dún, J. (1995). Àròkọ àti Aáyan Ògbufò̀, Lagos: MAJAB Publishers.", "Adéwọlé, L. O. (et al) (2000). Exam Focus – Yorùbá Language for WASSCE/SSCE, Íbàdàn: UP Plc.", "Awóbùlúyì, O. (1978). Essentials of Yorùbá Grammar, Íbàdàn: UP Plc.", "Awóbùlúyì, O. (ed.) (1990). Yorùbá Metalanguage (Èdè-Ìperí Yorùbá) Vol. II, Íbàdàn: UP Plc.", "Awóbùlúyì, O. (2008). Ẹ̀ kọ́ Ìṣẹ̀dá-Ò̀ rò Yorùbá, Akurẹ: Montem Paperback.", "Awóbùlúyì, O. (2013). Ẹ̀ kọ́ Gírámà Èdè Yorùbá, Oṣogbo: Atman Ltd.", "Babalọlá, A. (ed.) (1991). Íwé Ìmọ́dọ̀tun Yorùbá SSI–SSIII, Longman.", "Bámgbóṣé, O. (ed.) (1984). Yorùbá Metalanguage (Èdè-Ìperí Yorùbá) Vol. 1, Íbàdàn: UP Plc.", "Bámgbóṣé, A. (1990). Fọnọ́lọ́jì àti Gírámà Yorùbá, Íbàdàn.", "Mustapha, O. (ed.) (1988). Ẹ̀ kọ́-Èdè Yorùbá Òde-òní SSI–SSIII, Macmillian Publishers.", "Mustapha, O. (ed.) (1991). Ẹ̀ kọ́-Èdè Yorùbá Titun SSI–SSIII, Íbàdàn: UP Plc.", "Ọ dẹ́tókun, A. (et al) (2005). Íwé Ìgbáradì fún Ídánwó Yorùbá, Íbàdàn: Macmillan Publishers.", "Owólábí, K. (1989). Íjìnlẹ̀ Ìtúpalẹ̀ Èdè Yorùbá (1) Fónẹ́tííkì àti Fọnọ́lọ́jì, Íbàdàn: Oníbọnòjé Press.", "Owólábí, O. (et al) (1999). Countdown WASSCE/SSCE, NECO, JME (Íwé Ìgbáràdi fún Ídánwò Àṣekágbá Yorùbá), Íbàdàn: Evans.", "Ọ yádèyí, O. (1998). Íjìnlẹ̀ Fọnọ́lọ́jì àti Gírámà Èdè Yorùbá, Íbàdàn: Heinemann.", "Adéọyè, C. L. (1979). Àṣà àti Ìṣe Yorùbá, Íbàdàn: OUP.", "Adéọyè, C. L. (1985). Ìgbàgbọ́ àti Ẹ̀ sìn Yorùbá, Íbàdàn: Oníbọnọ̀jé Press.", "Ládé́lé, T. A. (et al) (1986). Àkójọpọ̀ Íwádíí Ìjìnlẹ̀ Àṣà Yorùbá, Íbàdàn: Macmillian Publishers.", "Note: All prescribed literature texts are listed under Topics/Contents/Notes in the Literature section above."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$irs$q$, $q$Islamic Studies$q$, $q$fa-moon$q$, $q$#059669$q$, $j$["Abdul, M.O.A. (1976) Studies in Islam Series Book 3, Lagos: IPB", "Abdul, M.O.A. (1982) Studies in Islam Series Book 2, Lagos: IPB", "Abdul, M.O.A. (1988) The Classical Caliphate, Lagos: IPB", "Ali, A.Y. (1975) The Holy Qur'ān Text: Translation and Commentary Leicester: The Islamic Foundation", "Ali, M.M. (n.d) The Religion of Islam, Lahore", "Doi, A. R. I. (1997) Shariah: The Islamic Law; Kuala Lumpur: Noordeen", "Hay Lal, M. (1982) The Life of Muhammad (SAW), Academic Press", "Lemu, A. (1992) Methodology of Primary Islamic Studies, Lagos: IPB", "Lemu, A. (1993) Islamic Studies for SSS, Book 1, Lagos: IPB", "Opeloye, M.O. (1996) A Dictionary of Peoples and Places in the Qur'ān, Lagos: Academic Press", "Philips, A. A. B. (1997) Usool at-Tafseer, Kuala Lumpur: Noordeen", "Rahim, A. (1992) Islamic History, Lagos: IPB", "Trimingham, J.S. (1993) A History of Islam in West Africa, Oxford, OUP"]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$home-economics$q$, $q$Home Economics$q$, $q$fa-house$q$, $q$#C026D3$q$, $j$["Anfani-Joe, M.E. and Ogunjide, L.O. (1993) Home Management for Senior Secondary School 1–3, Ibadan: University Press Plc.", "Anyakoha, E.U. and Eluwa, M. (1990) Home Management for Schools and Colleges, Onitsha: Africana FIRST Publishers.", "Anyakoha, E.U (2006) Home Economics for Junior Secondary Schools Books 1–3, Onitsha: Africana FIRST Publishers.", "Enid O'Reilly-Wright (1985) The Student's Cookery Book, Oxford: Oxford University Press.", "Haselgrove N. M. and Scallon K. A. (1981) The How and Why Of Cookery, Granda Publishing Limited.", "Neil, A and Hesmondhalgh, Z. (1985) A Complete Revision Course for O'Level and GCE, Revised Home Economics, Charles Co. Ltd.", "Ogunjide, L.O., Egbuchulam, B., Eyisi, O. Anfani-Joe, M.E and Olusanya, J.O. (1993) Clothing and Textiles for Senior Secondary Schools 1–3, Ibadan: University Press Plc.", "Okeke S. U. N. (2009) Home Economics for Schools and Colleges, Africana First Publishers.", "Olusanya, J.O., Eyisi, O., Anfani-Joe, M.E., Ogunjide, L.O. and Egbuchulam, B. (1990) Foods and Nutrition for Secondary Schools Books 1–3, Ibadan: University Press Plc.", "Olusanya, J. O., Olojala, S. O., Bala, F. and Eyisi, O. (2000) Exam Focus, Food and Nutrition for WASSCE and SSCE, Ibadan: University Press Plc."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;

insert into public.recommended_texts (subject_slug, subject_name, subject_icon, subject_color, texts)
values ($q$phe$q$, $q$Physical and Health Education$q$, $q$fa-person-running$q$, $q$#DC2626$q$, $j$["Afuekwe A. I. (2007). An Introductory Textbook of Physical Education for Secondary Schools and Colleges. Vol. 1. Sales Point (Nig.) Co.", "Afuekwe A. I. (2009). Health Topics in the New Curriculum of Physical and Health Education. Vol. 1. Seas Print (Nig.) Co.", "Nnabueze, U. C. (2002). Foundation of Health and Physical Education for Schools. Vol. II, Enugu: Okotech Publishers.", "Ofadeji, A. A. (2013). Comprehensive Textbook on Physical and Health Education.", "Oworu, O. O. (2004). Fundamentals of Physical Education. Lucky Odoni (Nig.) Enterprises.", "Oyerinde, O. O., Dada, J. O. & Oloyede, R. O. (2021). A Textbook of Physical and Health Education for Secondary School in Contemporary Nigeria Education System. Fabonish Publisher, Positive Press, Ibadan. 4th Edition.", "Oyerinde, O. O., Dada, J. O. & Oloyede, R. O. (2021). All Times Health Education for Individual and College Student. Fabonish Publisher, Bayero University Press. 4th Edition.", "Puffa, H. A., Agbeko, W. W. & Amui. J. C. (2009). Foundations of Physical Education and Sports. Winneba, Ghana: Akwu."]$j$::jsonb)
on conflict (subject_slug) do update set
  subject_name = excluded.subject_name,
  subject_icon = excluded.subject_icon,
  subject_color = excluded.subject_color,
  texts = excluded.texts;