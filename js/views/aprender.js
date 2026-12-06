import * as St from "../store.js";
import { esc, $, copy } from "../ui.js";
import { ic } from "../icons.js";

const CURSOS = [
  ["Inteligência Artificial Generativa (ENAP)", "https://www.escolavirtual.gov.br/curso/1091", "Grátis, com certificado, cerca de 2 h. O que é IA generativa e como ela cria textos e imagens."],
  ["IA para simplificar o dia a dia (ENAP)", "https://www.escolavirtual.gov.br/curso/861", "Grátis, com certificado, cerca de 4 h. Usar IA para ganhar tempo nas tarefas."],
  ["Ética e Inteligência Artificial (ENAP)", "https://www.escolavirtual.gov.br/curso/1090", "Grátis, com certificado, cerca de 3 h. Riscos, privacidade e uso responsável."],
  ["FGV Educação Executiva", "https://educacao-executiva.fgv.br/cursos/110214/curso-online", "Curso online da FGV sobre IA."],
  ["Revista de Nutrição (SciELO)", "https://www.scielo.br/j/rn/a/gW7HWLSDrwxwFSMCG3W7Bwj/", "Artigo científico sobre IA na nutrição. Ótimo para entender o que a ciência já diz."]
];
const TRILHA = [
  ["Semana 1 · Entender", "Faça o curso de IA Generativa da ENAP (2 h). Use a IA do app para pedir 10 ideias de stories e veja o que ela acerta e erra."],
  ["Semana 2 · Pedir bem", "Aprenda a escrever pedidos (prompts): diga quem você é, para quem é o conteúdo, o formato e um exemplo. Teste os prompts prontos abaixo."],
  ["Semana 3 · IA e consultório", "Faça o curso de Ética e IA e leia o artigo da Revista de Nutrição. Regra de ouro: IA ajuda a explicar e organizar, quem decide a conduta é você. Nunca coloque dados de pacientes (é dado sensível pela LGPD)."],
  ["Semana 4 · Automatizar", "Use 'Analisar o mês' com os prints do Instagram e gere o mês seguinte com a IA. Revise tudo. Anote quanto tempo economizou."]
];
const PROMPTS = [
  ["Legenda", "Você é minha assistente de conteúdo. Sou nutricionista de saúde da mulher, vegetariana, em Salvador. Reescreva esta legenda para ficar mais curta, acolhedora e com uma pergunta no final para gerar comentários: [cole a legenda]"],
  ["Ganchos", "Me dê 10 frases de abertura (gancho) para um Reels sobre [tema], para mulheres de 25 a 40 anos, sem terrorismo nutricional e sem promessas. Cada uma com no máximo 12 palavras."],
  ["Explicar artigo", "Explique em linguagem simples, como para uma paciente, as principais conclusões deste resumo de artigo. Diga também as limitações do estudo: [cole o resumo]"],
  ["Stories da semana", "Monte 5 sequências de stories (3 a 5 telas cada) para uma nutricionista: enquete, caixinha de perguntas, bastidor do consultório, receita rápida e um mito. Tom leve e baiano."]
];
const PRECOS = [
  ["Canva Pro", "R$ 34,90/mês ou R$ 290/ano", "Quando quiser kit de marca, remover fundo e mais modelos.", "https://www.canva.com/pt_br/precos/"],
  ["CapCut Standard / Pro", "R$ 32,90 / R$ 65,90 por mês", "Só se usar muito os efeitos pagos. O editor do app já faz o básico.", "https://www.capcut.com/"],
  ["ChatGPT Plus", "R$ 99,90/mês", "Se for usar IA todo dia para muitas coisas. O Gemini grátis do app já resolve o conteúdo.", "https://chatgpt.com/"],
  ["Claude Pro", "R$ 110/mês", "Ótimo para textos longos, materiais e estudar artigos.", "https://claude.ai/"],
  ["Supabase Pro", "US$ 25/mês", "Só se a nuvem grátis ficar pequena (muitos vídeos agendados). Difícil acontecer no início.", "https://supabase.com/pricing"],
  ["Mercado Pago (Pix automático)", "taxa por Pix recebido", "Confira a taxa atual no site. O Pix do app, com sua chave, é grátis.", "https://www.mercadopago.com.br/"],
  ["Asaas", "conta grátis; Pix ≈ R$ 1,99 por cobrança", "Alternativa para emitir cobranças e notas. Confira as condições atuais.", "https://www.asaas.com/"],
  ["Dietbox (comparação)", "R$ 49,90 nos 3 primeiros meses, depois R$ 91,90/mês", "O app já faz agenda, prontuário, plano alimentar com TACO e financeiro sem custo.", "https://dietbox.me/"],
  ["Nutrium (comparação)", "R$ 19/mês no anual ou R$ 49 no mensal", "Idem: só compare se sentir falta de algo muito específico.", "https://nutrium.com/pt-br"]
];

export function render(root) {
  const L = St.S.lidos.trilha || {};
  root.innerHTML = `<div class="top"><div class="wrap"><h1>Aprender</h1><p>IA na nutrição, ferramentas e como cuidar do seu app.</p></div></div>
  <div class="wrap">
    <h2>Trilha de 4 semanas: IA na nutrição</h2>
    ${TRILHA.map(([t, d], i) => `<label class="ck" style="align-items:flex-start"><input type="checkbox" data-tr="${i}" ${L[i] ? "checked" : ""}><span><b>${t}</b><br><span class="small">${d}</span></span></label>`).join("")}
    <h2>Cursos e leituras</h2>
    <div class="list">${CURSOS.map(([n, u, d]) => `<a class="it" href="${u}" target="_blank" rel="noopener" style="grid-template-columns:1fr auto"><span class="t"><b>${n}</b><small>${d}</small></span><span>${ic("externo")}</span></a>`).join("")}</div>
    <h2>Prompts prontos</h2>
    <div class="list">${PROMPTS.map(([n, p], i) => `<button class="it" data-pr="${i}" style="grid-template-columns:1fr auto"><span class="t"><b>${n}</b><small>${esc(p.slice(0, 90))}…</small></span><span>Copiar</span></button>`).join("")}</div>
    <h2>Quando vale pagar?</h2>
    <p class="small muted">Tudo no app funciona de graça. Estes são upgrades opcionais. Preços pesquisados em dezembro de 2026: confira no site antes de assinar.</p>
    <div class="scroll"><table class="t"><thead><tr><th>Ferramenta</th><th>Preço</th><th>Vale quando…</th></tr></thead><tbody>${PRECOS.map(([n, p, q, u]) => `<tr><td><a href="${u}" target="_blank" rel="noopener">${n}</a></td><td>${p}</td><td class="small">${q}</td></tr>`).join("")}</tbody></table></div>
    <h2>Aprender a mexer no app</h2>
    <div class="card"><p>O app é feito com HTML, CSS e JavaScript, sem nada pago, e o código fica guardado no GitHub. Para aprender a mudar algo:</p>
      <p>1. Abra o arquivo que quer mudar no GitHub (ex.: os textos ficam em <b>js/views</b>).</p>
      <p>2. Copie o trecho e peça ao Claude ou ChatGPT: <i>"Sou iniciante. Me explique linha por linha o que este código faz e como mudar X sem quebrar nada."</i></p>
      <p>3. Edite no próprio GitHub (lápis ${ic("lapis")}) e salve ("Commit changes"). Em 1 a 2 minutos o app atualiza sozinho.</p>
      <p>4. Antes de mexer, faça a cópia de segurança dos seus dados (Manutenção). Seus dados não ficam no GitHub, só no celular.</p>
      <p class="small muted">Curso grátis para começar: "HTML e CSS" e "JavaScript" no ${'<a href="https://www.freecodecamp.org/portuguese/learn/" target="_blank" rel="noopener">freeCodeCamp em português</a>'}.</p></div>
  </div>`;
  root.onchange = e => { const t = e.target.dataset.tr; if (t !== undefined) { St.S.lidos.trilha = { ...(St.S.lidos.trilha || {}), [t]: e.target.checked }; St.save(); } };
  root.onclick = e => { const p = e.target.closest("[data-pr]"); if (p) copy(PROMPTS[p.dataset.pr][1], "Prompt copiado. Cole na IA e troque o que está entre colchetes."); };
}
