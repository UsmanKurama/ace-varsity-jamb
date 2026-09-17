// ======================================== */
// NOVELS PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // LIVE NOVELS DATA — loaded from Supabase
    // ======================================== */
    let novelsData = [];

    async function loadNovels() {
        const { data, error } = await window.sb
            .from('novels')
            .select('id, client_key, title, author, year, cover_emoji, color, description, characters, themes, literary_devices, summary, chapters, questions_count, created_at')
            .order('created_at', { ascending: false })
            .limit(500);

        if (error) {
            console.error('Failed to load novels:', error);
            novelsData = [];
            return;
        }

        novelsData = (data || []).map(n => ({
            id: n.client_key || n.id,
            dbId: n.id,
            title: n.title,
            author: n.author,
            year: n.year,
            cover: n.cover_emoji,
            color: n.color,
            description: n.description,
            characters: n.characters || [],
            themes: n.themes || [],
            literaryDevices: n.literary_devices || [],
            summary: n.summary,
            chapters: n.chapters || [],
            questions: n.questions_count || 0,
            slug: n.client_key
        }));

        // Reflect real counts in the hero stats instead of hardcoded numbers.
        const countEl = document.getElementById('novelsCountStat');
        const questionsEl = document.getElementById('novelsQuestionsStat');
        if (countEl) countEl.textContent = novelsData.length.toLocaleString();
        if (questionsEl) {
            const totalQuestions = novelsData.reduce((sum, n) => sum + (n.questions || 0), 0);
            questionsEl.textContent = totalQuestions.toLocaleString() + (totalQuestions > 0 ? '+' : '');
        }
    }


    // ======================================== */
    // STATE
    // ======================================== */
    let currentSearch = '';

    // ======================================== */
    // DOM ELEMENTS
    // ======================================== */
    const novelsGrid = document.getElementById('novelsGrid');
    const noResults = document.getElementById('noResults');
    const clearSearchBtn = document.getElementById('clearSearch');
    const searchInput = document.createElement('input');
    searchInput.id = 'novelSearch';
    searchInput.placeholder = 'Search novels by title or author...';
    searchInput.className = 'novel-search';

    // Insert search input after section header
    const sectionHeader = document.querySelector('.section-header');
    if (sectionHeader) {
        const searchWrapper = document.createElement('div');
        searchWrapper.className = 'search-wrapper';
        searchWrapper.innerHTML = `
            <div class="novel-search-container">
                <i class="fas fa-search"></i>
                <input type="text" id="novelSearch" placeholder="Search novels by title or author..." />
            </div>
        `;
        sectionHeader.after(searchWrapper);
    }

    const searchInputEl = document.getElementById('novelSearch');

    // ======================================== */
    // MODAL ELEMENTS
    // ======================================== */
    const modal = document.getElementById('novelModal');
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');
    const closeModal = document.getElementById('closeModal');

    // ======================================== */
    // RENDER NOVELS
    // ======================================== */
    function renderNovels(searchTerm = '') {
        const query = searchTerm.toLowerCase().trim();
        
        const filtered = novelsData.filter(novel => {
            if (!query) return true;
            return novel.title.toLowerCase().includes(query) ||
                   novel.author.toLowerCase().includes(query) ||
                   novel.description.toLowerCase().includes(query);
        });

        if (filtered.length === 0) {
            noResults.style.display = 'block';
            novelsGrid.innerHTML = '';
            return;
        }
        noResults.style.display = 'none';

        novelsGrid.innerHTML = filtered.map(novel => `
            <div class="novel-card hover-lift" data-id="${novel.id}">
                <div class="novel-card-cover" style="background: ${novel.color}15;">
                    <span class="novel-cover-icon">${novel.cover}</span>
                </div>
                <div class="novel-card-content">
                    <h3 class="novel-title">${novel.title}</h3>
                    <p class="novel-author"><i class="fas fa-user"></i> ${novel.author}</p>
                    <p class="novel-year"><i class="fas fa-calendar-alt"></i> ${novel.year}</p>
                    <p class="novel-description">${novel.description.substring(0, 120)}${novel.description.length > 120 ? '...' : ''}</p>
                    <div class="novel-card-footer">
                        <span class="novel-questions"><i class="fas fa-question-circle"></i> ${novel.questions} questions</span>
                        <button class="btn btn-sm btn-primary view-novel" data-id="${novel.id}">
                            <i class="fas fa-eye"></i> View Details
                        </button>
                    </div>
                </div>
            </div>
        `).join('');

        // Add click events to view buttons
        document.querySelectorAll('.view-novel').forEach(btn => {
            btn.addEventListener('click', function() {
                const id = this.dataset.id;
                const novel = novelsData.find(n => n.id === id);
                if (novel) {
                    openNovelModal(novel);
                }
            });
        });
    }

    // ======================================== */
    // OPEN NOVEL MODAL
    // ======================================== */
    function openNovelModal(novel) {
        modalTitle.textContent = `${novel.title} - ${novel.author}`;
        
        modalBody.innerHTML = `
            <div class="novel-detail">
                <div class="novel-detail-header">
                    <div class="novel-detail-cover" style="background: ${novel.color}15;">
                        <span style="font-size: 4rem;">${novel.cover}</span>
                    </div>
                    <div class="novel-detail-info">
                        <p class="novel-detail-year"><i class="fas fa-calendar-alt"></i> ${novel.year}</p>
                        <p class="novel-detail-questions"><i class="fas fa-question-circle"></i> ${novel.questions} Practice Questions</p>
                    </div>
                </div>
                
                <div class="novel-detail-section">
                    <h4><i class="fas fa-align-left"></i> Summary</h4>
                    <p>${novel.summary}</p>
                </div>

                <div class="novel-detail-section">
                    <h4><i class="fas fa-users"></i> Characters</h4>
                    <div class="novel-characters">
                        ${novel.characters.map(char => `
                            <div class="character-item">
                                <strong>${char.name}</strong>
                                <p>${char.description}</p>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <div class="novel-detail-section">
                    <h4><i class="fas fa-palette"></i> Themes</h4>
                    <div class="novel-themes">
                        ${novel.themes.map(theme => `
                            <span class="theme-tag">${theme}</span>
                        `).join('')}
                    </div>
                </div>

                <div class="novel-detail-section">
                    <h4><i class="fas fa-feather-alt"></i> Literary Devices</h4>
                    <div class="novel-devices">
                        ${novel.literaryDevices.map(device => `
                            <div class="device-item">
                                <strong>${device.device}</strong>
                                <p>${device.description}</p>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <div class="novel-detail-section">
                    <h4><i class="fas fa-list-ol"></i> Chapters</h4>
                    <ul class="novel-chapters">
                        ${novel.chapters.map(chapter => `
                            <li>${chapter}</li>
                        `).join('')}
                    </ul>
                </div>

                <div class="novel-detail-actions">
                    <a href="/practice/configure.html?difficulty=easy&subject=literature-in-english" class="btn btn-primary">
                        <i class="fas fa-play"></i> Practice Questions
                    </a>
                    <a href="/syllabus/english.html" class="btn btn-outline">
                        <i class="fas fa-list-check"></i> View Syllabus
                    </a>
                </div>
            </div>
        `;

        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    // ======================================== */
    // CLOSE MODAL
    // ======================================== */
    function closeNovelModal() {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }

    // ======================================== */
    // EVENT LISTENERS
    // ======================================== */
    if (closeModal) {
        closeModal.addEventListener('click', closeNovelModal);
    }

    modal.addEventListener('click', function(e) {
        if (e.target === this) {
            closeNovelModal();
        }
    });

    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            if (modal.classList.contains('active')) {
                closeNovelModal();
            }
        }
    });

    // Search functionality
    if (searchInputEl) {
        searchInputEl.addEventListener('input', function() {
            currentSearch = this.value.trim();
            renderNovels(currentSearch);
        });
    }

    // Clear search
    if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', function() {
            if (searchInputEl) {
                searchInputEl.value = '';
                currentSearch = '';
                renderNovels('');
            }
        });
    }

    // ======================================== */
    // KEYBOARD SHORTCUTS
    // ======================================== */
    document.addEventListener('keydown', function(e) {
        // Ctrl+K or Cmd+K to focus search
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            if (searchInputEl) {
                searchInputEl.focus();
                searchInputEl.select();
            }
        }
        
        // Escape to clear search
        if (e.key === 'Escape' && searchInputEl && document.activeElement === searchInputEl) {
            searchInputEl.value = '';
            currentSearch = '';
            renderNovels('');
            searchInputEl.blur();
        }
    });

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Novels Page');
    console.log('Press Ctrl+K to search for novels');

    // ======================================== */
    // SKELETON LOADER — shown while loadNovels() is in flight
    // ======================================== */
    function renderNovelsSkeleton() {
        if (!novelsGrid) return;
        novelsGrid.innerHTML = Array.from({ length: 6 }).map(() => `
            <div class="novel-card" aria-hidden="true">
                <div class="novel-card-cover skeleton" style="height:100px;"></div>
                <div class="novel-card-content">
                    <div class="skeleton" style="width:75%;height:1.1rem;margin-bottom:0.5rem;"></div>
                    <div class="skeleton" style="width:50%;height:0.85rem;margin-bottom:0.4rem;"></div>
                    <div class="skeleton" style="width:40%;height:0.85rem;margin-bottom:0.5rem;"></div>
                    <div class="skeleton" style="width:100%;height:0.8rem;margin-bottom:0.25rem;"></div>
                    <div class="skeleton" style="width:80%;height:0.8rem;"></div>
                </div>
            </div>
        `).join('');
    }

    // ======================================== */
    // INITIALIZE
    // ======================================== */
    (async function initNovels() {
        renderNovelsSkeleton();
        await loadNovels();

        // Deep-link support: ?q=keyword prefills the search box; ?item=client_key
        // opens that novel's detail modal directly. Both are used by the
        // site-wide navbar search (js/search.js) so a result click lands
        // exactly where the person expects instead of just the grid.
        const params = new URLSearchParams(window.location.search);
        const qParam = params.get('q');
        if (qParam) {
            currentSearch = qParam;
            if (searchInputEl) searchInputEl.value = qParam;
        }

        renderNovels(currentSearch);

        const itemKey = params.get('item');
        if (itemKey) {
            const novel = novelsData.find(n => n.id === itemKey);
            if (novel) openNovelModal(novel);
        }
    })();

})();