// ======================================== */
// LEGAL PAGES (Terms, Disclaimer, Copyright, Accessibility) - Ace Varsity JAMB
// Replaces the four near-identical per-page scripts.
// - "Last Updated" is static HTML (the old scripts overwrote it with today's date).
// - No single-character keyboard shortcuts (WCAG 2.1.4).
// - Anchor scrolling is handled in CSS (scroll-margin-top + scroll-behavior).
// ======================================== */

(function () {
    'use strict';

    // ======================================== */
    // POINTS: 3 XP for visiting a legal page, +5 XP more for spending
    // 40+ seconds on it. Both are capped at once per page per day
    // server-side (see recordPointEvent / record_point_event RPC).
    // ======================================== */
    var legalPageSlug = (window.location.pathname.split('/').pop() || 'legal').replace(/\.html?$/i, '') || 'index';
    if (typeof window.recordPointEvent === 'function') {
        window.recordPointEvent('legal_page_view', legalPageSlug);
        setTimeout(function () {
            if (document.visibilityState === 'visible') {
                window.recordPointEvent('legal_page_engaged', legalPageSlug);
            }
        }, 40000);
    }

    // "On this page" starts open on wide screens, closed on phones.
    var toc = document.querySelector('.legal-toc details');
    var wide = window.matchMedia && window.matchMedia('(min-width: 769px)');
    if (toc && wide && wide.matches) toc.open = true;

    // Print / Save as PDF (both use the browser print dialog)
    var status = document.getElementById('legalActionStatus');
    document.querySelectorAll('[data-legal-action]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            if (status) {
                status.textContent = btn.getAttribute('data-legal-action') === 'pdf'
                    ? 'In the print window, choose "Save as PDF" as the destination.'
                    : '';
            }
            window.print();
        });
    });

    // Make sure collapsed guides are expanded on paper, then restore them.
    var reopened = [];
    window.addEventListener('beforeprint', function () {
        document.querySelectorAll('main details:not([open])').forEach(function (d) {
            d.open = true;
            reopened.push(d);
        });
    });
    window.addEventListener('afterprint', function () {
        reopened.forEach(function (d) { d.open = false; });
        reopened = [];
    });
})();
