// ========================================
// COURSE DETAIL PAGE
// Reads ?u=<university-slug>&c=<course-slug> (set by the
// /universities/:university/:course -> course.html rewrite) and
// renders JAMB combinations, admission scores and O'Level
// requirements from get_course_detail(). All three sections render
// an honest empty state when no verified data exists yet — nothing
// here is ever invented client-side.
// ========================================
(function () {
  'use strict';

  const SCORE_TYPE_LABELS = {
    utme_minimum: 'JAMB Minimum Eligibility',
    institution_minimum: 'University Minimum Requirement',
    faculty_cutoff: 'Faculty Cut-off',
    departmental_cutoff: 'Departmental Cut-off',
    merit_cutoff: 'Merit Cut-off',
    catchment_cutoff: 'Catchment Area Cut-off',
    elds_cutoff: 'ELDS Cut-off',
    historical_cutoff: 'Historical Cut-off',
    aggregate_post_utme: 'Aggregate / Post-UTME Requirement'
  };

  // General, category-level practice suggestions — NOT an asserted
  // official JAMB subject combination for this course/university.
  const CATEGORY_PRACTICE_SUBJECTS = {
    'Medicine & Health Sciences': ['english', 'biology', 'chemistry', 'physics'],
    'Computing & Engineering': ['english', 'mathematics', 'physics', 'chemistry'],
    'Science': ['english', 'mathematics', 'physics', 'chemistry'],
    'Social Sciences': ['english', 'mathematics', 'economics', 'government'],
    'Management Sciences': ['english', 'mathematics', 'economics', 'accounts'],
    'Law': ['english', 'literature-in-english', 'government']
  };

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

  function getParams() {
    const p = new URLSearchParams(window.location.search);
    return { u: p.get('u'), c: p.get('c') };
  }

  function renderScores(scores) {
    const wrap = document.getElementById('courseScores');
    if (!scores.length) {
      wrap.innerHTML = `<div class="empty-note"><i class="fas fa-circle-info"></i> No verified admission-score data is on file for this course yet. Once available, this section will clearly separate the JAMB minimum, the university's own minimum, and any faculty/departmental cut-off, each with its source and year.</div>`;
      return;
    }
    wrap.innerHTML = scores.map(s => `
      <div class="score-row">
        <div>
          <div class="score-type-label">${SCORE_TYPE_LABELS[s.score_type] || s.score_type}${!s.verified ? '<span class="score-unverified-badge">Unverified</span>' : ''}</div>
          <div class="score-type-sub">${escapeHtml(s.year)} · Source: ${escapeHtml(s.source)}</div>
        </div>
        <div class="score-value">${s.score}</div>
      </div>
    `).join('') + `<p style="font-size:var(--text-xs); color:var(--text-muted); margin-top:var(--space-3);">A score meeting or exceeding the figure shown does not guarantee admission — it reflects the recorded requirement only. Requirements may change by admission year.</p>`;
  }

  function renderCombinations(combos) {
    const wrap = document.getElementById('courseJambCombo');
    if (!combos.length) {
      wrap.innerHTML = `<div class="empty-note"><i class="fas fa-circle-info"></i> No verified JAMB UTME subject combination is on file yet for this specific course at this university.</div>`;
      return;
    }
    wrap.innerHTML = combos.map(c => `
      <div style="margin-bottom:var(--space-4);">
        <div class="jamb-subjects-list" style="margin-bottom:var(--space-2);">
          ${(c.required_subjects || []).map(s => `<span class="jamb-subject-chip">${escapeHtml(s)}</span>`).join('')}
          ${(c.alternative_subject_groups || []).map(group => `<span class="jamb-alt-group">One of: ${group.map(escapeHtml).join(' / ')}</span>`).join('')}
        </div>
        <div class="score-type-sub">${escapeHtml(c.year)} · Source: ${escapeHtml(c.source)}${!c.verified ? ' · <span class="score-unverified-badge">Unverified</span>' : ''}</div>
        ${c.notes ? `<p style="font-size:var(--text-sm); color:var(--text-secondary); margin-top:var(--space-2);">${escapeHtml(c.notes)}</p>` : ''}
      </div>
    `).join('');
  }

  function renderOlevel(reqs) {
    const wrap = document.getElementById('courseOlevel');
    if (!reqs.length) {
      wrap.innerHTML = `<div class="empty-note"><i class="fas fa-circle-info"></i> No verified O'Level requirement is on file for this course yet.</div>`;
      return;
    }
    wrap.innerHTML = reqs.map(r => `
      <div style="margin-bottom:var(--space-3);">
        <p style="margin:0 0 var(--space-1);">${escapeHtml(r.requirements)}</p>
        <div class="score-type-sub">${escapeHtml(r.year)} · Source: ${escapeHtml(r.source)}${!r.verified ? ' · <span class="score-unverified-badge">Unverified</span>' : ''}</div>
      </div>
    `).join('');
  }

  function renderPrepare(category) {
    const wrap = document.getElementById('coursePrepareGrid');
    const subjects = CATEGORY_PRACTICE_SUBJECTS[category] || ['english', 'mathematics'];
    const labels = { english: 'Use of English', mathematics: 'Mathematics', physics: 'Physics', chemistry: 'Chemistry', biology: 'Biology', economics: 'Economics', government: 'Government', accounts: 'Accounting', 'literature-in-english': 'Literature in English' };
    wrap.innerHTML = subjects.map(s => `<a class="prepare-item" href="/practice/configure.html?subject=${s}"><i class="fas fa-play"></i> Practice ${labels[s] || s}</a>`).join('');
  }

  async function init() {
    const { u, c } = getParams();
    const loading = document.getElementById('courseLoading');
    const notFound = document.getElementById('courseNotFound');
    const content = document.getElementById('courseContent');

    if (!u || !c) {
      loading.style.display = 'none';
      notFound.style.display = 'block';
      return;
    }

    const sb = await waitForSb();
    if (!sb) {
      loading.innerHTML = '<i class="fas fa-triangle-exclamation"></i><p>Couldn\'t reach the database. Please try again.</p>';
      return;
    }

    try {
      const { data, error } = await sb.rpc('get_course_detail', { p_university_slug: u, p_course_slug: c });
      if (error) throw error;
      if (!data) {
        loading.style.display = 'none';
        notFound.style.display = 'block';
        return;
      }

      loading.style.display = 'none';
      content.style.display = 'block';

      document.title = `${data.course.name} at ${data.university.name} — JAMB Requirements | Ace Varsity JAMB`;

      document.getElementById('courseBreadcrumbUni').textContent = data.university.name;
      document.getElementById('courseBreadcrumbUni').href = `/universities/${u}`;
      document.getElementById('courseBreadcrumbName').textContent = data.course.name;
      document.getElementById('courseTitle').textContent = data.course.name;
      document.getElementById('courseUniLink').textContent = data.university.name;
      document.getElementById('courseUniLink').href = `/universities/${u}`;
      document.getElementById('courseFaculty').textContent = data.faculty ? data.faculty.name : 'Not assigned to a faculty yet';

      renderScores(data.admission_scores || []);
      renderCombinations(data.jamb_combinations || []);
      renderOlevel(data.olevel_requirements || []);
      renderPrepare(data.course.category);
    } catch (err) {
      console.error('Failed to load course:', err);
      loading.style.display = 'none';
      notFound.style.display = 'block';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
