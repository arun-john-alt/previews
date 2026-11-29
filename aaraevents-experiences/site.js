/* Aara Events & Experiences: plain JS, no library on phones. WhatsApp links work without it (real hrefs in the HTML).
   Motion personality: "the light finds the moment". Every hidden state is CSS under .js.motion:not(.rv-fail). */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var WA = 'https://wa.me/919677218580?text=';
  var motion = root.classList.contains('motion');
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  // one feature failing must never take the others (or the reveals) with it
  function safe(fn) { try { fn(); } catch (e) { if (window.console) console.warn(e); } }

  var hero = $('.hero'), mbar = $('#mbar'), contact = $('#contact'), lb = $('#lb');
  var heroOut = false, contactIn = false;
  function bar() { mbar.classList.toggle('on', heroOut && !contactIn && !d.body.classList.contains('menu-open')); glintBar(); }
  var barGlinted = false;
  function glintBar() { // the first time the phone bar slides in, the light catches its WhatsApp button once
    if (barGlinted || !motion || !mbar.classList.contains('on')) return;
    barGlinted = true;
    setTimeout(function () { var b = $('.btn.ink', mbar); if (b) b.classList.add('glinted'); }, 250);
  }

  /* ---------- scroll scenes: reveal once, never hide again ---------- */
  var rv = $$('[data-rv]');
  function lineOf(el) { var a = parseFloat(el.getAttribute('data-at')); return a > 0 && a <= 1 ? a : 0.88; }
  var notIn = function (el) { return !el.classList.contains('in'); };

  // geometry, read in one pass before any write
  var tilesMeasured = false;
  function measureTiles() { // the chase: left column first, the next column 120 ms later, every other row +40 ms
    tilesMeasured = true;
    var grid = $('#grid'), g = grid.getBoundingClientRect();
    var all = $$(':scope > li', grid).map(function (li) { var r = li.getBoundingClientRect(); return { li: li, l: r.left, t: r.top, w: r.width }; });
    if (!all.length || !all[0].w) return;
    var cols = Math.max(1, Math.round(g.width / all[0].w)), colW = g.width / cols, rows = {};
    all.sort(function (a, b) { return a.t - b.t; }).forEach(function (x) {
      var c = Math.min(cols - 1, Math.max(0, Math.floor((x.l - g.left + 2) / colW)));
      var row = rows[c] = (rows[c] || 0) + 1;
      x.li._cd = Math.round(c * 120 / Math.max(1, cols - 1)) + (row % 2 === 0 ? 40 : 0);
    });
  }
  function stepTimes(list) { // when the running light reaches each dot
    var r = list.getBoundingClientRect(), wide = matchMedia('(min-width: 900px)').matches;
    var start = wide ? r.left + 9 : r.top + 8, len = Math.max(1, wide ? r.width - 18 : r.height - 16);
    return $$('.dot', list).map(function (dot) {
      var b = dot.getBoundingClientRect(), c = wide ? b.left + b.width / 2 : b.top + b.height / 2;
      return Math.max(0, Math.min(900, Math.round((c - start) / len * 900)));
    });
  }

  // run fn once the photo is decoded, but never wait more than 0.6 s
  function whenReady(img, fn) {
    var done = false, go = function () { if (!done) { done = true; fn(); } };
    if (!img || !img.decode) return go();
    if (img.loading === 'lazy') img.loading = 'eager';
    img.decode().then(go, go);
    setTimeout(go, 600);
  }

  var firstTile = true;
  function reveal(els) {
    els = els.filter(function (el) { return notIn(el) && !el._pending; });
    if (!els.length) return;
    var writes = [];
    if (motion) els.forEach(function (el) { // reads
      var k = el.getAttribute('data-rv');
      if (k === 'tile' && !tilesMeasured) measureTiles();
      if (k === 'steps') {
        var ts = el._ts || stepTimes(el), lis = $$(':scope > li', el);
        writes.push(function () { lis.forEach(function (li, i) { li.style.setProperty('--t', (ts[i] || 0) + 'ms'); }); });
      }
    });
    writes.forEach(function (w) { w(); }); // writes
    els.forEach(function (el) {
      var k = el.getAttribute('data-rv');
      if (k === 'tile' && el._cd != null) el.style.setProperty('--cd', el._cd + 'ms');
      if (motion && (k === 'tile' || k === 'wash')) { el._pending = true; whenReady($('img', el), function () { openScene(el, k); }); }
      else openScene(el, k);
    });
  }
  function openScene(el, k) {
      el._pending = false;
      el.classList.add('in');
      if (!motion) return;
      if (k === 'tile') {
        // once the shutter is open, drop the clip: WebKit hit-tests a clip-path in the second CSS column at the
        // wrong place, so right-column tiles could not be tapped while it stayed
        var shot = $('.shot', el), lit = function () { el._done = true; el.classList.add('lit'); };
        shot.addEventListener('transitionend', function h(e) {
          if (e.propertyName !== 'clip-path' || e.target !== shot) return;
          shot.removeEventListener('transitionend', h); lit();
        });
        setTimeout(lit, (el._cd || 0) + 1150);
        if (firstTile) { firstTile = false; setTimeout(breathe, (el._cd || 0) + 1000 + 1800); }
      }
      if (k === 'qa') setTimeout(function () { el.classList.add('settled'); }, 1200);
  }

  if (!motion || !('IntersectionObserver' in window)) { reveal(rv); }
  else {
    // one observer per trigger line: data-at="0.65" reveals when the top crosses 65% of the screen
    var observers = {};
    var onIO = function (es) {
      var hit = [];
      es.forEach(function (e) { if (e.isIntersecting) { hit.push(e.target); e.target._io.unobserve(e.target); } });
      reveal(hit);
    };
    rv.forEach(function (el) {
      var at = lineOf(el), key = String(at);
      if (!observers[key]) observers[key] = new IntersectionObserver(onIO, { rootMargin: '0px 0px -' + Math.round(100 - at * 100) + '% 0px', threshold: 0 });
      el._io = observers[key]; el._io.observe(el);
    });
    // a fast flick can skip past a section: on scroll, reveal anything past its own line or already above the
    // screen. Positions are measured outside the scroll handler (load, resize, a FAQ opening), so scrolling reads
    // no layout.
    var pos = [], vh = innerHeight, ticking = false, listening = true;
    var measure = function () {
      vh = innerHeight; var y = scrollY;
      pos = rv.filter(notIn).map(function (el) { var r = el.getBoundingClientRect(); return { el: el, top: r.top + y, bottom: r.bottom + y, at: lineOf(el) }; });
      // the chase delays and the dots' timings too, so a reveal from the scroll check reads no layout
      measureTiles();
      $$('[data-rv="steps"]').forEach(function (l) { l._ts = stepTimes(l); });
    };
    var check = function () {
      ticking = false;
      var y = scrollY, hit = [];
      pos = pos.filter(function (p) {
        if (!notIn(p.el) || p.el._pending) return false;
        if (p.top - y < vh * p.at || p.bottom - y < 0) { hit.push(p.el); p.el._io.unobserve(p.el); return false; }
        return true;
      });
      if (hit.length) reveal(hit);
      if (!rv.some(notIn) && listening) { listening = false; removeEventListener('scroll', onScroll); }
    };
    var onScroll = function () { if (!ticking) { ticking = true; requestAnimationFrame(check); } };
    measure();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('load', measure);
    addEventListener('resize', measure);
    $$('.qa details').forEach(function (x) { x.addEventListener('toggle', function () { setTimeout(measure, 360); }); });
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(measure);
  }
  // A photo inside a fully clipped wipe or shutter never counts as "near the screen" for lazy loading, so it would
  // only start loading when its reveal starts. Ask for it a screen ahead instead.
  safe(function () {
    if (!motion || !('IntersectionObserver' in window)) return;
    var ahead = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        ahead.unobserve(e.target);
        $$('img[loading="lazy"]', e.target).forEach(function (i) { i.loading = 'eager'; });
      });
    }, { rootMargin: '100% 0px 100% 0px' });
    $$('.svc-row .ph[data-rv], #grid > li').forEach(function (el) { ahead.observe(el); });
  });
  window.__aara = 1; // reveals are wired: the head script's 2.5 s failsafe can stand down

  /* ---------- menu sheet ---------- */
  safe(function () {
    var menuBtn = $('#menuBtn'), sheet = $('#sheet');
    function setMenu(open) {
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      d.body.classList.toggle('menu-open', open);
      if (open) {
        sheet.hidden = false;
        requestAnimationFrame(function () { requestAnimationFrame(function () { sheet.classList.add('open'); }); });
        $('a', sheet).focus({ preventScroll: true });
      } else {
        sheet.classList.remove('open');
        setTimeout(function () { if (!sheet.classList.contains('open')) sheet.hidden = true; }, 260);
      }
    }
    menuBtn.addEventListener('click', function () { setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'); });
    $$('a', sheet).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    d.addEventListener('keydown', function (e) {
      if (!d.body.classList.contains('menu-open')) return;
      if (e.key === 'Escape') { setMenu(false); menuBtn.focus(); }
      else if (e.key === 'Tab') { // keep focus in the menu and its close button
        var f = [menuBtn].concat($$('a', sheet)), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && d.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
        else if (f.indexOf(d.activeElement) < 0) { e.preventDefault(); first.focus(); }
      }
    });
  });

  /* ---------- hero: the light wash pauses off screen and on hidden tabs; phone bar after the hero ---------- */
  safe(function () {
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { heroOut = !e.isIntersecting; hero.classList.toggle('off', heroOut || d.hidden); bar(); });
      }, { threshold: 0 }).observe(hero);
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { contactIn = e.isIntersecting; bar(); });
      }, { threshold: 0.15 }).observe(contact);
    }
    d.addEventListener('visibilitychange', function () { hero.classList.toggle('off', d.hidden || heroOut); });
  });

  /* ---------- recent nights: the first tile breathes once if nobody has tapped yet ---------- */
  var shots = $$('.shot'), tapped = false, gridOn = false, breathed = false;
  // the grid uses CSS columns, so follow what the eye reads (top to bottom, then left to right), not the DOM order
  function readingOrder() {
    return $$('.shot').map(function (el) { var r = el.getBoundingClientRect(); return { el: el, t: Math.round(r.top / 40), l: r.left }; })
      .sort(function (a, b) { return a.t - b.t || a.l - b.l; }).map(function (x) { return x.el; });
  }
  function breathe() {
    if (breathed || tapped || !gridOn || !motion) return;
    breathed = true;
    var li = readingOrder()[0].parentNode;
    li.classList.add('breathe');
    li.addEventListener('animationend', function () { li.classList.remove('breathe'); }, { once: true });
  }
  safe(function () {
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { gridOn = es[es.length - 1].isIntersecting; }).observe($('#grid'));
  });

  /* ---------- lightbox: zooms out of the tapped tile, follows the finger, swipe down to close ---------- */
  safe(function () {
    var lbBg = $('.lb-bg', lb), lbImg = $('#lbImg'), lbCap = $('#lbCap'), lbX = $('#lbX');
    var SIZES = '(min-width: 900px) 70vw, 100vw';
    var at = 0, opener = null, closing = false, closeT = 0, openedAt = 0, navBusy = false, swallow = false;
    var box = { w: 0, h: 0 };
    lbImg.draggable = false;
    lbImg.addEventListener('dragstart', function (e) { e.preventDefault(); });
    function big(s) {
      var name = s.dataset.full, ws = s.dataset.fw.split(',');
      return { srcset: ws.map(function (w) { return 'assets/img/' + name + '-' + w + '.webp ' + w + 'w'; }).join(', '),
        src: 'assets/img/' + name + '-' + ws[ws.length - 1] + '.webp' };
    }
    function fit(s) { // pin the photo's box in px so it can't change size when the large file arrives
      var t = $('img', s), ar = (+t.getAttribute('width')) / (+t.getAttribute('height'));
      var mw = Math.max(120, innerWidth - 24), mh = Math.max(120, innerHeight - 170), w = Math.min(mw, mh * ar);
      box.w = Math.round(w); box.h = Math.round(w / ar);
      lbImg.style.width = box.w + 'px'; lbImg.style.height = box.h + 'px';
    }
    function load(i) {
      at = (i + shots.length) % shots.length;
      var s = shots[at], t = $('img', s), b = big(s);
      fit(s);
      lbImg.removeAttribute('srcset'); lbImg.removeAttribute('sizes');
      var want = at, full = function () { if (at === want && !lb.hidden) { lbImg.sizes = SIZES; lbImg.srcset = b.srcset; lbImg.src = b.src; } };
      if (t.complete && t.naturalWidth && t.currentSrc) {
        // show the tile's own (cached) file at once, and swap in the large one only once it has decoded off screen
        lbImg.src = t.currentSrc;
        var im = new Image(); im.sizes = SIZES; im.srcset = b.srcset; im.src = b.src;
        if (im.decode) im.decode().then(full, full); else im.onload = im.onerror = full;
      } else { lbImg.sizes = SIZES; lbImg.srcset = b.srcset; lbImg.src = b.src; }
      lbImg.alt = t.alt;
      lbCap.textContent = s.dataset.cap + '  ·  ' + (at + 1) + ' / ' + shots.length;
    }
    function tileClip(s, w1, sc) { // the tile's corners, in the dialog photo's own (unscaled) px
      var b = (14 / sc).toFixed(1) + 'px';
      if (!s.parentNode.classList.contains('arch')) return 'inset(0 round ' + b + ')';
      var r = (w1 / 2).toFixed(1) + 'px';
      return 'inset(0 round ' + r + ' ' + r + ' ' + b + ' ' + b + ')';
    }
    function onScreen(r) { return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }
    function openLb(i) {
      if (!lb.hidden) return; // a second tap never stacks
      opener = d.activeElement;
      var s = shots[(i + shots.length) % shots.length], r0 = motion ? $('img', s).getBoundingClientRect() : null;
      load(i);
      lb.hidden = false; d.body.style.overflow = 'hidden'; mbar.classList.remove('on'); openedAt = performance.now();
      if (motion) {
        lbImg.style.transition = 'none'; lbImg.style.transformOrigin = '0 0'; lbImg.style.opacity = '';
        var r1 = lbImg.getBoundingClientRect();
        if (r0 && r0.width && r1.width) {
          var sc = r0.width / r1.width;
          lbImg.style.transform = 'translate(' + (r0.left - r1.left) + 'px,' + (r0.top - r1.top) + 'px) scale(' + sc + ')';
          lbImg.style.clipPath = tileClip(s, r1.width, sc);
        }
        void lbImg.offsetWidth;
        lbImg.style.transition = 'transform .38s var(--ease), clip-path .38s var(--ease)';
        lbImg.style.transform = 'none'; lbImg.style.clipPath = 'inset(0 round 8px)';
      } else void lb.offsetWidth;
      lb.classList.add('show');
      lbX.focus({ preventScroll: true });
    }
    function finishClose() {
      clearTimeout(closeT); closing = false; navBusy = false;
      lb.hidden = true; lb.classList.remove('show');
      lbImg.style.transition = 'none'; lbImg.style.transform = ''; lbImg.style.clipPath = ''; lbImg.style.opacity = ''; lbImg.style.willChange = '';
      lbBg.style.transition = ''; lbBg.style.opacity = '';
      d.body.style.overflow = ''; bar();
      if (opener) opener.focus({ preventScroll: true });
    }
    function closeLb() {
      if (lb.hidden || closing) return;
      closing = true;
      var s = shots[at], dur = 150;
      lbBg.style.transition = ''; lbBg.style.opacity = '';
      lb.classList.remove('show');
      if (motion) {
        // start from wherever the photo is now (mid-open, mid-drag), so an interrupted open reverses smoothly
        var cs = getComputedStyle(lbImg), m = cs.transform, cp = cs.clipPath, op = cs.opacity;
        d.body.style.overflow = ''; // unlock first: the tile's place can move by a few px when the page scrolls again
        lbImg.style.transition = 'none'; lbImg.style.transform = 'none';
        var r1 = lbImg.getBoundingClientRect(), r = $('img', s).getBoundingClientRect();
        lbImg.style.transformOrigin = '0 0';
        lbImg.style.transform = m; lbImg.style.clipPath = cp === 'none' ? 'inset(0 round 8px)' : cp; lbImg.style.opacity = op;
        void lbImg.offsetWidth;
        if (onScreen(r) && r1.width) { // back into its tile
          dur = 300;
          var sc = r.width / r1.width;
          lbImg.style.transition = 'transform .3s var(--ui), clip-path .3s var(--ui), opacity .3s var(--ui)';
          lbImg.style.transform = 'translate(' + (r.left - r1.left) + 'px,' + (r.top - r1.top) + 'px) scale(' + sc + ')';
          lbImg.style.clipPath = tileClip(s, r1.width, sc); lbImg.style.opacity = '1';
        } else { // its tile is off screen: fade where it is, never jump-scroll
          dur = 200;
          lbImg.style.transition = 'transform .2s var(--ui), opacity .2s var(--ui)';
          lbImg.style.transform = 'translate(' + box.w * 0.02 + 'px,' + box.h * 0.02 + 'px) scale(.96)'; lbImg.style.opacity = '0';
        }
      }
      closeT = setTimeout(finishClose, dur + 30); // a timer, not transitionend: the close must always finish
    }
    function nav(dir) {
      if (!motion) { load(at + dir); return; }
      if (navBusy || closing) return;
      navBusy = true;
      var vw = innerWidth;
      lbImg.style.transition = 'transform .22s var(--ui)';
      lbImg.style.transform = 'translate(' + (dir > 0 ? -1.1 : 1.1) * vw + 'px,0)';
      setTimeout(function () {
        if (lb.hidden || closing) { navBusy = false; return; }
        load(at + dir);
        lbImg.style.transition = 'none'; lbImg.style.opacity = '0';
        lbImg.style.transform = 'translate(' + (dir > 0 ? 0.3 : -0.3) * vw + 'px,0)';
        void lbImg.offsetWidth;
        lbImg.style.transition = 'transform .28s var(--ease), opacity .28s var(--ease)';
        lbImg.style.transform = 'none'; lbImg.style.opacity = '1';
        setTimeout(function () { navBusy = false; }, 280);
      }, 220);
    }
    function preload(s) { // start the large file on touch, so the lightbox has it sooner
      if (s._pre) return; s._pre = 1;
      var b = big(s), im = new Image(); im.sizes = SIZES; im.srcset = b.srcset; im.src = b.src;
    }
    var grid = $('#grid'), shotOf = function (e) { var li = e.target.closest && e.target.closest('#grid > li'); return li && $('.shot', li); };
    grid.addEventListener('pointerdown', function (e) { var s = shotOf(e); if (s) { tapped = true; preload(s); } }, { passive: true });
    grid.addEventListener('click', function (e) {
      var s = shotOf(e); if (!s) return;
      tapped = true; shots = readingOrder(); openLb(shots.indexOf(s));
    });
    lbX.addEventListener('click', closeLb);
    $('#lbP').addEventListener('click', function () { nav(-1); });
    $('#lbN').addEventListener('click', function () { nav(1); });
    lb.addEventListener('click', function (e) {
      if (swallow) { swallow = false; return; } // the click that ends a drag
      if ((e.target === lb || e.target === lbBg) && performance.now() - openedAt > 450) closeLb();
    });
    d.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') closeLb();
      else if (e.key === 'ArrowLeft') nav(-1);
      else if (e.key === 'ArrowRight') nav(1);
      else if (e.key === 'Tab') { // keep focus inside the dialog
        var f = $$('button', lb), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && d.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    addEventListener('resize', function () { if (!lb.hidden) fit(shots[at]); });

    // the drag: coalesced into one write a frame, no layout reads
    var drag = null, raf = 0;
    function paint() {
      raf = 0; if (!drag) return;
      var k, tx = 0, ty = 0;
      if (drag.axis === 'x') { k = Math.max(0.97, 1 - Math.abs(drag.dx) / 4000); tx = drag.dx; }
      else { var dy = Math.max(0, drag.dy); k = Math.max(0.85, 1 - dy / 1600); ty = dy; lbBg.style.opacity = String(Math.max(0, 1 - dy / 400)); }
      lbImg.style.transform = 'translate(' + (tx + (1 - k) * box.w / 2) + 'px,' + (ty + (1 - k) * box.h / 2) + 'px) scale(' + k + ')';
    }
    function springBack() {
      lbImg.style.transition = 'transform .26s var(--ui)'; lbImg.style.transform = 'none';
      lbBg.style.transition = 'opacity .26s var(--ui)'; lbBg.style.opacity = '';
      setTimeout(function () { if (!drag) lbBg.style.transition = ''; }, 300);
    }
    lb.addEventListener('pointerdown', function (e) {
      if (closing || navBusy || e.button > 0 || e.target.closest('button')) return;
      drag = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, dy: 0, axis: '' };
      try { lb.setPointerCapture(e.pointerId); } catch (err) {}
    });
    lb.addEventListener('pointermove', function (e) {
      if (!drag) return;
      drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y;
      if (!drag.axis && Math.max(Math.abs(drag.dx), Math.abs(drag.dy)) > 8) {
        drag.axis = drag.dy > Math.abs(drag.dx) ? 'y' : 'x';
        if (motion) { lbImg.style.transition = 'none'; lbBg.style.transition = 'none'; lbImg.style.willChange = 'transform'; }
      }
      if (motion && drag.axis && !raf) raf = requestAnimationFrame(paint);
    });
    function endDrag(cancel) {
      if (!drag) return;
      var g = drag; drag = null;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (!g.axis) return; // a tap: let its click through
      swallow = true; setTimeout(function () { swallow = false; }, 80);
      lbImg.style.willChange = '';
      var ms = Math.max(1, performance.now() - g.t);
      if (!cancel && g.axis === 'x' && (Math.abs(g.dx) > 60 || Math.abs(g.dx) / ms > 0.45)) nav(g.dx < 0 ? 1 : -1);
      else if (!cancel && g.axis === 'y' && (g.dy > 110 || g.dy / ms > 0.5)) closeLb();
      else if (motion) springBack();
    }
    lb.addEventListener('pointerup', function () { endDrag(false); });
    lb.addEventListener('pointercancel', function () { endDrag(true); });
  });

  /* ---------- enquiry: builds the WhatsApp message ---------- */
  safe(function () {
    var fType = $('#fType'), fDate = $('#fDate'), fVenue = $('#fVenue'), fName = $('#fName'), bubble = $('#bubble'), send = $('#send');
    function niceDate(v) {
      if (!v) return '';
      var p = v.split('-'); if (p.length !== 3) return v;
      var m = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      return (+p[2]) + ' ' + m[+p[1] - 1] + ' ' + p[0];
    }
    function msg() {
      var t = fType.value ? fType.value.toLowerCase() : '';
      var what = t && t !== 'something else' ? (/^[aeiou]/.test(t) ? 'an ' : 'a ') + t : 'an event';
      var s = "Hi Aara Events, I'd like to enquire about " + what;
      if (fDate.value) s += ' on ' + niceDate(fDate.value);
      if (fVenue.value.trim()) s += ' at ' + fVenue.value.trim();
      s += '.';
      if (fName.value.trim()) s += ' My name is ' + fName.value.trim() + '.';
      return s;
    }
    var ready = false;
    function update() {
      var m = msg();
      if (m !== bubble.textContent) {
        bubble.textContent = m;
        // the message answers each change (WAAPI: no reflow; a new keystroke retargets it)
        if (ready && motion && bubble.animate) bubble.animate([{ opacity: 0.55, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' });
      }
      send.href = WA + encodeURIComponent(m);
    }
    [fType, fDate, fVenue, fName].forEach(function (el) { el.addEventListener('input', update); el.addEventListener('change', update); });
    update(); ready = true;
    // closing moment: a tick, the light crossing the button and a ring, while WhatsApp opens (never delays the link)
    send.addEventListener('click', function () {
      update(); send.classList.add('sent');
      setTimeout(function () { send.classList.remove('sent'); }, 1400);
    });
  });

  /* ---------- desktop only: GSAP after load for two gentle scrubs ---------- */
  safe(function () {
    if (!motion || !matchMedia('(min-width: 1024px) and (pointer: fine)').matches) return;
    function add(src, sri, cb) {
      var s = d.createElement('script'); s.src = src; s.integrity = sri; s.crossOrigin = 'anonymous'; s.onload = cb;
      d.head.appendChild(s);
    }
    function desk() {
      var g = window.gsap, ST = window.ScrollTrigger;
      if (!g || !ST) return;
      g.registerPlugin(ST);
      g.matchMedia().add('(prefers-reduced-motion: no-preference)', function () {
        var hs = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.6 };
        g.to('.hero-img', { yPercent: 12, ease: 'none', scrollTrigger: hs });
        g.to('.hero-copy', { y: -60, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.6 } });
        var grid = $('#grid'), gr = grid.getBoundingClientRect();
        $$(':scope > li', grid).forEach(function (li) {
          if (li.getBoundingClientRect().left < gr.left + gr.width * 0.6) return; // right column only
          var go = function () { g.fromTo(li, { y: 40 }, { y: -40, ease: 'none', scrollTrigger: { trigger: grid, start: 'top bottom', end: 'bottom top', scrub: true } }); };
          if (li._done) go();
          else { // never fight the shutter: start once its reveal has finished
            var shot = $('.shot', li);
            shot.addEventListener('transitionend', function h(e) {
              if (e.propertyName !== 'clip-path' || e.target !== shot) return;
              shot.removeEventListener('transitionend', h); go();
            });
          }
        });
      });
    }
    addEventListener('load', function () {
      add('https://cdnjs.cloudflare.com/ajax/libs/gsap/3.13.0/gsap.min.js', 'sha384-HOvlOYPIs/zjoIkWUGXkVmXsjr8GuZLV+Q+rcPwmJOVZVpvTSXQChiN4t9Euv9Vc', function () {
        add('https://cdnjs.cloudflare.com/ajax/libs/gsap/3.13.0/ScrollTrigger.min.js', 'sha384-P8VzCVnT9NBUkMrpcIZrJbA7EBjJvh/fJS6PmP+4nLIM284DtsImIv8D0fFjIkeh', function () { safe(desk); });
      });
    });
  });
})();
