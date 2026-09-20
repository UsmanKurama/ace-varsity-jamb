// ======================================== */
// FAQ PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ========================================
    // FAQ ACCORDION TOGGLE
    // ========================================
    const faqItems = document.querySelectorAll('.faq-item');

    faqItems.forEach(item => {
        const question = item.querySelector('.faq-question');
        
        question.addEventListener('click', function() {
            const isActive = item.classList.contains('active');
            
            // Close all other items in the same category
            const categoryGroup = item.closest('.faq-category-group');
            if (categoryGroup) {
                const siblings = categoryGroup.querySelectorAll('.faq-item');
                siblings.forEach(sibling => {
                    if (sibling !== item && sibling.classList.contains('active')) {
                        sibling.classList.remove('active');
                        sibling.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
                    }
                });
            }
            
            // Toggle current item
            if (isActive) {
                item.classList.remove('active');
                question.setAttribute('aria-expanded', 'false');
            } else {
                item.classList.add('active');
                question.setAttribute('aria-expanded', 'true');
            }
        });
    });

    // ========================================
    // FAQ SEARCH
    // ========================================
    const searchInput = document.getElementById('faqSearch');
    const faqAccordion = document.getElementById('faqAccordion');
    const noResults = document.getElementById('faqNoResults');
    const clearSearchBtn = document.getElementById('faqClearSearch');
    const faqCount = document.getElementById('faqCount');

    if (searchInput) {
        searchInput.addEventListener('input', function() {
            const query = this.value.toLowerCase().trim();
            const allItems = faqAccordion.querySelectorAll('.faq-item');
            const allCategories = faqAccordion.querySelectorAll('.faq-category-group');
            let visibleCount = 0;

            // If query is empty, show everything
            if (query === '') {
                allItems.forEach(item => {
                    item.style.display = '';
                });
                allCategories.forEach(category => {
                    category.style.display = '';
                });
                noResults.style.display = 'none';
                if (faqCount) faqCount.textContent = allItems.length;
                return;
            }

            // Search through items
            allItems.forEach(item => {
                const question = item.querySelector('.faq-question span');
                const answer = item.querySelector('.faq-answer');
                const questionText = question ? question.textContent.toLowerCase() : '';
                const answerText = answer ? answer.textContent.toLowerCase() : '';
                
                const matches = questionText.includes(query) || answerText.includes(query);
                
                if (matches) {
                    item.style.display = '';
                    visibleCount++;
                    // Auto-expand matching items
                    if (!item.classList.contains('active')) {
                        item.classList.add('active');
                        item.querySelector('.faq-question').setAttribute('aria-expanded', 'true');
                    }
                } else {
                    item.style.display = 'none';
                    if (item.classList.contains('active')) {
                        item.classList.remove('active');
                        item.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
                    }
                }
            });

            // Show/hide categories with no visible items
            allCategories.forEach(category => {
                const visibleItems = category.querySelectorAll('.faq-item[style*="display: block"], .faq-item:not([style*="display: none"])');
                // Check if any items are visible (including items that might not have inline style)
                let hasVisible = false;
                category.querySelectorAll('.faq-item').forEach(item => {
                    if (item.style.display !== 'none') {
                        hasVisible = true;
                    }
                });
                category.style.display = hasVisible ? '' : 'none';
            });

            // Update count
            if (faqCount) faqCount.textContent = visibleCount;

            // Show/hide no results message
            if (visibleCount === 0) {
                noResults.style.display = 'block';
            } else {
                noResults.style.display = 'none';
            }
        });
    }

    // Clear search
    if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', function() {
            if (searchInput) {
                searchInput.value = '';
                searchInput.dispatchEvent(new Event('input'));
            }
        });
    }

    // ========================================
    // FAQ CATEGORY FILTER
    // ========================================
    const categoryBtns = document.querySelectorAll('.faq-category-btn');

    categoryBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const category = this.getAttribute('data-category');
            
            // Update active button
            categoryBtns.forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
            this.classList.add('active');
            this.setAttribute('aria-pressed', 'true');
            
            // Filter items
            const allItems = faqAccordion.querySelectorAll('.faq-item');
            const allCategories = faqAccordion.querySelectorAll('.faq-category-group');
            
            // Clear search if active
            if (searchInput && searchInput.value !== '') {
                searchInput.value = '';
            }
            
            if (category === 'all') {
                allItems.forEach(item => {
                    item.style.display = '';
                });
                allCategories.forEach(cat => {
                    cat.style.display = '';
                });
                // Close all items
                allItems.forEach(item => {
                    if (item.classList.contains('active')) {
                        item.classList.remove('active');
                        item.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
                    }
                });
                if (faqCount) faqCount.textContent = allItems.length;
                noResults.style.display = 'none';
                return;
            }
            
            // Filter by category
            allCategories.forEach(cat => {
                const catCategory = cat.getAttribute('data-category');
                if (catCategory === category) {
                    cat.style.display = '';
                    const items = cat.querySelectorAll('.faq-item');
                    items.forEach(item => {
                        item.style.display = '';
                    });
                } else {
                    cat.style.display = 'none';
                }
            });
            
            // Count visible items
            let visibleCount = 0;
            allItems.forEach(item => {
                if (item.style.display !== 'none') visibleCount++;
                // Close items
                if (item.classList.contains('active')) {
                    item.classList.remove('active');
                    item.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
                }
            });
            
            if (faqCount) faqCount.textContent = visibleCount;
            noResults.style.display = 'none';
        });
    });

    // ========================================
    // KEYBOARD SHORTCUTS
    // ========================================
    document.addEventListener('keydown', function(e) {
        // Ctrl+K or Cmd+K to focus search
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            if (searchInput) {
                searchInput.focus();
                searchInput.select();
            }
        }
        
        // Escape to clear search and blur
        if (e.key === 'Escape' && searchInput && document.activeElement === searchInput) {
            searchInput.value = '';
            searchInput.dispatchEvent(new Event('input'));
            searchInput.blur();
        }
    });

    // ========================================
    // DEEP LINKS: faq.html#some-question-id opens that answer
    // ========================================
    function openFromHash() {
        const id = decodeURIComponent(window.location.hash.slice(1));
        if (!id) return;
        const item = document.getElementById(id);
        if (!item || !item.classList.contains('faq-item')) return;

        // Make sure it is not hidden by a search or category filter
        item.style.display = '';
        const group = item.closest('.faq-category-group');
        if (group) group.style.display = '';

        item.classList.add('active');
        const q = item.querySelector('.faq-question');
        if (q) q.setAttribute('aria-expanded', 'true');
        setTimeout(function () { item.scrollIntoView({ block: 'start' }); }, 60);
    }
    openFromHash();
    window.addEventListener('hashchange', openFromHash);

    // ========================================
    // CONSOLE BRANDING
    // ========================================
    console.log('Ace Varsity JAMB - FAQ Page');
    console.log('Find answers to all your JAMB preparation questions.');
    console.log('Press Ctrl+K to search');

})();