// ======================================== */
// SITE-WIDE SEARCH — Ace Varsity JAMB
// Loaded on demand by components.js the first time the navbar search
// box is present. Powers #globalSearch / #searchResults in
// components/navbar.html.
//
// Sources combined per query:
//  - Users / public profiles  -> Supabase RPC search_site() (safe columns only)
//  - Materials / handouts     -> Supabase RPC search_site() (FTS + trigram indexed)
//  - Novels                   -> Supabase RPC search_site() (FTS + trigram indexed)
//  - Subjects                 -> js/data/subjects-data.js (lazy-loaded, tiny)
//  - Syllabus topics          -> js/data/syllabus-data.js (lazy-loaded, ~1MB,
//                                 only fetched once the search box is opened —
//                                 never on initial page load)
//  - Quick links / site pages -> static list below (always instant)
// ======================================== */
(function () {
  'use strict';

  const RECENT_KEY = 'acevarsityRecentSearches';
  const MAX_RECENT = 6;

  // ---------------------------------------------------------------
  // STATIC INDICES — instant, no network, no lazy-load required
  // ---------------------------------------------------------------
  const QUICK_LINKS = [
    { title: 'Easy Practice', subtitle: 'Practice', href: '/practice/configure.html?difficulty=easy', icon: 'fa-seedling' },
    { title: 'Moderate Practice', subtitle: 'Practice', href: '/practice/configure.html?difficulty=moderate', icon: 'fa-chart-line' },
    { title: 'Advanced Practice', subtitle: 'Practice', href: '/practice/configure.html?difficulty=advanced', icon: 'fa-rocket' },
    { title: 'Practice Instructions', subtitle: 'Practice', href: '/practice/instructions.html', icon: 'fa-circle-info' },
    { title: 'What Do You Want to Study?', subtitle: 'Browse', href: '/what-to-study/', icon: 'fa-compass' },
    { title: 'All Subjects', subtitle: 'Browse', href: '/subjects/', icon: 'fa-book' },
    { title: 'JAMB Syllabus', subtitle: 'Browse', href: '/syllabus/', icon: 'fa-list-check' },
    { title: 'Study Materials', subtitle: 'Browse', href: '/materials/', icon: 'fa-file-alt' },
    { title: 'Novels', subtitle: 'Browse', href: '/materials/novels.html', icon: 'fa-book-open' },
    { title: 'Recommended Materials', subtitle: 'Browse', href: '/materials/recommended.html', icon: 'fa-list-ul' },
    { title: 'Leaderboard', subtitle: 'Community', href: '/leaderboard/', icon: 'fa-trophy' },
    { title: 'WhatsApp Community', subtitle: 'Community', href: '/whatsapp/', icon: 'fa-whatsapp', iconPrefix: 'fab' },
    { title: 'My Dashboard', subtitle: 'My Account', href: '/dashboard/', icon: 'fa-gauge' }
  ];

  const STATIC_PAGES = [
    { title: 'About Us', href: '/about.html', icon: 'fa-circle-info' },
    { title: 'FAQ', href: '/faq.html', icon: 'fa-circle-question' },
    { title: 'Contact Us', href: '/contact.html', icon: 'fa-envelope' },
    { title: 'Pricing', href: '/pricing.html', icon: 'fa-tag' },
    { title: 'Our Team', href: '/team/', icon: 'fa-people-group' },
    { title: 'Partners', href: '/partners/', icon: 'fa-handshake' },
    { title: 'Blog', href: '/blog/', icon: 'fa-newspaper' },
    { title: 'Privacy Policy', href: '/privacy.html', icon: 'fa-shield-halved' },
    { title: 'Terms of Service', href: '/terms.html', icon: 'fa-file-contract' },
    { title: 'Disclaimer', href: '/disclaimer.html', icon: 'fa-triangle-exclamation' },
    { title: 'Copyright Policy', href: '/copyright.html', icon: 'fa-copyright' },
    { title: 'Accessibility', href: '/accessibility.html', icon: 'fa-universal-access' }
  ];

  const CATEGORY_META = {
    users: { label: 'Users', icon: 'fa-user' },
    subjects: { label: 'Subjects', icon: 'fa-book' },
    syllabus: { label: 'Syllabus', icon: 'fa-list-check' },
    materials: { label: 'Materials', icon: 'fa-file-alt' },
    novels: { label: 'Novels', icon: 'fa-book-open' },
    quicklinks: { label: 'Quick Links', icon: 'fa-bolt' },
    pages: { label: 'Pages', icon: 'fa-compass' }
  };
  const CATEGORY_ORDER = ['users', 'subjects', 'syllabus', 'materials', 'novels', 'quicklinks', 'pages'];

  const MATERIAL_CATEGORY_LABELS = {
    notes: 'Study Notes', summaries: 'Summaries', revision: 'Revision Guides',
    tips: 'Exam Tips', resources: 'Resources'
  };

  // ---------------------------------------------------------------
  // HELPERS
  // ---------------------------------------------------------------
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function debounce(fn, wait) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  // Lazy-load a script exactly once and resolve when it's ready. If the
  // relevant global is already present (either loaded by this helper
  // earlier, or already declared statically by the current page, e.g.
  // /syllabus/*.html already includes syllabus-data.js), resolves
  // immediately with no network request.
  const scriptPromises = {};
  function loadScriptOnce(src) {
    if (scriptPromises[src]) return scriptPromises[src];
    scriptPromises[src] = new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', reject, { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = reject;
      document.body.appendChild(s);
    });
    return scriptPromises[src];
  }

  function ensureSubjectsData() {
    if (window.SUBJECTS_DATA) return Promise.resolve(window.SUBJECTS_DATA);
    return loadScriptOnce('/js/data/subjects-data.js').then(() => window.SUBJECTS_DATA || []);
  }

  function ensureSyllabusData() {
    if (window.SYLLABUS_DATA) return Promise.resolve(window.SYLLABUS_DATA);
    return loadScriptOnce('/js/data/syllabus-data.js').then(() => window.SYLLABUS_DATA || {});
  }

  // ---------------------------------------------------------------
  // SYLLABUS INDEX (built once per page view, first time it's needed)
  // ---------------------------------------------------------------
  let syllabusIndexCache = null;

  function flattenContentText(items) {
    if (!items || !items.length) return [];
    let out = [];
    items.forEach(item => {
      if (item.text) out.push(item.text);
      if (item.children && item.children.length) out = out.concat(flattenContentText(item.children));
    });
    return out;
  }

  function buildSyllabusIndex(syllabusData, subjectsData) {
    if (syllabusIndexCache) return syllabusIndexCache;
    const subjectMeta = {};
    (subjectsData || []).forEach(s => { subjectMeta[s.slug] = s; });

    const index = [];
    Object.keys(syllabusData || {}).forEach(slug => {
      const subj = syllabusData[slug];
      if (!subj) return;
      const meta = subjectMeta[slug] || {};
      const subjectName = subj.name || meta.name || slug;
      const subjectIcon = subj.icon || meta.icon || 'fa-list-check';
      const subjectColor = subj.color || meta.color;

      if (subj.format === 'official' && Array.isArray(subj.sections)) {
        subj.sections.forEach(section => {
          (section.topics || []).forEach(topic => {
            const text = [topic.title]
              .concat(flattenContentText(topic.contents))
              .concat(topic.objectives || [])
              .join(' ')
              .toLowerCase();
            index.push({
              subjectSlug: slug, subjectName, subjectIcon, subjectColor,
              title: topic.title, searchText: text,
              anchor: `topic-${section.code}-${topic.number}`
            });
          });
        });
      } else if (Array.isArray(subj.topics)) {
        subj.topics.forEach((topic, i) => {
          const text = [topic.title].concat(topic.subtopics || []).join(' ').toLowerCase();
          index.push({
            subjectSlug: slug, subjectName, subjectIcon, subjectColor,
            title: topic.title, searchText: text,
            anchor: `topic-legacy-${i}`
          });
        });
      }
    });

    syllabusIndexCache = index;
    return index;
  }

  function searchSyllabusIndex(query, limit) {
    if (!syllabusIndexCache) return [];
    const q = query.toLowerCase();
    const matches = syllabusIndexCache.filter(e => e.searchText.includes(q));
    matches.sort((a, b) => {
      const aStarts = a.title.toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = b.title.toLowerCase().startsWith(q) ? 0 : 1;
      return aStarts - bStarts;
    });
    return matches.slice(0, limit).map(e => ({
      title: e.title,
      subtitle: e.subjectName,
      href: `/syllabus/${e.subjectSlug}.html#${e.anchor}`,
      icon: e.subjectIcon,
      color: e.subjectColor
    }));
  }

  function searchSubjects(subjectsData, query, limit) {
    const q = query.toLowerCase();
    const matches = (subjectsData || []).filter(s =>
      (s.name || '').toLowerCase().includes(q) ||
      (s.description || '').toLowerCase().includes(q) ||
      (s.category || '').toLowerCase().includes(q)
    );
    matches.sort((a, b) => {
      const aStarts = (a.name || '').toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = (b.name || '').toLowerCase().startsWith(q) ? 0 : 1;
      return aStarts - bStarts;
    });
    return matches.slice(0, limit).map(s => ({
      title: s.name,
      subtitle: 'JAMB Subject',
      href: `/subjects/${s.slug}.html`,
      icon: s.icon || 'fa-book',
      color: s.color
    }));
  }

  function matchStaticList(list, query, limit) {
    const q = query.toLowerCase();
    const matches = list.filter(item =>
      item.title.toLowerCase().includes(q) ||
      (item.subtitle && item.subtitle.toLowerCase().includes(q))
    );
    matches.sort((a, b) => {
      const aStarts = a.title.toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = b.title.toLowerCase().startsWith(q) ? 0 : 1;
      return aStarts - bStarts;
    });
    return matches.slice(0, limit);
  }

  // ---------------------------------------------------------------
  // REMOTE SEARCH (Supabase RPC — users, materials, novels)
  // ---------------------------------------------------------------
  function searchRemote(query, limit) {
    if (!window.sb) return Promise.resolve({ users: [], materials: [], novels: [] });
    return window.sb.rpc('search_site', { p_query: query, p_limit: limit })
      .then(({ data, error }) => {
        if (error) { console.error('search_site failed:', error); return { users: [], materials: [], novels: [] }; }
        return data || { users: [], materials: [], novels: [] };
      })
      .catch(err => { console.error('search_site failed:', err); return { users: [], materials: [], novels: [] }; });
  }

  function mapUser(row) {
    return {
      title: row.full_name || ('@' + row.username),
      subtitle: '@' + row.username + (row.is_premium ? ' · Premium' : ''),
      href: `/u/${encodeURIComponent(row.username)}`,
      icon: 'fa-user',
      avatar: row.avatar_url || null,
      initial: (row.full_name || row.username || '?').charAt(0).toUpperCase()
    };
  }

  function mapMaterial(row) {
    return {
      title: row.title,
      subtitle: row.subject_name || MATERIAL_CATEGORY_LABELS[row.category] || 'Study Material',
      href: `/materials/?item=${encodeURIComponent(row.client_key)}`,
      icon: row.icon || 'fa-file-alt',
      color: row.color
    };
  }

  function mapNovel(row) {
    return {
      title: row.title,
      subtitle: row.author ? `by ${row.author}` : 'Novel',
      href: `/materials/novels.html?item=${encodeURIComponent(row.client_key)}`,
      icon: 'fa-book-open',
      color: row.color
    };
  }

  // ---------------------------------------------------------------
  // RECENT SEARCHES (localStorage, per-device)
  // ---------------------------------------------------------------
  function getRecentSearches() {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); }
    catch (e) { return []; }
  }
  function saveRecentSearch(query) {
    if (!query || query.trim().length < 2) return;
    const q = query.trim();
    let recent = getRecentSearches().filter(r => r.toLowerCase() !== q.toLowerCase());
    recent.unshift(q);
    recent = recent.slice(0, MAX_RECENT);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent)); } catch (e) { /* storage unavailable — ignore */ }
  }
  function clearRecentSearches() {
    try { localStorage.removeItem(RECENT_KEY); } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------
  // MAIN ENGINE
  // ---------------------------------------------------------------
  function init() {
    const globalSearch = document.getElementById('globalSearch');
    const searchResults = document.getElementById('searchResults');
    if (!globalSearch || !searchResults) return;
    if (globalSearch.dataset.searchBound === '1') return; // idempotent — don't double-bind
    globalSearch.dataset.searchBound = '1';

    const clearInputBtn = document.getElementById('searchClearInput');
    const searchToggle = document.getElementById('searchToggle');
    const searchClose = document.getElementById('searchClose');
    const navSearch = document.getElementById('navSearch');

    let requestToken = 0;
    let lastQuery = '';
    let activeIndex = -1;
    let itemCounter = 0;

    function renderResultItem(item) {
      itemCounter++;
      const id = `search-opt-${itemCounter}`;
      const iconPrefix = item.iconPrefix || 'fas';
      let leadingHtml;
      if (item.avatar) {
        leadingHtml = `<span class="search-result-avatar"><img src="${escapeHtml(item.avatar)}" alt="" loading="lazy"></span>`;
      } else if (item.initial) {
        leadingHtml = `<span class="search-result-avatar search-result-avatar-fallback">${escapeHtml(item.initial)}</span>`;
      } else {
        const style = item.color ? ` style="background:${escapeHtml(item.color)}1f;color:${escapeHtml(item.color)};"` : '';
        leadingHtml = `<span class="search-result-icon"${style}><i class="${iconPrefix} ${item.icon || 'fa-circle'}"></i></span>`;
      }
      return `
        <a class="search-result-item" id="${id}" href="${escapeHtml(item.href)}" role="option">
          ${leadingHtml}
          <span class="search-result-text">
            <span class="search-result-title">${escapeHtml(item.title)}</span>
            ${item.subtitle ? `<span class="search-result-subtitle">${escapeHtml(item.subtitle)}</span>` : ''}
          </span>
          <i class="fas fa-chevron-right search-result-arrow" aria-hidden="true"></i>
        </a>`;
    }

    function renderCategory(catKey, items) {
      if (!items || !items.length) return '';
      const meta = CATEGORY_META[catKey];
      return `<div class="search-category" data-category="${catKey}">
        <div class="search-category-header"><i class="fas ${meta.icon}" aria-hidden="true"></i><span>${meta.label}</span></div>
        ${items.map(renderResultItem).join('')}
      </div>`;
    }

    function renderResults(categorized) {
      itemCounter = 0;
      activeIndex = -1;
      let html = '';
      let total = 0;
      CATEGORY_ORDER.forEach(cat => {
        const items = categorized[cat] || [];
        total += items.length;
        html += renderCategory(cat, items);
      });
      if (!total) {
        html = `<div class="search-empty">
          <i class="fas fa-magnifying-glass search-empty-icon" aria-hidden="true"></i>
          <p>No results for &ldquo;${escapeHtml(lastQuery)}&rdquo;.</p>
          <p class="search-empty-hint">Try a subject name, a syllabus topic, a username, or browse <a href="/subjects/">all subjects</a>.</p>
        </div>`;
      }
      searchResults.innerHTML = html;
      searchResults.classList.add('active');
      globalSearch.setAttribute('aria-expanded', 'true');
    }

    function renderLoading() {
      searchResults.innerHTML = `
        <div class="search-loading" aria-live="polite" aria-label="Searching">
          <div class="search-loading-row"><span class="skeleton search-loading-avatar"></span><span class="skeleton search-loading-line" style="width:65%;"></span></div>
          <div class="search-loading-row"><span class="skeleton search-loading-avatar"></span><span class="skeleton search-loading-line" style="width:45%;"></span></div>
          <div class="search-loading-row"><span class="skeleton search-loading-avatar"></span><span class="skeleton search-loading-line" style="width:75%;"></span></div>
        </div>`;
      searchResults.classList.add('active');
    }

    function renderIdle() {
      itemCounter = 0;
      activeIndex = -1;
      const recent = getRecentSearches();
      let html = '';
      if (recent.length) {
        html += `<div class="search-category" data-category="recent">
          <div class="search-category-header">
            <i class="fas fa-clock-rotate-left" aria-hidden="true"></i><span>Recent Searches</span>
            <button type="button" class="search-clear-recent" id="searchClearRecent">Clear</button>
          </div>
          <div class="search-recent-chips">
            ${recent.map(q => `<button type="button" class="search-recent-chip" data-recent-query="${escapeHtml(q)}"><i class="fas fa-clock-rotate-left" aria-hidden="true"></i>${escapeHtml(q)}</button>`).join('')}
          </div>
        </div>`;
      }
      html += `<div class="search-category" data-category="quicklinks">
        <div class="search-category-header"><i class="fas fa-bolt" aria-hidden="true"></i><span>Popular</span></div>
        ${QUICK_LINKS.slice(0, 6).map(renderResultItem).join('')}
      </div>`;
      searchResults.innerHTML = html;
      searchResults.classList.add('active');
      globalSearch.setAttribute('aria-expanded', 'true');
    }

    function closePanel() {
      searchResults.classList.remove('active');
      searchResults.innerHTML = '';
      globalSearch.setAttribute('aria-expanded', 'false');
      activeIndex = -1;
    }

    async function runSearch(query) {
      const token = ++requestToken;
      renderLoading();

      const [subjectsData, syllabusData, remote] = await Promise.all([
        ensureSubjectsData().catch(() => []),
        ensureSyllabusData().catch(() => ({})),
        searchRemote(query, 6)
      ]);
      if (token !== requestToken) return; // a newer keystroke has already superseded this request

      if (!syllabusIndexCache) buildSyllabusIndex(syllabusData, subjectsData);

      renderResults({
        users: (remote.users || []).map(mapUser),
        subjects: searchSubjects(subjectsData, query, 5),
        syllabus: searchSyllabusIndex(query, 5),
        materials: (remote.materials || []).map(mapMaterial),
        novels: (remote.novels || []).map(mapNovel),
        quicklinks: matchStaticList(QUICK_LINKS, query, 4),
        pages: matchStaticList(STATIC_PAGES, query, 4)
      });
    }

    function handleInput() {
      const query = globalSearch.value.trim();
      lastQuery = query;
      if (clearInputBtn) clearInputBtn.hidden = !query;

      if (!query) { renderIdle(); return; }
      if (query.length < 2) {
        searchResults.innerHTML = `<div class="search-hint">Keep typing to search&hellip;</div>`;
        searchResults.classList.add('active');
        return;
      }
      runSearch(query);
    }
    const debouncedInput = debounce(handleInput, 280);

    function prefetchStaticData() {
      ensureSubjectsData().catch(() => {});
      ensureSyllabusData().catch(() => {});
    }

    function setActiveItem(items, idx) {
      items.forEach(it => it.classList.remove('is-active'));
      if (idx < 0) { globalSearch.removeAttribute('aria-activedescendant'); return; }
      items[idx].classList.add('is-active');
      items[idx].scrollIntoView({ block: 'nearest' });
      globalSearch.setAttribute('aria-activedescendant', items[idx].id);
    }

    function onKeyDown(e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = Array.from(searchResults.querySelectorAll('.search-result-item'));
        if (!items.length) return;
        e.preventDefault();
        activeIndex = e.key === 'ArrowDown'
          ? (activeIndex + 1) % items.length
          : (activeIndex - 1 + items.length) % items.length;
        setActiveItem(items, activeIndex);
      } else if (e.key === 'Enter') {
        const items = Array.from(searchResults.querySelectorAll('.search-result-item'));
        if (!items.length) return;
        const target = activeIndex >= 0 ? items[activeIndex] : items[0];
        if (target) {
          e.preventDefault();
          saveRecentSearch(lastQuery);
          target.click();
        }
      }
    }

    // ---------------------------------------------------------------
    // EVENTS
    // ---------------------------------------------------------------
    globalSearch.addEventListener('input', debouncedInput);
    globalSearch.addEventListener('keydown', onKeyDown);
    globalSearch.addEventListener('focus', function () {
      prefetchStaticData();
      if (!globalSearch.value.trim()) renderIdle();
    });

    if (searchToggle) searchToggle.addEventListener('click', prefetchStaticData);

    if (clearInputBtn) {
      clearInputBtn.addEventListener('click', function () {
        globalSearch.value = '';
        lastQuery = '';
        clearInputBtn.hidden = true;
        renderIdle();
        globalSearch.focus();
      });
    }

    if (searchClose) {
      searchClose.addEventListener('click', function () {
        closePanel();
        if (clearInputBtn) clearInputBtn.hidden = true;
      });
    }

    // Click outside the open search panel closes it (via the existing
    // toggle button so its aria-expanded / open state stays in sync).
    document.addEventListener('mousedown', function (e) {
      if (!navSearch || !navSearch.classList.contains('active')) return;
      if (navSearch.contains(e.target) || (searchToggle && searchToggle.contains(e.target))) return;
      if (searchToggle) searchToggle.click();
    });

    // Delegated clicks inside the results panel: recent-search chips,
    // "Clear" recent searches, and saving a query the moment a real
    // result is picked (navigation itself is the anchor's default href).
    searchResults.addEventListener('click', function (e) {
      const chip = e.target.closest('.search-recent-chip');
      if (chip) {
        globalSearch.value = chip.dataset.recentQuery || '';
        globalSearch.focus();
        handleInput();
        return;
      }
      if (e.target.closest('#searchClearRecent')) {
        clearRecentSearches();
        renderIdle();
        return;
      }
      if (e.target.closest('.search-result-item')) {
        saveRecentSearch(lastQuery);
      }
    });
  }

  window.AceVarsitySearch = { init: init };
})();
