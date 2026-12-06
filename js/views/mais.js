import * as St from "../store.js";

const ITENS = [
  ["financeiro", "#/financeiro", "$", "Financeiro", "Pix, recebidos, gastos e relatórios"],
  ["editor", "#/editor", "✂︎", "Editor de vídeo", "Cortar, legendar, música e exportar"],
  ["ia", "#/ia", "✦", "Inteligência Artificial", "Criar posts e analisar o mês"],
  ["conteudo", "#/bancos", "▣", "Bancos de imagens", "Fotos e vídeos grátis para usar"],
  ["pacientes", "#/materiais", "📄", "Materiais", "Guias e textos para pacientes"],
  ["carreira", "#/carreira", "↗", "Plano de carreira", "12 meses para crescer"],
  ["aprender", "#/aprender", "🎓", "Aprender", "IA na nutrição, cursos e preços"],
  [null, "#/integracoes", "⚡", "Integrações", "Conectar Google, Instagram, banco…"],
  [null, "#/manutencao", "🛟", "Manutenção e cópia de segurança", "Cuide do app sozinha"],
  [null, "#/ajustes", "⚙︎", "Ajustes", "Seu perfil, letra, cores, senha"]
];
export function render(root) {
  const mod = St.S.ui.modulos;
  root.innerHTML = `<div class="top"><div class="wrap"><h1>Mais</h1><p>Tudo o que não cabe embaixo.</p></div></div>
  <div class="wrap"><div class="grid2">${ITENS.filter(([m]) => !m || mod[m] !== false).map(([, h, ic, t, d]) => `<a class="tile" href="${h}"><span class="ic">${ic}</span><b>${t}</b><span>${d}</span></a>`).join("")}</div>
  <p class="small muted" style="text-align:center;margin-top:20px">Jade Nutri · versão ${St.VERSION}<br>Feito com carinho por Gabriel · XGV CORE</p></div>`;
}
