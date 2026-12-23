// Adds the sign-up popup script (and the view counter, once track.js exists) to every
// resource page listed in resources.json. Safe to run again: it changes nothing the second time.
// Usage: node scripts/add-script-tags.mjs [--dry]
import fs from 'node:fs';

const dry = process.argv.includes('--dry');
const data = JSON.parse(fs.readFileSync('resources.json', 'utf8'));
const tags = ['<script src="/lead-capture.js?v=2" defer></script>'];
if (fs.existsSync('track.js')) tags.push('<script src="/track.js" defer></script>');
const OLD = /[ \t]*<script[^>]*lead-capture\.js[^>]*>\s*(?:<\/script>)?[ \t]*\r?\n?/g;

let changed = 0, same = 0, skipped = [];
for (const r of data.resources) {
  if (r.url || (r.status && r.status !== 'live')) continue;
  const file = r.slug + '.html';
  if (!fs.existsSync(file)) { skipped.push(file + ' (missing)'); continue; }
  let html = fs.readFileSync(file, 'utf8');
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const idx = html.lastIndexOf('</body>');
  if (idx < 0) { skipped.push(file + ' (no </body>)'); continue; }
  const stripped = html.replace(OLD, '');
  const at = stripped.lastIndexOf('</body>');
  const next = stripped.slice(0, at) + tags.join(eol) + eol + stripped.slice(at);
  if (next === html) { same++; continue; }
  changed++;
  if (!dry) fs.writeFileSync(file, next);
}
console.log(`${dry ? '[dry run] ' : ''}${changed} pages updated, ${same} already correct`);
if (skipped.length) console.log('skipped:', skipped.join(', '));
