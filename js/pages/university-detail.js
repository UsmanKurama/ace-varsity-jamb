// ========================================
// UNIVERSITY DETAIL PAGE
// Reads ?u=<slug> (set by the /universities/:university -> detail.html
// rewrite in vercel.json) and renders one university profile from a
// single get_university_detail() RPC call.
// ========================================
(function () {
  'use strict';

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

  function typeLabel(t) { return t === 'federal' ? 'Federal University' : t === 'state' ? 'State University' : t === 'private' ? 'Private University' : t; }

  function getSlug() {
    const p = new URLSearchParams(window.location.search);
    return p.get('u');
  }

  function renderFaculties(university) {
    const wrap = document.getElementById('uniFacultiesList');
    const faculties = university.faculties || [];
    const unassigned = university.unassigned_courses || [];

    if (!faculties.length && !unassigned.length) {
      wrap.innerHTML = '<p style="color:var(--text-muted);">No faculties or courses are on file yet for this university.</p>';
      return;
    }

    let html = faculties.map((f, idx) => `
      <div class="uni-faculty-card${idx === 0 ? ' open' : ''}">
        <div class="uni-faculty-header" data-faculty-toggle>
          <h3><i class="fas fa-building-columns" style="color:var(--primary-blue); margin-right:8px;"></i>${escapeHtml(f.name)} <span style="color:var(--text-muted); font-weight:400; font-size:var(--text-sm);">(${f.courses.length} course${f.courses.length === 1 ? '' : 's'})</span></h3>
          <i class="fas fa-chevron-down chev"></i>
        </div>
        <div class="uni-faculty-courses">
          ${f.courses.length ? `<div class="uni-course-chip-list">${f.courses.map(c => `<a class="uni-course-chip" href="/universities/${university.slug}/${c.slug}"><i class="fas fa-graduation-cap"></i> ${escapeHtml(c.name)}</a>`).join('')}</div>` : '<p style="color:var(--text-muted); margin:0;">No verified courses on file for this faculty yet.</p>'}
        </div>
      </div>
    `).join('');

    if (unassigned.length) {
      html += `
      <div class="uni-faculty-card">
        <div class="uni-faculty-header" data-faculty-toggle>
          <h3><i class="fas fa-graduation-cap" style="color:var(--primary-blue); margin-right:8px;"></i>Other Courses</h3>
          <i class="fas fa-chevron-down chev"></i>
        </div>
        <div class="uni-faculty-courses">
          <div class="uni-course-chip-list">${unassigned.map(c => `<a class="uni-course-chip" href="/universities/${university.slug}/${c.slug}"><i class="fas fa-graduation-cap"></i> ${escapeHtml(c.name)}</a>`).join('')}</div>
        </div>
      </div>`;
    }

    wrap.innerHTML = html;
    wrap.querySelectorAll('[data-faculty-toggle]').forEach(header => {
      header.addEventListener('click', () => header.closest('.uni-faculty-card').classList.toggle('open'));
    });
  }

  async function loadRelated(university) {
    const sb = await waitForSb();
    const wrap = document.getElementById('uniRelatedList');
    if (!sb || !wrap) return;
    try {
      const { data, error } = await sb.rpc('search_universities', {
        p_type: university.type, p_limit: 6, p_offset: 0, p_sort: 'name_asc'
      });
      if (error) throw error;
      const others = (data || []).filter(u => u.slug !== university.slug).slice(0, 5);
      wrap.innerHTML = others.length
        ? others.map(u => `<li><a href="/universities/${u.slug}">${escapeHtml(u.name)}</a></li>`).join('')
        : '<li style="color:var(--text-muted);">No other universities of this type on file yet.</li>';
    } catch (err) {
      console.error('Failed to load related universities:', err);
      wrap.innerHTML = '';
    }
  }

  async function init() {
    const slug = getSlug();
    const loading = document.getElementById('uniDetailLoading');
    const notFound = document.getElementById('uniDetailNotFound');
    const content = document.getElementById('uniDetailContent');

    if (!slug) {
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
      const { data, error } = await sb.rpc('get_university_detail', { p_slug: slug });
      if (error) throw error;
      if (!data) {
        loading.style.display = 'none';
        notFound.style.display = 'block';
        return;
      }

      loading.style.display = 'none';
      content.style.display = 'block';

      document.title = `${data.name} — Courses, Faculties & JAMB Requirements | Ace Varsity JAMB`;
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', `${data.name} (${typeLabel(data.type)}, ${data.state.name} State) — explore faculties, courses and JAMB requirements on Ace Varsity JAMB.`);

      document.getElementById('uniBreadcrumbName').textContent = data.name;
      document.getElementById('uniDetailName').textContent = data.name + (data.short_name ? ` (${data.short_name})` : '');
      document.getElementById('uniDetailType').textContent = typeLabel(data.type);
      document.getElementById('uniDetailType').className = 'uni-type-badge ' + data.type;
      document.getElementById('uniDetailLocation').textContent = `${data.city ? data.city + ', ' : ''}${data.state.name} State`;

      if (data.data_status === 'sample') {
        document.getElementById('uniDetailSampleTag').style.display = 'inline-block';
      }

      if (data.website) {
        const websiteLink = document.getElementById('uniDetailWebsite');
        websiteLink.href = data.website;
        websiteLink.style.display = 'inline-flex';
      }

      const facultyCount = (data.faculties || []).length;
      const courseCount = (data.faculties || []).reduce((sum, f) => sum + f.courses.length, 0) + (data.unassigned_courses || []).length;
      document.getElementById('uniMetaFaculties').textContent = facultyCount;
      document.getElementById('uniMetaCourses').textContent = courseCount;
      document.getElementById('uniMetaState').textContent = data.state.name;

      renderFaculties(data);
      loadRelated(data);

      // Structured data
      const ld = document.createElement('script');
      ld.type = 'application/ld+json';
      ld.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'CollegeOrUniversity',
        name: data.name,
        address: { '@type': 'PostalAddress', addressRegion: data.state.name, addressCountry: 'NG', addressLocality: data.city || undefined }
      });
      document.head.appendChild(ld);
    } catch (err) {
      console.error('Failed to load university:', err);
      loading.style.display = 'none';
      notFound.style.display = 'block';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
