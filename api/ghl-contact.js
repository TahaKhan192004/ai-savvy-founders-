// api/ghl-contact.js - Vercel serverless function
// Receives the sign-up popup and saves the lead in GoHighLevel, so the private
// token never touches the browser.
//
// Flow: upsert the contact (no tags, because upsert would overwrite the
// contact's existing tags), then ADD the tags (additive), then, for brand new
// contacts only, set the custom fields. The GHL workflow triggers on the tag
// "freebie-optin" being newly added, so each person gets the email once.
//
// Env vars: GHL_PRIVATE_TOKEN, GHL_LOCATION_ID
// Optional: GHL_FIELD_FIRST_RESOURCE_ID, GHL_FIELD_OPTIN_SOURCE_ID (custom field ids from GHL;
//           the API needs the id, the field key alone is not enough)

const GHL = 'https://services.leadconnectorhq.com';
const TAGS = ['freebie-optin', 'website-lead'];
const ALLOWED_HOSTS = ['resources.aisavvyfounders.com', 'aisavvyfounders.com', 'www.aisavvyfounders.com', 'localhost', '127.0.0.1'];
const MIN_FORM_MS = 1500;

function hostOf(value) {
  try { return new URL(value).hostname; } catch (e) { return ''; }
}

function allowedOrigin(req) {
  const origin = req.headers.origin || '';
  const host = hostOf(origin) || hostOf(req.headers.referer || '');
  if (!host) return null;
  const previews = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].filter(Boolean);
  if (ALLOWED_HOSTS.includes(host) || previews.includes(host)) {
    return origin || ('https://' + host);
  }
  return null;
}

const clean = (v, max) => String(v || '').replace(/[^A-Za-z0-9._\-\/ ]/g, '').trim().slice(0, max);

async function ghl(path, method, token, body) {
  const r = await fetch(GHL + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      Version: '2021-07-28'
    },
    body: JSON.stringify(body)
  });
  let json = null;
  try { json = await r.json(); } catch (e) {}
  return { ok: r.ok, status: r.status, json };
}

module.exports = async function handler(req, res) {
  const origin = allowedOrigin(req);
  res.setHeader('Vary', 'Origin');
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') return res.status(origin ? 200 : 403).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  if (!origin) return res.status(403).json({ ok: false, error: 'origin' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const returning = body.mode === 'returning';

  // Bots: a filled honeypot, or a form that was open for less than 1.5 seconds.
  // Pretend it worked and do nothing.
  if (body.hp || (Number(body.t) || 0) < MIN_FORM_MS) return res.status(200).json({ ok: true });

  const email = String(body.email || '').toLowerCase().trim();
  const firstName = String(body.firstName || '').trim().split(/\s+/)[0].slice(0, 60);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
    return res.status(400).json({ ok: false, error: 'email' });
  }
  if (!returning && !firstName) return res.status(400).json({ ok: false, error: 'name' });

  const token = process.env.GHL_PRIVATE_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  if (!token || !locationId) {
    console.error('[ghl-contact] missing GHL_PRIVATE_TOKEN or GHL_LOCATION_ID');
    return res.status(200).json({ ok: false, retry: true });
  }

  try {
    const contactBody = { email, locationId, source: 'ai-savvy-founders-website' };
    if (firstName) contactBody.firstName = firstName;
    const up = await ghl('/contacts/upsert', 'POST', token, contactBody);
    const contactId = up.json && up.json.contact && up.json.contact.id;
    if (!up.ok || !contactId) {
      console.error('[ghl-contact] upsert failed, status', up.status);
      return res.status(200).json({ ok: false, retry: true });
    }

    const tag = await ghl('/contacts/' + contactId + '/tags', 'POST', token, { tags: TAGS });
    if (!tag.ok) {
      console.error('[ghl-contact] add tags failed, status', tag.status);
      return res.status(200).json({ ok: false, retry: true });
    }

    // Custom fields only for contacts we just created, so a later visit never overwrites them.
    const fields = [];
    if (up.json.new && process.env.GHL_FIELD_FIRST_RESOURCE_ID) {
      fields.push({ id: process.env.GHL_FIELD_FIRST_RESOURCE_ID, field_value: clean(body.firstResource, 200) || '/' });
    }
    if (up.json.new && process.env.GHL_FIELD_OPTIN_SOURCE_ID) {
      fields.push({ id: process.env.GHL_FIELD_OPTIN_SOURCE_ID, field_value: clean(body.optinSource, 100) || 'direct' });
    }
    if (fields.length) {
      const cf = await ghl('/contacts/' + contactId, 'PUT', token, { customFields: fields });
      if (!cf.ok) console.error('[ghl-contact] custom fields failed, status', cf.status); // not worth a retry
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('[ghl-contact] network error:', err.message);
    return res.status(200).json({ ok: false, retry: true });
  }
};
