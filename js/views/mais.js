import * as St from "../store.js";
import { ic } from "../icons.js";

const ITENS = [
  ["financeiro", "#/financeiro", ic("carteira"), "Financeiro", "Pix, recebidos, gastos e relatórios"],
  ["editor", "#/editor", ic("editar_video"), "Editor de vídeo", "Cortar, legendar, música e exportar"],
  ["ia", "#/ia", ic("brilho"), "Inteligência Artificial", "Criar posts e analisar o mês"],
  ["conteudo", "#/bancos", ic("imagem"), "Bancos de imagens", "Fotos e vídeos grátis para usar"],
  ["pacientes", "#/materiais", ic("documento"), "Materiais", "Guias e textos para pacientes"],
  ["carreira", "#/carreira", ic("externo"), "Plano de carreira", "12 meses para crescer"],
  ["aprender", "#/aprender", ic("estudo"), "Aprender", "IA na nutrição, cursos e preços"],
  [null, "#/integracoes", ic("raio"), "Integrações", "Conectar Google, Instagram, banco…"],
  [null, "#/manutencao", ic("boia"), "Manutenção e cópia de segurança", "Cuide do app sozinha"],
  [null, "#/ajustes", ic("ajustes"), "Ajustes", "Seu perfil, letra, cores, senha"]
];
export function render(root) {
  const mod = St.S.ui.modulos;
  root.innerHTML = `<div class="top"><div class="wrap"><h1>Mais</h1><p>Tudo o que não cabe embaixo.</p></div></div>
  <div class="wrap"><div class="grid2">${ITENS.filter(([m]) => !m || mod[m] !== false).map(([, h, icone, t, d]) => `<a class="tile" href="${h}"><span class="ic">${icone}</span><b>${t}</b><span>${d}</span></a>`).join("")}</div>
  <p class="small muted" style="text-align:center;margin-top:20px">JG NUTRI · versão ${St.VERSION}</p></div>`;
}
