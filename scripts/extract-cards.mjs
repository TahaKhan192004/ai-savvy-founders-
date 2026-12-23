// One-time extraction of the static cards in index.html into a draft list.
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const html = fs.readFileSync('index.html', 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const grid = html.slice(html.indexOf('id="resourceGrid"'));
const dec = s => s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const cards = [...grid.matchAll(/<a href="([^"]*)" class="resource-card" data-type="([^"]*)">([\s\S]*?)<\/a>/g)];
const out = cards.map(m => {
  const [, href, type, body] = m;
  const t = re => { const x = body.match(re); return x ? dec(x[1].replace(/<[^>]+>/g, '')) : ''; };
  const spans = [...body.matchAll(/<div class="card-meta">([\s\S]*?)<\/div>/g)][0]?.[1].match(/<span>([\s\S]*?)<\/span>/g)?.map(x => dec(x.replace(/<[^>]+>/g, ''))) || [];
  const external = /^https?:/.test(href);
  const slug = external ? href.split('/').pop() : decodeURIComponent(href.replace(/^\//, ''));
  let date = '';
  if (!external) {
    for (const f of [slug + '.html', slug]) {
      try { date = execSync(`git log --diff-filter=A --format=%as -- "${f}"`, { encoding: 'utf8' }).trim().split('\n').pop(); if (date) break; } catch {}
    }
  }
  return { slug, href, external, type, label: t(/<div class="card-type">([\s\S]*?)<\/div>/), title: t(/<h2 class="card-title">([\s\S]*?)<\/h2>/), description: t(/<p class="card-description">([\s\S]*?)<\/p>/), meta: spans[0] || '', difficulty: spans[1] || '', date };
}).reverse();
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
console.log(out.length, 'cards;', out.filter(c => !c.date).length, 'without a git date');
