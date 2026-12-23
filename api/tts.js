export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!process.env.FISH_API_KEY || !process.env.FISH_VOICE_ID) return res.status(503).end();
  const r = await fetch('https://api.fish.audio/v1/tts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.FISH_API_KEY}`,
      'Content-Type': 'application/json',
      model: process.env.FISH_MODEL || 's3-pro-free'
    },
    body: JSON.stringify({ text: String(req.body?.text || '').slice(0, 1500), reference_id: process.env.FISH_VOICE_ID, format: 'mp3' })
  });
  if (!r.ok) { console.error(r.status, await r.text()); return res.status(502).end(); }
  res.setHeader('Content-Type', 'audio/mpeg');
  res.send(Buffer.from(await r.arrayBuffer()));
}
