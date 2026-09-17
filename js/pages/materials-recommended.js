// ======================================== */
// JAMB RECOMMENDED MATERIALS PAGE - Ace Varsity JAMB
// LIVE — loaded from Supabase (public.recommended_texts). One row per
// subject holding its "Recommended Texts" list (the section printed on the
// last page of that subject's official JAMB syllabus). Renders one card
// per subject that has texts.
// ======================================== */

(function () {
    'use strict';

    const grid = document.getElementById('recommendedGrid');
    const noResults = document.getElementById('noResults');
    const searchInput = document.getElementById('recommendedSearch');
    const clearSearchBtn = document.getElementById('clearSearch');
    const subjectCountEl = document.getElementById('materialsSubjectCount');
    const bookCountEl = document.getElementById('materialsBookCount');

    if (!grid) return;

    // Build the list of { slug, name, icon, color, texts[] } for every
    // subject that actually has recommended texts.
    let subjects = [];

    async function loadRecommendedTexts() {
        const { data, error } = await window.sb
            .from('recommended_texts')
            .select('subject_slug, subject_name, subject_icon, subject_color, texts')
            .order('subject_name', { ascending: true });

        if (error) {
            console.error('Failed to load recommended texts:', error);
            subjects = [];
            return;
        }

        subjects = (data || [])
            .map(row => ({
                slug: row.subject_slug,
                name: row.subject_name,
                icon: row.subject_icon || 'fa-book',
                color: row.subject_color || '#1E3A8A',
                texts: Array.isArray(row.texts) ? row.texts : []
            }))
            .filter(s => s.texts.length > 0);

        const totalTexts = subjects.reduce((sum, s) => sum + s.texts.length, 0);
        if (subjectCountEl) subjectCountEl.textContent = subjects.length;
        if (bookCountEl) bookCountEl.textContent = totalTexts;
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function renderCard(subject) {
        return `
            <div class="recommended-card hover-lift" data-slug="${subject.slug}">
                <div class="recommended-card-header">
                    <span class="recommended-card-icon" style="background: ${subject.color}1a; color: ${subject.color};">
                        <i class="fas ${subject.icon}"></i>
                    </span>
                    <div>
                        <h3 class="recommended-card-title">${escapeHtml(subject.name)}</h3>
                        <span class="recommended-card-count">${subject.texts.length} recommended text${subject.texts.length === 1 ? '' : 's'}</span>
                    </div>
                </div>
                <ul class="recommended-card-list">
                    ${subject.texts.map(t => `<li><i class="fas fa-book"></i><span>${escapeHtml(t)}</span></li>`).join('')}
                </ul>
                <div class="recommended-card-footer">
                    <a href="/syllabus/${encodeURIComponent(subject.slug)}.html" class="recommended-card-link">
                        View full syllabus <i class="fas fa-arrow-right"></i>
                    </a>
                    <button type="button" class="recommended-card-download" data-slug="${subject.slug}">
                        <i class="fas fa-download"></i> Download PDF
                    </button>
                </div>
            </div>`;
    }

    function render(filterText) {
        const term = (filterText || '').toLowerCase().trim();
        const filtered = !term
            ? subjects
            : subjects.filter(s =>
                s.name.toLowerCase().includes(term) ||
                s.texts.some(t => t.toLowerCase().includes(term))
            );

        if (filtered.length === 0) {
            grid.innerHTML = '';
            if (noResults) noResults.style.display = 'block';
            return;
        }

        if (noResults) noResults.style.display = 'none';
        grid.innerHTML = filtered.map(renderCard).join('');
    }

    if (searchInput) {
        searchInput.addEventListener('input', (e) => render(e.target.value));
    }
    if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', () => {
            if (searchInput) searchInput.value = '';
            render('');
        });
    }

    // ======================================== */
    // SKELETON LOADER — shown while loadRecommendedTexts() is in flight
    // ======================================== */
    function renderRecommendedSkeleton() {
        if (!grid) return;
        grid.innerHTML = Array.from({ length: 6 }).map(() => `
            <div class="recommended-card" aria-hidden="true">
                <div class="recommended-card-header">
                    <span class="skeleton" style="width:44px;height:44px;border-radius:10px;"></span>
                    <div>
                        <div class="skeleton" style="width:120px;height:1.1rem;margin-bottom:0.5rem;"></div>
                        <span class="skeleton" style="display:inline-block;width:90px;height:0.85rem;"></span>
                    </div>
                </div>
                <div class="skeleton" style="width:100%;height:0.8rem;margin-bottom:0.4rem;"></div>
                <div class="skeleton" style="width:90%;height:0.8rem;margin-bottom:0.4rem;"></div>
                <div class="skeleton" style="width:80%;height:0.8rem;"></div>
            </div>
        `).join('');
    }

    // ---- Per-card "Download PDF" button ----
    // Event delegation on the grid, since its contents are re-rendered on
    // every search keystroke. The export library is fetched lazily, only
    // once a visitor actually clicks a download button.
    function ensureExportLib() {
        if (window.AceJAMBExport) return Promise.resolve();
        const existing = document.querySelector('script[data-acejamb-export]');
        if (existing) {
            return new Promise((resolve, reject) => {
                existing.addEventListener('load', () => resolve());
                existing.addEventListener('error', reject);
            });
        }
        return new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = '/js/lib/pdf-export.js';
            s.setAttribute('data-acejamb-export', '1');
            s.onload = () => resolve();
            s.onerror = reject;
            document.head.appendChild(s);
        });
    }

    grid.addEventListener('click', (e) => {
        const btn = e.target.closest('.recommended-card-download');
        if (!btn) return;
        const subject = subjects.find(s => s.slug === btn.dataset.slug);
        if (!subject) return;

        const originalHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Preparing…';
        ensureExportLib()
            .then(() => window.AceJAMBExport.downloadRecommendedTextsPDF(subject.name, subject.texts))
            .catch(() => { /* export lib already falls back to a .txt download */ })
            .then(() => {
                btn.disabled = false;
                btn.innerHTML = originalHtml;
            });
    });

    // ======================================== */
    // INITIALIZE
    // ======================================== */
    (async function initRecommended() {
        renderRecommendedSkeleton();
        await loadRecommendedTexts();
        render(searchInput ? searchInput.value : '');
    })();
})();
