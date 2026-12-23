/* =============================================================
   lead-capture.js v2 - AI Savvy Founders
   First-visit sign-up popup over the blurred page. After the form it
   turns into a welcome step. Saves the lead through /api/ghl-contact.
   Remembers the visitor for a year (localStorage + cookie).
   ============================================================= */
(function () {
  'use strict';

  // Master switch: LEAD_GATE_ENABLED in site-config.js. Anything other than true leaves the popup off.
  // When off this script does nothing except clear a leftover retry queue. No popup, no scroll lock,
  // no cookie or storage writes, no retries, no calls to /api/ghl-contact.
  function gateOn() { return !!(window.AISF && window.AISF.LEAD_GATE_ENABLED === true); }
  function switchedOff() { try { localStorage.removeItem('aisf_pending'); } catch (e) {} }
  if (window.AISF && !gateOn()) { switchedOff(); return; }

  // "hard": no way to close the popup without signing up.
  // "soft": adds a close button and remembers the dismissal for 3 days.
  // Set GATE_MODE in site-config.js. Read when the popup starts; defaults to hard.
  var GATE_MODE = 'hard';

  var KEY = 'aisf_reg_v1';
  var PENDING_KEY = 'aisf_pending';
  var DISMISS_KEY = 'aisf_dismissed';
  var ENDPOINT = '/api/ghl-contact';
  var SHOW_DELAY = 300;
  var TIMEOUT_MS = 4000;
  var DEFAULTS = { COMMUNITY_URL: '', PRIVACY_URL: '', CONTACT_EMAIL: 'hello@aisavvyfounders.com' };
  var cfg = DEFAULTS;

  /* ---------- registration marker ---------- */
  function isRegistered() {
    try { if (localStorage.getItem(KEY)) return true; } catch (e) {}
    return document.cookie.split(';').some(function (c) { return c.trim().indexOf(KEY + '=') === 0; });
  }
  function markRegistered(firstName, email) {
    try { localStorage.setItem(KEY, JSON.stringify({ firstName: firstName || '', email: email || '', ts: Date.now() })); } catch (e) {}
    var exp = new Date(); exp.setFullYear(exp.getFullYear() + 1);
    document.cookie = KEY + '=1; expires=' + exp.toUTCString() + '; path=/; SameSite=Lax';
  }

  /* ---------- helpers ---------- */
  function params() { try { return new URLSearchParams(location.search); } catch (e) { return { get: function () { return null; } }; } }
  function source() { var p = params(); return p.get('utm_source') || p.get('ref') || 'direct'; }
  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    for (var k in (attrs || {})) n.setAttribute(k, attrs[k]);
    if (html !== undefined) n.innerHTML = html;
    return n;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var TYPOS = { 'gmial.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.con': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'outlok.com': 'outlook.com' };

  /* ---------- send to the API, with a retry queue ---------- */
  function post(payload) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT_MS);
    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      clearTimeout(timer);
      return r.json().then(function (j) { return { status: r.status, body: j }; }, function () { return { status: r.status, body: null }; });
    }, function (e) { clearTimeout(timer); throw e; });
  }

  function retryPending() {
    var raw; try { raw = localStorage.getItem(PENDING_KEY); } catch (e) { return; }
    if (!raw || !window.fetch) return;
    var p; try { p = JSON.parse(raw); } catch (e) { try { localStorage.removeItem(PENDING_KEY); } catch (e2) {} return; }
    p.attempts = (p.attempts || 0) + 1;
    if (p.attempts > 3) { try { localStorage.removeItem(PENDING_KEY); } catch (e) {} return; }
    try { localStorage.setItem(PENDING_KEY, JSON.stringify(p)); } catch (e) {}
    setTimeout(function () {
      var body = { firstName: p.firstName, email: p.email, mode: p.mode, firstResource: p.firstResource, optinSource: p.optinSource, hp: '', t: 5000 };
      post(body).then(function (r) {
        if (r.status === 200 && r.body && r.body.ok) { try { localStorage.removeItem(PENDING_KEY); } catch (e) {} }
      }, function () {});
    }, p.attempts * 3000);
  }

  /* ---------- styles ---------- */
  function addStyles() {
    if (!document.querySelector('link[href*="Archivo+Black"]')) {
      document.head.appendChild(el('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Archivo+Black&family=Hind:wght@400;600;700&display=swap' }));
    }
    var css =
      '.aisf-overlay{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-start;justify-content:center;padding:max(16px,6vh) 16px 16px;overflow-y:auto;' +
      'background:rgba(39,21,18,.85);opacity:0;transition:opacity .25s ease;font-family:Hind,system-ui,sans-serif;color:#271512;-webkit-text-size-adjust:100%}' +
      '@supports ((backdrop-filter:blur(6px)) or (-webkit-backdrop-filter:blur(6px))){.aisf-overlay{background:rgba(39,21,18,.55);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}}' +
      '.aisf-overlay.aisf-on{opacity:1}' +
      '.aisf-card{box-sizing:border-box;width:100%;max-width:480px;margin:auto 0;background:#FFF9F1;border:2px solid #271512;border-radius:0;box-shadow:8px 8px 0 #7A1F2B;padding:32px 28px 26px;transform:translateY(16px);transition:transform .25s ease;position:relative}' +
      '.aisf-on .aisf-card{transform:none}' +
      '.aisf-card *{box-sizing:border-box}' +
      '.aisf-step{animation:aisf-fade .2s ease}@keyframes aisf-fade{from{opacity:0}to{opacity:1}}' +
      '.aisf-title{margin:0 0 12px;font-family:"Archivo Black",Impact,sans-serif;font-weight:400;text-transform:uppercase;font-size:clamp(24px,6.5vw,30px);line-height:1.05;color:#271512}' +
      '.aisf-sub{margin:0 0 22px;font-size:16px;line-height:1.5;color:#271512}' +
      '.aisf-field{margin-bottom:14px}' +
      '.aisf-label{display:block;margin-bottom:6px;font-weight:700;font-size:13px;letter-spacing:.04em;text-transform:uppercase}' +
      '.aisf-input{display:block;width:100%;height:52px;padding:0 14px;font:inherit;font-size:16px;color:#271512;background:#FFF7EF;border:2px solid #271512;border-radius:0;outline:none}' +
      '.aisf-input:focus{border-color:#7A1F2B;box-shadow:3px 3px 0 #7A1F2B}' +
      '.aisf-input[aria-invalid="true"]{border-color:#B3261E}' +
      '.aisf-err{display:none;margin-top:6px;font-size:14px;font-weight:600;color:#B3261E}' +
      '.aisf-err.aisf-show{display:block}' +
      '.aisf-hint{display:none;margin-top:6px;font-size:14px}' +
      '.aisf-hint.aisf-show{display:block}' +
      '.aisf-hint button{font:inherit;font-weight:700;text-decoration:underline;color:#7A1F2B;background:none;border:0;padding:0;cursor:pointer}' +
      '.aisf-hp{position:absolute!important;left:-9999px;width:1px;height:1px;opacity:0;overflow:hidden}' +
      '.aisf-btn{display:block;width:100%;min-height:54px;padding:14px 20px;font-family:"Archivo Black",Impact,sans-serif;font-size:14px;letter-spacing:.1em;text-transform:uppercase;text-align:center;text-decoration:none;color:#FFF9F1;background:#7A1F2B;border:2px solid #7A1F2B;border-radius:0;cursor:pointer;transition:transform .12s ease,box-shadow .12s ease}' +
      '.aisf-btn:hover{transform:translate(-2px,-2px);box-shadow:4px 4px 0 #271512}' +
      '.aisf-btn:active{transform:none;box-shadow:none}' +
      '.aisf-btn[disabled]{opacity:.7;cursor:default;transform:none;box-shadow:none}' +
      '.aisf-btn.aisf-ghost{margin-top:10px;color:#271512;background:transparent;border-color:#271512}' +
      '.aisf-link{display:block;margin:14px auto 0;font:inherit;font-size:14px;font-weight:700;text-decoration:underline;color:#271512;background:none;border:0;cursor:pointer;padding:6px}' +
      '.aisf-fine{margin:16px 0 0;font-size:12.5px;line-height:1.5;color:#6D5851}' +
      '.aisf-fine a{color:#271512}' +
      '.aisf-points{margin:0 0 22px;font-size:16px;line-height:1.5}' +
      '.aisf-close{position:absolute;top:8px;right:8px;width:44px;height:44px;font-size:24px;line-height:1;background:none;border:0;cursor:pointer;color:#271512}' +
      '.aisf-overlay :focus-visible{outline:3px solid #7A1F2B;outline-offset:2px}' +
      '@media (prefers-reduced-motion:reduce){.aisf-overlay,.aisf-card,.aisf-step{transition:none!important;animation:none!important}}';
    document.head.appendChild(el('style', { id: 'aisf-style' }, css));
  }

  /* ---------- popup ---------- */
  var overlay, card, openedAt, lastFocus, inerted = [], returning = false;

  function lockPage() {
    document.documentElement.style.overflow = 'hidden';
    inerted = [];
    Array.prototype.forEach.call(document.body.children, function (n) {
      if (n !== overlay && n.tagName !== 'SCRIPT' && n.tagName !== 'STYLE' && !n.hasAttribute('inert')) { n.setAttribute('inert', ''); inerted.push(n); }
    });
  }
  function unlockPage() {
    document.documentElement.style.overflow = '';
    inerted.forEach(function (n) { n.removeAttribute('inert'); });
    inerted = [];
  }
  function close(focusSearch) {
    if (!overlay) return;
    overlay.classList.remove('aisf-on');
    var o = overlay; overlay = null;
    setTimeout(function () { if (o.parentNode) o.parentNode.removeChild(o); }, 260);
    unlockPage();
    document.removeEventListener('keydown', onKey, true);
    var s = focusSearch && document.getElementById('searchInput');
    if (s) s.focus(); else if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }
  function focusables() {
    return Array.prototype.filter.call(card.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select,textarea'), function (n) { return n.tabIndex >= 0 && n.offsetParent !== null; });
  }
  function onKey(e) {
    if (!overlay) return;
    if (e.key === 'Escape') { if (GATE_MODE === 'soft') { dismiss(); } e.preventDefault(); e.stopPropagation(); return; }
    if (e.key !== 'Tab') return;
    var f = focusables(); if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (!card.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  }
  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) {}
    close(false);
  }

  function formStep() {
    var privacy = cfg.PRIVACY_URL ? ' Read our <a href="' + esc(cfg.PRIVACY_URL) + '" target="_blank" rel="noopener">privacy</a> page.' : '';
    card.innerHTML =
      (GATE_MODE === 'soft' ? '<button type="button" class="aisf-close" aria-label="Close">&times;</button>' : '') +
      '<div class="aisf-step">' +
      '<h2 class="aisf-title" id="aisf-h">' + (returning ? 'Welcome back' : 'Get free access to every resource') + '</h2>' +
      '<p class="aisf-sub" id="aisf-d">' + (returning ? 'Enter the email you joined with and we will let you in.' : 'Add your name and email. We will send you the library link and the community invite.') + '</p>' +
      '<form id="aisf-form" novalidate>' +
      (returning ? '' : '<div class="aisf-field"><label class="aisf-label" for="aisf-name">First name</label>' +
        '<input class="aisf-input" id="aisf-name" name="firstName" type="text" autocomplete="given-name" required>' +
        '<div class="aisf-err" id="aisf-name-err">Please add your first name.</div></div>') +
      '<div class="aisf-field"><label class="aisf-label" for="aisf-email">Email</label>' +
      '<input class="aisf-input" id="aisf-email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" required>' +
      '<div class="aisf-hint" id="aisf-hint"></div>' +
      '<div class="aisf-err" id="aisf-email-err">That email address does not look right.</div></div>' +
      '<div class="aisf-hp" aria-hidden="true"><label>Website<input type="text" name="website" id="aisf-hp" tabindex="-1" autocomplete="off"></label></div>' +
      '<button class="aisf-btn" type="submit" id="aisf-go">' + (returning ? 'Let me in' : 'Get free access') + '</button>' +
      '</form>' +
      '<button type="button" class="aisf-link" id="aisf-toggle">' + (returning ? 'New here? Get free access' : 'Already joined? Enter just your email') + '</button>' +
      '<p class="aisf-fine">By continuing you agree to receive emails from AI Savvy Founders. Unsubscribe any time.' + privacy + '</p>' +
      '</div>';
    openedAt = Date.now();
    wireForm();
    var close = card.querySelector('.aisf-close'); if (close) close.addEventListener('click', dismiss);
    var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    if (!coarse) { var f = card.querySelector('input'); if (f) f.focus(); }
  }

  function wireForm() {
    var form = card.querySelector('#aisf-form'), name = card.querySelector('#aisf-name'), email = card.querySelector('#aisf-email');
    var hint = card.querySelector('#aisf-hint'), go = card.querySelector('#aisf-go');
    function err(input, id, show) {
      var m = card.querySelector('#' + id); m.classList[show ? 'add' : 'remove']('aisf-show');
      if (show) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', id); } else { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); }
    }
    function typoCheck() {
      var v = email.value.trim().toLowerCase(), at = v.lastIndexOf('@');
      var dom = at > 0 ? v.slice(at + 1) : '';
      if (TYPOS[dom]) {
        var fixed = v.slice(0, at + 1) + TYPOS[dom];
        hint.innerHTML = 'Did you mean <button type="button" id="aisf-fix">' + esc(fixed) + '</button>?';
        hint.classList.add('aisf-show');
        card.querySelector('#aisf-fix').addEventListener('click', function () { email.value = fixed; hint.classList.remove('aisf-show'); email.focus(); });
      } else hint.classList.remove('aisf-show');
    }
    email.addEventListener('blur', typoCheck);
    email.addEventListener('input', function () { err(email, 'aisf-email-err', false); });
    if (name) name.addEventListener('input', function () { err(name, 'aisf-name-err', false); });
    card.querySelector('#aisf-toggle').addEventListener('click', function () { returning = !returning; formStep(); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = false;
      var n = name ? name.value.trim().split(/\s+/)[0] : '';
      if (name && !n) { err(name, 'aisf-name-err', true); bad = true; }
      var em = email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { err(email, 'aisf-email-err', true); bad = true; }
      if (bad) { (name && !n ? name : email).focus(); return; }

      go.disabled = true; go.textContent = 'Saving';
      var payload = {
        firstName: n, email: em, mode: returning ? 'returning' : 'new',
        firstResource: location.pathname, optinSource: source(),
        hp: card.querySelector('#aisf-hp').value, t: Date.now() - openedAt
      };
      function finish(queue) {
        if (queue) { try { localStorage.setItem(PENDING_KEY, JSON.stringify({ firstName: n, email: em, mode: payload.mode, firstResource: payload.firstResource, optinSource: payload.optinSource, attempts: 0 })); } catch (e) {} }
        markRegistered(n, em);
        returning ? close(true) : welcomeStep(em);
      }
      post(payload).then(function (r) {
        if (r.status === 400 && r.body && r.body.error === 'email') { go.disabled = false; go.textContent = returning ? 'Let me in' : 'Get free access'; err(email, 'aisf-email-err', true); email.focus(); return; }
        if (r.status === 400 && r.body && r.body.error === 'name' && name) { go.disabled = false; go.textContent = 'Get free access'; err(name, 'aisf-name-err', true); name.focus(); return; }
        finish(!(r.status === 200 && r.body && r.body.ok));
      }, function () { finish(true); });
    });
  }

  function welcomeStep(email) {
    var community = cfg.COMMUNITY_URL ? '<a class="aisf-btn aisf-ghost" href="' + esc(cfg.COMMUNITY_URL) + '" target="_blank" rel="noopener">Join the community</a>' : '';
    card.innerHTML =
      '<div class="aisf-step">' +
      '<h2 class="aisf-title" id="aisf-h">You\'re in.</h2>' +
      '<p class="aisf-sub" id="aisf-d">Check your inbox. We sent the library link and your community invite to <strong id="aisf-addr"></strong>.</p>' +
      '<p class="aisf-points">Use the search bar to find anything, or start with Latest at the top.</p>' +
      '<button type="button" class="aisf-btn" id="aisf-browse">Browse resources</button>' + community +
      '<p class="aisf-fine">Nothing in your inbox? Check Promotions or Spam, and add ' + esc(cfg.CONTACT_EMAIL) + ' to your contacts.</p>' +
      '</div>';
    card.querySelector('#aisf-addr').textContent = email;
    card.querySelector('#aisf-browse').addEventListener('click', function () { close(true); });
    card.querySelector('#aisf-browse').focus();
  }

  function open() {
    if (overlay || isRegistered()) return;
    if (GATE_MODE === 'soft') { try { var d = Number(localStorage.getItem(DISMISS_KEY)); if (d && Date.now() - d < 3 * 864e5) return; } catch (e) {} }
    addStyles();
    lastFocus = document.activeElement;
    overlay = el('div', { class: 'aisf-overlay' });
    card = el('div', { class: 'aisf-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'aisf-h', 'aria-describedby': 'aisf-d' });
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    lockPage();
    formStep();
    document.addEventListener('keydown', onKey, true);
    requestAnimationFrame(function () { requestAnimationFrame(function () { overlay.classList.add('aisf-on'); }); });
  }

  /* ---------- start ---------- */
  function init() {
    var p = params();
    if (p.get('ref') === 'email') {
      if (!isRegistered()) markRegistered('', '');
      try {
        var u = new URL(location.href); u.searchParams.delete('ref');
        history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
      } catch (e) {}
    }
    retryPending();
    if (isRegistered()) return;
    setTimeout(open, SHOW_DELAY);
  }
  function boot() {
    if (window.AISF) { if (!gateOn()) return switchedOff(); cfg = Object.assign({}, DEFAULTS, window.AISF); if (cfg.GATE_MODE === 'soft') GATE_MODE = 'soft'; return init(); }
    var s = document.createElement('script'); s.src = '/site-config.js';
    s.onload = function () { if (!gateOn()) return switchedOff(); cfg = Object.assign({}, DEFAULTS, window.AISF || {}); if (cfg.GATE_MODE === 'soft') GATE_MODE = 'soft'; init(); };
    s.onerror = switchedOff; // config unreadable: stay off
    document.head.appendChild(s);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
