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
    const searchToggle = document.getElementById('searchToggle');
    const navSearch = document.getElementById('navSearch');
    const searchClose = document.getElementById('searchClose');
    const themeToggle = document.getElementById('themeToggle');
    const dropdownToggles = document.querySelectorAll('.dropdown-toggle:not(.mobile-dropdown-toggle)');
    const userBtn = document.getElementById('userBtn');
    const userMenu = document.getElementById('userMenu');
    const guestActions = document.getElementById('guestActions');
    const navLogoutBtn = document.getElementById('navLogoutBtn');
    const userAvatar = document.getElementById('userAvatar');
    const userAvatarImage = document.getElementById('userAvatarImage');
    const userAvatarInitial = document.getElementById('userAvatarInitial');
    const userName = document.getElementById('userName');
    const globalSearch = document.getElementById('globalSearch');
    const searchResults = document.getElementById('searchResults');

    let isSearchOpen = false;

    // Nav dropdowns (Practice, etc). On tablet/mobile this is the only way to
    // open the menu. On desktop the menu already opens on :hover, but a
    // click/keyboard-activation (Enter/Space on the button) now also toggles
    // it — this is required for keyboard users, who can't "hover" — and
    // keeps aria-expanded (and therefore the .icon-rotate chevron) in sync
    // with the menu's real visibility in every input mode.
    dropdownToggles.forEach(toggle => {
      toggle.addEventListener('click', function(e) {
        e.preventDefault();
        const dropdown = this.closest('.dropdown');
        if (!dropdown) return;
        const isOpen = dropdown.classList.toggle('active');
        this.setAttribute('aria-expanded', String(isOpen));
        dropdownToggles.forEach(otherToggle => {
          const otherDropdown = otherToggle.closest('.dropdown');
          if (otherDropdown && otherDropdown !== dropdown) {
            otherDropdown.classList.remove('active');
            otherToggle.setAttribute('aria-expanded', 'false');
          }
        });
      });
    });

    // Fit dropdown menus to the viewport on any screen size: if opening the
    // menu (via hover on desktop, or .active on tablet/click) would push it
    // past the right edge of the screen, flip it to right-aligned instead.
    function fitDropdownToViewport(menu) {
      if (!menu) return;
      menu.classList.remove('dropdown-menu-flip');
      const rect = menu.getBoundingClientRect();
      if (rect.right > window.innerWidth) {
        menu.classList.add('dropdown-menu-flip');
      }
    }

    document.querySelectorAll('.dropdown').forEach(dropdown => {
      const menu = dropdown.querySelector('.dropdown-menu');
      if (!menu) return;
      dropdown.addEventListener('mouseenter', () => fitDropdownToViewport(menu));
      dropdown.addEventListener('click', () => fitDropdownToViewport(menu));
    });
    window.addEventListener('resize', debounce(() => {
      document.querySelectorAll('.dropdown-menu').forEach(menu => fitDropdownToViewport(menu));
    }, 150));

    // User menu
    if (userBtn) {
      userBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        if (userMenu) {
          userMenu.classList.toggle('active');
          this.setAttribute('aria-expanded', userMenu.classList.contains('active'));
        }
      });
    }

    document.addEventListener('click', function(e) {
      if (!e.target.closest('.user-menu') && userMenu) {
        userMenu.classList.remove('active');
      }
      if (!e.target.closest('.dropdown')) {
        document.querySelectorAll('.dropdown.active').forEach(d => {
          d.classList.remove('active');
          const t = d.querySelector('.dropdown-toggle');
          if (t) t.setAttribute('aria-expanded', 'false');
        });
      }
    });

    // Escape closes an open dropdown and returns focus to its toggle.
    document.addEventListener('keydown', function(e) {
      if (e.key !== 'Escape') return;
      const openDropdown = document.querySelector('.dropdown.active');
      if (!openDropdown) return;
      const t = openDropdown.querySelector('.dropdown-toggle');
      openDropdown.classList.remove('active');
      if (t) {
        t.setAttribute('aria-expanded', 'false');
        t.focus();
      }
    });

    // Search
    if (searchToggle) {
      searchToggle.addEventListener('click', function() {
        isSearchOpen = !isSearchOpen;
        if (navSearch) navSearch.classList.toggle('active', isSearchOpen);
        this.setAttribute('aria-expanded', String(isSearchOpen));
        if (isSearchOpen && globalSearch) {
          setTimeout(() => globalSearch.focus(), 100);
        }
      });
    }

    if (searchClose) {
      searchClose.addEventListener('click', function() {
        isSearchOpen = false;
        if (navSearch) navSearch.classList.remove('active');
        if (searchToggle) searchToggle.setAttribute('aria-expanded', 'false');
        if (globalSearch) globalSearch.value = '';
        if (searchResults) {
          searchResults.classList.remove('active');
          searchResults.innerHTML = '';
        }
      });
    }

    // Search functionality (users, subjects, syllabus, materials, novels,
    // pages) lives in js/search.js — loaded on demand right below, once
    // the navbar markup (and therefore #globalSearch/#searchResults) is
    // guaranteed to be in the DOM. Keeping it in its own file means the
    // ~1MB syllabus dataset it can lazy-load never has to be parsed by
    // pages that never open the search box.
    function ensureSearchEngine() {
      if (window.AceVarsitySearch) {
        window.AceVarsitySearch.init();
        return;
      }
      if (document.querySelector('script[data-acevarsity-search]')) return;
      const s = document.createElement('script');
      s.src = '/js/search.js';
      s.setAttribute('data-acevarsity-search', '1');
      s.onload = function() {
        if (window.AceVarsitySearch) window.AceVarsitySearch.init();
      };
      document.body.appendChild(s);
    }
    if (searchToggle || globalSearch) ensureSearchEngine();

    // Scroll effect
    let navbarScrolled = false;
    window.addEventListener('scroll', rafThrottle(function() {
      if (navbar) {
        const shouldBeScrolled = window.scrollY > 50;
        if (shouldBeScrolled !== navbarScrolled) {
          navbarScrolled = shouldBeScrolled;
          navbar.classList.toggle('scrolled', shouldBeScrolled);
        }
      }
    }), { passive: true });

    // Theme toggle
    function setTheme(isDark) {
      document.documentElement.setAttribute('data-theme', isDark ? 'dark' : '');
      const themeIcon = themeToggle?.querySelector('.theme-icon');
      const themeText = themeToggle?.querySelector('.theme-text');
      if (themeIcon) {
        themeIcon.className = `fas ${isDark ? 'fa-sun' : 'fa-moon'} theme-icon`;
      }
      if (themeText) {
        themeText.textContent = isDark ? 'Light' : 'Dark';
      }
      if (themeToggle) {
        themeToggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      }
      localStorage.setItem('acevarsityDarkMode', isDark ? 'enabled' : 'disabled');
    }

    if (themeToggle) {
      themeToggle.addEventListener('click', function() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        setTheme(!isDark);
      });
    }

    const savedTheme = localStorage.getItem('acevarsityDarkMode');
    setTheme(savedTheme === 'enabled');

    // Active link highlighting
    const navLinks = document.querySelectorAll('.nav-link[data-page], .mobile-nav-link[data-page]');
    navLinks.forEach(link => {
      link.addEventListener('click', function() {
        navLinks.forEach(l => l.classList.remove('active'));
        this.classList.add('active');
      });
    });

    // Escape key
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        document.querySelectorAll('.dropdown.active').forEach(d => d.classList.remove('active'));
        if (userMenu) userMenu.classList.remove('active');
        if (isSearchOpen && searchToggle) {
          searchToggle.click();
        }
      }
    });

    // Auth state
    //
    // On pages that fetch navbar.html dynamically, this can run before
    // /js/auth.js has finished loading (both are kicked off around the same
    // time, and network timing decides which wins). Instead of silently
    // giving up when window.getCurrentUser isn't defined yet — which used to
    // leave Login/Sign Up visible even for a signed-in user — we wait for it
    // to become available, up to a few seconds, before deciding anything.
    function waitForAuthHelpers(maxWaitMs, intervalMs) {
      return new Promise(function (resolve) {
        const start = Date.now();
        (function poll() {
          if (typeof window.getCurrentUser === 'function') {
            resolve(true);
          } else if (Date.now() - start >= maxWaitMs) {
            resolve(false);
          } else {
            setTimeout(poll, intervalMs);
          }
        })();
      });
    }

    // Same polling pattern as waitForAuthHelpers, generalized for any
    // window global loaded asynchronously (currently: window.Entitlements,
    // injected by loadSubscriptionAssets() at the top of this file).
    function waitForGlobal(name, maxWaitMs, intervalMs) {
      return new Promise(function (resolve) {
        const start = Date.now();
        (function poll() {
          if (window[name]) {
            resolve(true);
          } else if (Date.now() - start >= maxWaitMs) {
            resolve(false);
          } else {
            setTimeout(poll, intervalMs);
          }
        })();
      });
    }

    const logoLink = document.getElementById('navLogoLink');
    const homeLink = document.getElementById('navHomeLink');
    const mobileHomeLink = document.getElementById('mobileHomeLink');

    // Every plain "Home" link on the page -- breadcrumbs ("Home / Subjects / ..."),
    // footer links, CTAs, anywhere someone points back at "/" -- should also go
    // to the dashboard once we know the user is signed in, not just the navbar's
    // own logo/Home links (those are handled separately above via their ids,
    // but this catches everything else across the whole site).
    function redirectAllHomeLinks(toDashboard) {
      document.querySelectorAll('a[href="/"]').forEach(link => {
        link.setAttribute('href', toDashboard ? '/dashboard/' : '/');
      });
    }
    const mobileGuest = document.getElementById('mobileGuestActions');
    const mobileUser = document.getElementById('mobileUserActions');
    const mobileAppLinks = document.getElementById('mobileAppLinks');
    const bottomNav = document.getElementById('bottomNav');

    async function initAuthState() {
      const helpersReady = await waitForAuthHelpers(5000, 50);
      if (!helpersReady) {
        // Couldn't confirm auth state — fall back to the safe, already-visible
        // guest markup rather than leaving the navbar stuck mid-transition.
        if (navbar) navbar.classList.remove('auth-pending');
        return;
      }
      try {
        const result = await window.getCurrentUser();
        if (result && result.user) {
          if (navbar) navbar.classList.add('authenticated');
          if (guestActions) guestActions.setAttribute('hidden', '');
          if (userMenu) userMenu.removeAttribute('hidden');
          if (logoLink) logoLink.setAttribute('hidden', '');
          if (logoLink) logoLink.setAttribute('href', '/dashboard/');
          if (homeLink) homeLink.setAttribute('href', '/dashboard/');
          if (mobileHomeLink) mobileHomeLink.setAttribute('href', '/dashboard/');
          document.querySelectorAll('a.breadcrumb-home-link').forEach(a => a.setAttribute('href', '/dashboard/'));
          redirectAllHomeLinks(true);

          // Mobile auth
          if (mobileGuest) mobileGuest.setAttribute('hidden', '');
          if (mobileUser) mobileUser.removeAttribute('hidden');
          if (mobileAppLinks) mobileAppLinks.removeAttribute('hidden');

          // Bottom tab bar: only ever shown to signed-in users.
          if (bottomNav) bottomNav.removeAttribute('hidden');
          document.body.classList.add('has-bottom-nav');

          let displayName = result.user.email || 'Account';
          let avatarUrl = '';
          if (typeof window.getUserProfile === 'function') {
            const profileResult = await window.getUserProfile(result.user.id);
            if (profileResult && profileResult.profile && profileResult.profile.full_name) {
              displayName = profileResult.profile.full_name;
            }
            if (profileResult && profileResult.profile && profileResult.profile.avatar_url) {
              avatarUrl = profileResult.profile.avatar_url;
            }
            // Plan badge (Basic/Pro/Premium) next to the account name.
            // entitlements.js is injected asynchronously by this same file
            // (see loadSubscriptionAssets above) — give it a moment to
            // finish loading, same pattern as waitForAuthHelpers, before
            // deciding the badge has nothing to show.
            const planBadge = document.getElementById('userPlanBadge');
            if (planBadge && profileResult && profileResult.profile) {
              if (!window.Entitlements) {
                await waitForGlobal('Entitlements', 2000, 50);
              }
              if (window.Entitlements) {
                const plan = window.Entitlements.getUserPlan(profileResult.profile);
                const PLAN_BADGE_CLASS = { basic: 'badge-gray', pro: 'badge-blue', premium: 'badge-gold' };
                planBadge.classList.remove('badge-gray', 'badge-blue', 'badge-gold');
                planBadge.classList.add(PLAN_BADGE_CLASS[plan] || 'badge-gray');
                planBadge.textContent = window.Entitlements.getPlanLabel(plan);
                planBadge.hidden = false;
              }
            }
          }
          if (userName) userName.textContent = displayName.split(' ')[0];
          if (userAvatar) {
            userAvatar.style.background = avatarGradient(result.user.id || displayName);
            if (userAvatarInitial) userAvatarInitial.textContent = displayName.trim().charAt(0).toUpperCase() || 'A';
            if (userAvatarImage) {
              if (avatarUrl) {
                userAvatarImage.src = avatarUrl;
                userAvatarImage.hidden = false;
                if (userAvatarInitial) userAvatarInitial.style.display = 'none';
              } else {
                userAvatarImage.hidden = true;
                if (userAvatarInitial) userAvatarInitial.style.display = '';
              }
            }
          }
        } else {
          if (navbar) navbar.classList.remove('authenticated');
          if (guestActions) guestActions.removeAttribute('hidden');
          if (userMenu) userMenu.setAttribute('hidden', '');
          if (logoLink) logoLink.setAttribute('href', '/');
          if (logoLink) logoLink.removeAttribute('hidden');
          if (homeLink) homeLink.setAttribute('href', '/');
          if (mobileHomeLink) mobileHomeLink.setAttribute('href', '/');
          document.querySelectorAll('a.breadcrumb-home-link').forEach(a => a.setAttribute('href', '/'));
          redirectAllHomeLinks(false);
          if (mobileGuest) mobileGuest.removeAttribute('hidden');
          if (mobileUser) mobileUser.setAttribute('hidden', '');
          if (mobileAppLinks) mobileAppLinks.setAttribute('hidden', '');

          // Logged-out visitors never see the bottom tab bar.
          if (bottomNav) bottomNav.setAttribute('hidden', '');
          document.body.classList.remove('has-bottom-nav');
        }
      } catch (err) {
        console.error('Nav auth state check failed:', err);
      } finally {
        if (navbar) navbar.classList.remove('auth-pending');
      }
    }
    initAuthState();

    // Logout
    if (navLogoutBtn) {
      navLogoutBtn.addEventListener('click', async function(e) {
        e.preventDefault();
        try {
          if (typeof window.logoutAndRedirect === 'function') {
            await window.logoutAndRedirect('/');
          } else if (typeof window.signOut === 'function') {
            await window.signOut();
            window.location.href = '/';
          }
        } catch (err) {
          console.error('Logout failed:', err);
        }
      });
    }
  }

  // Debounce helper
  function debounce(func, wait) {
    let timeout;
    return function(...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), wait);
    };
  }

  // rAF-throttle helper — collapses high-frequency events (scroll) down to
  // at most once per animation frame, avoiding redundant work/jank.
  function rafThrottle(func) {
    let scheduled = false;
    return function(...args) {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        func.apply(this, args);
      });
    };
  }

  // initBackToTop, initNewsletter, and the copyright-year
  // fill all depend on markup that lives inside footer.html.
  // They're initialized from footer.js instead, right after
  // the footer markup lands in the DOM (see components/footer.js).

  // ========================================
  // NAVBAR INIT (exposed on window so pages that
  // inject navbar.html dynamically via fetch() can
  // (re)run this the moment the markup lands in the
  // DOM, instead of racing DOMContentLoaded).
  // ========================================
  function initNavbarComponents() {
    initMobileMenu();
    initNavbar();
    initBottomNav();
  }
  window.initAceJAMBNavbar = initNavbarComponents;

  // ========================================
  // SCROLL-REVEAL ENGINE
  // Any element with a .reveal / .reveal-up / .reveal-scale / .reveal-left /
  // .reveal-right class (see css/animations.css) is observed and gets
  // .is-visible added once it enters the viewport, triggering its CSS
  // transition. Elements inside a .reveal-stagger container get an
  // incrementing --stagger-index custom property for a staggered entrance.
  // Uses IntersectionObserver (not a scroll listener) and unobserves each
  // element after it reveals once.
  // ========================================
  function initScrollReveal() {
    const revealSelectors = '.reveal, .reveal-up, .reveal-scale, .reveal-left, .reveal-right';
    const elements = document.querySelectorAll(revealSelectors);
    if (!elements.length) return;

    // Respect reduced-motion: reveal everything immediately, no animation.
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !('IntersectionObserver' in window)) {
      elements.forEach(el => el.classList.add('is-visible'));
      return;
    }

    // Assign stagger indices within each .reveal-stagger container
    document.querySelectorAll('.reveal-stagger').forEach(container => {
      Array.from(container.children).forEach((child, i) => {
        child.style.setProperty('--stagger-index', Math.min(i, 8)); // cap so long lists don't feel slow
      });
    });

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

    elements.forEach(el => observer.observe(el));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initScrollReveal);
  } else {
    initScrollReveal();
  }

})();