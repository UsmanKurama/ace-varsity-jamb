-- =====================================================================
-- PHASE L: ACHIEVEMENT REBALANCE + NEW TIERS
--
-- Data-only migration. check_and_award_achievements() already evaluates
-- every achievement generically by criteria_type/criteria_value (see
-- phase-d-gamification.sql), so no function changes are needed here:
-- adding rows or changing xp_reward is picked up automatically.
--
-- What this does:
--   1. Fixes the 5 xp_points_total badges that were paying 0 XP by
--      design accident (Point Collector, Rising Star, XP Hunter, Points
--      Powerhouse, XP Legend) - they unlocked correctly but rewarded
--      nothing.
--   2. Raises every existing badge's xp_reward on a coherent curve, so
--      the badge layer feels proportionate to the automatic rewards
--      already in place (practice session = 35 XP, mock exam = 500 XP,
--      daily login = 30 XP, referral = 2,000 XP each - see
--      award_practice_completion_xp() and phase-j-referral-bonus.sql).
--      Harder achievements still pay more than easier ones within each
--      category, and the relative effort between categories is
--      preserved (e.g. a mock-exam tier still pays roughly what its
--      practice-count equivalent effort would).
--   3. Adds 7 new top-end tiers for categories that stopped short of
--      what a dedicated user can actually reach (mock exams, perfect
--      scores, referrals, followers, following, account age, total XP).
--
-- IMPORTANT - NGN value: this project's wallet_config has
-- points_per_ac = 100 and ac_to_ngn_rate = 1, i.e. 100 XP = NGN 1.
-- Every number below is chosen with that conversion in mind (see the
-- chat message for the full NGN table). The referral category (already
-- real money per phase-j) was scaled up more conservatively than the
-- others for that reason.
--
-- Run once. Safe to re-run: every statement is idempotent (UPDATEs set
-- an exact value; the INSERT uses ON CONFLICT (code) DO NOTHING).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1 & 2. REBALANCE EXISTING BADGES
-- ---------------------------------------------------------------------
update public.achievements a
set xp_reward = v.new_xp
from (values
    -- practice (practices_total) - toppers on the 35 XP/session base
    ('practices_1',    25),
    ('practices_5',    50),
    ('practices_10',   75),
    ('practices_25',  125),
    ('practices_50',  200),
    ('practices_100', 350),
    ('practices_250', 600),
    ('practices_500', 1000),
    ('practices_1000',2000),

    -- streak (streak_days) - the single hardest thing to sustain
    ('streak_3',    30),
    ('streak_5',    50),
    ('streak_7',    80),
    ('streak_14',  150),
    ('streak_21',  220),
    ('streak_30',  300),
    ('streak_60',  500),
    ('streak_90',  800),
    ('streak_100', 900),
    ('streak_180',1500),
    ('streak_365',3000),

    -- score: average score (needs 20+ sessions) and perfect scores
    ('avgscore_60', 80),
    ('avgscore_70', 130),
    ('avgscore_80', 220),
    ('avgscore_90', 400),
    ('avgscore_95', 650),
    ('perfect_1',   80),
    ('perfect_5',  250),
    ('perfect_10', 500),
    ('perfect_25', 900),

    -- subjects covered (caps at 25 = every subject on the platform)
    ('subjects_3',  35),
    ('subjects_5',  70),
    ('subjects_8', 120),
    ('subjects_10',180),
    ('subjects_15',300),
    ('subjects_20',450),
    ('subjects_25',700),

    -- mock exams (mock_exams_total) - toppers on the 500 XP/mock base
    ('mocks_1',   75),
    ('mocks_5',  200),
    ('mocks_10', 350),
    ('mocks_25', 700),
    ('mocks_50',1200),

    -- social
    ('followers_1',   25),
    ('followers_5',   50),
    ('followers_10',  90),
    ('followers_25', 180),
    ('followers_50', 350),
    ('followers_100',650),
    ('following_5',   20),
    ('following_20',  60),
    ('following_50', 120),

    -- referral (referrals_count) - kept more conservative: each referral
    -- already pays 2,000 real (withdrawable) XP automatically per side,
    -- so these are a smaller top-up than other categories got.
    ('referrals_1',    40),
    ('referrals_3',   100),
    ('referrals_5',   200),
    ('referrals_10',  400),
    ('referrals_20',  750),
    ('referrals_30', 1200),

    -- milestone: account age and total-XP badges
    ('member_7d',    20),
    ('member_30d',   50),
    ('member_90d',  120),
    ('member_365d', 400),
    ('xp_100',       20),
    ('xp_500',       60),
    ('xp_1000',     120),
    ('xp_5000',     400),
    ('xp_10000',    800),

    -- special (one-off profile/timing badges)
    ('bio_complete',     20),
    ('username_set',     20),
    ('avatar_set',       20),
    ('early_bird',       50),
    ('night_owl',        50),
    ('weekend_warrior',  40),
    ('marathon_runner',  90)
) as v(code, new_xp)
where a.code = v.code;

-- ---------------------------------------------------------------------
-- 3. NEW TOP-END TIERS
-- sort_order continues past the existing max (72) so each new row sorts
-- correctly to the end of its category without renumbering anything.
-- ---------------------------------------------------------------------
insert into public.achievements (code, name, description, icon, category, criteria_type, criteria_value, xp_reward, sort_order)
values
    ('mocks_100',     'Century of Mocks',   'Complete 100 mock exams.',            'fa-clipboard-check', 'mock_exam', 'mock_exams_total',     100,  2200, 73),
    ('perfect_50',    'Flawless x50',       'Score 100% in 50 different sessions.','fa-star',            'score',     'perfect_scores_total',  50,  1500, 74),
    ('referrals_50',  'Referral Legend',    'Refer 50 friends.',                   'fa-user-group',      'referral',  'referrals_count',       50,  2000, 75),
    ('followers_250', 'Rising Influencer',  'Reach 250 followers.',                'fa-users',           'social',    'followers_count',      250,  1200, 76),
    ('following_100', 'Master Networker',   'Follow 100 fellow students.',         'fa-user-plus',       'social',    'following_count',     100,   220, 77),
    ('member_730d',   'Two-Year Titan',     'Be a member for 2 years.',            'fa-calendar-check',  'milestone', 'account_age_days',     730,   900, 78),
    ('xp_25000',      'XP Titan',           'Earn 25,000 XP.',                     'fa-bolt',            'milestone', 'xp_points_total',    25000,  1500, 79)
on conflict (code) do nothing;
