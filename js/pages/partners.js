// ======================================== */
// PARTNERS PAGE - Ace Varsity JAMB
// Loads partners from Supabase (public.partners)
// ======================================== */

(function () {
    'use strict';

    const SOCIAL_FIELDS = [
        { key: 'whatsapp', icon: 'fab fa-whatsapp', label: 'WhatsApp', className: 'social-whatsapp' },
        { key: 'facebook', icon: 'fab fa-facebook-f', label: 'Facebook', className: 'social-facebook' },
        { key: 'tiktok', icon: 'fab fa-tiktok', label: 'TikTok', className: 'social-tiktok' },
        { key: 'instagram', icon: 'fab fa-instagram', label: 'Instagram', className: 'social-instagram' },
        { key: 'x', icon: 'fab fa-twitter', label: 'X (Twitter)', className: 'social-x' },
        { key: 'linkedin', icon: 'fab fa-linkedin-in', label: 'LinkedIn', className: 'social-linkedin' }
    ];

    function initialsOf(name) {
        return (name || 'A')
            .split(' ')
            .filter(Boolean)
            .map(n => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2) || 'A';
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str == null ? '' : String(str);
        return div.innerHTML;
    }

    function buildSocialLinks(partner) {
        let html = '';

        SOCIAL_FIELDS.forEach(field => {
            const value = partner[field.key];
            if (value) {
                html += `<a href="${escapeHtml(value)}" target="_blank" rel="noopener noreferrer" class="social-link ${field.className}" aria-label="${field.label}">
                    <i class="${field.icon}"></i>
                </a>`;
            }
        });

        if (partner.other_url) {
            html += `<a href="${escapeHtml(partner.other_url)}" target="_blank" rel="noopener noreferrer" class="social-link social-other" aria-label="${escapeHtml(partner.other_label || 'More')}">
                <i class="fas fa-link"></i>
            </a>`;
        }

        return html;
    }

    function renderCard(partner) {
        const logo = partner.logo_url
            ? `<img src="${escapeHtml(partner.logo_url)}" alt="${escapeHtml(partner.name)}" loading="lazy" />`
            : `<span class="partner-card-initials">${escapeHtml(initialsOf(partner.name))}</span>`;

        const socials = buildSocialLinks(partner);
        const nameBlock = partner.website_url
            ? `<a href="${escapeHtml(partner.website_url)}" target="_blank" rel="noopener noreferrer" class="partner-card-name">${escapeHtml(partner.name)}</a>`
            : `<h3 class="partner-card-name">${escapeHtml(partner.name)}</h3>`;

        return `
            <article class="partner-card reveal-up">
                <div class="partner-card-logo">${logo}</div>
                ${nameBlock}
                ${partner.partner_type ? `<span class="partner-card-type">${escapeHtml(partner.partner_type)}</span>` : ''}
                ${partner.description ? `<p class="partner-card-desc">${escapeHtml(partner.description)}</p>` : ''}
                ${socials ? `<div class="partner-card-socials">${socials}</div>` : ''}
            </article>
        `;
    }

    function showState(state) {
        const loading = document.getElementById('partnersLoading');
        const empty = document.getElementById('partnersEmpty');
        const error = document.getElementById('partnersError');
        const grid = document.getElementById('partnersGrid');

        [loading, empty, error, grid].forEach(el => { if (el) el.hidden = true; });

        if (state === 'loading' && loading) loading.hidden = false;
        if (state === 'empty' && empty) empty.hidden = false;
        if (state === 'error' && error) error.hidden = false;
        if (state === 'grid' && grid) grid.hidden = false;
    }

    async function loadPartners() {
        showState('loading');

        if (!window.sb) {
            showState('error');
            return;
        }

        const { data, error } = await window.sb
            .from('partners')
            .select('*')
            .eq('is_active', true)
            .order('display_order', { ascending: true });

        if (error) {
            console.error('Failed to load partners:', error);
            showState('error');
            return;
        }

        if (!data || data.length === 0) {
            showState('empty');
            return;
        }

        const grid = document.getElementById('partnersGrid');
        grid.innerHTML = data.map(renderCard).join('');
        showState('grid');

        if (window.initReveal) window.initReveal();
    }

    document.addEventListener('DOMContentLoaded', loadPartners);
})();
