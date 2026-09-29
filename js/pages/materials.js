// ======================================== */
// MATERIALS PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // LIVE MATERIALS DATA — loaded from Supabase
    // ======================================== */
    let materialsData = [];

    async function loadMaterials() {
        // get_materials_list() (see supabase/phase-l-subscriptions.sql)
        // returns every material row for browsing, but nulls `content`
        // and `file_url` for anything above the caller's plan and flags
        // it `locked: true` — the actual gate lives server-side, this is
        // just consuming it.
        const { data, error } = await window.sb.rpc('get_materials_list');

        if (error) {
            console.error('Failed to load materials:', error);
            materialsData = [];
            return;
        }

        materialsData = (data || []).map(m => ({
            id: m.client_key || m.id,
            dbId: m.id,
            title: m.title,
            category: m.category,
            subject: m.subject_name,
            icon: m.icon,
            color: m.color,
            description: m.description,
            content: m.content,
            tags: m.tags || [],
            author: 'Ace Varsity JAMB Team',
            date: m.created_at,
            downloads: m.downloads || 0,
            slug: m.client_key,
            accessLevel: m.access_level || 'basic',
            locked: !!m.locked
        }));
    }


    // ======================================== */
    // STATE
    // ======================================== */
    let currentFilter = 'all';
    let currentSearch = '';

    // ======================================== */
    // DOM ELEMENTS
    // ======================================== */
    const materialsGrid = document.getElementById('materialsGrid');
    const noResults = document.getElementById('noResults');
    const materialCount = document.getElementById('materialCount');
    const searchInput = document.getElementById('materialsSearch');
    const filterButtons = document.querySelectorAll('.filter-btn');
    const clearFiltersBtn = document.getElementById('clearFilters');

    // ======================================== */
    // RENDER MATERIALS
    // ======================================== */
    function renderMaterials() {
        const searchTerm = currentSearch.toLowerCase().trim();
        
        const filtered = materialsData.filter(material => {
            // Filter by category
            if (currentFilter !== 'all' && material.category !== currentFilter) {
                return false;
            }
            
            // Filter by search
            if (searchTerm) {
                return material.title.toLowerCase().includes(searchTerm) ||
                       material.subject.toLowerCase().includes(searchTerm) ||
                       material.description.toLowerCase().includes(searchTerm) ||
                       material.tags.some(tag => tag.toLowerCase().includes(searchTerm));
            }
            
            return true;
        });

        // Update count
        if (materialCount) {
            materialCount.textContent = filtered.length;
        }

        // Show/hide no results
        if (filtered.length === 0) {
            noResults.style.display = 'block';
            materialsGrid.innerHTML = '';
            return;
        }
        noResults.style.display = 'none';

        const categoryLabels = {
            notes: 'Study Notes',
            summaries: 'Summaries',
            revision: 'Revision Guides',
            tips: 'Exam Tips',
            resources: 'Resources'
        };

        const categoryColors = {
            notes: '#1E3A8A',
            summaries: '#059669',
            revision: '#7C3AED',
            tips: '#F59E0B',
            resources: '#D97706'
        };

        materialsGrid.innerHTML = filtered.map(material => `
            <div class="material-card hover-lift" data-category="${material.category}">
                <div class="material-card-icon" style="background: ${material.color}15; color: ${material.color};">
                    <i class="fas ${material.icon}"></i>
                </div>
                <div class="material-card-content">
                    <span class="material-category" style="background: ${categoryColors[material.category]}20; color: ${categoryColors[material.category]};">
                        ${categoryLabels[material.category] || material.category}
                    </span>
                    <h3 class="material-title">${material.title}${material.locked ? ` <span class="lock-badge" data-upgrade-feature="${material.accessLevel === 'premium' ? 'materials_premium' : 'materials_full'}" title="Requires an upgrade"><i class="fas fa-lock"></i></span>` : ''}</h3>
                    <p class="material-subject"><i class="fas fa-book"></i> ${material.subject}</p>
                    <p class="material-description">${material.description}</p>
                    <div class="material-tags">
                        ${material.tags.map(tag => `
                            <span class="material-tag">#${tag}</span>
                        `).join('')}
                    </div>
                    <div class="material-footer">
                        <span class="material-downloads">
                            <i class="fas fa-download"></i> ${material.downloads.toLocaleString()} downloads
                        </span>
                        <button class="btn btn-sm btn-primary view-material" data-id="${material.id}">
                            <i class="fas fa-eye"></i> View
                        </button>
                    </div>
                </div>
            </div>
        `).join('');

        // Add click events to view buttons
        document.querySelectorAll('.view-material').forEach(btn => {
            btn.addEventListener('click', function() {
                const id = this.dataset.id;
                const material = materialsData.find(m => m.id === id);
                if (material) {
                    openMaterialModal(material);
                }
            });
        });
    }

    // ======================================== */
    // MATERIAL DETAIL MODAL
    // ======================================== */
    function openMaterialModal(material) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay material-modal-overlay active';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');

        const categoryLabels = {
            notes: 'Study Notes',
            summaries: 'Summaries',
            revision: 'Revision Guides',
            tips: 'Exam Tips',
            resources: 'Resources'
        };

        modal.innerHTML = `
            <div class="modal material-modal">
                <div class="modal-header">
                    <h3 class="modal-title">${material.title}</h3>
                    <button class="modal-close" aria-label="Close modal">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="material-detail">
                        <div class="material-detail-header">
                            <div class="material-detail-icon" style="background: ${material.color}15; color: ${material.color};">
                                <i class="fas ${material.icon}"></i>
                            </div>
                            <div class="material-detail-info">
                                <span class="material-detail-category" style="background: ${material.color}20; color: ${material.color};">
                                    ${categoryLabels[material.category] || material.category}
                                </span>
                                <p class="material-detail-subject"><i class="fas fa-book"></i> ${material.subject}</p>
                                <p class="material-detail-author"><i class="fas fa-user"></i> ${material.author}</p>
                                <p class="material-detail-date"><i class="fas fa-calendar-alt"></i> ${new Date(material.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
                                <p class="material-detail-downloads"><i class="fas fa-download"></i> ${material.downloads.toLocaleString()} downloads</p>
                            </div>
                        </div>
                        
                        <div class="material-detail-section">
                            <h4><i class="fas fa-align-left"></i> Description</h4>
                            <p>${material.locked
                                ? `<i class="fas fa-lock"></i> This material requires the ${material.accessLevel === 'premium' ? 'Premium' : 'Pro'} plan. Upgrade to unlock the full description and content.`
                                : material.content}</p>
                        </div>

                        <div class="material-detail-section">
                            <h4><i class="fas fa-tags"></i> Topics Covered</h4>
                            <div class="material-detail-tags">
                                ${material.tags.map(tag => `
                                    <span class="material-detail-tag">${tag}</span>
                                `).join('')}
                            </div>
                        </div>

                        <div class="material-detail-actions">
                            <button class="btn btn-primary view-material-content" data-id="${material.id}">
                                <i class="fas fa-book-open"></i> View Content
                            </button>
                            <button class="btn btn-outline download-material" data-id="${material.id}">
                                <i class="fas fa-download"></i> Download
                            </button>
                            <button class="btn btn-outline share-material" data-id="${material.id}">
                                <i class="fas fa-share-alt"></i> Share
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        document.body.style.overflow = 'hidden';

        // Close modal
        const closeModal = modal.querySelector('.modal-close');
        closeModal.addEventListener('click', function() {
            modal.remove();
            document.body.style.overflow = '';
        });

        modal.addEventListener('click', function(e) {
            if (e.target === this) {
                modal.remove();
                document.body.style.overflow = '';
            }
        });

        // View content
        const viewBtn = modal.querySelector('.view-material-content');
        if (viewBtn) {
            viewBtn.addEventListener('click', function() {
                if (material.locked && typeof window.showUpgradePrompt === 'function') {
                    window.showUpgradePrompt(material.accessLevel === 'premium' ? 'materials_premium' : 'materials_full');
                    return;
                }
                showToast(`"${material.title}"- Content will be available in the full version.`, 'info');
            });
        }

        // Download
        const downloadBtn = modal.querySelector('.download-material');
        if (downloadBtn) {
            downloadBtn.addEventListener('click', async function() {
                if (material.locked && typeof window.showUpgradePrompt === 'function') {
                    window.showUpgradePrompt(material.accessLevel === 'premium' ? 'materials_premium' : 'materials_full');
                    return;
                }
                showToast(`"${material.title}"- Download will be available in the full version.`, 'info');
                const newCount = (material.downloads || 0) + 1;
                material.downloads = newCount;
                const dbId = material.dbId;
                if (dbId) {
                    await window.sb.from('materials').update({ downloads: newCount }).eq('id', dbId);
                }
            });
        }

        // Share
        const shareBtn = modal.querySelector('.share-material');
        if (shareBtn) {
            shareBtn.addEventListener('click', function() {
                const text = `Check out "${material.title}"on Ace Varsity JAMB! ${window.location.origin}/materials/`;
                navigator.clipboard.writeText(text).then(() => {
                    showToast('Link copied to clipboard!', 'success');
                }).catch(() => {
                    showToast('Share this material with your friends!', 'info');
                });
            });
        }

        // Escape key to close
        const escHandler = function(e) {
            if (e.key === 'Escape') {
                modal.remove();
                document.body.style.overflow = '';
                document.removeEventListener('keydown', escHandler);
            }
        };
        document.addEventListener('keydown', escHandler);
    }

    // ======================================== */
    // TOAST NOTIFICATION
    // ======================================== */
    const TOAST_ICONS = {
        success: { icon: 'fa-circle-check', color: '#10B981' },
        warning: { icon: 'fa-triangle-exclamation', color: '#F59E0B' },
        error: { icon: 'fa-circle-exclamation', color: '#EF4444' },
        info: { icon: 'fa-circle-info', color: 'var(--primary-gold, #F59E0B)' }
    };

    function showToast(message, type = 'info') {
        const toast = document.getElementById('toastMsg');
        const toastText = document.getElementById('toastText');
        const toastIcon = document.getElementById('toastIcon');
        if (!toast || !toastText) return;

        toastText.textContent = message;
        if (toastIcon) {
            const iconInfo = TOAST_ICONS[type] || TOAST_ICONS.info;
            toastIcon.className = `fas ${iconInfo.icon}`;
            toastIcon.style.color = iconInfo.color;
        }
        toast.className = `newsletter-toast ${type}`;
        toast.style.display = 'flex';

        if (type === 'success') {
            toast.style.borderLeftColor = '#10B981';
            toast.style.background = 'rgba(16, 185, 129, 0.15)';
        } else {
            toast.style.borderLeftColor = 'var(--primary-gold)';
            toast.style.background = 'rgba(15, 25, 45, 0.95)';
        }

        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                toast.style.display = 'none';
            }, 300);
        }, 3000);
    }

    // ======================================== */
    // FILTER FUNCTIONALITY
    // ======================================== */
    filterButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            filterButtons.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            currentFilter = this.getAttribute('data-filter');
            renderMaterials();
        });
    });

    // ======================================== */
    // SEARCH FUNCTIONALITY
    // ======================================== */
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            currentSearch = this.value.trim();
            renderMaterials();
        });
    }

    // ======================================== */
    // CLEAR FILTERS
    // ======================================== */
    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener('click', function() {
            // Reset filter buttons
            filterButtons.forEach(b => b.classList.remove('active'));
            document.querySelector('.filter-btn[data-filter="all"]').classList.add('active');
            currentFilter = 'all';
            
            // Clear search
            if (searchInput) {
                searchInput.value = '';
                currentSearch = '';
            }
            
            renderMaterials();
        });
    }

    // ======================================== */
    // KEYBOARD SHORTCUTS
    // ======================================== */
    document.addEventListener('keydown', function(e) {
        // Ctrl+K or Cmd+K to focus search
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            if (searchInput) {
                searchInput.focus();
                searchInput.select();
            }
        }
        
        // Escape to clear search
        if (e.key === 'Escape' && searchInput && document.activeElement === searchInput) {
            searchInput.value = '';
            currentSearch = '';
            renderMaterials();
            searchInput.blur();
        }
    });

    // ======================================== */
    // TRACK MATERIAL VIEWS (Analytics)
    // ======================================== */
    function trackMaterialViews() {
        document.addEventListener('click', function(e) {
            const card = e.target.closest('.material-card');
            if (card) {
                const title = card.querySelector('.material-title')?.textContent || 'Unknown';
                console.log(`Viewed material: ${title}`);
                // TODO: Add analytics tracking
                // gtag('event', 'view_material', {
                //     material_title: title
                // });
            }
        });
    }

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Study Materials');
    console.log('Press Ctrl+K to search for materials');

    // ======================================== */
    // SKELETON LOADER — shown while loadMaterials() is in flight
    // ======================================== */
    function renderMaterialsSkeleton() {
        if (!materialsGrid) return;
        materialsGrid.innerHTML = Array.from({ length: 6 }).map(() => `
            <div class="material-card" aria-hidden="true">
                <div class="skeleton" style="width:44px;height:44px;border-radius:10px;margin-bottom:0.75rem;"></div>
                <div class="material-card-content">
                    <span class="skeleton" style="display:inline-block;width:80px;height:0.9rem;margin-bottom:0.5rem;"></span>
                    <div class="skeleton" style="width:85%;height:1.1rem;margin-bottom:0.5rem;"></div>
                    <div class="skeleton" style="width:60%;height:0.9rem;margin-bottom:0.5rem;"></div>
                    <div class="skeleton" style="width:100%;height:0.8rem;margin-bottom:0.25rem;"></div>
                    <div class="skeleton" style="width:90%;height:0.8rem;"></div>
                </div>
            </div>
        `).join('');
    }

    // ======================================== */
    // INITIALIZE
    // ======================================== */
    (async function initMaterials() {
        renderMaterialsSkeleton();
        await loadMaterials();

        // Deep-link support: ?subject=slug (e.g. linked from a subject's own page)
        const params = new URLSearchParams(window.location.search);
        const subjectSlug = params.get('subject');
        if (subjectSlug && window.sb) {
            try {
                const { data: subjectRow } = await window.sb
                    .from('subjects')
                    .select('name')
                    .eq('slug', subjectSlug)
                    .single();
                if (subjectRow && subjectRow.name) {
                    currentSearch = subjectRow.name;
                    if (searchInput) searchInput.value = subjectRow.name;
                }
            } catch (err) {
                console.error('Failed to resolve subject for materials filter:', err);
            }
        }

        // Deep-link support: ?q=keyword — prefills the on-page search box.
        // Used by the site-wide navbar search (js/search.js) when the
        // person picks a "view all materials matching…" result.
        const qParam = params.get('q');
        if (qParam) {
            currentSearch = qParam;
            if (searchInput) searchInput.value = qParam;
        }

        renderMaterials();
        trackMaterialViews();

        // Deep-link support: ?item=client_key — opens that material's detail
        // modal directly, so a site-wide search result can link straight to
        // it instead of just landing on the general materials grid.
        const itemKey = params.get('item');
        if (itemKey) {
            const material = materialsData.find(m => m.id === itemKey);
            if (material) openMaterialModal(material);
        }
    })();

})();