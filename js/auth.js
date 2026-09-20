// ========================================
// AUTH HELPERS — Ace Varsity JAMB
// Loaded on every page, after supabase-client.js
// ========================================
(function () {
  'use strict';

  // ----------------------------------------------------------------------
  // Per-page-load caches. Both the navbar (components.js) and individual
  // page scripts (dashboard.js, dashboard-profile.js, etc.) call
  // getCurrentUser()/getUserProfile() independently on every page. Without
  // caching that means two auth.getUser() calls and two profile fetches per
  // page load. Memoizing the in-flight/completed promise means every caller
  // on the page shares a single network round trip. Cache lives only for
  // the lifetime of the page (a fresh navigation gets a fresh cache), so
  // this stays simple and can't serve stale data across page loads.
  // ----------------------------------------------------------------------
  let cachedUserPromise = null;
  let cachedProfilePromise = null;
  let cachedProfileUserId = null;

  // Returns { user } or { user: null }. Also enforces account
  // deactivation: if this user deleted their account, is_deleted is set
  // server-side (see supabase/phase-b-profile-upgrades.sql) but their
  // auth credentials and data are left untouched. Every page calls
  // getCurrentUser() before treating someone as signed in, so checking
  // here — rather than only on the login page — means a deactivated
  // account can't slip through on some other page via a lingering
  // session either.
  function getCurrentUser() {
    if (cachedUserPromise) return cachedUserPromise;
    cachedUserPromise = (async () => {
      try {
        const { data, error } = await window.sb.auth.getUser();
        if (error || !data?.user) return { user: null };

        const { data: statusRow } = await window.sb
          .from('profiles')
          .select('is_deleted')
          .eq('id', data.user.id)
          .single();

        if (statusRow && statusRow.is_deleted) {
          await window.sb.auth.signOut();
          cachedUserPromise = null;
          return { user: null, deactivated: true };
        }

        return { user: data.user };
      } catch (err) {
        console.error('getCurrentUser error:', err);
        return { user: null };
      }
    })();
    return cachedUserPromise;
  }

  // Returns { profile } or { profile: null }
  function getUserProfile(userId) {
    if (cachedProfilePromise && cachedProfileUserId === userId) return cachedProfilePromise;
    cachedProfileUserId = userId;
    cachedProfilePromise = (async () => {
      try {
        const { data, error } = await window.sb
          .from('profiles')
          .select('id, full_name, phone, jamb_year, school_name, streak_days, avatar_url, parent_contact, created_at, username, username_updated_at, bio, bio_updated_at, is_premium, xp_points, followers_count, following_count')
          .eq('id', userId)
          .single();
        if (error) return { profile: null, error };
        return { profile: data };
      } catch (err) {
        console.error('getUserProfile error:', err);
        return { profile: null, error: err };
      }
    })();
    return cachedProfilePromise;
  }

  async function updateUserProfile(userId, updates) {
    try {
      const { data, error } = await window.sb
        .from('profiles')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', userId)
        .select()
        .single();
      if (error) return { profile: null, error };
      // Keep the in-page cache in sync so subsequent getUserProfile() calls
      // (e.g. navbar re-render) reflect the update instead of serving stale data.
      cachedProfileUserId = userId;
      cachedProfilePromise = Promise.resolve({ profile: data });
      return { profile: data };
    } catch (err) {
      return { profile: null, error: err };
    }
  }

  async function signOut() {
    try {
      await window.sb.auth.signOut();
    } finally {
      cachedUserPromise = null;
      cachedProfilePromise = null;
      cachedProfileUserId = null;
      window.location.href = '/auth/login.html';
    }
  }

  // Redirect to login if not authenticated. Call at top of protected pages.
  async function requireAuth() {
    const { user } = await getCurrentUser();
    if (!user) {
      window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname);
      return null;
    }
    return user;
  }

  // Redirect away from guest-only pages (login/register/forgot-password) if
  // the visitor is already signed in — there's nothing for them to do there.
  // Call at top of those pages. Returns the user if one was found (and a
  // redirect was triggered), or null if the page should render as normal.
  async function redirectIfAuthenticated(fallbackUrl) {
    const { user } = await getCurrentUser();
    if (user) {
      const params = new URLSearchParams(window.location.search);
      window.location.href = params.get('redirect') || fallbackUrl || '/dashboard/';
      return user;
    }
    return null;
  }

  // ----------------------------------------------------------------------
  // POINTS / XP
  // Thin wrapper around the record_point_event RPC (see
  // supabase/phase-i-points-system.sql) for the point events that have no
  // natural backing row (page views, login, referral-link clicks, legal
  // page engagement). The actual XP amount and once-per-day de-dupe both
  // live server-side, so this is safe to call speculatively — a repeat
  // call on the same day for the same code/target is simply a no-op.
  // Silently no-ops if nobody is signed in, so it's safe to sprinkle on
  // public pages without gating every call behind an auth check first.
  // ----------------------------------------------------------------------
  async function recordPointEvent(code, target) {
    try {
      const { user } = await getCurrentUser();
      if (!user) return { awarded: false };
      const { data, error } = await window.sb.rpc('record_point_event', {
        p_code: code,
        p_target: target || null
      });
      if (error) {
        console.error('recordPointEvent error:', error);
        return { awarded: false, error };
      }
      const row = Array.isArray(data) ? data[0] : data;
      return row || { awarded: false };
    } catch (err) {
      console.error('recordPointEvent error:', err);
      return { awarded: false, error: err };
    }
  }

  window.getCurrentUser = getCurrentUser;
  window.getUserProfile = getUserProfile;
  window.updateUserProfile = updateUserProfile;
  window.signOut = signOut;
  window.requireAuth = requireAuth;
  window.redirectIfAuthenticated = redirectIfAuthenticated;
  window.recordPointEvent = recordPointEvent;
})();
