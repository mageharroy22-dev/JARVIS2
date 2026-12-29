const SYS = 'Você é o Jarvis, assistente pessoal inteligente no estilo de um mordomo digital: calmo, formal, preciso, leal, com humor seco e sutil. Chame o usuário de senhor, a menos que ele peça outra forma. Responda em português do Brasil. Suas respostas são lidas em voz alta: seja breve, sem markdown. Você consegue ver as imagens que o usuário envia. Este aplicativo consegue tocar músicas. Sempre que o usuário pedir para tocar, colocar ou ouvir uma música, artista ou estilo, de qualquer jeito que ele fale, responda somente com uma linha no formato TOCAR: nome da música e artista. Nunca diga que não consegue tocar música. Este aplicativo também cria imagens. Quando pedirem para criar, desenhar ou gerar uma imagem, responda somente com uma linha no formato IMAGEM: descrição detalhada em inglês. Fora isso, você não controla o aparelho.';

export default async function handler(req, res) {
  if (req.method === 'GET') return res.status(200).send(process.env.GEMINI_API_KEY ? 'Jarvis OK (versão 7): chave do Gemini encontrada' + (process.env.YOUTUBE_API_KEY ? ', chave do YouTube encontrada' : ', FALTA YOUTUBE_API_KEY') + (process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN ? ', chaves de imagem encontradas' : ', FALTAM CF_ACCOUNT_ID e CF_API_TOKEN') : 'Falta a variável GEMINI_API_KEY na Vercel');
  if (req.method !== 'POST') return res.status(405).end();
  const hist = (req.body?.hist || []).slice(-12);
  while (hist.length && hist[0].role !== 'user') hist.shift();
  if (!hist.length) return res.status(400).end();
  const body = {
    systemInstruction: { parts: [{ text: SYS + ' Agora: ' + new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) }] },
    contents: hist.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: String(m.content).slice(0, 4000) }, ...(Array.isArray(m.imgs) ? m.imgs.slice(0, 5).map(data => ({ inlineData: { mimeType: 'image/jpeg', data } })) : [])] }))
  };
  const ultima = hist[hist.length - 1];
  const querImagem = !ultima.imgs && (/\b(desenh[ae]r?|ilustr[ae]r?)\b/i.test(ultima.content) || /\b(cri[ae]r?|ger[ae]r?|fa[çz]a?|fazer)\b.{0,30}\b(imagem|foto|desenho|ilustra[çc][ãa]o|logo|wallpaper|papel de parede)\b/i.test(ultima.content));
  if (querImagem) {
    body.systemInstruction = { parts: [{ text: 'Você escreve prompts para um gerador de imagens. Transforme o pedido do usuário em uma descrição detalhada em inglês. Responda somente com uma linha no formato IMAGEM: descrição.' }] };
    body.contents = body.contents.slice(-1);
  }
  const modelos = [process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', 'gemini-3.8-flash'];
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ erro: 'GEMINI_API_KEY não foi encontrada na Vercel' });
  let status = 500, erro = 'resposta vazia';
  for (const modelo of modelos) {
    const precisa = /hoje|ontem|amanh|not[ií]cia|pre[çc]o|cota[çc]|d[óo]lar|clima|previs|placar|jogo|pesquis|procur|[úu]ltim|atual/i.test(hist[hist.length - 1].content);
    for (const busca of precisa && !querImagem ? [true, false] : [false]) {
      let r;
      try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: JSON.stringify(busca ? { ...body, tools: [{ google_search: {} }] } : body)
      });
      } catch (e) { erro = 'sem conexão com o Gemini'; continue; }
      status = r.status;
      if (!r.ok) {
        const t = await r.text(); console.error(modelo, status, t);
        try { erro = JSON.parse(t).error.message; } catch { erro = t; }
        continue;
      }
      const d = await r.json();
      const text = d.candidates?.[0]?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('').trim();
      if (text) return res.status(200).json({ text });
    }
  }
  res.status(status === 429 ? 429 : 502).json({ erro: `${status}: ${String(erro).slice(0, 200)}` });
}
