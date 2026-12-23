// One-time backfill: turns the draft card list (from extract-cards.mjs) into resources.json.
// Usage: node scripts/seed-resources.mjs <cards.json>
import fs from 'node:fs';

const cards = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));

const categories = [
  { slug: 'claude-setup', name: 'Claude Setup and Basics', blurb: 'First-time setup, files, instructions, handoffs', order: 1 },
  { slug: 'claude-code', name: 'Claude Code', blurb: 'Set up and use Claude Code', order: 2 },
  { slug: 'prompts', name: 'Prompts and Cheat Codes', blurb: 'Prompt packs and shortcuts', order: 3 },
  { slug: 'ai-agents', name: 'AI Employees and Agents', blurb: 'Agents and AI team setups', order: 4 },
  { slug: 'automation', name: 'Automation and Connectors', blurb: 'MCP, GHL, Apify, Composio, lead tools', order: 5 },
  { slug: 'content-social', name: 'Content and Social', blurb: 'Reels, carousels, captions, humanizing text', order: 6 },
  { slug: 'design-web', name: 'Design and Websites', blurb: 'Landing pages, brand, motion, visuals', order: 7 },
  { slug: 'marketing-sales', name: 'Marketing and Sales', blurb: 'Marketing skills, competitor work, sales prep', order: 8 },
  { slug: 'free-tools', name: 'Free Tools and Apps', blurb: 'Free stacks and small apps', order: 9 },
  { slug: 'planning', name: 'Planning and Productivity', blurb: 'Yearly plans, decluttering, routines', order: 10 },
  { slug: 'learning', name: 'Courses and Videos', blurb: 'Courses, talks, video lists, replays', order: 11 }
];

// Category by slug, chosen by reading each card's title and description.
const cat = {
  'claude-setup': ['three things to setup', 'setup', 'custom instructions', 'how to create a icp.md file', 'how to create a skill', '30-things-claude', 'claude-cheat-codes', 'detailed-prompt', 'claude-roadmap', 'handoff', 'files', 'starter', 'prompting-guide', 'prompt-builder', 'custom-gpt', '28-tools', 'fable5', 'second brain'],
  'claude-code': ['top-skills', 'supabase', 'jev', 'Four Plugins', 'loops', 'find skills', 'claude-code-starter', '30-repos', 'arena', 'watch', 'four-repos'],
  'prompts': ['5-marketing-prompts', 'revenue', 'codes', 'chatgpt-commands', 'ai-photo-prompt-shortcuts', 'ball-swinging', 'color-grade', 'website-legal-check', 'animations', 'motion-blur', 'motion-prompt-libraries', 'year-wrap'],
  'ai-agents': ['10-systems', 'morning-breif sop', 'everyday-business', 'daily-mvp', 'comparison', 'whatsapp-agent', 'claude-ai-employees', 'claude-business-agents', 'build-ai-team'],
  'automation': ['meta-ads', 'upwork', 'markdown', 'maps-scrapper', 'gumloop', 'talk-to-crm', 'masterclass/claude-in-slack', 'how to schedule a task in cowork', 'meta', 'ghl-mcp', 'composio', 'repos', 'instagram-manager'],
  'content-social': ['repurposing', 'guide-humanizer', 'brand-support', 'google-flow', 'content-calendar', 'higgsfield', 'carousel', 'carousel-design', 'creating a voice skill', 'yt-skill', 'content intel system', 'instagram-skills', 'scroll-genius', 'content', 'claude-wrapped', 'sound', 'built-humanizer', 'youtube-skills-agent'],
  'design-web': ['web-design', 'spreadsheet to dashboard', 'orbs', 'web-design-guide', 'remotion', 'magnific', 'landing-page', 'how to create a brand design skill', 'landing-page-workflow', 'cancel-canva', 'apple-design-skills', 'animate'],
  'marketing-sales': ['launch', 'guide-mirofish', 'apify', 'ai-sales-prep', 'email-skill', 'linkedin-leads-sourcing', 'marketing', 'reverse'],
  'free-tools': ['file-sorter', 'sorter', 'fridge-chef', 'free-stack', 'apps', 'mod', 'vision-board'],
  'planning': ['action-taker-vs-perfectionist', 'tech-stack', '2027', 'fable', 'fable-interview', 'declutter'],
  'learning': ['masterclass', 'stanford', 'six-skills', 'claude-youtube-videos', 'lauren-tan', 'claude-academy-courses']
};
const catOf = {};
for (const [c, list] of Object.entries(cat)) for (const s of list) { if (catOf[s]) throw new Error('duplicate ' + s); catOf[s] = c; }

const levelFix = {
  'Beginner\u2013Intermediate': 'Beginner',
  'Intermediate\u2013Advanced': 'Intermediate'
};
const noDash = s => s.replace(/\s*\u2014\s*/g, ', ').replace(/\u2014/g, ', ').replace(/(\d)\s*\u2013\s*(\d)/g, '$1-$2').replace(/\s*\u2013\s*/g, ', ').replace(/\u2013/g, '-');

const vocab = ['claude code', 'claude', 'cowork', 'mcp', 'skill', 'prompt', 'agent', 'gohighlevel', 'ghl', 'meta ads', 'higgsfield', 'apify', 'composio', 'gumloop', 'instagram', 'linkedin', 'youtube', 'whatsapp', 'carousel', 'landing page', 'email', 'seo', 'crm', 'dashboard', 'supabase', 'github', 'open source', 'free', 'design', 'animation', 'video', 'reel', 'website', 'automation', 'lead', 'marketing', 'sales', 'brand', 'voice', 'content', 'canva', 'chatgpt', 'google flow', 'slack', 'checklist', 'template', 'course', 'remotion', 'handoff', 'plan', 'icp'];
const stop = new Set('the a an and or of to for in on with your you from how into that this it is are be one set up build make use using step by all any can get my our not no free'.split(' '));
const tagsFor = c => {
  const text = (c.title + ' ' + c.description).toLowerCase();
  const tags = [];
  for (const v of vocab) if (new RegExp('\\b' + v.replace(' ', '\\s') + '\\b').test(text) && !tags.some(t => t.includes(v) || v.includes(t))) tags.push(v);
  for (const w of c.title.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)) {
    if (tags.length >= 6) break;
    if (w.length > 3 && !stop.has(w) && !tags.some(t => t.includes(w))) tags.push(w);
  }
  for (const w of c.description.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)) {
    if (tags.length >= 3) break;
    if (w.length > 4 && !stop.has(w) && !tags.some(t => t.includes(w))) tags.push(w);
  }
  return tags.slice(0, 6);
};

const resources = cards.map(c => {
  const slug = c.slug;
  if (!catOf[slug]) throw new Error('no category for ' + slug);
  let meta = c.meta, difficulty = c.difficulty;
  if (!['Beginner', 'Intermediate', 'Advanced', 'All levels'].includes(difficulty)) {
    difficulty = levelFix[difficulty] || 'Beginner';
    if (!levelFix[c.difficulty]) { meta = c.difficulty.replace(/^About /, 'About '); if (slug === 'sound') meta = '1 prompt'; }
  }
  const r = {
    slug,
    title: noDash(c.title),
    description: noDash(c.description),
    type: c.type,
    label: c.label.toUpperCase(),
    category: catOf[slug],
    difficulty,
    meta: noDash(meta),
    tags: tagsFor(c),
    date_added: c.date || '2026-08-18',
    category_source: 'auto'
  };
  if (c.external) r.url = c.href;
  return r;
});

fs.writeFileSync('resources.json', JSON.stringify({ categories, resources }, null, 2) + '\n');
console.log(resources.length, 'resources written');
