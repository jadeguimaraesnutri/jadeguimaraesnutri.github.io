// Tour guiado pela Bella: ela leva a Jade por cada parte do app, mostrando a tela e explicando em voz alta.
import * as St from "./store.js";
import { closeAllSheets } from "./ui.js";
import { bella } from "./bella.js";
import { LIMITE_VOZ } from "./voz.js";

const PASSOS = [
  ["#/inicio", "Oi, Jade! Eu sou a Bella, sua secretária. Vou te mostrar o seu JG NUTRI rapidinho. Toque em Próximo para seguir. Aqui no Início fica o seu dia: o post de hoje, as consultas e os primeiros passos."],
  ["#/conteudo", "Este é o Conteúdo: três meses de posts prontos. Toque num dia e aparece tudo: roteiro em tópicos, cenário, roupa, legenda e hashtags. Tudo dá para editar."],
  ["#/conteudo", "Dentro de cada post você grava com o teleprompter, o texto vai passando na tela, e depois edita o vídeo no próprio app: corta, coloca legendas e música."],
  ["#/agenda", "Na Agenda ficam as consultas, presenciais ou online. Com um toque você confirma pelo WhatsApp, cobra no Pix e manda seus horários livres."],
  ["#/pacientes", "Em Pacientes fica a ficha completa de cada uma: anamnese, medidas com gráfico, exames, plano alimentar com a Tabela TACO e evolução. Tudo protegido por senha, só no seu celular."],
  ["#/financeiro", "No Financeiro você vê quanto entrou, quanto saiu e quanto sobrou no mês, com recibo e planilha."],
  ["#/ia", "Aqui é a Inteligência Artificial: posts do próximo mês, análise do seu Instagram e ideias. E eu fico sempre no cantinho da tela, é só tocar na minha foto e falar comigo."],
  ["#/ia", `Um aviso: quando você conversa comigo, eu respondo com uma voz natural do Google. No plano grátis são mais ou menos ${LIMITE_VOZ} respostas faladas por dia. A barrinha na minha janela mostra quanto já usou. Quando acabar, eu sigo te respondendo por escrito, e às 5h da manhã a minha voz volta.`],
  ["#/mais", "Em Mais ficam os bancos de imagens grátis, materiais para pacientes, plano de carreira, aprender e as integrações."],
  ["#/ajustes", "Nos Ajustes você deixa o app com a sua cara: troca o logo quando quiser, muda a cor, o tamanho da letra e a senha."],
  ["#/manutencao", "E aqui na Manutenção: uma vez por semana, toque em Fazer cópia agora e salve no Google Drive. Assim nada se perde, nem se trocar de celular."],
  ["#/inicio", "Pronto! Agora explore cada aba, teste tudo sem medo e se divirta. Qualquer dúvida, é só me chamar."]
];

let el = null, i = 0, tw = 0;
const ABA = r => ({ "#/inicio": "inicio", "#/conteudo": "conteudo", "#/agenda": "agenda", "#/pacientes": "pacientes" }[r] || "mais");
export function iniciar() {
  closeAllSheets(true); parar(false); i = 0;
  if (St.isOpen()) { St.S.ui.tourFeito = true; St.save(); } // nunca repete sozinho
  el = document.createElement("div"); el.className = "tourb"; document.body.appendChild(el);
  document.body.classList.add("emtour"); mostrar();
}
function parar(marcar = true) {
  clearInterval(tw); if (el) { const e = el; e.classList.add("sai"); setTimeout(() => e.remove(), 320); } el = null;
  document.body.classList.remove("emtour"); document.querySelectorAll(".tour-alvo").forEach(a => a.classList.remove("tour-alvo"));
  if (marcar && St.isOpen()) { St.S.ui.tourFeito = true; St.save(); }
}
function mostrar() {
  const [rota, texto] = PASSOS[i];
  closeAllSheets(true);
  if (location.hash !== rota) location.hash = rota;
  document.querySelectorAll(".tour-alvo").forEach(a => a.classList.remove("tour-alvo"));
  document.querySelector(`#tabs a[data-tab="${ABA(rota)}"]`)?.classList.add("tour-alvo");
  const novo = !el.innerHTML;
  el.innerHTML = `<div class="tb-top"><div class="tb-foto">${bella(52)}</div><div><b>Bella</b><small>${i + 1} de ${PASSOS.length}</small></div><button class="tb-x" aria-label="Sair do tour">Sair</button></div>
    <p class="tb-t" aria-live="polite"></p>
    <div class="tb-bar"><i style="width:${Math.round(i / PASSOS.length * 100)}%"></i></div>
    <div class="row" style="gap:8px">${i > 0 ? `<button class="btn sec sm" data-t="ant">Voltar</button>` : ""}<button class="btn sm" data-t="prx" style="flex:1">${i < PASSOS.length - 1 ? "Próximo" : "Começar a usar"}</button></div>`;
  if (!novo) { el.classList.remove("troca"); void el.offsetWidth; el.classList.add("troca"); }
  requestAnimationFrame(() => { const b = el && el.querySelector(".tb-bar i"); if (b) b.style.width = Math.round((i + 1) / PASSOS.length * 100) + "%"; });
  // texto aparece como se a Bella estivesse digitando
  const p = el.querySelector(".tb-t"); clearInterval(tw);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) p.textContent = texto;
  else { let k = 0; el.classList.add("digitando"); tw = setInterval(() => { k += 2; p.textContent = texto.slice(0, k); if (k >= texto.length) { clearInterval(tw); el && el.classList.remove("digitando"); } }, 16); }
  el.onclick = e => {
    if (e.target.closest(".tb-x")) return parar();
    const b = e.target.closest("[data-t]"); if (!b) return;
    if (b.dataset.t === "ant") { i--; return mostrar(); }
    if (i < PASSOS.length - 1) { i++; mostrar(); } else parar();
  };
}
