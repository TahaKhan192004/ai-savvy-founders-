// api/popularity.js - returns { "<slug>": { "total": 120, "d30": 34 } } for the library.
// d30 = views in the last 30 days (Dubai dates, today included).

const { redis, dubaiDate } = require('./_lib');

function pairs(flat) {
  const out = {};
  if (!Array.isArray(flat)) return out;
  for (let i = 0; i + 1 < flat.length; i += 2) out[flat[i]] = Number(flat[i + 1]) || 0;
  return out;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({});
  const days = [];
  for (let i = 0; i < 30; i++) days.push('v:d:' + dubaiDate(-i));
  const results = await redis([['HGETALL', 'v:total']].concat(days.map(d => ['HGETALL', d])));
  if (!results) return res.status(503).json({}); // the library hides Popular when this fails

  const total = pairs(results[0]);
  const d30 = {};
  for (let i = 1; i < results.length; i++) {
    const day = pairs(results[i]);
    for (const slug in day) d30[slug] = (d30[slug] || 0) + day[slug];
  }
  const out = {};
  for (const slug in total) out[slug] = { total: total[slug], d30: d30[slug] || 0 };

  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
  return res.status(200).json(out);
};
