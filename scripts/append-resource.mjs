// Appends ONE resource to the end of the list in resources.json without touching anything else.
// Usage: node scripts/append-resource.mjs path/to/entry.json     (the file holds one JSON object)
//        node scripts/append-resource.mjs '{"slug": "...", ...}'
// date_added defaults to today's date in Asia/Dubai. Run the validator afterwards.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const arg = process.argv[2];
if (!arg) { console.error('Give the entry as a JSON file path or a JSON string.'); process.exit(1); }
let entry;
try { entry = JSON.parse(fs.existsSync(arg) ? fs.readFileSync(arg, 'utf8') : arg); }
catch (e) { console.error('The entry is not valid JSON: ' + e.message); process.exit(1); }

const text = fs.readFileSync('resources.json', 'utf8');
const eol = text.includes('\r\n') ? '\r\n' : '\n';
const data = JSON.parse(text);
if (data.resources.some(r => r.slug === entry.slug)) { console.error(`"${entry.slug}" is already in resources.json.`); process.exit(1); }

const ORDER = ['slug', 'title', 'description', 'type', 'label', 'category', 'difficulty', 'meta', 'tags', 'date_added', 'date_updated', 'status', 'url', 'category_source'];
entry.date_added = entry.date_added || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const ordered = {};
for (const k of ORDER) if (entry[k] !== undefined) ordered[k] = entry[k];
for (const k of Object.keys(entry)) if (!(k in ordered)) ordered[k] = entry[k];

const tail = eol + '  ]' + eol + '}';
const body = text.trimEnd();
if (!body.endsWith(tail)) { console.error('resources.json does not end the way this script expects. Not changed.'); process.exit(1); }
const block = JSON.stringify(ordered, null, 2).split('\n').map(l => '    ' + l).join(eol);
fs.writeFileSync('resources.json', body.slice(0, -tail.length) + ',' + eol + block + tail + eol);
if (fs.existsSync('scripts/build-noscript.mjs')) { const r = spawnSync(process.execPath, ['scripts/build-noscript.mjs'], { encoding: 'utf8' }); process.stdout.write(r.stdout || ''); }
console.log(`Added "${ordered.slug}" (${ordered.date_added}). Now run: node scripts/validate-resources.mjs`);
