import { fetchFpl } from './sync.js';

export default async function deadlines(req, res) {
  if (req.method !== 'GET') return res.status(405).json({});
  try {
    const { events } = await fetchFpl('https://fantasy.premierleague.com/api/bootstrap-static/');
    const times = events.filter(e =>
      Number.isInteger(e?.id) && e.id >= 1 && e.id <= 38 &&
      typeof e.deadline_time === 'string' && Number.isFinite(Date.parse(e.deadline_time))
    );
    if (!times.length) return res.status(503).json({});
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900');
    return res.status(200).json(Object.fromEntries(times.map(e => [e.id, e.deadline_time])));
  } catch {
    return res.status(503).json({});
  }
}
