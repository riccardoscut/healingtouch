/* Signature Healing Touch · cookie consent (basic mode).
   Google Analytics and the Meta Pixel load only after the visitor accepts.
   GoatCounter is cookieless and always on. Choice kept in localStorage ('cookie-consent': granted | denied).
   Load this file in <head> (not async) so window.trackPixel exists before page scripts run.
   Any element with [data-cookie-settings] reopens the banner. */
(function () {
  var KEY = 'cookie-consent', GA = 'G-M7C39Q6HX8', PIXEL = '1517659402723971';
  var loaded = false;

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  /* Pixel events are dropped until consent is granted */
  window.trackedEvents = window.trackedEvents || new Set();
  window.trackPixel = function (ev, p, type) {
    p = p || {}; type = type || 'track';
    if (!window.fbq) return;
    var k = type + ':' + ev + ':' + JSON.stringify(p);
    if (window.trackedEvents.has(k)) return;
    window.fbq(type, ev, p); window.trackedEvents.add(k);
  };

  function load() {
    if (loaded) return; loaded = true;
    /* Google Analytics with Consent Mode v2 signals */
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', { ad_storage: 'granted', analytics_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' });
    window.gtag('js', new Date()); window.gtag('config', GA);
    var g = document.createElement('script'); g.async = true; g.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA;
    document.head.appendChild(g);
    /* Meta Pixel */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', PIXEL); window.fbq('track', 'PageView');
  }

  /* On withdrawal: remove the first-party cookies the tools set, then reload without them */
  function wipe() {
    var host = location.hostname, base = host.split('.').slice(-2).join('.');
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (/^(_ga|_gid|_gat|_fbp|_fbc)/.test(n)) {
        ['', '; domain=' + host, '; domain=.' + base].forEach(function (d) {
          document.cookie = n + '=; Max-Age=0; path=/' + d;
        });
      }
    });
  }

  var T = {
    en: { text: 'I use cookies from Google Analytics and Meta (Facebook, Instagram) to measure visits and ads, only if you accept. Visit counts without cookies are always on.', more: 'Privacy', yes: 'Accept', no: 'Reject', label: 'Cookie consent' },
    es: { text: 'Uso cookies de Google Analytics y Meta (Facebook, Instagram) para medir visitas y anuncios, solo si aceptas. El recuento de visitas sin cookies está siempre activo.', more: 'Privacidad', yes: 'Aceptar', no: 'Rechazar', label: 'Consentimiento de cookies' }
  };

  var box = null;
  function show() {
    if (box) { box.hidden = false; box.querySelector('button').focus(); return; }
    var t = T[(document.documentElement.lang || 'en').slice(0, 2)] || T.en;
    box = document.createElement('div');
    box.className = 'consent'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', t.label);
    box.innerHTML = '<p>' + t.text + ' <a href="/privacy.html">' + t.more + '</a></p>' +
      '<div class="consent-actions"><button type="button" class="btn btn-ghost" data-c="denied">' + t.no + '</button>' +
      '<button type="button" class="btn btn-ghost" data-c="granted">' + t.yes + '</button></div>';
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-c]'); if (!b) return;
      var v = b.getAttribute('data-c'), before = get();
      set(v); box.hidden = true;
      if (v === 'granted') load();
      else if (before === 'granted') { wipe(); location.reload(); }
    });
    document.body.appendChild(box);
  }

  if (get() === 'granted') load();

  function ready() {
    if (!get()) show();
    document.addEventListener('click', function (ev) {
      var s = ev.target.closest('[data-cookie-settings]'); if (!s) return;
      ev.preventDefault(); show();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
