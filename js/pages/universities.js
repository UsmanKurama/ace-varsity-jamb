// ========================================
// UNIVERSITY FINDER - Directory page
// Reads/writes filter state to the URL query string so searches are
// shareable/bookmarkable (spec section 28). All filtering, search and
// counting happens server-side via Supabase RPCs — see
// supabase/phase-g-university-finder-functions.sql — so the browser
// never loads the whole dataset (spec section 26/27).
// ========================================
(function () {
  'use strict';

  const PAGE_SIZE = 24;
  const STATES = [
    'Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta',
    'Ebonyi','Edo','Ekiti','Enugu','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi',
    'Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba',
    'Yobe','Zamfara','Federal Capital Territory'
  ];
  const POPULAR_COURSES = [
    { name: 'Medicine and Surgery', slug: 'medicine-and-surgery' },
    { name: 'Law', slug: 'law' },
    { name: 'Computer Science', slug: 'computer-science' },
    { name: 'Nursing Science', slug: 'nursing-science' },
    { name: 'Accounting', slug: 'accounting' },
    { name: 'Pharmacy', slug: 'pharmacy' },
    { name: 'Economics', slug: 'economics' },
    { name: 'Mass Communication', slug: 'mass-communication' }
  ];
  const SCORE_BUCKETS = [180, 200, 220, 240, 250, 270, 280, 300];

  let state = { q: '', type: null, state_slug: null, course: null, score: null, sort: 'relevance', page: 1 };

  function slugify(s) { return String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''); }

  function readStateFromUrl() {
    const p = new URLSearchParams(window.location.search);
    state.q = p.get('q') || '';
    state.type = p.get('type') || null;
    state.state_slug = p.get('state') || null;
    state.course = p.get('course') || null;
    state.score = p.get('score') ? Number(p.get('score')) : null;
    state.sort = p.get('sort') || 'relevance';
    state.page = p.get('page') ? Math.max(1, parseInt(p.get('page'), 10)) : 1;
  }

  function writeStateToUrl(pushHistory) {
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.type) p.set('type', state.type);
    if (state.state_slug) p.set('state', state.state_slug);
    if (state.course) p.set('course', state.course);
    if (state.score) p.set('score', state.score);
    if (state.sort && state.sort !== 'relevance') p.set('sort', state.sort);
    if (state.page > 1) p.set('page', state.page);
    const qs = p.toString();
    const url = window.location.pathname + (qs ? '?' + qs : '');
    if (pushHistory) window.history.pushState({}, '', url);
    else window.history.replaceState({}, '', url);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function waitForSb(maxWaitMs = 5000) {
    return new Promise(resolve => {
      if (window.sb) return resolve(window.sb);
      const start = Date.now();
      const iv = setInterval(() => {
        if (window.sb || Date.now() - start > maxWaitMs) { clearInterval(iv); resolve(window.sb || null); }
      }, 100);
    });
  }

  function debounce(fn, wait) {
    let t;
    return function (...args) { clearTimeout(t); t = setTimeout(() => fn.apply(this, args), wait); };
  }

  // ---------------- Static option population ----------------
  function populateStateSelects() {
    const selects = document.querySelectorAll('[data-state-select]');
    selects.forEach(sel => {
      STATES.forEach(name => {
        const opt = document.createElement('option');
        opt.value = slugify(name === 'Federal Capital Territory' ? 'fct' : name);
        opt.textContent = name;
        sel.appendChild(opt);
      });
    });
  }

  function populatePopularCourses() {
    document.querySelectorAll('[data-popular-courses]').forEach(container => {
      container.innerHTML = POPULAR_COURSES.map(c =>
        `<button type="button" class="uni-pill" data-course-pill="${c.slug}">${escapeHtml(c.name)}</button>`
      ).join('');
    });
  }

  function populateScorePills() {
    document.querySelectorAll('[data-score-pills]').forEach(container => {
      container.innerHTML = SCORE_BUCKETS.map(s =>
        `<button type="button" class="uni-pill" data-score-pill="${s}">${s}+</button>`
      ).join('');
    });
  }

  // ---------------- Render ----------------
  function renderSkeletons(container, n) {
    container.innerHTML = Array.from({ length: n }).map(() => '<div class="uni-skel-card"></div>').join('');
  }

  function typeLabel(t) { return t === 'federal' ? 'Federal' : t === 'state' ? 'State' : t === 'private' ? 'Private' : t; }

  function renderCards(rows) {
    const grid = document.getElementById('uniGrid');
    if (!rows.length) {
      grid.innerHTML = '';
      document.getElementById('uniEmptyState').style.display = 'block';
      return;
    }
    document.getElementById('uniEmptyState').style.display = 'none';
    grid.innerHTML = rows.map(u => `
      <a href="/universities/${u.slug}" class="uni-card">
        <div class="uni-card-top">
          <div class="uni-card-name">${escapeHtml(u.name)}${u.short_name ? ` <span style="color:var(--text-muted); font-weight:400; font-size:var(--text-sm);">(${escapeHtml(u.short_name)})</span>` : ''}</div>
          <span class="uni-type-badge ${u.type}">${typeLabel(u.type)}</span>
        </div>
        <div class="uni-card-location"><i class="fas fa-location-dot"></i> ${escapeHtml(u.city || '')}${u.city ? ', ' : ''}${escapeHtml(u.state_name)}</div>
        <div class="uni-card-meta">
          <span><i class="fas fa-book"></i> ${u.course_count} course${u.course_count === 1 ? '' : 's'}</span>
          <span><i class="fas fa-building-columns"></i> ${u.faculty_count} facult${u.faculty_count === 1 ? 'y' : 'ies'}</span>
        </div>
        ${u.data_status === 'sample' ? '<span class="uni-sample-tag">Sample data — not yet verified</span>' : ''}
        <div class="uni-card-footer"><span class="btn btn-outline btn-sm" style="width:100%; text-align:center; display:block;">View University →</span></div>
      </a>
    `).join('');
  }

  function renderActiveFilters() {
    const wrap = document.getElementById('uniActiveFilters');
    if (!wrap) return;
    const chips = [];
    if (state.type) chips.push({ key: 'type', label: typeLabel(state.type) + ' Universities' });
    if (state.state_slug) {
      const stateName = STATES.find(s => slugify(s === 'Federal Capital Territory' ? 'fct' : s) === state.state_slug) || state.state_slug;
      chips.push({ key: 'state_slug', label: stateName });
    }
    if (state.course) chips.push({ key: 'course', label: state.course.replace(/-/g, ' ') });
    if (state.score) chips.push({ key: 'score', label: 'JAMB ' + state.score + '+' });
    if (state.q) chips.push({ key: 'q', label: '"' + state.q + '"' });

    if (!chips.length) { wrap.innerHTML = ''; wrap.style.display = 'none'; return; }
    wrap.style.display = 'flex';
    wrap.innerHTML = chips.map(c => `
      <span class="uni-active-chip" data-chip-key="${c.key}">${escapeHtml(c.label)} <button type="button" aria-label="Remove filter"><i class="fas fa-xmark"></i></button></span>
    `).join('');
    wrap.querySelectorAll('[data-chip-key]').forEach(el => {
      el.querySelector('button').addEventListener('click', () => {
        const key = el.getAttribute('data-chip-key');
        state[key] = null;
        state.page = 1;
        syncControlsFromState();
        writeStateToUrl(true);
        runSearch();
      });
    });
  }

  function updateMobileFilterCount() {
    const count = ['type', 'state_slug', 'course', 'score'].filter(k => state[k]).length;
    const badge = document.getElementById('uniMobileFilterCount');
    if (badge) badge.textContent = count;
  }

  function syncControlsFromState() {
    document.querySelectorAll('[data-type-pill]').forEach(el => el.classList.toggle('active', el.getAttribute('data-type-pill') === (state.type || 'all')));
    document.querySelectorAll('[data-state-select]').forEach(el => { el.value = state.state_slug || ''; });
    document.querySelectorAll('[data-course-input]').forEach(el => { el.value = state.course ? state.course.replace(/-/g, ' ') : ''; });
    document.querySelectorAll('[data-course-pill]').forEach(el => el.classList.toggle('active', el.getAttribute('data-course-pill') === state.course));
    document.querySelectorAll('[data-score-pill]').forEach(el => el.classList.toggle('active', Number(el.getAttribute('data-score-pill')) === state.score));
    document.querySelectorAll('[data-score-input]').forEach(el => { el.value = state.score || ''; });
    document.querySelectorAll('[data-sort-select]').forEach(el => { el.value = state.sort; });
    renderActiveFilters();
    updateMobileFilterCount();
  }

  // ---------------- Data ----------------
  async function loadStats() {
    const sb = await waitForSb();
    if (!sb) return;
    try {
      const { data, error } = await sb.rpc('get_university_finder_stats');
      if (error) throw error;
      const map = {
        total: data.total_universities, federal: data.federal_count, state: data.state_count,
        private: data.private_count, courses: data.total_courses, states: data.total_states_covered
      };
      document.querySelectorAll('[data-uni-stat]').forEach(el => {
        const key = el.getAttribute('data-uni-stat');
        if (map[key] !== undefined) el.textContent = map[key];
      });
    } catch (err) {
      console.error('Failed to load university finder stats:', err);
    }
  }

  let searchToken = 0;
  async function runSearch() {
    const myToken = ++searchToken;
    const grid = document.getElementById('uniGrid');
    renderSkeletons(grid, 6);
    document.getElementById('uniEmptyState').style.display = 'none';
    document.getElementById('uniErrorState').style.display = 'none';

    const sb = await waitForSb();
    if (!sb) {
      document.getElementById('uniErrorState').style.display = 'block';
      grid.innerHTML = '';
      return;
    }

    try {
      const { data, error } = await sb.rpc('search_universities', {
        p_query: state.q || null,
        p_type: state.type,
        p_state_slug: state.state_slug,
        p_course_slug: state.course,
        p_min_score: state.score,
        p_sort: state.sort,
        p_limit: PAGE_SIZE,
        p_offset: (state.page - 1) * PAGE_SIZE
      });
      if (myToken !== searchToken) return; // a newer search superseded this one
      if (error) throw error;

      renderCards(data || []);
      const total = (data && data[0] && data[0].total_count) || 0;
      document.getElementById('uniResultsCount').textContent =
        total === 0 ? 'No universities found' : `${total} universit${total === 1 ? 'y' : 'ies'} found`;
      renderPagination(total);
    } catch (err) {
      console.error('University search failed:', err);
      if (myToken !== searchToken) return;
      grid.innerHTML = '';
      document.getElementById('uniErrorState').style.display = 'block';
    }
  }

  function renderPagination(total) {
    const wrap = document.getElementById('uniPagination');
    if (!wrap) return;
    const pages = Math.ceil(total / PAGE_SIZE);
    if (pages <= 1) { wrap.innerHTML = ''; return; }
    let html = '';
    for (let i = 1; i <= pages; i++) {
      html += `<button type="button" class="btn btn-sm ${i === state.page ? 'btn-primary' : 'btn-outline'}" data-page-btn="${i}">${i}</button>`;
    }
    wrap.innerHTML = html;
    wrap.querySelectorAll('[data-page-btn]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.page = Number(btn.getAttribute('data-page-btn'));
        writeStateToUrl(true);
        runSearch();
        window.scrollTo({ top: document.getElementById('uniResultsSection').offsetTop - 90, behavior: 'smooth' });
      });
    });
  }

  // ---------------- Global search suggestions ----------------
  async function fetchSuggestions(query) {
    const sb = await waitForSb();
    if (!sb || !query) return null;
    try {
      const { data, error } = await sb.rpc('university_finder_search', { p_query: query });
      if (error) throw error;
      return data;
    } catch (err) {
      console.error('University search suggestions failed:', err);
      return null;
    }
  }

  function renderSuggestions(box, result, query) {
    if (!result) { box.classList.remove('active'); return; }
    const items = [];
    (result.universities || []).slice(0, 4).forEach(u =>
      items.push(`<a class="uni-suggestion-item" href="/universities/${u.slug}"><i class="fas fa-university"></i> ${escapeHtml(u.name)} <span class="uni-suggestion-label">University</span></a>`));
    (result.courses || []).slice(0, 4).forEach(c =>
      items.push(`<a class="uni-suggestion-item" href="/universities/?course=${c.slug}"><i class="fas fa-book"></i> ${escapeHtml(c.name)} <span class="uni-suggestion-label">Course</span></a>`));
    (result.states || []).slice(0, 3).forEach(s =>
      items.push(`<a class="uni-suggestion-item" href="/universities/?state=${s.slug}"><i class="fas fa-location-dot"></i> ${escapeHtml(s.name)} <span class="uni-suggestion-label">State</span></a>`));
    (result.faculties || []).slice(0, 3).forEach(f =>
      items.push(`<a class="uni-suggestion-item" href="/universities/${f.university_slug}"><i class="fas fa-building-columns"></i> ${escapeHtml(f.name)} — ${escapeHtml(f.university_name)} <span class="uni-suggestion-label">Faculty</span></a>`));
    if (result.looks_like_score) {
      items.unshift(`<a class="uni-suggestion-item" href="/universities/?score=${result.score_value}"><i class="fas fa-chart-line"></i> Courses potentially within score ${escapeHtml(query)} <span class="uni-suggestion-label">Score</span></a>`);
    }
    if (!items.length) {
      box.innerHTML = `<div class="uni-suggestion-item" style="cursor:default;">No matches for "${escapeHtml(query)}"</div>`;
    } else {
      box.innerHTML = items.join('');
    }
    box.classList.add('active');
  }

  // ---------------- Wire up ----------------
  function init() {
    readStateFromUrl();
    populateStateSelects();
    populatePopularCourses();
    populateScorePills();
    syncControlsFromState();
    loadStats();
    runSearch();

    // Global search box + suggestions
    const searchInput = document.getElementById('uniGlobalSearch');
    const suggestBox = document.getElementById('uniSearchSuggestions');
    const clearBtn = document.getElementById('uniSearchClear');
    if (searchInput) {
      searchInput.value = state.q;
      clearBtn.classList.toggle('visible', !!state.q);

      const debouncedSuggest = debounce(async () => {
        const q = searchInput.value.trim();
        if (!q) { suggestBox.classList.remove('active'); return; }
        const result = await fetchSuggestions(q);
        renderSuggestions(suggestBox, result, q);
      }, 300);

      searchInput.addEventListener('input', () => {
        clearBtn.classList.toggle('visible', !!searchInput.value);
        debouncedSuggest();
      });
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          suggestBox.classList.remove('active');
          state.q = searchInput.value.trim();
          state.page = 1;
          writeStateToUrl(true);
          runSearch();
        } else if (e.key === 'Escape') {
          suggestBox.classList.remove('active');
        }
      });
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.uni-search-wrapper')) suggestBox.classList.remove('active');
      });
      clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearBtn.classList.remove('visible');
        suggestBox.classList.remove('active');
        state.q = '';
        state.page = 1;
        writeStateToUrl(true);
        runSearch();
      });
    }

    // Example chips under hero search
    document.querySelectorAll('.uni-example-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const q = chip.getAttribute('data-example');
        if (searchInput) searchInput.value = q;
        state.q = q;
        state.page = 1;
        writeStateToUrl(true);
        runSearch();
      });
    });

    // Type pills
    document.querySelectorAll('[data-type-pill]').forEach(el => {
      el.addEventListener('click', () => {
        const val = el.getAttribute('data-type-pill');
        state.type = val === 'all' ? null : val;
        state.page = 1;
        syncControlsFromState();
        writeStateToUrl(true);
        runSearch();
      });
    });

    // State selects (sidebar + drawer)
    document.querySelectorAll('[data-state-select]').forEach(el => {
      el.addEventListener('change', () => {
        state.state_slug = el.value || null;
        state.page = 1;
        syncControlsFromState();
        writeStateToUrl(true);
        runSearch();
      });
    });

    // Popular course pills
    document.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-course-pill]');
      if (!pill) return;
      const slug = pill.getAttribute('data-course-pill');
      state.course = state.course === slug ? null : slug;
      state.page = 1;
      syncControlsFromState();
      writeStateToUrl(true);
      runSearch();
    });

    // Score pills
    document.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-score-pill]');
      if (!pill) return;
      const val = Number(pill.getAttribute('data-score-pill'));
      state.score = state.score === val ? null : val;
      state.page = 1;
      syncControlsFromState();
      writeStateToUrl(true);
      runSearch();
    });

    // Manual score input
    document.querySelectorAll('[data-score-input]').forEach(el => {
      el.addEventListener('change', () => {
        const val = parseInt(el.value, 10);
        state.score = val > 0 ? val : null;
        state.page = 1;
        syncControlsFromState();
        writeStateToUrl(true);
        runSearch();
      });
    });

    // Sort
    document.querySelectorAll('[data-sort-select]').forEach(el => {
      el.addEventListener('change', () => {
        state.sort = el.value;
        writeStateToUrl(true);
        runSearch();
      });
    });

    // Clear all
    document.querySelectorAll('[data-clear-all]').forEach(el => {
      el.addEventListener('click', () => {
        state = { q: '', type: null, state_slug: null, course: null, score: null, sort: 'relevance', page: 1 };
        if (searchInput) searchInput.value = '';
        syncControlsFromState();
        writeStateToUrl(true);
        runSearch();
      });
    });

    // Mobile filter drawer
    const drawer = document.getElementById('uniFilterDrawer');
    const overlay = document.getElementById('uniFilterDrawerOverlay');
    function openDrawer() { drawer.classList.add('open'); overlay.classList.add('active'); document.body.style.overflow = 'hidden'; }
    function closeDrawer() { drawer.classList.remove('open'); overlay.classList.remove('active'); document.body.style.overflow = ''; }
    document.querySelectorAll('[data-open-drawer]').forEach(el => el.addEventListener('click', openDrawer));
    document.querySelectorAll('[data-close-drawer]').forEach(el => el.addEventListener('click', closeDrawer));
    if (overlay) overlay.addEventListener('click', closeDrawer);
    document.querySelectorAll('[data-apply-drawer]').forEach(el => el.addEventListener('click', closeDrawer));

    window.addEventListener('popstate', () => {
      readStateFromUrl();
      if (searchInput) searchInput.value = state.q;
      syncControlsFromState();
      runSearch();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
