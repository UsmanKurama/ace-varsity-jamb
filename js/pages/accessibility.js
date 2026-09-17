// ======================================== */
// ACCESSIBILITY PAGE - Ace Varsity JAMB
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
    // PRINT ACCESSIBILITY STATEMENT
    // ======================================== */
    const printBtn = document.getElementById('printAccessibility');
    if (printBtn) {
        printBtn.addEventListener('click', function() {
            window.print();
        });
    }

    // ======================================== */
    // DOWNLOAD ACCESSIBILITY STATEMENT (PDF - Print to PDF)
    // ======================================== */
    const downloadBtn = document.getElementById('downloadAccessibility');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', function() {
            window.print();
            
            const toast = document.getElementById('toastMsg');
            const toastText = document.getElementById('toastText');
            if (toast && toastText) {
                toastText.innerText = 'To save as PDF, choose "Save as PDF"in the print dialog.';
                toast.classList.add('show');
                setTimeout(() => {
                    toast.classList.remove('show');
                }, 4000);
            }
        });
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
    // TABLE OF CONTENTS GENERATOR
    // ======================================== */
    function generateTableOfContents() {
        const sections = document.querySelectorAll('.accessibility-section h2');
        if (sections.length > 6) {
            const wrapper = document.querySelector('.accessibility-wrapper');
            const toc = document.createElement('div');
            toc.className = 'accessibility-toc';
            toc.style.cssText = `
                background: var(--bg-light);
                padding: var(--space-4) var(--space-5);
                border-radius: var(--radius-md);
                margin-bottom: var(--space-8);
                border: 1px solid var(--border-light);
            `;
            
            const darkStyle = document.createElement('style');
            darkStyle.textContent = `
                [data-theme="dark"] .accessibility-toc {
                    background: rgba(255, 255, 255, 0.03);
                    border-color: var(--border-light);
                }
            `;
            document.head.appendChild(darkStyle);
            
            toc.innerHTML = `
                <h4 style="margin-bottom: var(--space-3); font-size: var(--text-sm); color: var(--text-primary);">
                    <i class="fas fa-list-ul" style="color: var(--primary-gold);"></i> On This Page
                </h4>
                <ul style="list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: var(--space-2);">
                    ${Array.from(sections).map((section, index) => {
                        const id = section.textContent.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
                        section.id = id;
                        return `<li style="margin: 0;">
                            <a href="#${id}" style="font-size: var(--text-sm); color: var(--text-secondary); text-decoration: none; padding: var(--space-1) var(--space-3); border-radius: var(--radius-sm); display: inline-block; transition: all var(--transition-fast);">
                                ${section.textContent}
                            </a>
                        </li>`;
                    }).join('')}
                </ul>
            `;
            
            const headerInfo = document.querySelector('.accessibility-header-info');
            if (headerInfo) {
                headerInfo.after(toc);
                
                toc.querySelectorAll('a').forEach(link => {
                    link.addEventListener('mouseenter', function() {
                        this.style.backgroundColor = 'rgba(245, 158, 11, 0.1)';
                        this.style.color = 'var(--primary-gold)';
                    });
                    link.addEventListener('mouseleave', function() {
                        this.style.backgroundColor = 'transparent';
                        this.style.color = 'var(--text-secondary)';
                    });
                });
            }
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', generateTableOfContents);
    } else {
        generateTableOfContents();
    }

    // ======================================== */
    // SECTION VIEW TRACKING (Analytics)
    // ======================================== */
    function trackSectionViews() {
        const sections = document.querySelectorAll('.accessibility-section');
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const section = entry.target;
                    const heading = section.querySelector('h2');
                    if (heading) {
                        const sectionName = heading.textContent.trim();
                        console.log(`Viewed accessibility section: ${sectionName}`);
                        // TODO: Add analytics tracking
                        // gtag('event', 'view_accessibility_section', {
                        //     section_name: sectionName,
                        //     page: 'accessibility_statement'
                        // });
                    }
                }
            });
        }, { threshold: 0.5 });

        sections.forEach(section => observer.observe(section));
    }

    if ('IntersectionObserver' in window) {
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
        
        // 'p' key to print
        if (e.key === 'p' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const activeElement = document.activeElement;
            if (activeElement && (activeElement.tagName === 'INPUT' || 
                activeElement.tagName === 'TEXTAREA' || 
                activeElement.tagName === 'SELECT')) {
                return;
            }
            window.print();
        }
    });

    // ======================================== */
    // ACCESSIBILITY FEATURE TOGGLE (Demo)
    // ======================================== */
    // Check for high contrast preference
    const prefersHighContrast = window.matchMedia('(prefers-contrast: high)');
    if (prefersHighContrast.matches) {
        document.documentElement.classList.add('high-contrast');
        console.log('High contrast mode detected and applied');
    }

    // Check for reduced motion preference
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (prefersReducedMotion.matches) {
        document.documentElement.classList.add('reduced-motion');
        console.log('Reduced motion preference detected');
    }

    // ======================================== */
    // CONSOLE BRANDING
    // ======================================== */
    console.log('Ace Varsity JAMB - Accessibility Statement');
    console.log('Inclusive education for all students.');
    console.log('Press "t"to scroll to top, "p"to print this page');
    console.log('For accessibility feedback: acevarsityng@gmail.com');

})();