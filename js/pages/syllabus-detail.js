// ======================================== */
// INDIVIDUAL SUBJECT SYLLABUS PAGE - Ace Varsity JAMB
// Expects window.SUBJECT_SLUG to be set inline on the page.
//
// Supports two data shapes in SYLLABUS_DATA[slug]:
//  1. "official"  -> mirrors the official JAMB syllabus information
//     architecture: generalObjectives, sectionsList, sections[] where each
//     section has topics[] with { number, title, contents[], objectives[] }.
//     contents[] entries are { marker, text, children? } to preserve official
//     numbering such as 1./a./i. exactly as printed in the source document.
//  2. legacy      -> the original flat { topics: [{ title, subtopics[] }] }
//     shape used for subjects not yet migrated to the official structure.
// ======================================== */

(function () {
    'use strict';

    const slug = window.SUBJECT_SLUG;
    const data = (window.SYLLABUS_DATA || {})[slug];
    const grid = document.getElementById('syllabusDetailGrid');
    if (!grid) return;

    if (!data) {
        grid.innerHTML = '<p>Syllabus content for this subject is coming soon.</p>';
        return;
    }

    const topicCountEl = document.getElementById('syllabusDetailTopicCount');

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    // ---- Recursive renderer for nested TOPICS/CONTENTS/NOTES items ----
    // Each item preserves its official marker (1., a., i., Group 1, etc.)
    // exactly as supplied in the data, with no re-ordering or invention.
    function renderContentList(items) {
        if (!items || !items.length) return '';
        const rows = items.map(item => {
            const markerHtml = item.marker
                ? `<span class="marker">${escapeHtml(item.marker)}.</span>`
                : '';
            const childHtml = item.children && item.children.length
                ? renderContentList(item.children)
                : '';
            return `<li>${markerHtml}<span>${escapeHtml(item.text)}${childHtml}</span></li>`;
        }).join('');
        return `<ul class="syllabus-official-contents">${rows}</ul>`;
    }

    function renderObjectivesList(objectives) {
        if (!objectives || !objectives.length) return '';
        return `<ul class="syllabus-official-objectives">${
            objectives.map(o => `<li>${escapeHtml(o)}</li>`).join('')
        }</ul>`;
    }

    function renderOfficialTopic(topic, color, sectionCode) {
        const anchorId = `topic-${escapeHtml(sectionCode)}-${escapeHtml(topic.number)}`;
        return `
            <div class="syllabus-official-topic" id="${anchorId}">
                <div class="syllabus-official-topic-header">
                    <span class="syllabus-official-topic-number" style="color: ${color};">${escapeHtml(topic.number)}.</span>
                    <h4 class="syllabus-official-topic-title">${escapeHtml(topic.title)}</h4>
                </div>
                <div class="syllabus-official-topic-grid">
                    <div class="syllabus-official-contents-col">
                        <p class="syllabus-official-col-label">Topics / Contents / Notes</p>
                        ${renderContentList(topic.contents)}
                    </div>
                    <div class="syllabus-official-objectives-col">
                        <p class="syllabus-official-col-label">Objectives</p>
                        <p class="syllabus-official-objectives-lead">Candidates should be able to:</p>
                        ${renderObjectivesList(topic.objectives)}
                    </div>
                </div>
            </div>`;
    }

    function renderOfficialSection(section, color) {
        const topicsHtml = section.topics.map(t => renderOfficialTopic(t, color, section.code)).join('');
        return `
            <div class="syllabus-official-section">
                <div class="syllabus-official-section-header">
                    <span class="syllabus-official-section-code" style="background: ${color}20; color: ${color};">${escapeHtml(section.code)}</span>
                    <h3 class="syllabus-official-section-title">SECTION ${escapeHtml(section.code)}: ${escapeHtml(section.title)}</h3>
                    <span class="syllabus-official-section-count">${section.topics.length} topic${section.topics.length === 1 ? '' : 's'}</span>
                </div>
                <div class="syllabus-official-section-body">
                    ${topicsHtml}
                </div>
            </div>`;
    }

    function renderGeneralObjectives(data) {
        if (!data.generalObjectives) return '';
        const intro = data.generalObjectives.intro
            ? `<p class="syllabus-general-objectives-intro">${escapeHtml(data.generalObjectives.intro)}</p>`
            : '';
        const items = (data.generalObjectives.items || [])
            .map(i => `<li>${escapeHtml(i)}</li>`).join('');
        const sectionsOverview = (data.sectionsList && data.sectionsList.length)
            ? `<p class="syllabus-sections-overview-title">${escapeHtml(data.sectionsIntro || 'The syllabus is divided into the following sections:')}</p>
               <ul class="syllabus-sections-overview">${data.sectionsList.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ul>`
            : '';
        return `
            <div class="syllabus-general-objectives">
                <p class="syllabus-general-objectives-title">General Objectives</p>
                ${intro}
                <ul class="syllabus-general-objectives-list">${items}</ul>
                ${sectionsOverview}
            </div>`;
    }

    function renderRecommendedTexts(data) {
        if (!data.recommendedTexts || !data.recommendedTexts.length) return '';
        return `
            <div class="syllabus-recommended-texts">
                <div class="syllabus-recommended-texts-header">
                    <p class="syllabus-recommended-texts-title">Recommended Texts</p>
                    <span class="syllabus-ai-note" title="This list was compiled by AI from the official JAMB syllabus document."><i class="fas fa-robot"></i> Powered by AI</span>
                </div>
                <ul>${data.recommendedTexts.map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ul>
                <a href="/materials/recommended.html" class="syllabus-recommended-texts-link">
                    Browse recommended materials for all subjects <i class="fas fa-arrow-right"></i>
                </a>
            </div>`;
    }

    function renderOfficial(data) {
        const totalTopics = data.sections.reduce((sum, s) => sum + s.topics.length, 0);
        if (topicCountEl) topicCountEl.textContent = totalTopics;

        const sectionsHtml = data.sections.map(s => renderOfficialSection(s, data.color)).join('');

        grid.innerHTML = `
            ${renderGeneralObjectives(data)}
            ${sectionsHtml}
            ${renderRecommendedTexts(data)}
        `;
    }

    // ---- Legacy flat topics/subtopics renderer (unchanged behaviour) ----
    function renderLegacy(data) {
        if (topicCountEl) topicCountEl.textContent = data.topics.length;

        grid.innerHTML = data.topics.map((topic, i) => `
            <div class="syllabus-topic hover-lift" id="topic-legacy-${i}">
                <div class="syllabus-topic-header">
                    <h4 class="syllabus-topic-name">
                        <i class="fas fa-angle-right" style="color: ${data.color};"></i>
                        ${escapeHtml(topic.title)}
                    </h4>
                    <span class="syllabus-subtopic-count">${topic.subtopics.length}</span>
                </div>
                <ul class="syllabus-subtopics">
                    ${topic.subtopics.map(subtopic => `
                        <li>
                            <i class="fas fa-circle" style="font-size: 0.4rem; color: ${data.color};"></i>
                            ${escapeHtml(subtopic)}
                        </li>
                    `).join('')}
                </ul>
            </div>
        `).join('');
    }

    if (data.format === 'official' && Array.isArray(data.sections)) {
        renderOfficial(data);
    } else if (Array.isArray(data.topics)) {
        renderLegacy(data);
    } else {
        grid.innerHTML = '<p>Syllabus content for this subject is coming soon.</p>';
    }

    // Deep-link support: #topic-A-1 / #topic-legacy-3 — scrolls to and
    // briefly highlights the matching topic. Used by the site-wide navbar
    // search (js/search.js) so a syllabus search result opens this exact
    // topic instead of just the top of the subject's syllabus page.
    if (window.location.hash) {
        const targetId = decodeURIComponent(window.location.hash.slice(1));
        // Wait a tick for layout (fonts/images) to settle so the scroll
        // offset is accurate, then account for the sticky navbar height.
        requestAnimationFrame(() => {
            setTimeout(() => {
                const target = document.getElementById(targetId);
                if (!target) return;
                const navbarHeight = document.getElementById('navbar')?.offsetHeight || 80;
                const top = target.getBoundingClientRect().top + window.pageYOffset - navbarHeight - 16;
                window.scrollTo({ top, behavior: 'smooth' });
                target.classList.add('syllabus-topic-highlight');
                setTimeout(() => target.classList.remove('syllabus-topic-highlight'), 2600);
            }, 150);
        });
    }

    // Wire practice + materials links
    const practiceBtn = document.getElementById('syllabusDetailPracticeBtn');
    if (practiceBtn) practiceBtn.href = `/practice/configure.html?subject=${encodeURIComponent(slug)}`;
    const materialsBtn = document.getElementById('syllabusDetailMaterialsBtn');
    if (materialsBtn) materialsBtn.href = `/materials/?subject=${encodeURIComponent(slug)}`;

    // ---- Download buttons: syllabus PDF + recommended texts PDF ----
    // Injected here (rather than hard-coded per subject's HTML) so every
    // subject page gets them automatically, and the export library itself
    // is only ever fetched if a visitor actually clicks a download button.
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

    function withButtonLoading(btn, label, task) {
        const originalHtml = btn.innerHTML;
        btn.disabled = true;
        btn.classList.add('is-loading');
        btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${label}`;
        task()
            .catch(() => { /* export lib already falls back to a .txt download */ })
            .then(() => {
                btn.disabled = false;
                btn.classList.remove('is-loading');
                btn.innerHTML = originalHtml;
            });
    }

    function injectDownloadButtons() {
        const actions = document.querySelector('.subject-detail-actions');
        if (!actions) return;

        if (data.format === 'official' && Array.isArray(data.sections) && data.sections.length) {
            const syllabusBtn = document.createElement('button');
            syllabusBtn.type = 'button';
            syllabusBtn.className = 'btn btn-outline btn-lg';
            syllabusBtn.id = 'downloadSyllabusBtn';
            syllabusBtn.innerHTML = `<i class="fas fa-download"></i> Download Syllabus (PDF)`;
            syllabusBtn.addEventListener('click', () => {
                withButtonLoading(syllabusBtn, 'Preparing…', () =>
                    ensureExportLib().then(() => window.AceJAMBExport.downloadSyllabusPDF(data))
                );
            });
            actions.appendChild(syllabusBtn);
        }

        if (Array.isArray(data.recommendedTexts) && data.recommendedTexts.length) {
            const textsBtn = document.createElement('button');
            textsBtn.type = 'button';
            textsBtn.className = 'btn btn-outline btn-lg';
            textsBtn.id = 'downloadRecommendedTextsBtn';
            textsBtn.innerHTML = `<i class="fas fa-book"></i> Download Recommended Texts (PDF)`;
            textsBtn.addEventListener('click', () => {
                withButtonLoading(textsBtn, 'Preparing…', () =>
                    ensureExportLib().then(() => window.AceJAMBExport.downloadRecommendedTextsPDF(data.name, data.recommendedTexts))
                );
            });
            actions.appendChild(textsBtn);
        }
    }

    injectDownloadButtons();
})();
