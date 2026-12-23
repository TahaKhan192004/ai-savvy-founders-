/* track.js - counts one view per browser, per resource page, per day.
   Sends the page slug only. No cookie, no visitor id. */
(function () {
  'use strict';
  var host = location.hostname;
  // Not counted: local testing and Vercel preview deployments.
  if (host === 'localhost' || host === '127.0.0.1' || /\.vercel\.app$/.test(host)) return;

  var slug;
  try { slug = decodeURIComponent(location.pathname); } catch (e) { return; }
  slug = slug.replace(/^\/+|\/+$/g, '').replace(/\.html$/, '');
  if (!slug || slug === 'index') return;

  var today = new Date().toISOString().slice(0, 10);
  var key = 'aisf_v:' + slug;
  try {
    if (localStorage.getItem(key) === today) return;
    localStorage.setItem(key, today);
  } catch (e) { /* storage blocked: count it, the server tolerates repeats */ }

  var body = JSON.stringify({ slug: slug });
  try {
    if (navigator.sendBeacon && navigator.sendBeacon('/api/view', new Blob([body], { type: 'application/json' }))) return;
  } catch (e) {}
  try { fetch('/api/view', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true }); } catch (e) {}
})();
