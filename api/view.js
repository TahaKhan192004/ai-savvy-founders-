// api/view.js - counts one view of a resource page.
// Stores counts only: no IP address, cookie or visitor id.

const fs = require('fs');
const path = require('path');
const { allowedOrigin, redis, dubaiDate } = require('./_lib');

const BOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|monitor|curl|wget|python|node-fetch|axios|go-http|java\//i;
const DAILY_TTL = 45 * 24 * 3600;

let slugs = null, loadedAt = 0;
function knownSlugs() {
  if (slugs && Date.now() - loadedAt < 10 * 60 * 1000) return slugs;
  try {
    const data = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'resources.json'), 'utf8'));
    slugs = new Set(data.resources.map(r => r.slug));
    loadedAt = Date.now();
  } catch (e) {
    console.error('[view] cannot read resources.json:', e.message);
  }
  return slugs;
}

module.exports = async function handler(req, res) {
  const origin = allowedOrigin(req);
  res.setHeader('Vary', 'Origin');
  if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
  if (req.method === 'OPTIONS') return res.status(origin ? 200 : 403).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  if (!origin) return res.status(403).json({ ok: false });

  // sendBeacon may arrive as text, so accept both a parsed object and a string.
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const slug = body && typeof body.slug === 'string' ? body.slug.slice(0, 200) : '';

  const ua = String(req.headers['user-agent'] || '');
  if (!ua || BOTS.test(ua)) return res.status(200).json({ ok: true }); // quietly ignore

  const known = knownSlugs();
  if (!slug || (known && !known.has(slug))) return res.status(200).json({ ok: false });

  const day = 'v:d:' + dubaiDate(0);
  await redis([
    ['HINCRBY', 'v:total', slug, '1'],
    ['HINCRBY', day, slug, '1'],
    ['EXPIRE', day, String(DAILY_TTL)]
  ]);
  return res.status(200).json({ ok: true });
};
