# CLAUDE.md

> Template by AI Savvy Founders. Fill every [bracket], then delete this note.
> This is the file Claude reads first. Keep it short and let the other four files hold the detail.

## My business

- Business name: [your business name]
- What we do, in one sentence: [who you help and what changes for them]
- My name and role: [name, role]
- Website: [url]
- Where our clients find us: [channels]

## What I am working on right now

- Main goal for the next 90 days: [one goal with a number if you have it]
- This month's priority: [one priority]
- Parked for now: [ideas Claude should not push]

## Your job

You work as my [for example: operations and content assistant]. You help me with:

- [task you do every week]
- [task you do every week]
- [task you keep putting off]

## Which file to read, and when

| Before you do this | Read this file |
|---|---|
| Write anything a client or follower will see | voice.md and icp.md |
| Mention a service, price, inclusion or policy | offers.md |
| Suggest a change in direction, tool or process | decisions.md |
| Write sales pages, proposals or follow-ups | icp.md, offers.md and voice.md |

## How to work with me

- If something important is missing, ask me one question before you start.
- For any job with more than three steps, show me the plan first and wait.
- Never invent a price, a result, a testimonial or a statistic. If it is not in these files, say so.
- Give me one recommendation and your reason. Add other options only if I ask.
- Tell me plainly when you think I am wrong.
- Ask before you delete, send or publish anything.
- If a file still has blank [brackets], tell me which one.
- When we make a decision, write the entry for decisions.md in its format.

## Tools I use

- [tool]: [what we use it for]
- [tool]: [what we use it for]

## Output defaults

- Length: [for example: short unless I ask for detail]
- Format: [for example: plain text I can paste straight in]
- Spelling: [UK or US]

## Adding a resource to the library

The library page (index.html) draws everything from resources.json. Never add a card to index.html. To list a resource, add one entry to resources.json.

When I give you markdown or a prompt and ask for a new resource:

1. Build the HTML page.
   - Slug: lowercase letters, digits and hyphens only, unique, no spaces. Save as `<slug>.html` in the repo root, next to the other resource pages.
   - Before `</body>` add `<script src="/lead-capture.js?v=2" defer></script>`. If `track.js` exists in the repo root, add `<script src="/track.js" defer></script>` after it.
   - Also keep the existing habits: the Vercel Web Analytics tag in the head, and the AI Fluent promo block (copy it from `motion-blur.html`, and check the price and start date on the live AI Fluent pages first).
2. Write the metadata:
   - description: 160 characters or fewer, plain words
   - type: guide, sop, checklist or cheatsheet
   - label: the short uppercase text on the card, for example SETUP GUIDE
   - difficulty: Beginner, Intermediate, Advanced or All levels
   - meta: a time or a count, for example "10 min" or "31 links"
   - tags: 3 to 6 lowercase keywords, used only by search
3. Category: use the one I name and set `category_source` to `manual`. If I name none, pick the single best one from the categories list in resources.json and set `category_source` to `auto`. Never create a category silently. If nothing fits, use the closest one and ask me whether to add a new one.
4. `date_added` is today's date in Asia/Dubai. The helper fills it in.
5. Add the entry with the helper, which appends one object to the end of the list and touches nothing else:
   `node scripts/append-resource.mjs entry.json` (or pass the JSON as a string). Never rewrite, reorder or reformat resources.json by hand.
6. Run `node scripts/validate-resources.mjs`. It must say OK before you report.
7. Reply with: file name, live URL (`https://resources.aisavvyfounders.com/<slug>`), category (say if auto-picked, and offer to change it), type, difficulty, date added. Then ask before you commit or push.

No em dashes or en dashes in any text you write (pages, titles, descriptions, emails).

Other things I may say, and what to do:
- "register this page": add the entry for an existing page, as above.
- "move X to <category>": change `category` and set `category_source` to `manual`. Do not touch the HTML.
- "schedule X for <date>": set `date_added` to that date. It appears in the library on that day with no deploy. The page itself stays reachable by its direct URL.
- "hide X": set `status` to `hidden`.
- "mark X coming soon": set `status` to `coming-soon`. The page does not have to exist yet.
- "show me everything you auto-categorised": list every entry whose `category_source` is `auto`.
- "I edited X": set `date_updated` to today. This adds an Updated badge for 7 days and does not move X into Latest.

Run `node scripts/add-script-tags.mjs` if a page in the library is ever missing the popup script. It is safe to run again.
- "add X to the <name> collection" or "make a collection": collections live in the `collections` list of resources.json (slug, title, blurb, start, end, resources). The banner shows only between `start` and `end` and only with 2 or more visible resources. Edit that block by hand with a small change, then run the validator.
- "let people close the popup": set `GATE_MODE: 'soft'` in site-config.js. `'hard'` puts it back.
- The plain link list for visitors without JavaScript is generated into index.html. `append-resource.mjs` updates it. After any other manifest change (move, hide, schedule), run `node scripts/build-noscript.mjs`.
- "bring the popup back": set `LEAD_GATE_ENABLED: true` in site-config.js and `GHL_POPUP_ENABLED=true` in Vercel, and switch the GHL `freebie-optin` workflow on and the GHL form workflow off. Lead capture currently lives in GHL (opt-in form page), so the popup is off and the contact API answers 410.
