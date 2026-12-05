document.documentElement.classList.add('js');

/*
 * Общее для всех вариантов: название и контакты, ссылки, форма → WhatsApp,
 * переключатель архивных версий, прилипающая шапка, появление секций.
 * Название академии задаётся только здесь — в SITE.name.
 */
window.SITE = {
  name: 'Ferta Ball',
  phone: '+905516396464',
  phoneDisplay: '+90 551 639 64 64',
  instagram: 'mamed_istanbul',
  address: 'Cumhuriyet, Abide-i Hürriyet Cd No:17, 34380 Şişli/İstanbul',
  start: '1 февраля',
  days: 'вторник и пятница',
  daysShort: 'вт и пт',
  groups: [
    { id: '6-8', label: '6–8 лет', time: '17:00–18:00' },
    { id: '8-10', label: '8–10 лет', time: '18:00–19:00' },
    { id: '10-12', label: '10–12 лет', time: '19:00–20:00' },
    { id: '12-14', label: '12–14 лет', time: '20:00–21:00' },
  ],
};

(function () {
  'use strict';

  var SITE = window.SITE;
  var digits = SITE.phone.replace(/\D/g, '');
  var LINKS = {
    whatsapp: 'https://wa.me/' + digits,
    telegram: 'https://t.me/+' + digits,
    phone: 'tel:+' + digits,
    instagram: 'https://instagram.com/' + SITE.instagram,
    map: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(SITE.address),
  };
  var ERRORS = { parent: 'Укажите имя', group: 'Выберите группу' };
  var STATUS = 'Открываем WhatsApp. Если он не открылся, напишите на ' + SITE.phoneDisplay + '.';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function fillText() {
    var values = {
      name: SITE.name,
      phone: SITE.phoneDisplay,
      instagram: '@' + SITE.instagram,
      address: SITE.address,
    };
    all('[data-site]').forEach(function (el) {
      var key = el.getAttribute('data-site');
      if (el.tagName === 'TITLE') return;
      if (Object.prototype.hasOwnProperty.call(values, key)) el.textContent = values[key];
    });
    document.title = SITE.name + ' — детская футбольная академия в Шишли';
  }

  function fillLinks() {
    all('a[data-link]').forEach(function (a) {
      var kind = a.getAttribute('data-link');
      if (!LINKS[kind]) return;
      a.setAttribute('href', LINKS[kind]);
      if (kind !== 'phone') {
        a.setAttribute('target', '_blank');
        var rel = (a.getAttribute('rel') || '').split(/\s+/).filter(Boolean);
        if (rel.indexOf('noopener') < 0) rel.push('noopener');
        a.setAttribute('rel', rel.join(' '));
      }
    });
  }

  /* ---------- Форма → WhatsApp ---------- */

  function groupText(id) {
    for (var i = 0; i < SITE.groups.length; i++) {
      var g = SITE.groups[i];
      if (g.id === id) return g.label + ', ' + SITE.daysShort + ' ' + g.time;
    }
    return id;
  }

  function message(parent, child, group) {
    return 'Здравствуйте! Хочу записать ребёнка на бесплатную пробную тренировку в ' + SITE.name + '. ' +
      'Родитель: ' + parent + '. Ребёнок: ' + (child || '—') + '. Группа: ' + groupText(group) + '.';
  }

  function setError(form, field, text) {
    if (!field) return;
    var box = form.querySelector('[data-error-for="' + field.name + '"]');
    if (box) {
      if (!box.id) box.id = 'err-' + field.name + '-' + Math.random().toString(36).slice(2, 7);
      box.textContent = text;
      var ids = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
      if (text && ids.indexOf(box.id) < 0) ids.push(box.id);
      if (ids.length) field.setAttribute('aria-describedby', ids.join(' '));
    }
    if (text) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  }

  function setupForm(form) {
    form.noValidate = true;
    var f = form.elements;
    var status = form.querySelector('[data-wa-status]') || document.querySelector('[data-wa-status]');
    if (status) {
      status.hidden = true;
      status.setAttribute('role', 'status');
      if (!status.textContent.trim()) status.textContent = STATUS;
    }

    ['parent', 'group'].forEach(function (name) {
      var field = f[name];
      if (!field) return;
      var clear = function () {
        if (field.getAttribute('aria-invalid') === 'true' && validate(name)) setError(form, field, '');
      };
      field.addEventListener('input', clear);
      field.addEventListener('change', clear);
    });

    function validate(name) {
      var field = f[name];
      if (!field) return true;
      if (name === 'parent') return field.value.trim().length >= 2;
      return field.value !== '';
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var invalid = [];
      ['parent', 'group'].forEach(function (name) {
        var ok = validate(name);
        setError(form, f[name], ok ? '' : ERRORS[name]);
        if (!ok) invalid.push(f[name]);
      });
      if (invalid.length) {
        if (status) status.hidden = true;
        invalid[0].focus();
        return;
      }
      var text = message(f.parent.value.trim(), f.child ? f.child.value.trim() : '', f.group.value);
      var url = LINKS.whatsapp + '?text=' + encodeURIComponent(text);
      var win = null;
      try { win = window.open(url, '_blank'); } catch (err) { win = null; }
      if (win) {
        try { win.opener = null; } catch (err) { /* окно чужого источника */ }
      } else {
        location.href = url;
      }
      if (status) {
        status.hidden = false;
        status.textContent = STATUS;
      }
    });
  }

  /* ---------- Переключатель версий A · B · C (архив) ---------- */

  /* Панель есть только на архивных версиях: vA–vC и старых v1–v5 (data-variant="1".."5" — без
     активной ссылки). Итоговый сайт index.html без data-variant, панели на нём нет. */
  function setupSwitcher() {
    var current = document.body.getAttribute('data-variant');
    if (!current) return null; // служебная страница без варианта
    var nav = document.createElement('nav');
    nav.className = 'switcher';
    nav.setAttribute('aria-label', 'Варианты дизайна');
    var label = document.createElement('span');
    label.className = 'switcher__label';
    label.textContent = 'Версия';
    nav.appendChild(label);
    ['a', 'b', 'c'].forEach(function (v) {
      var a = document.createElement('a');
      a.href = 'v' + v.toUpperCase() + '.html';
      a.textContent = v.toUpperCase();
      a.setAttribute('aria-label', 'Версия ' + v.toUpperCase());
      if (v === current) a.setAttribute('aria-current', 'page');
      nav.appendChild(a);
    });
    document.body.appendChild(nav);
    return nav;
  }

  /* Панель уходит вниз, пока перекрывает кнопку или поле формы. */
  function setupDodge(nav) {
    if (!nav) return;
    var targets = all('.btn-primary, .btn-secondary, [data-wa-form] .field, [data-wa-form] button, [data-wa-status]')
      .filter(function (el) { return !nav.contains(el); });
    if (!targets.length) return;
    /* Зона панели — её собственный прямоугольник в обычном положении (без .is-dodging).
       Панель fixed, поэтому зона меняется только при смене размера окна. */
    var zone = null;
    function measure() {
      var was = nav.classList.contains('is-dodging');
      var transition = nav.style.transition;
      nav.style.transition = 'none';
      nav.classList.remove('is-dodging');
      var b = nav.getBoundingClientRect();
      nav.classList.toggle('is-dodging', was);
      void nav.offsetWidth;
      nav.style.transition = transition;
      zone = { top: b.top - 8, bottom: b.bottom + 8, left: b.left - 8, right: b.right + 8 };
    }
    function check() {
      if (!zone) measure();
      var r = zone;
      var hit = targets.some(function (el) {
        var b = el.getBoundingClientRect();
        if (!b.width || !b.height) return false;
        return b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top;
      });
      nav.classList.toggle('is-dodging', hit);
    }
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', function () { zone = null; check(); });
    check();
  }

  /* ---------- Шапка и появление ---------- */

  function setupNav() {
    var nav = document.querySelector('.nav');
    if (!nav) return;
    function update() {
      nav.classList.toggle('is-stuck', window.scrollY > 8);
    }
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  function setupReveal() {
    var items = all('.reveal');
    if (!items.length) return;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  }

  function init() {
    fillText();
    fillLinks();
    all('form[data-wa-form]').forEach(setupForm);
    setupDodge(setupSwitcher());
    setupNav();
    setupReveal();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
