(function () {
  var root = document.documentElement;

  // Theme toggle (saved choice falls back to system setting)
  var themeBtn = document.getElementById('theme-btn');
  try { var saved = localStorage.getItem('theme'); if (saved) root.setAttribute('data-theme', saved); } catch (e) {}
  function isDark() {
    var t = root.getAttribute('data-theme');
    return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function syncThemeBtn() { themeBtn.textContent = isDark() ? '☀' : '☾'; themeBtn.setAttribute('aria-label', isDark() ? 'Switch to light mode' : 'Switch to dark mode'); }
  themeBtn.addEventListener('click', function () {
    var next = isDark() ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
    syncThemeBtn();
  });
  syncThemeBtn();

  // Mobile menu
  var menuBtn = document.getElementById('menu-btn'), nav = document.getElementById('site-nav');
  menuBtn.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', open);
  });
  nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); } });

  // Active nav link on scroll
  var links = [].slice.call(nav.querySelectorAll('a'));
  var secs = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) links.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    secs.forEach(function (s) { if (s) spy.observe(s); });

    var rev = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); rev.unobserve(en.target); } });
    }, { threshold: .12 });
    document.querySelectorAll('.reveal').forEach(function (el) { rev.observe(el); });
  } else {
    document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('in'); });
  }

  // Publication filter
  var fbtns = document.querySelectorAll('.filters button'), pubs = document.querySelectorAll('.pub');
  fbtns.forEach(function (b) {
    b.addEventListener('click', function () {
      fbtns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      var f = b.getAttribute('data-filter');
      pubs.forEach(function (p) { p.hidden = !(f === 'all' || p.getAttribute('data-type') === f); });
    });
  });

  // Contact form: opens the visitor's own email app. The address is put together here, not written out in the page.
  var form = document.getElementById('contact-form');
  if (form && form.getAttribute('data-u') && form.getAttribute('data-d')) {
    var addr = form.getAttribute('data-u') + '@' + form.getAttribute('data-d');
    form.hidden = false;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form.elements, body = f.message.value + '\n\n' + f.name.value + ' <' + f.from.value + '>';
      window.location.href = 'mailto:' + addr + '?subject=' + encodeURIComponent(f.subject.value) + '&body=' + encodeURIComponent(body);
    });
    var cp = document.getElementById('copy-mail'), note = document.getElementById('form-note');
    cp.addEventListener('click', function () {
      function done(ok) { note.textContent = ok ? 'Address copied: ' + addr : 'Could not copy automatically. The address is ' + addr; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(addr).then(function () { done(true); }, function () { done(false); });
      else done(false);
    });
  }

  // Hero: standing-wave field, a nod to vibration research
  var cv = document.getElementById('wave');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d'), reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches, W, H, raf, t0 = 0;
  function size() {
    var r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    var dark = isDark(), lines = 22, step = 6;
    ctx.lineWidth = 1.2;
    for (var i = 0; i < lines; i++) {
      var y0 = H * (0.08 + 0.84 * i / (lines - 1)), amp = 5 + 20 * Math.sin(Math.PI * i / (lines - 1));
      ctx.beginPath();
      for (var x = 0; x <= W; x += step) {
        var mode = Math.sin(x / W * Math.PI * 3) * Math.cos(t * 0.0009 + i * 0.28);
        var y = y0 + amp * mode * Math.sin(x / W * Math.PI);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = dark ? 'rgba(140,196,245,' + (0.10 + 0.25 * i / lines) + ')' : 'rgba(0,101,189,' + (0.08 + 0.22 * i / lines) + ')';
      ctx.stroke();
    }
  }
  function loop(t) { draw(t); raf = requestAnimationFrame(loop); }
  size(); draw(0);
  window.addEventListener('resize', function () { size(); draw(t0); });
  var heroOn = false;
  function startHero() { if (!heroOn && !reduce && !document.hidden) { heroOn = true; raf = requestAnimationFrame(loop); } }
  function stopHero() { heroOn = false; cancelAnimationFrame(raf); }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { if (en[0].isIntersecting) startHero(); else stopHero(); }).observe(cv);
  } else startHero();
  document.addEventListener('visibilitychange', function () { if (document.hidden) stopHero(); else startHero(); });
})();
