export default async function handler(req, res) {
  const { CF_ACCOUNT_ID: id, CF_API_TOKEN: token } = process.env;
  if (req.method !== 'POST') return res.status(405).end();
  if (!id || !token) return res.status(503).json({ erro: 'faltam CF_ACCOUNT_ID e CF_API_TOKEN na Vercel' });
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${id.trim()}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token.trim()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: String(req.body?.prompt || '').slice(0, 2000), steps: 6 })
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.result?.image) return res.status(502).json({ erro: `${r.status}: ${d.errors?.[0]?.message || 'sem imagem'}` });
  res.status(200).json({ image: d.result.image });
}
