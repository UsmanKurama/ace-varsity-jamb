// ======================================== */
// DISCLAIMER PAGE - Ace Varsity JAMB
// ======================================== */

(function() {
    'use strict';

    // ======================================== */
    // LAST UPDATED DATE
    // ======================================== */
    const lastUpdatedElement = document.getElementById('lastUpdatedDate');
    if (lastUpdatedElement) {
        const now = new Date();
        const options = { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        };
        const formattedDate = now.toLocaleDateString('en-US', options);
        lastUpdatedElement.textContent = formattedDate;
    }

    // ======================================== */
    // SMOOTH SCROLL FOR ANCHOR LINKS
    // ======================================== */
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            if (href === '#') return;
            
            const target = document.querySelector(href);
            if (target) {
                e.preventDefault();
                const navHeight = document.querySelector('.navbar')?.offsetHeight || 70;
                const targetPosition = target.getBoundingClientRect().top + window.pageYOffset - navHeight - 20;
                window.scrollTo({ top: targetPosition, behavior: 'smooth' });
            }
        });
    });

    // ======================================== */
    // SECTION NAVIGATION (TOC Generator)
    // ======================================== */
    function generateTableOfContents() {
        const sections = document.querySelectorAll('.disclaimer-section h2');
        if (sections.length > 5) {
            const wrapper = document.querySelector('.disclaimer-wrapper');
            const toc = document.createElement('div');
            toc.className = 'disclaimer-toc';
            toc.innerHTML = `
                <h3>On This Page</h3>
                <ul>
                    ${Array.from(sections).map((section, index) => {
                        const id = section.textContent.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
                        section.id = id;
                        return `<li><a href="#${id}">${section.textContent}</a></li>`;
                    }).join('')}
                </ul>
            `;
            
            // Insert TOC after last updated
            const lastUpdated = document.querySelector('.disclaimer-last-updated');
            if (lastUpdated) {
                lastUpdated.after(toc);
            }
        }
    }

    // Generate TOC if there are many sections
    // Wait for DOM to be ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', generateTableOfContents);
    } else {
        generateTableOfContents();
    }

    // ======================================== */
    // COPY YEAR FOR ACKNOWLEDGMENT
    // ======================================== */
    const acknowledgmentText = document.querySelector('.disclaimer-acknowledgment span');
    if (acknowledgmentText) {
        const year = new Date().getFullYear();
        // Update if there's a year reference
        if (acknowledgmentText.textContent.includes('2026')) {
            acknowledgmentText.textContent = acknowledgmentText.textContent.replace('2026', year);
        }
    }

    // ======================================== */
    // PRINT BUTTON (Add if not present)
    // ======================================== */
    function addPrintButton() {
        const wrapper = document.querySelector('.disclaimer-wrapper');
        if (wrapper && !document.querySelector('.disclaimer-print-btn')) {
            const printBtn = document.createElement('button');
            printBtn.className = 'btn btn-outline disclaimer-print-btn';
            printBtn.innerHTML = '<i class="fas fa-print"></i> Print This Page';
            printBtn.style.marginBottom = 'var(--space-6)';
            
            printBtn.addEventListener('click', function() {
                window.print();
            });
            
            // Insert after last updated
            const lastUpdated = document.querySelector('.disclaimer-last-updated');
            if (lastUpdated) {
                lastUpdated.after(printBtn);
            }
        }
    }

    // Add print button
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', addPrintButton);
    } else {
        addPrintButton();
    }

    // ======================================== */
    // TRACK SECTION VIEWS (Analytics)
    // ======================================== */
    function trackSectionViews() {
        const sections = document.querySelectorAll('.disclaimer-section');
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const section = entry.target;
                    const heading = section.querySelector('h2');
                    if (heading) {
                        const sectionName = heading.textContent.trim();
                        // Track section view (for analytics)
                        console.log(`Viewed section: ${sectionName}`);
                        // TODO: Add analytics tracking
                        // gtag('event', 'view_disclaimer_section', {
                        //     section_name: sectionName
                        // });
                    }
                }
            });
        }, { threshold: 0.5 });

        sections.forEach(section => observer.observe(section));
    }

    // Initialize section tracking
    if ('IntersectionObserver' in window) {
        // Wait for DOM to be ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', trackSectionViews);
        } else {
            trackSectionViews();
        }
    }

    // ======================================== */
    // KEYBOARD SHORTCUTS
    // ======================================== */
    document.addEventListener('keydown', function(e) {
        // Ctrl+P or Cmd+P to print
        if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
            // Allow default print behavior
            return;
        }
        
        // 't' key to go to top
        if (e.key === 't' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' || 
                activeElement.tagName === 'TEXTAREA' || 
                activeElement.tagName === 'SELECT')) {
                return;
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('️ Ace Varsity JAMB - Disclaimer Page');
    console.log('Please read our disclaimer carefully before using our platform.');
    console.log('Press "t"to scroll to top');

})();