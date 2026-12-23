export default async function handler(req, res) {
  const q = String(req.query?.q || '').slice(0, 100);
  if (!q || !process.env.YOUTUBE_API_KEY) return res.status(503).json({});
  const u = 'https://www.googleapis.com/youtube/v3/search?' + new URLSearchParams({ part: 'snippet', type: 'video', videoCategoryId: '10', maxResults: '1', regionCode: 'BR', q, key: process.env.YOUTUBE_API_KEY });
  const r = await fetch(u);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) console.error(r.status, d.error?.message);
  res.status(200).json({ id: d.items?.[0]?.id?.videoId || null });
}
