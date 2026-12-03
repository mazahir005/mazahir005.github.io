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

  // Cite boxes: copy the citation text next to the button
  document.querySelectorAll('.copy-cite').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var pre = btn.parentNode.nextElementSibling, text = pre.textContent;
      function done(ok) { btn.textContent = ok ? 'Copied' : 'Press Ctrl+C'; setTimeout(function () { btn.textContent = 'Copy'; }, 1800); }
      function fallback() {
        var r = document.createRange(); r.selectNodeContents(pre); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
        try { done(document.execCommand('copy')); } catch (e) { done(false); }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
      else fallback();
    });
  });

  // Contact form: sends the message from this page through the FormSubmit service to the owner's inbox.
  // The address is put together here, not written out in the page. If it is not set, the form stays hidden.
  var form = document.getElementById('contact-form');
  if (form && form.getAttribute('data-u') && form.getAttribute('data-d')) {
    var endpoint = 'https://formsubmit.co/ajax/' + form.getAttribute('data-u') + '@' + form.getAttribute('data-d');
    var topic = document.getElementById('topic'), otherWrap = document.getElementById('topic-other-wrap'), other = document.getElementById('topic-other');
    var status = document.getElementById('form-status'), btn = document.getElementById('send-btn'), shownAt = Date.now();
    form.hidden = false;
    topic.addEventListener('change', function () {
      var on = topic.value === '__other';
      otherWrap.hidden = !on; other.required = on;
      if (on) other.focus();
    });
    function say(text, ok) { status.textContent = text; status.className = 'form-status ' + (ok ? 'ok' : 'err'); }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form.elements, subject = topic.value === '__other' ? other.value.trim() : topic.value;
      if (!f.name.value.trim() || !f.email.value.trim() || !f.message.value.trim() || !subject) { say('Please fill in your name, email, subject and message.', false); return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.value.trim())) { say('Please enter a valid email address so I can reply.', false); return; }
      if (f._honey.value || Date.now() - shownAt < 3000) { say('Thank you, your message has been sent.', true); form.reset(); return; }   // looks like a bot
      btn.disabled = true; say('Sending...', true);
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          _subject: 'Website: ' + subject, _template: 'table', _captcha: 'false',
          name: f.name.value.trim(), email: f.email.value.trim(), subject: subject, message: f.message.value.trim(), page: location.href
        })
      }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); }).then(function (res) {
        if (res.ok && String(res.d.success) !== 'false') { say('Thank you, your message has been sent. I will reply to ' + f.email.value.trim() + '.', true); form.reset(); otherWrap.hidden = true; other.required = false; }
        else throw new Error('rejected');
      }).catch(function () {
        say('Sorry, the message could not be sent. Please try again later or use one of the profile links below.', false);
      }).then(function () { btn.disabled = false; shownAt = Date.now(); });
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
