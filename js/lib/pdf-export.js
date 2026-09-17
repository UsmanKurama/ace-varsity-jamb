// ======================================== */
// AceJAMBExport - Shared syllabus / recommended-texts download helper
// Used by: js/pages/syllabus-detail.js and js/pages/materials-recommended.js
//
// Generates a PDF client-side (via jsPDF, lazy-loaded from CDN so pages that
// never use it pay no cost) from the same SYLLABUS_DATA object the site
// already renders on-screen — no separate data source, no server. If the
// CDN can't be reached, falls back to a plain UTF-8 .txt download built from
// the same content, so the button always produces something.
// ======================================== */

(function () {
    'use strict';

    const JSPDF_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    const SOURCE_NOTE = 'Compiled from the official JAMB syllabus. Downloaded from Ace Varsity JAMB (jamb.acevarsity.com.ng).';
    const AI_NOTE = 'This document was compiled with AI assistance from the official JAMB syllabus PDF.';

    function ensureJsPDF() {
        if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
        const existing = document.querySelector('script[data-acejamb-jspdf]');
        if (existing) {
            return new Promise((resolve, reject) => {
                existing.addEventListener('load', () => resolve());
                existing.addEventListener('error', reject);
            });
        }
        return new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = JSPDF_CDN;
            s.setAttribute('data-acejamb-jspdf', '1');
            s.onload = () => resolve();
            s.onerror = reject;
            document.head.appendChild(s);
        });
    }

    function slugify(str) {
        return String(str).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    }

    function downloadBlob(filename, content, mime) {
        const blob = new Blob([content], { type: mime + ';charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // ---- Writer: wraps jsPDF with simple flowing text + automatic paging ----
    function createWriter(doc) {
        const margin = 42;
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const maxWidth = pageWidth - margin * 2;
        let y = margin;

        function ensureSpace(lineHeight) {
            if (y + lineHeight > pageHeight - margin) {
                doc.addPage();
                y = margin;
            }
        }

        function text(str, opts) {
            opts = opts || {};
            const size = opts.size || 10;
            const style = opts.style || 'normal';
            const indent = opts.indent || 0;
            const gapAfter = opts.gapAfter != null ? opts.gapAfter : 4;
            const color = opts.color || [30, 30, 30];
            doc.setFont('helvetica', style);
            doc.setFontSize(size);
            doc.setTextColor(color[0], color[1], color[2]);
            const lines = doc.splitTextToSize(String(str), maxWidth - indent);
            const lineHeight = size * 1.35;
            lines.forEach(line => {
                ensureSpace(lineHeight);
                doc.text(line, margin + indent, y);
                y += lineHeight;
            });
            y += gapAfter;
        }

        function rule(gapAfter) {
            ensureSpace(12);
            doc.setDrawColor(210, 210, 210);
            doc.line(margin, y, pageWidth - margin, y);
            y += (gapAfter != null ? gapAfter : 10);
        }

        function spacer(h) { y += h; }

        return { text, rule, spacer, margin, pageWidth, pageHeight };
    }

    function addFooters(doc, subjectName) {
        const pageCount = doc.internal.getNumberOfPages();
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFont('helvetica', 'italic');
            doc.setFontSize(7.5);
            doc.setTextColor(140, 140, 140);
            doc.text(SOURCE_NOTE, 42, pageHeight - 24);
            doc.text(`${subjectName} — Page ${i} of ${pageCount}`, pageWidth - 42, pageHeight - 24, { align: 'right' });
        }
    }

    // Recursively render a contents node (marker + text + nested children)
    function renderContentNode(w, node, depth) {
        const indent = 18 + depth * 14;
        const marker = node.marker ? node.marker + '.' : '\u2022';
        w.text(`${marker} ${node.text}`, { size: 9, indent: indent, gapAfter: 2, color: [60, 60, 60] });
        if (node.children && node.children.length) {
            node.children.forEach(child => renderContentNode(w, child, depth + 1));
        }
    }

    function renderTopic(w, topic) {
        w.text(`${topic.number}. ${topic.title}`, { size: 11, style: 'bold', gapAfter: 3, color: [20, 20, 20] });
        if (topic.contents && topic.contents.length) {
            w.text('Topics / Contents / Notes', { size: 7.5, style: 'italic', gapAfter: 2, color: [130, 130, 130] });
            topic.contents.forEach(node => renderContentNode(w, node, 0));
            w.spacer(3);
        }
        if (topic.objectives && topic.objectives.length) {
            w.text('Objectives — Candidates should be able to:', { size: 7.5, style: 'italic', gapAfter: 2, color: [130, 130, 130] });
            topic.objectives.forEach(obj => w.text(`\u2022 ${obj}`, { size: 9, indent: 18, gapAfter: 2, color: [60, 60, 60] }));
        }
        w.spacer(8);
    }

    function renderSection(w, section) {
        w.rule(10);
        w.text(`SECTION ${section.code}: ${section.title}`, { size: 13, style: 'bold', gapAfter: 8, color: [10, 10, 10] });
        section.topics.forEach(topic => renderTopic(w, topic));
    }

    function renderRecommendedTexts(w, texts) {
        w.rule(10);
        w.text('Recommended Texts', { size: 13, style: 'bold', gapAfter: 8, color: [10, 10, 10] });
        texts.forEach((t, i) => w.text(`${i + 1}. ${t}`, { size: 9, indent: 4, gapAfter: 4, color: [60, 60, 60] }));
    }

    function buildSyllabusDoc(subjectData) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: 'pt', format: 'a4' });
        doc.setProperties({
            title: `${subjectData.name} - JAMB Syllabus`,
            subject: `JAMB Syllabus - ${subjectData.name}`,
            creator: 'Ace Varsity JAMB (jamb.acevarsity.com.ng)'
        });
        const w = createWriter(doc);

        w.text(`${subjectData.name}`, { size: 20, style: 'bold', gapAfter: 2 });
        w.text('JAMB Syllabus', { size: 12, style: 'normal', color: [130, 130, 130], gapAfter: 10 });
        w.text(SOURCE_NOTE, { size: 8, style: 'italic', color: [150, 150, 150], gapAfter: 2 });
        w.text(AI_NOTE, { size: 8, style: 'italic', color: [150, 150, 150], gapAfter: 14 });

        if (subjectData.generalObjectives) {
            w.text('General Objectives', { size: 13, style: 'bold', gapAfter: 6 });
            if (subjectData.generalObjectives.intro) {
                w.text(subjectData.generalObjectives.intro, { size: 9.5, gapAfter: 6, color: [60, 60, 60] });
            }
            (subjectData.generalObjectives.items || []).forEach(item => {
                w.text(`\u2022 ${item}`, { size: 9.5, indent: 8, gapAfter: 3, color: [60, 60, 60] });
            });
            w.spacer(6);
        }

        if (subjectData.sectionsList && subjectData.sectionsList.length) {
            w.text(subjectData.sectionsIntro || 'The syllabus is divided into the following sections:', { size: 9.5, gapAfter: 4, color: [60, 60, 60] });
            subjectData.sectionsList.forEach(s => w.text(`\u2022 ${s}`, { size: 9.5, indent: 8, gapAfter: 3, color: [60, 60, 60] }));
            w.spacer(6);
        }

        (subjectData.sections || []).forEach(section => renderSection(w, section));

        if (subjectData.recommendedTexts && subjectData.recommendedTexts.length) {
            renderRecommendedTexts(w, subjectData.recommendedTexts);
        }

        addFooters(doc, subjectData.name);
        return doc;
    }

    function buildRecommendedTextsDoc(subjectName, texts) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: 'pt', format: 'a4' });
        doc.setProperties({
            title: `${subjectName} - Recommended Texts`,
            subject: `JAMB Recommended Texts - ${subjectName}`,
            creator: 'Ace Varsity JAMB (jamb.acevarsity.com.ng)'
        });
        const w = createWriter(doc);

        w.text(`${subjectName}`, { size: 20, style: 'bold', gapAfter: 2 });
        w.text('Recommended Texts (JAMB Syllabus)', { size: 12, color: [130, 130, 130], gapAfter: 10 });
        w.text(SOURCE_NOTE, { size: 8, style: 'italic', color: [150, 150, 150], gapAfter: 2 });
        w.text(AI_NOTE, { size: 8, style: 'italic', color: [150, 150, 150], gapAfter: 14 });
        w.rule(10);

        texts.forEach((t, i) => w.text(`${i + 1}. ${t}`, { size: 10, indent: 4, gapAfter: 6, color: [40, 40, 40] }));

        addFooters(doc, subjectName);
        return doc;
    }

    // ---- Plain-text fallbacks (used only if the jsPDF CDN can't be reached) ----
    function buildSyllabusText(subjectData) {
        const lines = [];
        lines.push(subjectData.name.toUpperCase() + ' — JAMB SYLLABUS');
        lines.push(SOURCE_NOTE);
        lines.push(AI_NOTE);
        lines.push('');
        if (subjectData.generalObjectives) {
            lines.push('GENERAL OBJECTIVES');
            if (subjectData.generalObjectives.intro) lines.push(subjectData.generalObjectives.intro);
            (subjectData.generalObjectives.items || []).forEach(i => lines.push('- ' + i));
            lines.push('');
        }
        function walkContent(node, depth) {
            const pad = '  '.repeat(depth + 1);
            const marker = node.marker ? node.marker + '.' : '-';
            lines.push(`${pad}${marker} ${node.text}`);
            (node.children || []).forEach(c => walkContent(c, depth + 1));
        }
        (subjectData.sections || []).forEach(section => {
            lines.push('');
            lines.push(`SECTION ${section.code}: ${section.title}`);
            section.topics.forEach(topic => {
                lines.push('');
                lines.push(`${topic.number}. ${topic.title}`);
                if (topic.contents && topic.contents.length) {
                    lines.push('  Topics/Contents/Notes:');
                    topic.contents.forEach(n => walkContent(n, 0));
                }
                if (topic.objectives && topic.objectives.length) {
                    lines.push('  Objectives — Candidates should be able to:');
                    topic.objectives.forEach(o => lines.push('    - ' + o));
                }
            });
        });
        if (subjectData.recommendedTexts && subjectData.recommendedTexts.length) {
            lines.push('');
            lines.push('RECOMMENDED TEXTS');
            subjectData.recommendedTexts.forEach((t, i) => lines.push(`${i + 1}. ${t}`));
        }
        return lines.join('\n');
    }

    function buildRecommendedTextsText(subjectName, texts) {
        const lines = [];
        lines.push(subjectName.toUpperCase() + ' — RECOMMENDED TEXTS (JAMB SYLLABUS)');
        lines.push(SOURCE_NOTE);
        lines.push(AI_NOTE);
        lines.push('');
        texts.forEach((t, i) => lines.push(`${i + 1}. ${t}`));
        return lines.join('\n');
    }

    function downloadSyllabusPDF(subjectData) {
        const filename = `${slugify(subjectData.name)}-jamb-syllabus`;
        return ensureJsPDF()
            .then(() => buildSyllabusDoc(subjectData).save(filename + '.pdf'))
            .catch(() => downloadBlob(filename + '.txt', buildSyllabusText(subjectData), 'text/plain'));
    }

    function downloadRecommendedTextsPDF(subjectName, texts) {
        const filename = `${slugify(subjectName)}-recommended-texts`;
        return ensureJsPDF()
            .then(() => buildRecommendedTextsDoc(subjectName, texts).save(filename + '.pdf'))
            .catch(() => downloadBlob(filename + '.txt', buildRecommendedTextsText(subjectName, texts), 'text/plain'));
    }

    window.AceJAMBExport = {
        downloadSyllabusPDF,
        downloadRecommendedTextsPDF
    };
})();
