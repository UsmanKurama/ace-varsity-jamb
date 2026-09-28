// ======================================== */
// ENTITLEMENTS — Ace Varsity JAMB
// Single source of truth for what Basic/Pro/Premium can see and do on
// the FRONTEND. This is a UX layer only — it decides what to show, lock
// icons, and upgrade prompts. It is never the security boundary: every
// entitlement that actually protects data or paid content is re-checked
// server-side (RLS policies / SECURITY DEFINER RPCs — see
// supabase/phase-l-subscriptions.sql). Never trust this file for
// anything that must be enforced.
//
// Loaded after js/auth.js on any page that needs plan-aware UI.
// ======================================== */
(function () {
  'use strict';

  const PLAN_ORDER = ['basic', 'pro', 'premium'];

  const PLAN_LABELS = {
    basic: 'Basic',
    pro: 'Pro',
    premium: 'Premium'
  };

  // Every feature key used anywhere in the app, mapped to the minimum
  // plan that unlocks it. Add new features here — never scatter a
  // `profile.subscription_plan === 'pro'` check anywhere else.
  const FEATURE_MIN_PLAN = {
    // Basic (available to everyone signed in)
    practice_easy: 'basic',
    syllabus_basic: 'basic',
    materials_basic: 'basic',
    dashboard_basic: 'basic',
    community_standard: 'basic',

    // Pro
    practice_moderate: 'pro',
    practice_advanced: 'pro',
    practice_unlimited: 'pro',
    mock_exams: 'pro',
    timed_practice: 'pro',
    syllabus_full: 'pro',
    materials_full: 'pro',
    saved_questions: 'pro',
    analytics_progress: 'pro',
    analytics_performance: 'pro',
    results_history: 'pro',
    priority_support: 'pro',

    // Premium
    materials_premium: 'premium',
    study_plan: 'premium',
    tutoring: 'premium',
    career_guidance: 'premium',
    exclusive_community: 'premium',
    detailed_review: 'premium'
  };

  // Human-readable copy for the upgrade prompt (see js/lib/upgrade-ui.js).
  const FEATURE_COPY = {
    practice_moderate: { name: 'Moderate practice questions', benefit: 'moderate and advanced questions, unlimited practice, mock exams and performance analytics' },
    practice_advanced: { name: 'Advanced practice questions', benefit: 'moderate and advanced questions, unlimited practice, mock exams and performance analytics' },
    practice_unlimited: { name: 'Unlimited practice', benefit: 'unlimited practice, advanced questions, mock exams and performance analytics' },
    mock_exams: { name: 'Mock examinations', benefit: 'full mock exams, timed practice and performance analytics' },
    timed_practice: { name: 'Timed practice', benefit: 'timed practice, mock exams and performance analytics' },
    syllabus_full: { name: 'Complete syllabus', benefit: 'the complete syllabus and full study materials' },
    materials_full: { name: 'Full study materials', benefit: 'complete study materials and the full syllabus' },
    saved_questions: { name: 'Saved questions', benefit: 'saving and reviewing questions, plus unlimited practice and analytics' },
    analytics_progress: { name: 'Progress tracking', benefit: 'progress tracking, performance analytics and results history' },
    analytics_performance: { name: 'Performance analytics', benefit: 'performance analytics, subject breakdowns and results history' },
    results_history: { name: 'Results history', benefit: 'full results history and performance analytics' },
    priority_support: { name: 'Priority support', benefit: 'priority WhatsApp support' },
    materials_premium: { name: 'Premium study materials', benefit: 'exclusive premium materials and advanced preparation resources' },
    study_plan: { name: 'Personalized study plan', benefit: 'a personalized JAMB preparation strategy' },
    tutoring: { name: '1-on-1 tutoring', benefit: '1-on-1 tutoring and career guidance' },
    career_guidance: { name: 'Career guidance', benefit: '1-on-1 tutoring and career guidance' },
    exclusive_community: { name: 'Exclusive community access', benefit: 'exclusive WhatsApp/community access and priority support' },
    detailed_review: { name: 'Detailed performance review', benefit: 'a detailed performance review and personalized recommendations' }
  };

  // Basic-tier limits enforced server-side too (see create_practice_session
  // in phase-l-subscriptions.sql) — kept here only so the UI can show
  // "X of 3 practice sessions used today" without a network round trip.
  const PLAN_LIMITS = {
    basic: { dailyPracticeSessions: 3 },
    pro: { dailyPracticeSessions: Infinity },
    premium: { dailyPracticeSessions: Infinity }
  };

  function rank(plan) {
    const i = PLAN_ORDER.indexOf(plan);
    return i === -1 ? 0 : i;
  }

  // Mirrors get_effective_plan() in Postgres: an expired paid plan reads
  // as 'basic' on the client too, so the UI never dangles in a stale
  // "Pro" state after expiry just because a cron hasn't run yet.
  function getUserPlan(profile) {
    if (!profile) return 'basic';
    const plan = profile.subscription_plan || (profile.is_premium ? 'pro' : 'basic');
    const status = profile.subscription_status || 'active';
    const expiresAt = profile.subscription_expires_at;
    if (plan === 'basic') return 'basic';
    if (status !== 'active') return 'basic';
    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) return 'basic';
    return plan;
  }

  function getPlanLabel(plan) {
    return PLAN_LABELS[plan] || 'Basic';
  }

  function requiresPlan(featureKey) {
    return FEATURE_MIN_PLAN[featureKey] || 'basic';
  }

  function hasAccess(profile, featureKey) {
    const userPlan = getUserPlan(profile);
    const needed = requiresPlan(featureKey);
    return rank(userPlan) >= rank(needed);
  }

  function getPlanFeatures(plan) {
    return Object.keys(FEATURE_MIN_PLAN).filter(key => rank(plan) >= rank(FEATURE_MIN_PLAN[key]));
  }

  function getFeatureCopy(featureKey) {
    return FEATURE_COPY[featureKey] || { name: featureKey, benefit: 'this feature' };
  }

  function getPlanLimits(plan) {
    return PLAN_LIMITS[plan] || PLAN_LIMITS.basic;
  }

  window.Entitlements = {
    PLAN_ORDER,
    getUserPlan,
    getPlanLabel,
    hasAccess,
    requiresPlan,
    getPlanFeatures,
    getFeatureCopy,
    getPlanLimits
  };
})();
