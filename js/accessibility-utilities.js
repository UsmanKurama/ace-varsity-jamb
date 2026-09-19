/**
 * ========================================
 * ACCESSIBILITY UTILITIES - Ace Varsity JAMB
 * Keyboard Navigation, Focus Management, WCAG Compliance
 * ========================================
 */

// ========================================
// KEYBOARD NAVIGATION MANAGER
// ========================================

const KeyboardNavigationManager = {
  /**
   * Initialize keyboard navigation for the entire application
   */
  init() {
    // Escape key handler
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.handleEscapeKey();
      }
    });

    // Tab focus trap management
    this.setupFocusTrap();

    // Arrow key navigation for dropdowns
    this.setupDropdownKeyboardNav();

    // Skip to main content link
    this.setupSkipLink();
  },

  /**
   * Handle Escape key press
   */
  handleEscapeKey() {
    // Close mobile menu if open
    const mobileMenu = document.getElementById('mobileMenu');
    const mobileToggle = document.getElementById('mobileToggle');
    if (mobileMenu && !mobileMenu.hidden) {
      mobileMenu.hidden = true;
      mobileToggle.setAttribute('aria-expanded', 'false');
    }

    // Close dropdown menus
    const openDropdowns = document.querySelectorAll('[aria-expanded="true"]');
    openDropdowns.forEach((menu) => {
      menu.setAttribute('aria-expanded', 'false');
    });

    // Close search
    const navSearch = document.getElementById('navSearch');
    if (navSearch && navSearch.classList.contains('active')) {
      navSearch.classList.remove('active');
    }
  },

  /**
   * Setup focus trap for modals and menus
   */
  setupFocusTrap() {
    // Focus trap for mobile menu
    const mobileMenu = document.getElementById('mobileMenu');
    if (mobileMenu) {
      mobileMenu.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
          this.trapFocus(e, mobileMenu);
        }
      });
    }

    // Focus trap for bottom sheet (mobile)
    const bottomSheet = document.getElementById('bottomSheet');
    if (bottomSheet) {
      bottomSheet.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
          this.trapFocus(e, bottomSheet);
        }
      });
    }
  },

  /**
   * Trap focus within a container
   */
  trapFocus(e, container) {
    const focusableElements = container.querySelectorAll(
      'a, button, input, [tabindex]:not([tabindex="-1"])'
    );

    if (focusableElements.length === 0) return;

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    if (e.shiftKey) {
      // Shift + Tab: move focus to previous element
      if (document.activeElement === firstElement) {
        e.preventDefault();
        lastElement.focus();
      }
    } else {
      // Tab: move focus to next element
      if (document.activeElement === lastElement) {
        e.preventDefault();
        firstElement.focus();
      }
    }
  },

  /**
   * Setup dropdown keyboard navigation (Arrow keys)
   */
  setupDropdownKeyboardNav() {
    const dropdownToggles = document.querySelectorAll('.dropdown-toggle, .mobile-dropdown-toggle');

    dropdownToggles.forEach((toggle) => {
      toggle.addEventListener('keydown', (e) => {
        const isDesktop = !toggle.classList.contains('mobile-dropdown-toggle');

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          this.openDropdown(toggle);
          this.focusFirstDropdownItem(toggle);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          this.closeDropdown(toggle);
          toggle.focus();
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.toggleDropdown(toggle);
        }
      });
    });

    // Arrow navigation within dropdown items
    const dropdownItems = document.querySelectorAll('.dropdown-menu a, .mobile-submenu a');
    dropdownItems.forEach((item) => {
      item.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          const nextItem = item.nextElementSibling;
          if (nextItem) {
            nextItem.focus();
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          const prevItem = item.previousElementSibling;
          if (prevItem) {
            prevItem.focus();
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          const parent = item.closest('[role="menu"]');
          if (parent) {
            const toggle = parent.previousElementSibling;
            if (toggle) {
              toggle.focus();
            }
          }
        }
      });
    });
  },

  /**
   * Open dropdown and set aria-expanded
   */
  openDropdown(toggle) {
    toggle.setAttribute('aria-expanded', 'true');
    const menu = toggle.nextElementSibling;
    if (menu && menu.classList.contains('dropdown-menu')) {
      menu.style.display = 'block';
    }
  },

  /**
   * Close dropdown and set aria-expanded
   */
  closeDropdown(toggle) {
    toggle.setAttribute('aria-expanded', 'false');
    const menu = toggle.nextElementSibling;
    if (menu && menu.classList.contains('dropdown-menu')) {
      menu.style.display = 'none';
    }
  },

  /**
   * Toggle dropdown
   */
  toggleDropdown(toggle) {
    const isExpanded = toggle.getAttribute('aria-expanded') === 'true';
    if (isExpanded) {
      this.closeDropdown(toggle);
    } else {
      this.openDropdown(toggle);
    }
  },

  /**
   * Focus first dropdown item
   */
  focusFirstDropdownItem(toggle) {
    const menu = toggle.nextElementSibling;
    if (menu) {
      const firstItem = menu.querySelector('a, button');
      if (firstItem) {
        firstItem.focus();
      }
    }
  },

  /**
   * Setup skip to main content link
   */
  setupSkipLink() {
    const skipLink = document.createElement('a');
    skipLink.href = '#main-content';
    skipLink.textContent = 'Skip to main content';
    skipLink.className = 'skip-link';
    skipLink.setAttribute('tabindex', '0');

    document.body.insertBefore(skipLink, document.body.firstChild);

    skipLink.addEventListener('click', (e) => {
      e.preventDefault();
      const mainContent = document.getElementById('main-content');
      if (mainContent) {
        mainContent.setAttribute('tabindex', '-1');
        mainContent.focus();
        mainContent.addEventListener('blur', () => {
          mainContent.removeAttribute('tabindex');
        }, { once: true });
      }
    });
  }
};

// ========================================
// FOCUS VISIBLE MANAGER
// ========================================

const FocusVisibleManager = {
  /**
   * Initialize focus-visible polyfill and custom focus management
   */
  init() {
    // Track if user is using keyboard or mouse
    let usingKeyboard = false;

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        usingKeyboard = true;
        document.documentElement.classList.add('using-keyboard');
      }
    }, true);

    document.addEventListener('mousedown', () => {
      usingKeyboard = false;
      document.documentElement.classList.remove('using-keyboard');
    }, true);

    // Add focus-visible styles to all interactive elements
    this.addFocusVisibleStyles();
  },

  /**
   * Add focus-visible styles dynamically
   */
  addFocusVisibleStyles() {
    const style = document.createElement('style');
    style.textContent = `
      /* Focus visible styles for keyboard navigation */
      .using-keyboard a:focus,
      .using-keyboard button:focus,
      .using-keyboard input:focus,
      .using-keyboard select:focus,
      .using-keyboard textarea:focus,
      .using-keyboard [tabindex]:focus {
        outline: 2px solid #F59E0B;
        outline-offset: 2px;
        border-radius: 2px;
      }

      /* Remove default outline for all interactive elements */
      a:focus,
      button:focus,
      input:focus,
      select:focus,
      textarea:focus,
      [tabindex]:focus {
        outline: none;
      }

      /* Ensure visible focus for forced colors mode */
      @media (forced-colors: active) {
        a:focus,
        button:focus,
        input:focus,
        select:focus,
        textarea:focus,
        [tabindex]:focus {
          outline: 2px solid;
          outline-offset: 2px;
        }
      }
    `;
    document.head.appendChild(style);
  }
};

// ========================================
// ANNOUNCE DYNAMIC CHANGES FOR SCREEN READERS
// ========================================

const AccessibilityAnnouncer = {
  /**
   * Create and manage live regions for screen reader announcements
   */
  init() {
    // Create live region for announcements
    const liveRegion = document.createElement('div');
    liveRegion.id = 'accessibility-announcer';
    liveRegion.setAttribute('aria-live', 'polite');
    liveRegion.setAttribute('aria-atomic', 'true');
    liveRegion.setAttribute('role', 'status');
    liveRegion.className = 'sr-only';
    document.body.appendChild(liveRegion);

    this.liveRegion = liveRegion;
  },

  /**
   * Announce message to screen readers
   */
  announce(message) {
    if (!this.liveRegion) {
      this.init();
    }
    this.liveRegion.textContent = message;
  }
};

// ========================================
// CONTRAST RATIO CHECKER
// ========================================

const ContrastChecker = {
  /**
   * Check if text has sufficient contrast (WCAG AA minimum)
   * WCAG AA: Normal text >= 4.5:1, Large text >= 3:1
   */
  getContrastRatio(foreground, background) {
    const fgColor = this.hexToRgb(foreground);
    const bgColor = this.hexToRgb(background);

    const fgLuminance = this.relativeLuminance(fgColor);
    const bgLuminance = this.relativeLuminance(bgColor);

    const lighter = Math.max(fgLuminance, bgLuminance);
    const darker = Math.min(fgLuminance, bgLuminance);

    return (lighter + 0.05) / (darker + 0.05);
  },

  /**
   * Convert hex color to RGB
   */
  hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? {
          r: parseInt(result[1], 16),
          g: parseInt(result[2], 16),
          b: parseInt(result[3], 16)
        }
      : null;
  },

  /**
   * Calculate relative luminance
   */
  relativeLuminance(color) {
    if (!color) return 0;
    const { r, g, b } = color;

    const [rs, gs, bs] = [r, g, b].map((c) => {
      c = c / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });

    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
  },

  /**
   * Check all elements for contrast compliance
   */
  checkCompliance() {
    const elements = document.querySelectorAll('*');
    const issues = [];

    elements.forEach((el) => {
      const computedStyle = window.getComputedStyle(el);
      const fg = computedStyle.color;
      const bg = computedStyle.backgroundColor;

      if (fg && bg && bg !== 'rgba(0, 0, 0, 0)') {
        const ratio = this.getContrastRatio(fg, bg);
        const fontSize = parseFloat(computedStyle.fontSize);
        const isLarge = fontSize >= 18;
        const minRatio = isLarge ? 3 : 4.5;

        if (ratio < minRatio) {
          issues.push({
            element: el,
            ratio: ratio.toFixed(2),
            required: minRatio,
            fg,
            bg,
            fontSize
          });
        }
      }
    });

    return issues;
  }
};

// ========================================
// IMAGE ALT TEXT CHECKER
// ========================================

const AltTextChecker = {
  /**
   * Check all images have proper alt text
   */
  checkImages() {
    const images = document.querySelectorAll('img');
    const issues = [];

    images.forEach((img) => {
      const hasAlt = img.hasAttribute('alt');
      const altText = img.getAttribute('alt') || '';
      const isDecorative = img.getAttribute('role') === 'presentation' || img.getAttribute('aria-hidden') === 'true';

      if (!hasAlt && !isDecorative) {
        issues.push({
          image: img,
          issue: 'Missing alt text'
        });
      } else if (hasAlt && altText.trim() === '' && !isDecorative) {
        issues.push({
          image: img,
          issue: 'Empty alt text'
        });
      }
    });

    return issues;
  }
};

// ========================================
// ARIA LABEL VALIDATOR
// ========================================

const AriaValidator = {
  /**
   * Validate interactive elements have accessible names
   */
  validateAccessibleNames() {
    const buttons = document.querySelectorAll('button');
    const issues = [];

    buttons.forEach((btn) => {
      const hasVisibleText = btn.textContent.trim().length > 0;
      const hasAriaLabel = btn.hasAttribute('aria-label');
      const hasAriaLabelledBy = btn.hasAttribute('aria-labelledby');

      if (!hasVisibleText && !hasAriaLabel && !hasAriaLabelledBy) {
        issues.push({
          element: btn,
          issue: 'Button missing accessible name'
        });
      }
    });

    return issues;
  }
};

// ========================================
// COLOR BLINDNESS SIMULATOR
// ========================================

const ColorBlindnessSimulator = {
  /**
   * Simulate different types of color blindness
   * For testing purposes only
   */
  simulateAchromatopsia() {
    const style = document.createElement('style');
    style.textContent = `
      html {
        filter: grayscale(100%);
      }
    `;
    document.head.appendChild(style);
    console.log('Simulating Achromatopsia (complete color blindness)');
  },

  simulateProtanopia() {
    const style = document.createElement('style');
    style.textContent = `
      html {
        filter: url(#protanopia-filter);
      }
    `;
    document.head.appendChild(style);
    console.log('Simulating Protanopia (Red-Blind)');
  },

  simulateDeuteranopia() {
    const style = document.createElement('style');
    style.textContent = `
      html {
        filter: url(#deuteranopia-filter);
      }
    `;
    document.head.appendChild(style);
    console.log('Simulating Deuteranopia (Green-Blind)');
  }
};

// ========================================
// INITIALIZATION
// ========================================

/**
 * Initialize all accessibility features when DOM is ready
 */
document.addEventListener('DOMContentLoaded', () => {
  // Initialize keyboard navigation
  KeyboardNavigationManager.init();

  // Initialize focus visible manager
  FocusVisibleManager.init();

  // Initialize accessibility announcer
  AccessibilityAnnouncer.init();

  // Log accessibility issues in development
  if (process.env.NODE_ENV === 'development' || location.hostname === 'localhost') {
    const contrastIssues = ContrastChecker.checkCompliance();
    const altIssues = AltTextChecker.checkImages();
    const ariaIssues = AriaValidator.validateAccessibleNames();

    if (contrastIssues.length > 0) {
      console.warn('Contrast ratio issues found:', contrastIssues);
    }
    if (altIssues.length > 0) {
      console.warn('Alt text issues found:', altIssues);
    }
    if (ariaIssues.length > 0) {
      console.warn('ARIA label issues found:', ariaIssues);
    }
  }
});

// Export for testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    KeyboardNavigationManager,
    FocusVisibleManager,
    AccessibilityAnnouncer,
    ContrastChecker,
    AltTextChecker,
    AriaValidator,
    ColorBlindnessSimulator
  };
}
