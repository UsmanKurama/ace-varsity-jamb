// ======================================== */
// AceCoinIcon - Ace Varsity JAMB
// Reusable, original coin mark for the "AC" (Ace Varsity Coin) currency.
// Not modeled on any existing cryptocurrency logo — a plain circular
// metallic disc with an "AC" monogram and a small four-point "spark"
// motif (echoing the site's existing achievement/star iconography).
//
// Usage:
//   document.getElementById('slot').innerHTML = window.renderAceCoin('hero');
//   sizes: 'small' (28px) | 'medium' (40px) | 'large' (56px) | 'hero' (96px)
//   window.renderAceCoin('large', { spin: true }) adds a slow idle float.
// ======================================== */

(function () {
    'use strict';

    const SIZES = { small: 28, medium: 40, large: 56, hero: 96 };
    let gradientDefsInjected = false;

    function renderAceCoin(size, opts) {
        opts = opts || {};
        const px = SIZES[size] || SIZES.medium;
        const uid = 'acecoin' + Math.random().toString(36).slice(2, 8);
        const spinClass = opts.spin ? ' ace-coin--float' : '';
        return `
<span class="ace-coin ace-coin--${size}${spinClass}" data-ace-coin-size="${size}" style="width:${px}px;height:${px}px;" role="img" aria-label="Ace Varsity Coin">
  <svg viewBox="0 0 100 100" width="${px}" height="${px}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="${uid}-face" cx="35%" cy="30%" r="80%">
        <stop offset="0%" stop-color="#FDE68A" />
        <stop offset="45%" stop-color="#F59E0B" />
        <stop offset="100%" stop-color="#B45309" />
      </radialGradient>
      <linearGradient id="${uid}-ring" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFFBEB" />
        <stop offset="50%" stop-color="#F59E0B" />
        <stop offset="100%" stop-color="#92400E" />
      </linearGradient>
    </defs>
    <circle cx="50" cy="50" r="48" fill="url(#${uid}-ring)" />
    <circle cx="50" cy="50" r="41" fill="url(#${uid}-face)" />
    <circle cx="50" cy="50" r="41" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="1.5" />
    <circle cx="50" cy="50" r="35" fill="none" stroke="rgba(146,64,14,0.35)" stroke-width="1" stroke-dasharray="2 3" />
    <!-- Ace-inspired spark, top -->
    <path d="M50 14 L53 21 L60 22 L53 24.5 L50 32 L47 24.5 L40 22 L47 21 Z" fill="rgba(255,255,255,0.55)" />
    <text x="50" y="61" text-anchor="middle" font-family="Poppins, sans-serif" font-weight="700" font-size="34" fill="#4A2A05">AC</text>
  </svg>
</span>`;
    }

    window.renderAceCoin = renderAceCoin;
})();
