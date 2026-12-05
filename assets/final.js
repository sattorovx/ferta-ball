/*
 * Итоговая версия (index.html). Сцены перенесены из assets/vA.js и assets/vB.js:
 *  1. Кнопки записи и отправки — заливка кругом от точки входа (A, reference/main-button-animation.md).
 *  2. Схема «Об академии» разыгрывает комбинацию при прокрутке: передача, забеги, навес, удар (A).
 *  3. Пунктир передачи через страницу: из-под мяча малыша на первом экране к блоку формы,
 *     кончается перед блоком; по нему катится мяч (A). Только на широком экране.
 *  4. Расписание: полосы лесенки и фишки появляются, когда секция входит в экран (A).
 *  5. Появления по месту (B): подписи «что входит» выезжают к фигуре, круг центра поля в финале дорисовывается.
 * Страница от 1280 px увеличена через zoom на <html>: getBoundingClientRect отдаёт экранные
 * пиксели, а слой пунктира рисуется в пикселях вёрстки — их переводит zoomOf().
 * Один rAF на кадр; при prefers-reduced-motion сцены стоят в конечном состоянии.
 * Общее поведение (форма, ссылки, название) — в site.js.
 */
(function () {
  'use strict';

  var doc = document;
  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = !!(mqReduce && mqReduce.matches);
  var wide = window.matchMedia ? window.matchMedia('(min-width: 960px)') : { matches: true };
  var NS = 'http://www.w3.org/2000/svg';

  function all(selector, root) {
    return Array.prototype.slice.call((root || doc).querySelectorAll(selector));
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function f1(n) { return Math.round(n * 10) / 10; }
  /* Во сколько раз элемент увеличен zoom'ом: экранная ширина к ширине вёрстки. */
  function zoomOf(el) {
    var w = el.offsetWidth;
    return w ? (el.getBoundingClientRect().width / w) || 1 : 1;
  }

  /* ---------- 1. Кнопки: заливка от точки входа ---------- */

  function isDisabled(btn) {
    return btn.disabled === true || btn.getAttribute('aria-disabled') === 'true';
  }

  function setupOrigin(btn) {
    if (btn.querySelector('.origin-fill')) return;
    var fill = doc.createElement('span');
    fill.className = 'origin-fill';
    fill.setAttribute('aria-hidden', 'true');
    btn.insertBefore(fill, btn.firstChild);
    btn.classList.add('is-origin');

    var fx = 0.5;
    var fy = 0.5;

    function place() {
      var w = btn.offsetWidth;
      var h = btn.offsetHeight;
      var x = fx * w;
      var y = fy * h;
      var dx = Math.max(x, w - x);
      var dy = Math.max(y, h - y);
      var d = Math.ceil(2 * Math.sqrt(dx * dx + dy * dy));
      btn.style.setProperty('--ox', x + 'px');
      btn.style.setProperty('--oy', y + 'px');
      btn.style.setProperty('--od', d + 'px');
    }
    function fromPoint(cx, cy) {
      var r = btn.getBoundingClientRect();
      fx = r.width ? clamp((cx - r.left) / r.width, 0, 1) : 0.5;
      fy = r.height ? clamp((cy - r.top) / r.height, 0, 1) : 0.5;
      place();
    }
    function fromCenter() { fx = 0.5; fy = 0.5; place(); }
    function fillOn() { if (!isDisabled(btn)) btn.classList.add('is-filled'); }
    function fillOff() { btn.classList.remove('is-filled'); }
    function pressOn() { if (!isDisabled(btn)) btn.classList.add('is-pressed'); }
    function pressOff() { btn.classList.remove('is-pressed'); }

    btn.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch' || isDisabled(btn)) return;
      fromPoint(e.clientX, e.clientY);
      fillOn();
    });
    btn.addEventListener('pointerleave', function () {
      pressOff();
      if (!btn.matches(':focus-visible')) fillOff();
    });
    btn.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || isDisabled(btn)) return;
      fromPoint(e.clientX, e.clientY);
      fillOn();
      pressOn();
    });
    btn.addEventListener('pointerup', pressOff);
    btn.addEventListener('pointercancel', function () { pressOff(); fillOff(); });
    btn.addEventListener('focus', function () {
      var visible = false;
      try { visible = btn.matches(':focus-visible'); } catch (err) { visible = false; }
      if (!visible) return;
      fromCenter();
      fillOn();
    });
    btn.addEventListener('blur', function () { pressOff(); fillOff(); });
    btn.addEventListener('keydown', function (e) {
      var isButton = btn.tagName === 'BUTTON';
      if (e.key === 'Enter' || (isButton && (e.key === ' ' || e.key === 'Spacebar'))) {
        if (e.repeat) return;
        fromCenter();
        fillOn();
        pressOn();
      }
    });
    btn.addEventListener('keyup', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') pressOff();
    });

    if ('ResizeObserver' in window) {
      var lastWidth = btn.offsetWidth;
      new ResizeObserver(function () {
        var w = btn.offsetWidth;
        if (w === lastWidth) return;
        lastWidth = w;
        if (btn.classList.contains('is-filled')) place();
      }).observe(btn);
    }
    if (doc.fonts && doc.fonts.ready) {
      doc.fonts.ready.then(function () { if (btn.classList.contains('is-filled')) place(); });
    }
    place();
  }

  /* ---------- 2. Схема: розыгрыш по нарисованному плану ---------- */

  var scheme = null;

  function setupScheme() {
    var fig = doc.querySelector('.va-scheme');
    var svg = fig && fig.querySelector('.va-scheme__svg');
    var section = doc.getElementById('about');
    if (!svg || !section) return;

    var draws = {};
    all('.va-draw', svg).forEach(function (p) {
      draws[p.getAttribute('data-for')] = { el: p, L: p.getTotalLength() };
    });
    var heads = svg.querySelector('.va-heads');
    var defs = svg.querySelector('defs');

    function hidden(d) {
      var p = doc.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('fill', 'none');
      defs.appendChild(p);
      return { el: p, L: p.getTotalLength() };
    }

    // Шаги: [от, до] — доли хода прокрутки.
    var steps = [
      { draw: 'p1', a: 0.04, b: 0.24, trim: 10 },
      { draw: 'ra', a: 0.26, b: 0.56, trim: 20 },
      { draw: 'rb', a: 0.26, b: 0.56, trim: 20 },
      { draw: 'p2', a: 0.58, b: 0.74, trim: 11 },
      { draw: 'shot', a: 0.76, b: 0.9, trim: 2 }
    ];

    // Наконечники стрелок — по касательной в точке, где кончается линия.
    steps.forEach(function (s) {
      var d = draws[s.draw];
      var end = d.L - s.trim;
      var tip = d.el.getPointAtLength(end);
      var back = d.el.getPointAtLength(Math.max(0, end - 6));
      var ang = Math.atan2(tip.y - back.y, tip.x - back.x);
      var len = 11, spread = 0.5;
      var l = { x: tip.x - len * Math.cos(ang - spread), y: tip.y - len * Math.sin(ang - spread) };
      var r = { x: tip.x - len * Math.cos(ang + spread), y: tip.y - len * Math.sin(ang + spread) };
      var h = doc.createElementNS(NS, 'path');
      h.setAttribute('d', 'M' + f1(l.x) + ' ' + f1(l.y) + ' L' + f1(tip.x) + ' ' + f1(tip.y) + ' L' + f1(r.x) + ' ' + f1(r.y));
      heads.appendChild(h);
      s.head = h;
      s.d = d;
      d.el.style.strokeDasharray = d.L + ' ' + (d.L + 20);
    });

    var chips = all('.va-chip[data-path]', svg).map(function (g) {
      var id = g.getAttribute('data-path');
      var step = steps.filter(function (s) { return s.draw === id; })[0];
      return { el: g, d: draws[id], a: step.a, b: step.b };
    });

    var ball = svg.querySelector('.va-ball');
    var ballLegs = [
      { d: draws.p1, a: 0.04, b: 0.24 },
      { d: hidden('M96 200 C90 256 92 318 112 356'), a: 0.26, b: 0.56 },
      { d: draws.p2, a: 0.58, b: 0.74 },
      { d: hidden('M214 408 L200 519'), a: 0.76, b: 0.92 }
    ];

    function local(p, a, b) { return easeInOut(clamp((p - a) / (b - a), 0, 1)); }
    function moveTo(el, pt) { el.setAttribute('transform', 'translate(' + f1(pt.x) + ' ' + f1(pt.y) + ')'); }

    function render(p) {
      steps.forEach(function (s) {
        var t = local(p, s.a, s.b);
        var shown = Math.min(t * s.d.L, s.d.L - s.trim);
        s.d.el.style.strokeDashoffset = String(f1(s.d.L - shown));
        s.head.classList.toggle('is-on', t >= 1);
      });
      chips.forEach(function (c) {
        moveTo(c.el, c.d.el.getPointAtLength(local(p, c.a, c.b) * c.d.L));
      });
      var leg = ballLegs[0];
      for (var i = 0; i < ballLegs.length; i++) {
        if (p >= ballLegs[i].a) leg = ballLegs[i];
      }
      moveTo(ball, leg.d.el.getPointAtLength(local(p, leg.a, leg.b) * leg.d.L));
      fig.classList.toggle('is-scored', p >= 0.92);
    }

    /* Розыгрыш идёт за прокруткой: передача и забеги — пока схема входит в экран.
       Когда секция встала (видно ≥ 70 %), навес и удар доигрываются сами — низ схемы
       с воротами виден только в этом положении. */
    var last = -1;
    var PLAY_MS = 3200;
    var auto = null;   // { t0, p0 } — с какого места и когда начали доигрывать
    var looping = false;

    function scrollP(vh) {
      var top = section.getBoundingClientRect().top;
      // Прокрутка ведёт передачу и забеги (до 0.6); навес и удар доигрываются, когда секция встала.
      return { p: 0.6 * clamp((vh * 0.8 - top) / (vh * 0.8), 0, 1), settled: top < vh * 0.3 && top > -vh * 0.5 };
    }
    function show(p) {
      p = Math.round(p * 1000) / 1000;
      if (p === last) return;
      last = p;
      render(p);
    }
    function loop() {
      var vh = window.innerHeight;
      var sp = scrollP(vh).p;
      var ap = auto ? auto.p0 + (performance.now() - auto.t0) / PLAY_MS : 0;
      show(Math.min(1, Math.max(sp, ap)));
      if (ap < 1) window.requestAnimationFrame(loop);
      else looping = false;
    }

    scheme = {
      update: function (vh) {
        if (reduce) { show(1); return; }
        var sp = scrollP(vh);
        if (!auto && sp.settled) {
          auto = { t0: performance.now(), p0: sp.p };
          if (!looping) { looping = true; window.requestAnimationFrame(loop); }
        }
        if (!looping) show(Math.max(sp.p, auto ? 1 : 0));
      }
    };
  }

  /* ---------- 3. Пунктир передачи: мяч малыша → блок формы ---------- */

  var pass = null;

  function setupPass() {
    var main = doc.querySelector('main');
    var start = doc.querySelector('[data-pass-start]');
    var end = doc.querySelector('[data-pass-end]');
    var hero = doc.getElementById('hero');
    var strip = doc.querySelector('.va-strip');
    var about = doc.getElementById('about');
    var price = doc.getElementById('price');
    var submit = doc.querySelector('.va-submit');
    var kid = doc.querySelector('.va-kid');
    if (!main || !start || !end || !hero || !about) return;

    var STEP = 6;     // шаг выборки точек пути, px
    var CREEP = 0.3;  // на поперечных участках голова идёт быстрее прокрутки
    var HEAD = 0.84;  // где на экране держится голова пути, доля высоты окна

    function svgEl(name, attrs) {
      var el = doc.createElementNS(NS, name);
      for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) el.setAttribute(k, attrs[k]);
      return el;
    }

    var layer = doc.createElement('div');
    layer.className = 'va-pass';
    layer.setAttribute('aria-hidden', 'true');
    var svg = svgEl('svg', { 'class': 'va-pass__svg', focusable: 'false' });
    var defs = svgEl('defs', {});
    var mask = svgEl('mask', { id: 'va-pass-mask', maskUnits: 'userSpaceOnUse' });
    var maskPath = svgEl('path', { fill: 'none', stroke: '#fff', 'stroke-width': '16', 'stroke-linecap': 'round' });
    mask.appendChild(maskPath);
    // Тёмные места дорожки — фото первого экрана и «Стоимость»: там пунктир лаймовый.
    var clip = svgEl('clipPath', { id: 'va-pass-dark', clipPathUnits: 'userSpaceOnUse' });
    var clipRect = svgEl('rect', { x: '0', y: '0', width: '0', height: '0' });
    var clipPrice = svgEl('rect', { x: '0', y: '0', width: '0', height: '0' });
    clip.appendChild(clipRect);
    clip.appendChild(clipPrice);
    defs.appendChild(mask);
    defs.appendChild(clip);
    var group = svgEl('g', { mask: 'url(#va-pass-mask)' });
    var ink = svgEl('path', { 'class': 'va-pass__ink' });
    var lime = svgEl('path', { 'class': 'va-pass__lime', 'clip-path': 'url(#va-pass-dark)' });
    group.appendChild(ink);
    group.appendChild(lime);
    svg.appendChild(defs);
    svg.appendChild(group);
    var ball = doc.createElement('img');
    ball.className = 'va-pass__ball';
    ball.src = 'assets/img/v3/ball.svg';
    ball.alt = '';
    layer.appendChild(svg);
    layer.appendChild(ball);
    main.appendChild(layer);

    var geo = null;
    var kidBall = null;
    var reached = false;

    var z = 1;  // zoom страницы: экранные px → px вёрстки внутри <main>
    function centerOf(el, base) {
      var r = el.getBoundingClientRect();
      return { x: (r.left + r.width / 2 - base.left) / z, y: (r.top + r.height / 2 - base.top) / z };
    }
    function topOf(el, base) { return (el.getBoundingClientRect().top - base.top) / z; }
    function pt(p) { return f1(p.x) + ' ' + f1(p.y); }

    function build() {
      if (!wide.matches) {
        layer.hidden = true;
        geo = null;
        return;
      }
      layer.hidden = false;
      z = zoomOf(main);
      var base = main.getBoundingClientRect();
      var W = main.offsetWidth, H = main.offsetHeight;
      // Начало — из-под мяча малыша: мяч лежит поверх линии, а не на ней.
      var s = centerOf(start, base);
      var ballR = kid ? kid.offsetHeight * 0.045 : 18;
      s = { x: s.x, y: s.y + ballR + 6 };

      // Дорожка — середина правого поля контейнера: мимо текста и картинок.
      var box = about.querySelector('.container');
      var br = box.getBoundingClientRect();
      var gutter = parseFloat(getComputedStyle(box).paddingRight) || 32;
      var lane = (br.right - base.left) / z - gutter / 2;
      var a1 = { x: lane, y: topOf(about, base) + 56 };
      // Конец — у блока формы, на высоте кнопки отправки, в поле контейнера: над блоком линии нет.
      var e = { x: lane, y: centerOf(submit || end, base).y };
      // Дорожка поворачивает к форме и кончается у её правой грани, не заходя на блок.
      var er = end.getBoundingClientRect();
      var tip = { x: Math.min(lane, (er.right - base.left) / z + 8), y: e.y };

      var k1 = Math.abs(a1.y - s.y) * 0.55;
      var d = 'M' + pt(s) +
        ' C' + pt({ x: s.x, y: s.y + k1 }) + ' ' + pt({ x: a1.x, y: a1.y - k1 }) + ' ' + pt(a1) +
        ' L' + pt(e) + (tip.x < e.x - 1 ? ' L' + pt(tip) : '');

      // Мяч фигуры в «Стоимости» — в долях кадра картинки; пунктирный мяч с ним не соседствует.
      var kidBox = price ? price.querySelector('.fx-kid') : null;
      var kr = kidBox ? kidBox.getBoundingClientRect() : null;
      kidBall = kr && kr.height > 0
        ? { x: (kr.left + kr.width * 0.907 - base.left) / z, y: (kr.top + kr.height * 0.913 - base.top) / z }
        : null;

      svg.setAttribute('width', W);
      svg.setAttribute('height', H);
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      mask.setAttribute('x', '0'); mask.setAttribute('y', '0');
      mask.setAttribute('width', W); mask.setAttribute('height', H);
      ink.setAttribute('d', d);
      lime.setAttribute('d', d);
      maskPath.setAttribute('d', d);

      // На тёмном фото первого экрана и в «Стоимости» пунктир лаймовый.
      var hr = hero.getBoundingClientRect();
      var darkBottom = strip ? strip.getBoundingClientRect().top : hr.bottom;
      clipRect.setAttribute('y', f1((hr.top - base.top) / z));
      clipRect.setAttribute('width', W);
      clipRect.setAttribute('height', f1((darkBottom - hr.top) / z));
      if (price) {
        clipPrice.setAttribute('y', f1(topOf(price, base)));
        clipPrice.setAttribute('width', W);
        clipPrice.setAttribute('height', price.offsetHeight);
      }

      var L = ink.getTotalLength();
      var n = Math.max(2, Math.ceil(L / STEP) + 1);
      var lens = new Float32Array(n), xs = new Float32Array(n), ys = new Float32Array(n), keys = new Float32Array(n);
      var key = 0;
      for (var i = 0; i < n; i++) {
        var len = Math.min(L, i * STEP);
        var p = ink.getPointAtLength(len);
        key = i === 0 ? p.y : Math.max(key + CREEP * (len - lens[i - 1]), p.y);
        lens[i] = len; xs[i] = p.x; ys[i] = p.y; keys[i] = key;
      }
      maskPath.style.strokeDasharray = L + ' ' + (L + 40);
      // keys и startY — в px вёрстки; mainTop — в экранных px документа (как scrollY).
      geo = {
        L: L, n: n, lens: lens, xs: xs, ys: ys, keys: keys,
        startY: s.y,
        z: z,
        mainTop: base.top + (window.scrollY || window.pageYOffset || 0),
        r: (ball.offsetWidth || 34) / 2
      };
    }

    function lengthAt(target) {
      var k = geo.keys, n = geo.n;
      if (target <= k[0]) return 0;
      if (target >= k[n - 1]) return geo.L;
      var lo = 0, hi = n - 1;
      while (hi - lo > 1) {
        var mid = (lo + hi) >> 1;
        if (k[mid] < target) lo = mid; else hi = mid;
      }
      var t = (target - k[lo]) / ((k[hi] - k[lo]) || 1);
      return geo.lens[lo] + (geo.lens[hi] - geo.lens[lo]) * t;
    }
    function pointAt(len) {
      var i = Math.min(geo.n - 2, Math.floor(len / STEP));
      var t = clamp((len - geo.lens[i]) / ((geo.lens[i + 1] - geo.lens[i]) || 1), 0, 1);
      return { x: geo.xs[i] + (geo.xs[i + 1] - geo.xs[i]) * t, y: geo.ys[i] + (geo.ys[i + 1] - geo.ys[i]) * t };
    }

    function update(vh) {
      if (!geo) return;
      var sy = window.scrollY || window.pageYOffset || 0;
      var maxScroll = doc.documentElement.scrollHeight - vh;
      var drawn;
      if (reduce || maxScroll < 40 || sy >= maxScroll - 4) {
        drawn = geo.L;
      } else {
        // До первой прокрутки пути нет; дальше голова догоняет точку HEAD экрана за 0.6 экрана.
        var gate = 24;
        if (sy <= gate) {
          drawn = 0;
        } else {
          var startDoc = geo.startY * geo.z + geo.mainTop;
          var u = 1 - Math.pow(1 - clamp((sy - gate) / (vh * 0.6), 0, 1), 3);
          var extra = HEAD * vh - (startDoc - gate);
          drawn = lengthAt((startDoc + (sy - gate) + extra * u - geo.mainTop) / geo.z);
        }
      }
      maskPath.style.strokeDashoffset = String(f1(geo.L - drawn));

      if (reduce || drawn <= 0) {
        ball.style.opacity = '0';
      } else {
        var p = pointAt(drawn);
        var r = geo.r;
        var near = 1;
        if (kidBall) {
          // Рядом с мячом фигуры (менее ~130 px) пунктирный мяч гаснет: два мяча в кадре не стоят вплотную.
          var dist = Math.sqrt(Math.pow(p.x - kidBall.x, 2) + Math.pow(p.y - kidBall.y, 2));
          near = clamp((dist - 130) / 70, 0, 1);
        }
        ball.style.opacity = String(clamp(Math.min(drawn, geo.L - drawn) / 48, 0, 1) * near);
        ball.style.transform = 'translate(' + f1(p.x - r) + 'px,' + f1(p.y - r) + 'px) rotate(' + Math.round(drawn / r * 57.3) + 'deg)';
      }

      var now = drawn >= geo.L - 1;
      if (now !== reached) {
        reached = now;
        if (submit && !reduce) submit.classList.toggle('is-reached', now);
      }
    }

    pass = { build: build, update: update };
    build();
  }

  /* ---------- 4. Расписание: лесенка выстраивается при входе в экран ---------- */

  function setupSchedule() {
    var section = doc.getElementById('schedule');
    if (!section) return;
    if (reduce || !('IntersectionObserver' in window)) {
      section.classList.add('va-in');
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          section.classList.add('va-in');
          io.disconnect();
        }
      });
    }, { threshold: 0.35 });
    io.observe(section);
  }

  /* ---------- 5. Появления по месту (из vB.js) ---------- */

  // Подписи «что входит» выезжают к фигуре, круг центра поля в финале дорисовывается.
  // Прячет только .vb-armed, который ставится здесь: без JS и без движения всё на месте.
  function setupReveal() {
    if (reduce || !('IntersectionObserver' in window)) return;
    var targets = all('[data-vb-reveal], [data-vb-draw]');
    var bySection = new Map();
    // Следим за секцией, а не за самим элементом: спрятанный элемент для IntersectionObserver может быть «невидим».
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        (bySection.get(e.target) || []).forEach(function (el) { el.classList.add('is-in'); });
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -30% 0px', threshold: 0 });
    targets.forEach(function (el) {
      var section = el.closest('section, footer') || el;
      var r = section.getBoundingClientRect();
      // секция уже в окне при загрузке — не прячем
      if (r.top < window.innerHeight * 0.6 && r.bottom > 0) return;
      el.classList.add('vb-armed');
      if (!bySection.has(section)) { bySection.set(section, []); io.observe(section); }
      bySection.get(section).push(el);
    });
  }

  /* ---------- Кадр ---------- */

  var ticking = false;
  function frame() {
    ticking = false;
    var vh = window.innerHeight;
    if (scheme) scheme.update(vh);
    if (pass) pass.update(vh);
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(frame);
  }
  var pending = false;
  function rebuild() {
    if (pending) return;
    pending = true;
    window.requestAnimationFrame(function () {
      pending = false;
      if (pass) pass.build();
      frame();
    });
  }

  function init() {
    all('[data-origin]').forEach(setupOrigin);
    setupScheme();
    setupPass();
    setupSchedule();
    setupReveal();
    frame();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', rebuild);
    window.addEventListener('load', rebuild);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(rebuild);
    if ('ResizeObserver' in window) {
      var main = doc.querySelector('main');
      if (main) new ResizeObserver(rebuild).observe(main);
    }
    if (mqReduce && mqReduce.addEventListener) {
      mqReduce.addEventListener('change', function (ev) { reduce = ev.matches; frame(); });
    }
    if (wide.addEventListener) wide.addEventListener('change', rebuild);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
