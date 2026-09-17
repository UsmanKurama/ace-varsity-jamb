// ======================================== */
// TEAM PAGE - Ace Varsity JAMB
// Loads team members from Supabase (public.team_members)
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

    function buildSocialLinks(member) {
        let html = '';

        SOCIAL_FIELDS.forEach(field => {
            const value = member[field.key];
            if (value) {
                html += `<a href="${escapeHtml(value)}" target="_blank" rel="noopener noreferrer" class="social-link ${field.className}" aria-label="${field.label}">
                    <i class="${field.icon}"></i>
                </a>`;
            }
        });

        if (member.other_url) {
            html += `<a href="${escapeHtml(member.other_url)}" target="_blank" rel="noopener noreferrer" class="social-link social-other" aria-label="${escapeHtml(member.other_label || 'More')}">
                <i class="fas fa-link"></i>
            </a>`;
        }

        return html;
    }

    function renderCard(member) {
        const photo = member.photo_url
            ? `<img src="${escapeHtml(member.photo_url)}" alt="${escapeHtml(member.full_name)}" loading="lazy" />`
            : `<span class="team-card-initials">${escapeHtml(initialsOf(member.full_name))}</span>`;

        const socials = buildSocialLinks(member);

        return `
            <article class="team-card reveal-up">
                <div class="team-card-photo">${photo}</div>
                <h3 class="team-card-name">${escapeHtml(member.full_name)}</h3>
                ${member.role ? `<p class="team-card-role">${escapeHtml(member.role)}</p>` : ''}
                ${member.bio ? `<p class="team-card-bio">${escapeHtml(member.bio)}</p>` : ''}
                ${socials ? `<div class="team-card-socials">${socials}</div>` : ''}
            </article>
        `;
    }

    function showState(state) {
        const loading = document.getElementById('teamLoading');
        const empty = document.getElementById('teamEmpty');
        const error = document.getElementById('teamError');
        const grid = document.getElementById('teamGrid');

        [loading, empty, error, grid].forEach(el => { if (el) el.hidden = true; });

        if (state === 'loading' && loading) loading.hidden = false;
        if (state === 'empty' && empty) empty.hidden = false;
        if (state === 'error' && error) error.hidden = false;
        if (state === 'grid' && grid) grid.hidden = false;
    }

    async function loadTeam() {
        showState('loading');

        if (!window.sb) {
            showState('error');
            return;
        }

        const { data, error } = await window.sb
            .from('team_members')
            .select('*')
            .eq('is_active', true)
            .order('display_order', { ascending: true });

        if (error) {
            console.error('Failed to load team members:', error);
            showState('error');
            return;
        }

        if (!data || data.length === 0) {
            showState('empty');
            return;
        }

        const grid = document.getElementById('teamGrid');
        grid.innerHTML = data.map(renderCard).join('');
        showState('grid');

        if (window.initReveal) window.initReveal();
    }

    document.addEventListener('DOMContentLoaded', loadTeam);
})();
