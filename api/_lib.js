// api/_lib.js - shared helpers. The leading underscore keeps Vercel from serving it as an endpoint.

const crypto = require('crypto');

const ALLOWED_HOSTS = ['resources.aisavvyfounders.com', 'aisavvyfounders.com', 'www.aisavvyfounders.com', 'localhost', '127.0.0.1'];

function hostOf(value) {
  try { return new URL(value).hostname; } catch (e) { return ''; }
}

// Returns the origin to echo back when the request comes from our own site
// (or a Vercel preview of this project), otherwise null.
function allowedOrigin(req) {
  const origin = req.headers.origin || '';
  const host = hostOf(origin) || hostOf(req.headers.referer || '');
  if (!host) return null;
  const previews = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].filter(Boolean);
  if (ALLOWED_HOSTS.includes(host) || previews.includes(host)) return origin || ('https://' + host);
  return null;
}

// Upstash Redis over its REST API. Works with the variable names the Vercel
// Marketplace integration creates (KV_REST_API_*) and Upstash's own (UPSTASH_REDIS_REST_*).
function redisConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

// Runs several commands in one request. Returns an array of results, or null if
// Redis is not configured or the call fails. Callers must treat null as "carry on".
async function redis(commands) {
  const cfg = redisConfig();
  if (!cfg) return null;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 2500);
    const r = await fetch(cfg.url + '/pipeline', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + cfg.token, 'Content-Type': 'application/json' },
      body: JSON.stringify(commands),
      signal: ctl.signal
    });
    clearTimeout(timer);
    if (!r.ok) { console.error('[redis] status', r.status); return null; }
    const out = await r.json();
    return Array.isArray(out) ? out.map(x => (x && x.error ? null : x && x.result)) : null;
  } catch (e) {
    console.error('[redis] failed:', e.message);
    return null;
  }
}

// Dubai calendar date, YYYY-MM-DD, optionally shifted by whole days.
function dubaiDate(offsetDays) {
  const d = new Date(Date.now() + (offsetDays || 0) * 86400000);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
}

function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || (req.socket && req.socket.remoteAddress) || '';
}

// A one-way hash, so the address itself is never written to storage.
function hashIp(ip) {
  return crypto.createHash('sha256').update('aisf|' + ip).digest('hex').slice(0, 24);
}

module.exports = { allowedOrigin, redis, redisConfig, dubaiDate, clientIp, hashIp };
