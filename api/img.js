export default async function handler(req, res) {
  const id = (process.env.CF_ACCOUNT_ID || '').trim();
  const token = (process.env.CF_API_TOKEN || '').trim();
  if (req.method === 'GET') {
    const okId = /^[a-f0-9]{32}$/i.test(id);
    const okToken = /^[A-Za-z0-9_-]{30,}$/.test(token);
    return res.status(200).send(`CF_ACCOUNT_ID: ${okId ? 'formato OK' : 'ERRADO ou faltando'} | CF_API_TOKEN: ${okToken ? 'formato OK' : 'ERRADO ou faltando'}`);
  }
  if (req.method !== 'POST') return res.status(405).end();
  if (!id || !token) return res.status(503).json({ erro: 'faltam CF_ACCOUNT_ID e CF_API_TOKEN na Vercel' });
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${id}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: String(req.body?.prompt || '').slice(0, 2000), steps: 6 })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.result?.image) return res.status(502).json({ erro: `${r.status}: ${d.errors?.[0]?.message || 'sem imagem'}` });
    res.status(200).json({ image: d.result.image });
  } catch (e) {
    console.error(e.message);
    res.status(502).json({ erro: 'não consegui falar com a Cloudflare. Confira CF_API_TOKEN e CF_ACCOUNT_ID' });
  }
}
