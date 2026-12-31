const BASE='Você ajuda numa oficina virtual de estudo. Objetos do dia a dia, veículos, construções, máquinas e anatomia humana são permitidos e devem ser atendidos normalmente, sem avisos desnecessários. Recuse apenas armas, munição, explosivos e drogas: {"erro":"motivo"}. Responda só JSON. ';
const ANATOMIA=/corpo humano|humano|\((pele|m[úu]sculos)\)/i;
// cada item é uma camada, de fora para dentro; o tamanho da lista é o máximo do objeto
const PECAS=[
 [/carro|autom[óo]vel|caminhonete/i,'carroceria|portas, capô e porta-malas|vidros e retrovisores|faróis, lanternas e para-choques|rodas e pneus|bancos|painel e volante|motor e radiador|transmissão, eixos e escapamento|suspensão e freios|chassi|tanque, bateria e fios'],
 [/moto/i,'carenagem|tanque e banco|faróis e retrovisores|rodas e pneus|guidão e painel|motor|escapamento e transmissão|suspensão e freios|chassi|bateria e fios'],
 [/casa|pr[ée]dio|edif/i,'telhado|estrutura do telhado|paredes externas|portas e janelas|paredes internas|móveis|encanamento|instalação elétrica|piso|fundação'],
 [/corpo|humano/i,'pele|músculos|esqueleto|coração e vasos|pulmões|órgãos digestivos|rins e bexiga|cérebro e nervos'],
 [/drone/i,'carcaça|hélices|motores|braços|câmera e sensores|placa controladora|bateria|fios e antena'],
 [/avi[ãa]o|jato/i,'fuselagem|asas e cauda|janelas e portas|turbinas|cabine de comando|assentos|trem de pouso|tanques|estrutura interna|sistema elétrico'],
 [/computador|notebook|celular|telefone/i,'tampa e carcaça|tela|teclado e botões|bateria|placa principal|processador e memória|armazenamento|resfriamento, câmera e alto-falantes'],
 [/rel[óo]gio/i,'vidro|ponteiros|mostrador|caixa e coroa|engrenagens|molas e balanço|pulseira']
];
const GERAL=6;
const P={
 projeto:n=>BASE+`Crie um modelo 3D detalhado em linhas, com proporções realistas. Formato: {"nome":"","partes":[{"nome":"","camada":1,"formas":[...]}]}.
Formas possíveis (y para cima, x é o comprimento, tudo entre -6 e 6):
{"t":"perfil","pts":[[x,y],...],"p":[0,0,z],"largura":3} contorno lateral curvo extrudado, 10 a 24 pontos em ordem (carrocerias, asas, cascos, telhados)
{"t":"revol","p":[x,y,z],"eixo":"x|y|z","perfil":[[raio,posicao],...]} sólido de revolução (cabeça, cúpula, motor, garrafa)
{"t":"tubo","pts":[[x,y,z],...],"r":0.1} tubo curvo (chassi, canos, braços, ossos, fios, volante)
{"t":"roda","p":[x,y,z],"r":1,"h":0.6,"eixo":"z"} roda completa com pneu e aro
{"t":"box","p":[x,y,z],"s":[larg,alt,prof]} e {"t":"cyl","p":[x,y,z],"eixo":"y","r":1,"h":1} só quando a peça for realmente reta.
Prefira perfil, revol e tubo. Use 4 a 12 formas por parte, incluindo detalhes (num carro: carroceria, vidros, portas, faróis, retrovisores, bancos, volante, motor, eixos, 4 rodas). ${n.regra} Cada camada precisa ter peças novas, sem repetir as de outra camada.`,
 abrir:()=>BASE+'Liste de 3 a 7 componentes internos da peça, de fora para dentro: {"itens":[""]}. Anatomia apenas em tom de livro escolar.',
 relatorio:()=>BASE+'{"texto":""} com relatório curto em português, sem markdown: materiais usuais e passo a passo geral de fabricação. Não mande procurar adulto ou profissional. Só em etapa com risco real, diga em poucas palavras o risco e o equipamento de proteção.'
};
export default async function handler(req,res){
 const {modo,pedido,camadas}=req.body||{};
 if(req.method!=='POST'||!P[modo])return res.status(400).json({erro:'pedido inválido'});
 const lista=PECAS.find(([re])=>re.test(pedido))?.[1].split('|');
 const max=lista?lista.length:GERAL,quer=Math.max(1,camadas|0||Math.min(5,max)),total=Math.min(max,quer);
 const n={regra:lista
  ?`Use exatamente ${total} camadas, nesta ordem (1 = mais externa): ${lista.slice(0,total).map((c,i)=>`camada ${i+1}: ${c}`).join('; ')}. Não acrescente outras peças.`
  :`Use no máximo ${total} camadas (1 = mais externa), só com peças que existem de verdade no objeto. Se houver menos peças reais, use menos camadas.`};
 let erro='sem resposta';
 for(const m of modo==='projeto'?['gemini-3.8-flash','gemini-3.5-flash-lite']:['gemini-3.5-flash-lite','gemini-3.8-flash']){
  try{
   const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},
    body:JSON.stringify({systemInstruction:{parts:[{text:modo==='relatorio'&&ANATOMIA.test(pedido)
     ?'Professor de anatomia em nível de livro escolar. Responda só JSON {"texto":""} em português, sem markdown: o que é essa parte do corpo, do que é feita (tecidos, ossos, músculos, vasos e nervos), como se forma e para que serve.'
     :P[modo](n)}]},contents:[{role:'user',parts:[{text:String(pedido).slice(0,500)}]}],generationConfig:{responseMimeType:'application/json'}})});
   const d=await r.json();
   if(!r.ok){erro=d.error?.message||r.status;continue}
   const out=JSON.parse(d.candidates[0].content.parts.filter(p=>!p.thought).map(p=>p.text||'').join(''));
   if(modo==='projeto'&&out.partes){
    out.partes=out.partes.filter(p=>p.camada>=1&&p.camada<=total&&Array.isArray(p.formas));
    if(quer>max)out.aviso=`Este projeto tem no máximo ${max} camadas, senhor.`;
   }
   return res.status(200).json(out);
  }catch(e){erro=e.message}
 }
 res.status(502).json({erro:String(erro).slice(0,200)});
}
