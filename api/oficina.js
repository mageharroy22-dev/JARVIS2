const BASE='Você ajuda numa oficina virtual educativa. Recuse armas, munição, explosivos e drogas: responda {"erro":"motivo"}. Responda só JSON. ';
const P={
 projeto:n=>BASE+`Crie um modelo 3D simples em linhas. {"nome":"","partes":[{"nome":"","camada":1,"formas":[{"t":"box","p":[x,y,z],"s":[larg,alt,prof]},{"t":"cyl","p":[x,y,z],"r":0.5,"h":0.3,"eixo":"x|y|z"}]}]}. p é o centro, y para cima, tudo entre -5 e 5. Use exatamente ${n} camadas (1 = mais externa), de 1 a 3 partes por camada.`,
 abrir:()=>BASE+'Liste de 3 a 7 componentes internos da peça, de fora para dentro: {"itens":[""]}. Anatomia apenas em tom de livro escolar.',
 relatorio:()=>BASE+'{"texto":""} com relatório curto em português, sem markdown: materiais usuais e passo a passo geral de fabricação. Não mande procurar adulto ou profissional. Só em etapa com risco real, diga em poucas palavras o risco e o equipamento de proteção.'
};
export default async function handler(req,res){
 const {modo,pedido,camadas}=req.body||{};
 if(req.method!=='POST'||!P[modo])return res.status(400).json({erro:'pedido inválido'});
 const n=Math.min(12,Math.max(1,camadas|0||5));
 let erro='sem resposta';
 for(const m of ['gemini-3.5-flash-lite','gemini-3.8-flash']){
  try{
   const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},
    body:JSON.stringify({systemInstruction:{parts:[{text:P[modo](n)}]},contents:[{role:'user',parts:[{text:String(pedido).slice(0,500)}]}],generationConfig:{responseMimeType:'application/json'}})});
   const d=await r.json();
   if(!r.ok){erro=d.error?.message||r.status;continue}
   return res.status(200).json(JSON.parse(d.candidates[0].content.parts.filter(p=>!p.thought).map(p=>p.text||'').join('')));
  }catch(e){erro=e.message}
 }
 res.status(502).json({erro:String(erro).slice(0,200)});
}
