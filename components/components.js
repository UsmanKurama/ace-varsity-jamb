// ======================================== */
// COMPONENTS JAVASCRIPT - Ace Varsity JAMB
// ======================================== */

(function() {
  'use strict';

  // ========================================
  // SUBSCRIPTION SYSTEM AUTO-LOADER
  // components.js is the one script every page on the site already loads
  // dynamically (see the inline navbar-loader snippet at the bottom of
  // every page). Rather than hand-editing a <script>/<link> tag into
  // every one of ~150 HTML files, piggyback on that single choke point
  // so the plan badge, lock-modal UI, and entitlements helpers are
  // available everywhere without touching page markup. Idempotent: a
  // page that already includes these directly just gets a no-op here.
  // ========================================
  (function loadSubscriptionAssets() {
    if (!document.querySelector('link[href="/css/subscription.css"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = '/css/subscription.css';
      document.head.appendChild(link);
    }
    function loadScriptOnce(src) {
      if (document.querySelector('script[src="' + src + '"]')) return;
      const s = document.createElement('script');
      s.src = src;
      document.head.appendChild(s);
    }
    // Order matters: upgrade-ui.js reads window.Entitlements at call time
    // (not load time), so loading them independently is safe, but
    // entitlements.js is tiny and requested first anyway.
    loadScriptOnce('/js/lib/entitlements.js');
    loadScriptOnce('/js/lib/upgrade-ui.js');
  })();

  // ========================================
  // VARIED GREEN AVATAR COLORS
  // Every place a user's initials-avatar is shown (navbar, profile,
  // leaderboard, etc.) uses one of these green gradients, picked
  // deterministically per-user so the same person always gets the
  // same shade, but different users look visually distinct.
  // ========================================
  const AVATAR_GREEN_PALETTE = [
    ['#10B981', '#059669'], // emerald
    ['#22C55E', '#15803D'], // green
    ['#34D399', '#047857'], // teal-green
    ['#4ADE80', '#16A34A'], // fresh green
    ['#2DD4BF', '#0D9488'], // teal
    ['#84CC16', '#4D7C0F']  // lime-green
  ];
  function avatarGradient(seed) {
    const str = String(seed || 'A');
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    const [c1, c2] = AVATAR_GREEN_PALETTE[hash % AVATAR_GREEN_PALETTE.length];
    return `linear-gradient(135deg, ${c1}, ${c2})`;
  }
  window.avatarGradient = avatarGradient;

  // ========================================
  // REAL PLATFORM STATS (Supabase-backed)
  // Any page can call window.getPlatformStats() to get real counts
  // { total_questions, total_subjects, total_users, total_sessions, total_novels }.
  // Cached so multiple widgets on the same page share one network call.
  // ========================================
  let platformStatsPromise = null;
  function waitForSupabaseClient(maxWaitMs = 4000) {
    return new Promise(resolve => {
      if (window.sb) return resolve(window.sb);
      const start = Date.now();
      const interval = setInterval(() => {
        if (window.sb || Date.now() - start > maxWaitMs) {
          clearInterval(interval);
          resolve(window.sb || null);
        }
      }, 100);
    });
  }
  function getPlatformStats() {
    if (!platformStatsPromise) {
      platformStatsPromise = (async () => {
        try {
          const sb = await waitForSupabaseClient();
          if (!sb) return null;
          const { data, error } = await sb.rpc('get_platform_stats').single();
          if (error) throw error;
          return data;
        } catch (err) {
          console.error('Failed to load platform stats:', err);
          return null;
        }
      })();
    }
    return platformStatsPromise;
  }
  window.getPlatformStats = getPlatformStats;

  // ========================================
  // AUTO-POPULATE REAL STATS ANYWHERE ON THE PAGE
  // Any element with data-stat="questions|subjects|users|sessions|novels"
  // gets filled with the real Supabase-backed count. Optional
  // data-stat-suffix (e.g. "+") is appended after the number.
  // "subjects" is filled from the static SUBJECTS_DATA list (whenever it's
  // loaded on the page) rather than the backend, since that's the
  // guaranteed-correct, always-in-sync count of subjects actually on the
  // site — no dependency on Supabase, and no risk of it drifting out of
  // sync with the subjects the site currently lists.
  // ========================================
  async function populateStatElements() {
    const els = document.querySelectorAll('[data-stat]');
    if (!els.length) return;

    const knownSubjectCount = Array.isArray(window.SUBJECTS_DATA) ? window.SUBJECTS_DATA.length : null;
    const stats = await getPlatformStats();

    const map = {
      questions: stats ? stats.total_questions : null,
      subjects: knownSubjectCount != null ? knownSubjectCount : (stats ? stats.total_subjects : null),
      users: stats ? stats.total_users : null,
      sessions: stats ? stats.total_sessions : null,
      novels: stats ? stats.total_novels : null
    };

    els.forEach(el => {
      const key = el.getAttribute('data-stat');
      const val = map[key];
      if (val === undefined || val === null) return;
      const suffix = el.getAttribute('data-stat-suffix') || '';
      el.textContent = val.toLocaleString() + suffix;
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', populateStatElements);
  } else {
    populateStatElements();
  }

  // ========================================
  // AUTO-POPULATE REAL PER-SUBJECT QUESTION COUNTS
  // Any element with data-subject-stat="slug" gets filled with
  // "<real count> Questions" for that subject.
  // ========================================
  let subjectStatsPromise = null;
  function getSubjectStats() {
    if (!subjectStatsPromise) {
      subjectStatsPromise = (async () => {
        try {
          const sb = await waitForSupabaseClient();
          if (!sb) return null;
          const { data, error } = await sb.rpc('get_subject_question_stats');
          if (error) throw error;
          const bySlug = {};
          (data || []).forEach(row => { bySlug[row.slug] = row.total_questions; });
          return bySlug;
        } catch (err) {
          console.error('Failed to load subject question stats:', err);
          return null;
        }
      })();
    }
    return subjectStatsPromise;
  }
  window.getSubjectStats = getSubjectStats;

  // ========================================
  // REAL RATING STATS (Supabase-backed reviews)
  // Any element with data-rating-stat="average|count|satisfaction" gets
  // filled with the real value. Gracefully handles the zero-reviews state
  // instead of ever showing a fabricated rating.
  // ========================================
  let ratingStatsPromise = null;
  function getRatingStats() {
    if (!ratingStatsPromise) {
      ratingStatsPromise = (async () => {
        try {
          const sb = await waitForSupabaseClient();
          if (!sb) return null;
          const { data, error } = await sb.rpc('get_rating_stats').single();
          if (error) throw error;
          return data;
        } catch (err) {
          console.error('Failed to load rating stats:', err);
          return null;
        }
      })();
    }
    return ratingStatsPromise;
  }
  window.getRatingStats = getRatingStats;

  // ========================================
  // CENTRALIZED TOAST NOTIFICATIONS
  // Replaces the old per-page pattern of prefixing toast text with an emoji
  // (e.g. "Saved!") with a real, accessible icon tied to the toast type.
  // ========================================
  const TOAST_ICONS = {
    success: { icon: 'fa-circle-check', color: '#10B981' },
    warning: { icon: 'fa-triangle-exclamation', color: '#F59E0B' },
    error: { icon: 'fa-circle-exclamation', color: '#EF4444' },
    info: { icon: 'fa-circle-info', color: 'var(--primary-gold, #F59E0B)' }
  };
  let toastHideTimeout = null;
  function showToast(message, type = 'info') {
    const toast = document.getElementById('toastMsg');
    const toastText = document.getElementById('toastText');
    const toastIcon = document.getElementById('toastIcon');
    if (!toast || !toastText) return;

    toastText.textContent = message;
    toast.className = `newsletter-toast ${type}`;
    toast.style.display = 'flex';

    const iconInfo = TOAST_ICONS[type] || TOAST_ICONS.info;
    if (toastIcon) {
      toastIcon.className = `fas ${iconInfo.icon}`;
      toastIcon.style.color = iconInfo.color;
      toastIcon.setAttribute('aria-hidden', 'true');
    }

    if (type === 'success') {
      toast.style.borderLeftColor = '#10B981';
      toast.style.background = 'rgba(16, 185, 129, 0.15)';
    } else if (type === 'warning') {
      toast.style.borderLeftColor = '#F59E0B';
      toast.style.background = 'rgba(245, 158, 11, 0.15)';
    } else if (type === 'error') {
      toast.style.borderLeftColor = '#EF4444';
      toast.style.background = 'rgba(239, 68, 68, 0.15)';
    } else {
      toast.style.borderLeftColor = 'var(--primary-gold)';
      toast.style.background = 'rgba(15, 25, 45, 0.95)';
    }

    toast.classList.add('show');
    clearTimeout(toastHideTimeout);
    toastHideTimeout = setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => { toast.style.display = 'none'; }, 300);
    }, 4000);
  }
  // Only take over window.showToast if a page hasn't already defined its own
  // (pages are migrated to call this shared one over time; see showToast
  // call sites across js/pages/*.js).
  if (typeof window.showToast !== 'function') {
    window.showToast = showToast;
  }

  async function populateRatingStatElements() {
    const els = document.querySelectorAll('[data-rating-stat]');
    if (!els.length) return;
    const stats = await getRatingStats();
    if (!stats) return;

    const hasReviews = Number(stats.total_reviews) > 0;
    els.forEach(el => {
      const key = el.getAttribute('data-rating-stat');
      const emptyText = el.getAttribute('data-rating-empty');
      if (!hasReviews && emptyText) {
        el.textContent = emptyText;
        return;
      }
      if (key === 'average') el.textContent = hasReviews ? `${stats.average_rating}/5` : 'New';
      else if (key === 'count') el.textContent = stats.total_reviews.toLocaleString();
      else if (key === 'satisfaction') el.textContent = hasReviews ? `${stats.satisfaction_percent}%` : 'New';
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', populateRatingStatElements);
  } else {
    populateRatingStatElements();
  }

  async function populateSubjectStatElements() {
    const els = document.querySelectorAll('[data-subject-stat]');
    if (!els.length) return;
    const bySlug = await getSubjectStats();
    if (!bySlug) return;
    els.forEach(el => {
      const slug = el.getAttribute('data-subject-stat');
      const count = bySlug[slug];
      if (count !== undefined) el.textContent = `${count.toLocaleString()} Questions`;
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', populateSubjectStatElements);
  } else {
    populateSubjectStatElements();
  }

  // ========================================
  // MOBILE MENU
  // ========================================
  function initMobileMenu() {
    const mobileToggle = document.getElementById('mobileToggle');
    const mobileMenu = document.getElementById('mobileMenu');
    const mobileOverlay = document.getElementById('mobileOverlay');
    const mobileClose = document.getElementById('mobileMenuClose');
    const dropdownToggles = document.querySelectorAll('.mobile-dropdown-toggle');

    function openMobileMenu() {
      if (mobileMenu) {
        mobileMenu.classList.add('open');
        mobileMenu.setAttribute('aria-hidden', 'false');
      }
      if (mobileOverlay) {
        mobileOverlay.classList.add('active');
      }
      if (mobileToggle) {
        mobileToggle.classList.add('active');
        mobileToggle.setAttribute('aria-expanded', 'true');
      }
      document.body.style.overflow = 'hidden';
      
      // Close sidebar if open
      const sidebar = document.getElementById('sidebar');
      if (sidebar && sidebar.classList.contains('open')) {
        sidebar.classList.remove('open');
        const sidebarOverlay = document.getElementById('sidebarOverlay');
        if (sidebarOverlay) sidebarOverlay.classList.remove('active');
      }
    }

    function closeMobileMenu() {
      if (mobileMenu) {
        mobileMenu.classList.remove('open');
        mobileMenu.setAttribute('aria-hidden', 'true');
      }
      if (mobileOverlay) {
        mobileOverlay.classList.remove('active');
      }
      if (mobileToggle) {
        mobileToggle.classList.remove('active');
        mobileToggle.setAttribute('aria-expanded', 'false');
      }
      document.body.style.overflow = '';
    }

    if (mobileToggle) {
      mobileToggle.addEventListener('click', function(e) {
        e.stopPropagation();
        if (mobileMenu && mobileMenu.classList.contains('open')) {
          closeMobileMenu();
        } else {
          openMobileMenu();
        }
      });
    }

    if (mobileClose) {
      mobileClose.addEventListener('click', closeMobileMenu);
    }

    if (mobileOverlay) {
      mobileOverlay.addEventListener('click', closeMobileMenu);
    }

    // Mobile dropdown toggles
    dropdownToggles.forEach(toggle => {
      toggle.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        const targetId = this.getAttribute('data-target');
        const submenu = document.getElementById(targetId);
        if (submenu) {
          submenu.classList.toggle('open');
          this.classList.toggle('open');
        }
      });
    });

    // Close mobile menu on link click
    const mobileLinks = document.querySelectorAll('.mobile-nav-link:not(.mobile-dropdown-toggle)');
    mobileLinks.forEach(link => {
      link.addEventListener('click', function() {
        setTimeout(closeMobileMenu, 150);
      });
    });

    // Escape key
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        closeMobileMenu();
      }
    });

    // Close on resize to desktop
    window.addEventListener('resize', function() {
      if (window.innerWidth > 1024) {
        closeMobileMenu();
      }
    });

    // Mobile logout
    const mobileLogoutBtn = document.getElementById('mobileLogoutBtn');
    if (mobileLogoutBtn) {
      mobileLogoutBtn.addEventListener('click', function(e) {
        e.preventDefault();
        if (typeof window.logoutAndRedirect === 'function') {
          window.logoutAndRedirect('/');
        } else if (typeof window.signOut === 'function') {
          window.signOut();
        } else {
          window.location.href = '/auth/logout.html';
        }
      });
    }
  }

  // ========================================
  // BOTTOM NAVIGATION (mobile, signed-in users)
  // Visibility itself is driven from initAuthState() (below), the same
  // place that decides whether the mobile slide-in menu shows its
  // logged-in section -- this function only wires up the tab bar's own
  // interactions: the "More" bottom sheet, closing it, logout, and
  // highlighting whichever tab matches the current page.
  // ========================================
  function initBottomNav() {
    const moreBtn = document.getElementById('bottomNavMoreBtn');
    const sheet = document.getElementById('bottomSheet');
    const sheetOverlay = document.getElementById('bottomSheetOverlay');
    const sheetClose = document.getElementById('bottomSheetClose');
    const logoutBtn = document.getElementById('bottomNavLogoutBtn');

    function openSheet() {
      if (sheet) {
        sheet.removeAttribute('hidden');
        // Force layout before adding the class so the slide-up transition runs.
        requestAnimationFrame(() => sheet.classList.add('open'));
      }
      if (sheetOverlay) {
        sheetOverlay.removeAttribute('hidden');
        requestAnimationFrame(() => sheetOverlay.classList.add('active'));
      }
      if (moreBtn) moreBtn.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';

      // Only one overlay panel should be open at a time.
      const mobileMenu = document.getElementById('mobileMenu');
      const mobileOverlay = document.getElementById('mobileOverlay');
      if (mobileMenu && mobileMenu.classList.contains('open')) {
        mobileMenu.classList.remove('open');
        mobileMenu.setAttribute('aria-hidden', 'true');
        if (mobileOverlay) mobileOverlay.classList.remove('active');
      }
    }

    function closeSheet() {
      if (sheet) sheet.classList.remove('open');
      if (sheetOverlay) sheetOverlay.classList.remove('active');
      if (moreBtn) moreBtn.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
      setTimeout(() => {
        if (sheet && !sheet.classList.contains('open')) sheet.setAttribute('hidden', '');
        if (sheetOverlay && !sheetOverlay.classList.contains('active')) sheetOverlay.setAttribute('hidden', '');
      }, 300);
    }

    if (moreBtn) {
      moreBtn.addEventListener('click', function() {
        const isOpen = sheet && sheet.classList.contains('open');
        if (isOpen) closeSheet(); else openSheet();
      });
    }
    if (sheetClose) sheetClose.addEventListener('click', closeSheet);
    if (sheetOverlay) sheetOverlay.addEventListener('click', closeSheet);

    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && sheet && sheet.classList.contains('open')) {
        closeSheet();
      }
    });

    // Close the sheet after tapping any link inside it
    document.querySelectorAll('.bottom-sheet-item').forEach(link => {
      link.addEventListener('click', function() {
        setTimeout(closeSheet, 150);
      });
    });

    if (logoutBtn) {
      logoutBtn.addEventListener('click', async function(e) {
        e.preventDefault();
        try {
          if (typeof window.logoutAndRedirect === 'function') {
            await window.logoutAndRedirect('/');
          } else if (typeof window.signOut === 'function') {
            await window.signOut();
            window.location.href = '/';
          } else {
            window.location.href = '/auth/logout.html';
          }
        } catch (err) {
          console.error('Logout failed:', err);
        }
      });
    }

    // Highlight whichever tab matches the current page. Sub-pages under
    // /dashboard/ that don't have their own tab (Results, Progress, Saved,
    // Referrals, Practice History) fall back to highlighting "Dashboard"
    // rather than leaving every tab unhighlighted.
    const path = window.location.pathname;
    let activeKey = null;
    if (path.indexOf('/dashboard/profile.html') === 0) activeKey = 'profile';
    else if (path.indexOf('/dashboard/rewards.html') === 0) activeKey = 'rewards';
    else if (path.indexOf('/practice/mock.html') === 0) activeKey = 'mock';
    else if (path.indexOf('/practice/') === 0) activeKey = 'practice';
    else if (path.indexOf('/dashboard/') === 0) activeKey = 'dashboard';
    if (activeKey) {
      document.querySelectorAll('.bottom-nav-link[data-bottom-page]').forEach(link => {
        link.classList.toggle('active', link.getAttribute('data-bottom-page') === activeKey);
      });
    }
  }

  // ========================================
  // NAVBAR (desktop)
  // ========================================
  function initNavbar() {
    const navbar = document.getElementById('navbar');
    const searchToggle = document.g