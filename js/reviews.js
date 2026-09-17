// ======================================== */
// REVIEWS & RATINGS - Ace Varsity JAMB
// Shared module used by the landing page (public display) and the
// dashboard (submit/edit your own review).
// ======================================== */

window.AceReviews = (function () {
    'use strict';

    function starsHtml(rating, size) {
        let html = '';
        for (let i = 1; i <= 5; i++) {
            html += `<i class="fa-star ${i <= rating ? 'fas' : 'far'}"></i>`;
        }
        return `<span class="star-rating-display" style="${size ? `font-size:${size}` : ''}" aria-label="${rating} out of 5 stars">${html}</span>`;
    }

    function initialsOf(name) {
        return (name || 'U').split(' ').filter(Boolean).map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';
    }

    function timeAgo(dateStr) {
        const diff = Date.now() - new Date(dateStr).getTime();
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        if (days < 1) return 'Today';
        if (days === 1) return '1 day ago';
        if (days < 30) return `${days} days ago`;
        const months = Math.floor(days / 30);
        if (months < 12) return `${months} month${months > 1 ? 's' : ''} ago`;
        const years = Math.floor(months / 12);
        return `${years} year${years > 1 ? 's' : ''} ago`;
    }

    // ---------------- PUBLIC REVIEW LIST ----------------
    async function renderReviewList(containerId, limit) {
        const container = document.getElementById(containerId);
        if (!container || !window.sb) return;

        try {
            let query = window.sb.from('reviews_public').select('full_name, avatar_url, rating, review_text, created_at').order('created_at', { ascending: false });
            // Always cap the request — explicit limit if given, otherwise a safe default
            // so a future caller can't accidentally pull the entire reviews table.
            query = query.limit(limit || 50);
            const { data, error } = await query;
            if (error) throw error;

            if (!data || data.length === 0) {
                container.innerHTML = `
                    <div class="reviews-empty-state">
                        <i class="fas fa-comment-dots" aria-hidden="true"></i>
                        <p>No reviews yet &mdash; be the first to share your experience!</p>
                    </div>
                `;
                return;
            }

            container.innerHTML = data.map(r => {
                const initials = initialsOf(r.full_name);
                const avatarStyle = r.avatar_url
                    ? ''
                    : (window.avatarGradient ? `background:${window.avatarGradient(r.full_name)};` : 'background:#10B981;');
                const avatarInner = r.avatar_url
                    ? `<img src="${r.avatar_url}" alt="" width="40" height="40" loading="lazy" />`
                    : initials;
                return `
                    <div class="review-card hover-lift">
                        <div class="review-card-header">
                            <div class="review-card-avatar" style="${avatarStyle}">${avatarInner}</div>
                            <div>
                                <div class="review-card-name">${r.full_name || 'Ace Varsity JAMB Student'}</div>
                                <div class="review-card-date">${timeAgo(r.created_at)}</div>
                            </div>
                        </div>
                        ${starsHtml(r.rating)}
                        ${r.review_text ? `<p class="review-card-text">${r.review_text}</p>` : ''}
                    </div>
                `;
            }).join('');
        } catch (err) {
            console.error('Failed to load reviews:', err);
            container.innerHTML = `<div class="reviews-empty-state"><p>Couldn't load reviews right now.</p></div>`;
        }
    }

    // ---------------- SUBMIT / EDIT YOUR OWN REVIEW ----------------
    function initReviewForm(formContainerId) {
        const container = document.getElementById(formContainerId);
        if (!container || !window.sb) return;

        let selectedRating = 0;

        function renderStars(justSelected) {
            const starsEl = container.querySelector('.star-rating-input');
            if (!starsEl) return;
            starsEl.innerHTML = '';
            for (let i = 5; i >= 1; i--) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.setAttribute('aria-label', `${i} star${i > 1 ? 's' : ''}`);
                const isJustSelected = justSelected && i === selectedRating;
                btn.innerHTML = `<i class="fas fa-star${isJustSelected ? ' icon-pop-on' : ''}" aria-hidden="true"></i>`;
                btn.classList.toggle('filled', i <= selectedRating);
                btn.addEventListener('click', () => {
                    selectedRating = i;
                    renderStars(true);
                });
                starsEl.appendChild(btn);
            }
        }

        async function loadExistingReview(userId) {
            const { data } = await window.sb.from('reviews').select('rating, review_text').eq('user_id', userId).single();
            if (data) {
                selectedRating = data.rating;
                const textarea = container.querySelector('textarea');
                if (textarea) textarea.value = data.review_text || '';
                const submitBtn = container.querySelector('button[type="submit"]');
                if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-pen" aria-hidden="true"></i> Update Review';
            }
            renderStars();
        }

        async function handleSubmit(e) {
            e.preventDefault();
            const statusEl = container.querySelector('.review-form-status');
            const submitBtn = container.querySelector('button[type="submit"]');
            const textarea = container.querySelector('textarea');

            if (selectedRating < 1) {
                if (statusEl) { statusEl.textContent = 'Please select a star rating.'; statusEl.className = 'review-form-status error'; }
                return;
            }

            const { data: userData } = await window.sb.auth.getUser();
            const user = userData && userData.user;
            if (!user) {
                window.location.href = '/auth/login.html?redirect=' + encodeURIComponent(window.location.pathname);
                return;
            }

            if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<i class="fas fa-circle-notch fa-spin" aria-hidden="true"></i> Saving&hellip;'; }

            try {
                const { error } = await window.sb.from('reviews').upsert({
                    user_id: user.id,
                    rating: selectedRating,
                    review_text: textarea ? textarea.value.trim() : null
                }, { onConflict: 'user_id' });
                if (error) throw error;

                if (statusEl) { statusEl.textContent = 'Thanks for your feedback!'; statusEl.className = 'review-form-status success'; }
                if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-pen" aria-hidden="true"></i> Update Review';
            } catch (err) {
                console.error('Failed to save review:', err);
                if (statusEl) { statusEl.textContent = 'Something went wrong. Please try again.'; statusEl.className = 'review-form-status error'; }
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        }

        renderStars();
        const form = container.querySelector('form');
        if (form) form.addEventListener('submit', handleSubmit);

        if (typeof window.getCurrentUser === 'function') {
            window.getCurrentUser().then(({ user }) => {
                if (user) loadExistingReview(user.id);
            });
        }
    }

    return { renderReviewList, initReviewForm, starsHtml };
})();
