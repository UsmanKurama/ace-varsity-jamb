// Landing page effects - Ace Varsity JAMB
(function () {
    'use strict';
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---- Interactive hero demo (sample questions only) ----
    var QS = [
        { s: 'Mathematics', i: 'fa-calculator', q: 'If 2x + 3 = 11, what is x?', o: ['3', '4', '5', '7'], a: 1 },
        { s: 'Physics', i: 'fa-atom', q: 'What is the SI unit of force?', o: ['Joule', 'Watt', 'Newton', 'Pascal'], a: 2 },
        { s: 'English', i: 'fa-book', q: 'Choose the word opposite in meaning to "scarce".', o: ['Rare', 'Limited', 'Meagre', 'Abundant'], a: 3 },
        { s: 'Chemistry', i: 'fa-flask', q: 'What is the chemical symbol for sodium?', o: ['So', 'Na', 'S', 'Sd'], a: 1 },
        { s: 'Biology', i: 'fa-dna', q: 'Which cell part is known as the "powerhouse" of the cell?', o: ['Ribosome', 'Nucleus', 'Mitochondrion', 'Vacuole'], a: 2 }
    ];
    var qEl = document.getElementById('demoQ'), optsEl = document.getElementById('demoOpts'),
        msg = document.getElementById('demoMsg'), bar = document.getElementById('demoBar'),
        subj = document.getElementById('demoSubject'), icon = document.getElementById('demoIcon');
    var idx = -1, timer = null;

    function restartBar() {
        if (!bar) return;
        bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
        bar.parentNode.classList.remove('stop');
    }
    function next() {
        clearTimeout(timer);
        idx = (idx + 1) % QS.length;
        var d = QS[idx];
        subj.textContent = d.s;
        icon.className = 'fas ' + d.i;
        qEl.textContent = d.q;
        msg.textContent = 'Tap an answer to test yourself.';
        optsEl.innerHTML = '';
        d.o.forEach(function (t, n) {
            var b = document.createElement('button');
            b.type = 'button'; b.className = 'demo-opt';
            b.innerHTML = '<b>' + 'ABCD'[n] + '</b><span></span>';
            b.lastChild.textContent = t;
            b.addEventListener('click', function () { answer(n); });
            optsEl.appendChild(b);
        });
        restartBar();
        timer = setTimeout(function () { answer(-1); }, 15000);
    }
    function answer(n) {
        clearTimeout(timer);
        var d = QS[idx], btns = optsEl.querySelectorAll('.demo-opt');
        if (!btns.length || btns[0].disabled) return;
        bar.parentNode.classList.add('stop');
        btns.forEach(function (b) { b.disabled = true; });
        btns[d.a].classList.add('right');
        if (n === d.a) msg.textContent = 'Correct! Nice one. Next question coming up...';
        else {
            if (n >= 0) btns[n].classList.add('wrong');
            msg.textContent = (n < 0 ? "Time's up! " : 'Not quite. ') + 'The answer is ' + d.o[d.a] + '.';
        }
        timer = setTimeout(next, 2600);
    }
    if (qEl && optsEl) next();

    // 3D tilt + chip parallax on the hero visual
    var hv = document.querySelector('.hero-visual'), card = document.getElementById('demoCard');
    if (hv && card && !reduce && window.matchMedia('(min-width:1025px)').matches) {
        hv.addEventListener('pointermove', function (e) {
            var r = hv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
            card.style.setProperty('--ry', (-8 + x * 12) + 'deg');
            card.style.setProperty('--rx', (4 - y * 10) + 'deg');
            hv.querySelectorAll('.hero-chip').forEach(function (c, i) {
                var k = (i % 2 ? -1 : 1) * (10 + i * 4);
                c.style.setProperty('--px', x * k + 'px'); c.style.setProperty('--py', y * k + 'px');
            });
        });
        hv.addEventListener('pointerleave', function () {
            card.style.removeProperty('--ry'); card.style.removeProperty('--rx');
        });
    }

    // ---- Subject marquee: duplicate track for a seamless loop ----
    document.querySelectorAll('[data-marquee] .marquee-track').forEach(function (t) {
        Array.prototype.slice.call(t.children).forEach(function (c) {
            var k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); k.tabIndex = -1; t.appendChild(k);
        });
    });

    // ---- Cursor spotlight on cards ----
    document.addEventListener('pointermove', function (e) {
        var c = e.target.closest && e.target.closest('.spot');
        if (!c) return;
        var r = c.getBoundingClientRect();
        c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });

    // ---- Icon click/tap feedback ----
    document.addEventListener('click', function (e) {
        var ic = e.target.closest && e.target.closest('.level-icon,.subject-icon,.material-icon,.benefit-icon,.step-icon,.m-chip i,.hero-chip i');
        if (!ic) return;
        ic.classList.remove('icon-burst'); void ic.offsetWidth; ic.classList.add('icon-burst');
    });

    // ---- Scroll progress bar + sticky mobile CTA ----
    var sb = document.getElementById('scrollBar'), sticky = document.getElementById('stickyCta'), ticking = false;
    function onScroll() {
        var h = document.documentElement, max = h.scrollHeight - h.clientHeight, y = window.scrollY || h.scrollTop;
        if (sb) sb.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';
        if (sticky) sticky.classList.toggle('show', y > 600 && y < max - 700);
        ticking = false;
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
})();
