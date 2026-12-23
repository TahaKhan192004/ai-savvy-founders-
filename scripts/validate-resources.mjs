// Checks resources.json. Exit code 1 when there are errors. Warnings never fail the run.
// Usage: node scripts/validate-resources.mjs [--verbose]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const verbose = process.argv.includes('--verbose');
const errors = [], warnings = [];
const err = m => errors.push(m), warn = m => warnings.push(m);

let data;
try { data = JSON.parse(fs.readFileSync('resources.json', 'utf8')); }
catch (e) { console.error('resources.json does not parse: ' + e.message); process.exit(1); }

const TYPES = ['guide', 'sop', 'checklist', 'cheatsheet'];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'All levels'];
const STATUSES = ['live', 'coming-soon', 'hidden'];
const SOURCES = ['manual', 'auto'];
const REQUIRED = ['slug', 'title', 'description', 'type', 'label', 'category', 'difficulty', 'meta', 'tags', 'date_added', 'category_source'];
const DASH = /[\u2013\u2014]/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const dayNumber = s => Math.floor(Date.parse(s + 'T00:00:00Z') / 86400000);
const realDate = s => ISO.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;

const catSlugs = new Set();
for (const c of data.categories || []) {
  for (const k of ['slug', 'name', 'blurb', 'order']) if (c[k] === undefined) err(`category ${c.slug || '?'}: missing ${k}`);
  if (catSlugs.has(c.slug)) err(`duplicate category ${c.slug}`);
  catSlugs.add(c.slug);
  if (DASH.test(c.name + c.blurb)) err(`category ${c.slug}: dash in text`);
}

const slugs = new Set(), titles = new Map();
const pendingCollections = data.collections || [];
let longDesc = 0;
(data.resources || []).forEach((r, i) => {
  const id = r.slug || `#${i}`;
  for (const k of REQUIRED) if (r[k] === undefined || r[k] === '' || (k === 'tags' && !Array.isArray(r[k]))) err(`${id}: missing ${k}`);
  if (slugs.has(r.slug)) err(`duplicate slug ${r.slug}`);
  slugs.add(r.slug);
  if (r.slug && /[A-Z]/.test(r.slug) === false && /^[a-z0-9/ \-]+$/.test(r.slug) === false) warn(`${id}: unusual characters in slug`);
  if (!r.url && r.slug && (r.status || 'live') === 'live') {
    const file = r.slug + '.html';
    if (!fs.existsSync(file)) err(`${id}: no file ${file} and no url`);
  }
  if (r.type && !TYPES.includes(r.type)) err(`${id}: type "${r.type}" not allowed`);
  if (r.difficulty && !LEVELS.includes(r.difficulty)) err(`${id}: difficulty "${r.difficulty}" not allowed`);
  if (r.category && !catSlugs.has(r.category)) err(`${id}: unknown category "${r.category}"`);
  if (r.category_source && !SOURCES.includes(r.category_source)) err(`${id}: category_source must be manual or auto`);
  if (r.status && !STATUSES.includes(r.status)) err(`${id}: status "${r.status}" not allowed`);
  if (Array.isArray(r.tags) && (r.tags.length < 3 || r.tags.length > 6)) warn(`${id}: ${r.tags.length} tags, want 3 to 6`);
  if (Array.isArray(r.tags) && r.tags.some(t => t !== t.toLowerCase())) err(`${id}: tags must be lowercase`);
  for (const k of ['date_added', 'date_updated']) {
    if (r[k] === undefined) continue;
    if (!realDate(r[k])) err(`${id}: ${k} "${r[k]}" is not a real YYYY-MM-DD date`);
    else if (k === 'date_added' && dayNumber(r[k]) > dayNumber(today) + 1) warn(`${id}: date_added ${r[k]} is in the future (scheduled?)`);
  }
  if (r.description) {
    if (r.description.length > 160) {
      // Older entries predate the limit. New ones must follow it.
      if (r.date_added >= '2026-12-23') err(`${id}: description is ${r.description.length} characters, limit 160`);
      else longDesc++;
    }
  }
  if (DASH.test((r.title || '') + (r.description || '') + (r.meta || '') + (r.label || ''))) err(`${id}: em or en dash in text`);
  if (r.title) {
    const t = r.title.toLowerCase();
    if (titles.has(t)) warn(`${id}: same title as ${titles.get(t)}`);
    titles.set(t, id);
  }
});

// Pages in the repo versus the manifest.
const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'api', 'scripts'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith('.html')) out.push(p.split(path.sep).join('/'));
  }
  return out;
};
const pages = walk('.');
const registered = new Set((data.resources || []).filter(r => !r.url || fs.existsSync(r.slug + '.html')).map(r => r.slug + '.html'));
const unregistered = pages.filter(p => p !== 'index.html' && !registered.has(p));
const missingTags = [...registered].filter(p => fs.existsSync(p)).filter(p => {
  const h = fs.readFileSync(p, 'utf8');
  return !h.includes('lead-capture.js?v=2') || (fs.existsSync('track.js') && !h.includes('track.js'));
});

for (const c of pendingCollections) {
  for (const k of ['slug', 'title', 'blurb', 'start', 'end', 'resources']) if (!c[k]) err(`collection ${c.slug || '?'}: missing ${k}`);
  if (!/^[a-z0-9-]+$/.test(c.slug || '')) err(`collection ${c.slug}: slug must be lowercase letters, digits, hyphens`);
  if (DASH.test((c.title || '') + (c.blurb || ''))) err(`collection ${c.slug}: dash in text`);
  for (const k of ['start', 'end']) if (c[k] && !realDate(c[k])) err(`collection ${c.slug}: ${k} is not a real date`);
  if (c.start && c.end && c.end < c.start) err(`collection ${c.slug}: ends before it starts`);
  for (const s of c.resources || []) if (!slugs.has(s)) err(`collection ${c.slug}: unknown resource ${s}`);
}
if (fs.existsSync('index.html') && fs.readFileSync('index.html', 'utf8').includes('NOSCRIPT-LIST:START')) {
  const r = spawnSync(process.execPath, ['scripts/build-noscript.mjs', '--check'], { encoding: 'utf8' });
  if (r.status === 2) warn('index.html no-JS list is out of date. Run: node scripts/build-noscript.mjs');
}
console.log(`${(data.resources || []).length} resources, ${catSlugs.size} categories`);
if (longDesc) console.log(`note: ${longDesc} older descriptions are over 160 characters`);
const show = (label, list) => { if (!list.length) return; console.log(`${label} (${list.length}):`); (verbose ? list : list.slice(0, 8)).forEach(x => console.log('  ' + x)); if (!verbose && list.length > 8) console.log('  ... run with --verbose for all'); };
show('warning: HTML pages not in resources.json', unregistered);
show('warning: registered pages missing the popup or view-counter script', missingTags);
show('warnings', warnings);
show('ERRORS', errors);
if (errors.length) { console.log('FAILED'); process.exit(1); }
console.log('OK');
