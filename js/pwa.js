/* ========================================
   ACE JAMB — PWA BOOTSTRAP
   Service worker registration, install prompt,
   offline indicator, and update notifications.
   Loaded on every page, after supabase-client.js / auth.js.
   ======================================== */

(function () {
    'use strict';

    /* ---------------------------------------- */
    /* Styles (self-contained so no page needs   */
    /* an extra <link> tag added to its <head>)  */
    /* ---------------------------------------- */
    const style = document.createElement('style');
    style.textContent = `
        .pwa-banner {
            position: fixed;
            left: 0;
            right: 0;
            z-index: 9999;
            display: flex;
            align-items: center;
            gap: 0.75rem;
            padding: 0.75rem 1rem;
            font-family: var(--font-body, 'Inter', system-ui, sans-serif);
            font-size: 0.875rem;
            box-shadow: 0 2px 12px rgba(0,0,0,0.12);
            box-sizing: border-box;
        }
        .pwa-banner-offline {
            top: 0;
            background: #1E293B;
            color: #fff;
            justify-content: center;
            transform: translateY(-100%);
            transition: transform 0.25s ease;
        }
        .pwa-banner-offline.is-visible { transform: translateY(0); }
        .pwa-banner-offline.is-online { background: #059669; }
        .pwa-banner-offline i { font-size: 0.9rem; }

        .pwa-banner-update,
        .pwa-banner-install {
            bottom: 0;
            background: #1E3A8A;
            color: #fff;
            justify-content: space-between;
            transform: translateY(100%);
            transition: transform 0.3s ease;
            padding: 0.85rem 1rem;
        }
        .pwa-banner-update.is-visible,
        .pwa-banner-install.is-visible { transform: translateY(0); }

        .pwa-banner-text {
            display: flex;
            align-items: center;
            gap: 0.6rem;
            flex: 1;
            min-width: 0;
        }
        .pwa-banner-text span {
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .pwa-banner-actions {
            display: flex;
            align-items: center;
            gap: 0.5rem;
            flex-shrink: 0;
        }
        .pwa-banner-btn {
            background: #F59E0B;
            color: #1E3A8A;
            border: none;
            border-radius: 6px;
            padding: 0.45rem 0.9rem;
            font-weight: 600;
            font-size: 0.8rem;
            cursor: pointer;
            white-space: nowrap;
        }
        .pwa-banner-btn:hover { background: #FBBF24; }
        .pwa-banner-dismiss {
            background: transparent;
            border: none;
            color: rgba(255,255,255,0.75);
            font-size: 1rem;
            cursor: pointer;
            padding: 0.25rem 0.4rem;
            line-height: 1;
        }
        .pwa-banner-dismiss:hover { color: #fff; }

        @media (min-width: 640px) {
            .pwa-banner-update,
            .pwa-banner-install {
                left: 1rem;
                right: auto;
                bottom: 1rem;
                max-width: 380px;
                border-radius: 10px;
            }
        }
    `;
    document.head.appendChild(style);

    /* ---------------------------------------- */
    /* Small DOM helper                          */
    /* ---------------------------------------- */
    function el(html) {
        const div = document.createElement('div');
        div.innerHTML = html.trim();
        return div.firstChild;
    }

    /* ---------------------------------------- */
    /* Standalone (already-installed) detection  */
    /* ---------------------------------------- */
    function isStandalone() {
        return (
            window.matchMedia('(display-mode: standalone)').matches ||
            window.navigator.standalone === true // iOS Safari
        );
    }

    /* ---------------------------------------- */
    /* OFFLINE / ONLINE INDICATOR                */
    /* ---------------------------------------- */
    let offlineBanner = null;
    let onlineHideTimer = null;

    function ensureOfflineBanner() {
        if (offlineBanner) return offlineBanner;
        offlineBanner = el(`
            <div class="pwa-banner pwa-banner-offline" role="status" aria-live="polite">
                <i class="fas fa-wifi"></i>
                <span>You're offline. Some features may be unavailable.</span>
            </div>
        `);
        document.body.appendChild(offlineBanner);
        return offlineBanner;
    }

    function showOfflineState() {
        clearTimeout(onlineHideTimer);
        const banner = ensureOfflineBanner();
        banner.classList.remove('is-online');
        banner.querySelector('span').textContent = "You're offline. Some features may be unavailable.";
        banner.querySelector('i').className = 'fas fa-wifi';
        requestAnimationFrame(() => banner.classList.add('is-visible'));
    }

    function showBackOnlineState() {
        const banner = ensureOfflineBanner();
        banner.classList.add('is-online');
        banner.querySelector('span').textContent = "You're back online.";
        banner.querySelector('i').className = 'fas fa-check';
        banner.classList.add('is-visible');
        onlineHideTimer = setTimeout(() => {
            banner.classList.remove('is-visible');
        }, 2500);
    }

    function initOnlineOfflineIndicator() {
        if (!navigator.onLine) {
            showOfflineState();
        }
        window.addEventListener('offline', showOfflineState);
        window.addEventListener('online', showBackOnlineState);
    }

    /* ---------------------------------------- */
    /* INSTALL PROMPT                            */
    /* ---------------------------------------- */
    const INSTALL_DISMISS_KEY = 'acejamb_install_dismissed_at';
    const INSTALL_DISMISS_COOLDOWN_DAYS = 14;
    let deferredInstallPrompt = null;

    function installRecentlyDismissed() {
        const raw = localStorage.getItem(INSTALL_DISMISS_KEY);
        if (!raw) return false;
        const dismissedAt = parseInt(raw, 10);
        if (Number.isNaN(dismissedAt)) return false;
        const daysSince = (Date.now() - dismissedAt) / (1000 * 60 * 60 * 24);
        return daysSince < INSTALL_DISMISS_COOLDOWN_DAYS;
    }

    function showInstallBanner() {
        if (isStandalone() || installRecentlyDismissed()) return;

        const banner = el(`
            <div class="pwa-banner pwa-banner-install" role="dialog" aria-label="Install Ace Varsity JAMB">
                <div class="pwa-banner-text">
                    <i class="fas fa-mobile-screen-button"></i>
                    <span>Install Ace Varsity JAMB for faster access and offline support.</span>
                </div>
                <div class="pwa-banner-actions">
                    <button class="pwa-banner-btn" id="pwaInstallBtn">Install</button>
                    <button class="pwa-banner-dismiss" id="pwaInstallDismiss" aria-label="Dismiss">
                        <i class="fas fa-xmark"></i>
                    </button>
                </div>
            </div>
        `);
        document.body.appendChild(banner);
        requestAnimationFrame(() => banner.classList.add('is-visible'));

        banner.querySelector('#pwaInstallBtn').addEventListener('click', async () => {
            banner.classList.remove('is-visible');
            if (!deferredInstallPrompt) return;
            deferredInstallPrompt.prompt();
            try {
                await deferredInstallPrompt.userChoice;
            } finally {
                deferredInstallPrompt = null;
                setTimeout(() => banner.remove(), 300);
            }
        });

        banner.querySelector('#pwaInstallDismiss').addEventListener('click', () => {
            localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now()));
            banner.classList.remove('is-visible');
            setTimeout(() => banner.remove(), 300);
        });
    }

    function initInstallPrompt() {
        // Browsers that don't support installation (e.g. iOS Safari)
        // simply never fire this event — we just never show the banner.
        window.addEventListener('beforeinstallprompt', (event) => {
            event.preventDefault();
            deferredInstallPrompt = event;
            showInstallBanner();
        });

        window.addEventListener('appinstalled', () => {
            deferredInstallPrompt = null;
            localStorage.removeItem(INSTALL_DISMISS_KEY);
            const existing = document.querySelector('.pwa-banner-install');
            if (existing) existing.remove();
        });
    }

    /* ---------------------------------------- */
    /* UPDATE AVAILABLE                          */
    /* ---------------------------------------- */
    function showUpdateBanner(registration) {
        const banner = el(`
            <div class="pwa-banner pwa-banner-update" role="dialog" aria-label="Update available">
                <div class="pwa-banner-text">
                    <i class="fas fa-arrows-rotate"></i>
                    <span>A new version of Ace Varsity JAMB is available.</span>
                </div>
                <div class="pwa-banner-actions">
                    <button class="pwa-banner-btn" id="pwaUpdateBtn">Update Now</button>
                    <button class="pwa-banner-dismiss" id="pwaUpdateDismiss" aria-label="Dismiss">
                        <i class="fas fa-xmark"></i>
                    </button>
                </div>
            </div>
        `);
        document.body.appendChild(banner);
        requestAnimationFrame(() => banner.classList.add('is-visible'));

        banner.querySelector('#pwaUpdateBtn').addEventListener('click', () => {
            if (registration.waiting) {
                registration.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
            banner.classList.remove('is-visible');
        });

        banner.querySelector('#pwaUpdateDismiss').addEventListener('click', () => {
            banner.classList.remove('is-visible');
            setTimeout(() => banner.remove(), 300);
        });
    }

    /* ---------------------------------------- */
    /* SERVICE WORKER REGISTRATION               */
    /* ---------------------------------------- */
    function initServiceWorker() {
        if (!('serviceWorker' in navigator)) return;

        window.addEventListener('load', async () => {
            try {
                const registration = await navigator.serviceWorker.register('/service-worker.js', { scope: '/' });

                // A worker is already waiting (e.g. tab was open during deploy).
                if (registration.waiting && navigator.serviceWorker.controller) {
                    showUpdateBanner(registration);
                }

                registration.addEventListener('updatefound', () => {
                    const newWorker = registration.installing;
                    if (!newWorker) return;
                    newWorker.addEventListener('statechange', () => {
                        // "installed" + an existing controller means this is an
                        // update, not the very first install.
                        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                            showUpdateBanner(registration);
                        }
                    });
                });

                // Reload once the new worker takes control, so the page picks
                // up the new assets. Guard against a reload loop.
                let hasReloaded = false;
                navigator.serviceWorker.addEventListener('controllerchange', () => {
                    if (hasReloaded) return;
                    hasReloaded = true;
                    window.location.reload();
                });
            } catch (err) {
                console.warn('[PWA] Service worker registration failed:', err);
            }
        });
    }

    /* ---------------------------------------- */
    /* INIT                                      */
    /* ---------------------------------------- */
    initOnlineOfflineIndicator();
    initInstallPrompt();
    initServiceWorker();
})();
