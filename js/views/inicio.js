import { logo, assinatura } from "../logo.js";
import * as St from "../store.js";
import { esc, $, sheet, swapSheet, closeSheet, fmtDL, fmtMoney, pd } from "../ui.js";
import { sorted, postRow, openPost, FMT } from "../content.js";
import { ic } from "../icons.js";
import { retornosPendentes, msgRetorno, adiarRetorno, newConsulta } from "../clinic.js";
import { pendentes as resPendentes, anotar, painel as painelRes } from "../resultados.js";
import { waLink } from "../ui.js";

const saud = () => { const h = new Date().getHours(); return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; };
const primeiro = () => (St.S.perfil.nome || "Jade").split(" ")[0];
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;

export function render(root) {
  const S = St.S, hoje = St.today();
  const posts = sorted();
  const postHoje = posts.filter(p => p.d === hoje);
  const prox = posts.filter(p => p.d > hoje && p.status !== "postado").slice(0, 3);
  const atras = posts.filter(p => p.d < hoje && p.status === "planejado" && p.d >= addDaysStr(hoje, -14));
  const evHoje = S.eventos.filter(e => (e.inicio || "").slice(0, 10) === hoje).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const mes = hoje.slice(0, 7);
  const rec = S.fin.filter(f => f.tipo === "entrada" && (f.data || "").startsWith(mes) && f.pago).reduce((a, f) => a + Number(f.valor || 0), 0);
  const feitos = S.posts.filter(p => p.status === "postado" && (p.d || "").startsWith(mes)).length;
  const planejadosMes = S.posts.filter(p => (p.d || "").startsWith(mes)).length;

  const passos = [
    ["Instalar o app na tela inicial", standalone(), "instalar"],
    ["Configurar consultas (valor, horários, Pix)", S.consultorio.configurado, "#/pacientes"],
    ["Conectar a IA grátis do Google", !!S.ia.chave, "#/ia"],
    ["Ligar os lembretes de postagem", S.notif.ativo, "#/ajustes"],
    ["Guardar a primeira cópia de segurança", !!S.manut.ultimoBackup, "#/manutencao"]
  ];
  const faltam = passos.filter(p => !p[1]);
  const ret = S.consultorio.configurado ? retornosPendentes() : [], resP = resPendentes();

  root.innerHTML = `<div class="top"><div class="wrap"><div class="row"><div class="brand">${logo(42)}${assinatura()}</div><div class="sp"></div><a class="btn sec sm" href="#/ajustes" aria-label="Ajustes" style="background:rgba(255,255,255,.35);border:0;width:44px;padding:0">${ic("ajustes")}</a></div>
    <h1 style="margin-top:12px">${saud()}, ${esc(primeiro())}!</h1><p>${esc(fmtDL(hoje))}</p></div></div>
  <div class="wrap">
    ${/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone() ? `<div class="warnbox"><b>Importante no iPhone:</b> instale o app na tela inicial antes de cadastrar pacientes. Aberto só pelo Safari, o iPhone pode apagar os dados de sites que ficam 7 dias sem uso. <button class="btn sec sm" data-go="instalar">Como instalar</button></div>` : ""}
    ${faltam.length ? `<div class="card"><h3>Primeiros passos (${passos.length - faltam.length}/${passos.length})</h3><div class="bar"><i style="width:${(passos.length - faltam.length) / passos.length * 100}%"></i></div>
      ${passos.map(([t, ok, go]) => `<button class="it" data-go="${go}" style="grid-template-columns:30px 1fr auto"><span class="st ${ok ? "done" : ""}">${ok ? ic("ok") : ""}</span><span class="t"><b style="${ok ? "text-decoration:line-through;opacity:.6" : ""}">${t}</b></span><span>›</span></button>`).join("")}</div>` : ""}
    <h2>Hoje</h2>
    ${postHoje.length ? `<div class="list">${postHoje.map(postRow).join("")}</div>` : `<div class="card line"><p class="muted">Sem post para hoje. ${pd(hoje).getDay() === 5 ? "Sexta é dia de stories livres" : pd(hoje).getDay() === 0 ? "Domingo é dia de gravar os vídeos da semana" : "Aproveite para gravar ou responder comentários."}</p></div>`}
    ${evHoje.length ? `<div class="list">${evHoje.map(e => `<a class="it" href="#/agenda/${e.inicio.slice(0, 10)}" style="--pc:${e.tipo === "consulta" ? "var(--leaf)" : "var(--must)"}"><span class="d"><b style="font-size:17px">${e.inicio.slice(11, 16)}</b></span><span class="t"><b>${esc(e.titulo)}</b><small>${e.tipo === "consulta" ? (e.modalidade === "online" ? "Consulta online" : "Consulta presencial") : esc(e.tipo || "")}</small></span><span>›</span></a>`).join("")}</div>` : ""}
    ${atras.length ? `<div class="hint"><b>${atras.length} post${atras.length > 1 ? "s" : ""} das últimas semanas ficaram para trás.</b> Tudo bem! Você pode postar agora, mudar a data ou pular. <a href="#/conteudo/atrasados">Ver</a></div>` : ""}
    ${ret.length ? `<h2>Retornos para marcar</h2><div class="card"><p class="small muted" style="margin:0 0 6px">Pacientes que passaram do prazo de retorno e ainda não têm consulta marcada.</p>
      ${ret.slice(0, 4).map(({ p, dias }) => `<div class="retl"><div><b>${esc(p.nome)}</b><small class="muted">última consulta há ${dias} dias</small></div>
        <div class="row wrapr" style="gap:6px">${p.whatsapp ? `<a class="btn sm" target="_blank" rel="noopener" data-conv="${esc(p.id)}" href="${waLink(p.whatsapp, msgRetorno(p))}">${ic("mensagem")} Convidar</a>` : ""}<button class="btn sec sm" data-marcar="${esc(p.id)}">Marcar</button><button class="btn sec sm" data-adiar="${esc(p.id)}">Depois</button></div></div>`).join("")}
      ${ret.length > 4 ? `<a class="small" href="#/pacientes">Ver todas (${ret.length})</a>` : ""}</div>` : ""}
    ${resP.length ? `<div class="hint"><b>Como foram seus posts?</b> ${resP.length === 1 ? "1 post espera" : resP.length + " posts esperam"} os números. Com um print dos insights, leva 1 minuto. <button class="btn sec sm" id="resb" style="margin-top:6px">Anotar agora</button></div>` : ""}
    <h2>Próximos posts</h2>
    <div class="list">${prox.map(postRow).join("") || `<p class="muted">Nada planejado. Peça novos posts para a IA ${ic("brilho")}</p>`}</div>
    <div class="grid2" style="margin-top:14px">
      <div class="card" style="margin:0"><small class="muted">Posts deste mês</small><h2 style="margin:4px 0 0">${feitos}/${planejadosMes}</h2></div>
      <div class="card" style="margin:0"><small class="muted">Recebido no mês</small><h2 style="margin:4px 0 0">${fmtMoney(rec)}</h2></div>
    </div>
    <h2>Atalhos</h2>
    <div class="grid2">
      <a class="tile hl" href="#/conteudo"><span class="ic">${ic("play")}</span><b>Conteúdo</b><span>Roteiros, gravar e postar</span></a>
      <a class="tile" href="#/editor"><span class="ic">${ic("editar_video")}</span><b>Editor de vídeo</b><span>Cortar, legendar e exportar</span></a>
      <a class="tile" href="#/agenda"><span class="ic">${ic("agenda")}</span><b>Agenda</b><span>Consultas e compromissos</span></a>
      <a class="tile" href="#/pacientes"><span class="ic">${ic("ficha")}</span><b>Pacientes</b><span>Prontuário e plano alimentar</span></a>
      <a class="tile" href="#/financeiro"><span class="ic">${ic("carteira")}</span><b>Financeiro</b><span>Pix, recebidos e gastos</span></a>
      <a class="tile" href="#/ia"><span class="ic">${ic("brilho")}</span><b>IA</b><span>Criar posts e analisar o mês</span></a>
    </div>

  </div>`;
  root.onclick = e => {
    const p = e.target.closest("[data-post]"); if (p) return openPost(p.dataset.post, () => render(root));
    const cv = e.target.closest("[data-conv]"); if (cv) { const pc = St.byId(S.pacientes, cv.dataset.conv); if (pc) { adiarRetorno(pc, 7); setTimeout(() => render(root), 600); } return; }
    const mc = e.target.closest("[data-marcar]"); if (mc) return newConsulta({ pacienteId: mc.dataset.marcar, onDone: () => render(root) });
    const ad = e.target.closest("[data-adiar]"); if (ad) { const pc = St.byId(S.pacientes, ad.dataset.adiar); if (pc) { adiarRetorno(pc, 7); render(root); } return; }
    if (e.target.closest("#resb")) { const l = resPendentes(); return l.length === 1 ? anotar(l[0], () => render(root)) : painelRes(); }
    const g = e.target.closest("[data-go]"); if (!g) return;
    if (g.dataset.go === "instalar") return installGuide(); location.hash = g.dataset.go;
  };

}
function addDaysStr(s, n) { const d = pd(s); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

export function installGuide(swap = false) {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  (swap ? swapSheet : sheet)({ title: "Instalar na tela inicial", body: standalone() ? `<div class="hint" style="margin-top:10px">Pronto! O app já está instalado</div>` : ios ? `
    <div class="step"><span>1</span><div><b>Abra este link no Safari</b><p>Se abriu pelo WhatsApp, toque nos três pontinhos ou no ícone de bússola para "Abrir no Safari".</p></div></div>
    <div class="step"><span>2</span><div><b>Toque no botão Compartilhar</b><p>É o quadrado com uma seta para cima, na barra de baixo (ou de cima) do Safari.</p></div></div>
    <div class="step"><span>3</span><div><b>Toque em "Adicionar à Tela de Início"</b><p>Role a lista para baixo se não aparecer. Depois toque em <b>Adicionar</b>.</p></div></div>
    <div class="step"><span>4</span><div><b>Abra pelo ícone novo "JG NUTRI"</b><p>A partir de agora use sempre pelo ícone. Os lembretes só funcionam assim no iPhone.</p></div></div>` : `
    <div class="step"><span>1</span><div><b>Abra este link no Chrome</b><p>Se abriu pelo WhatsApp, toque nos três pontinhos ⋮ → "Abrir no Chrome".</p></div></div>
    <div class="step"><span>2</span><div><b>Toque nos três pontinhos ⋮</b><p>No canto de cima, à direita.</p></div></div>
    <div class="step"><span>3</span><div><b>Toque em "Instalar app" ou "Adicionar à tela inicial"</b><p>Confirme em <b>Instalar</b>.</p></div></div>
    <div class="step"><span>4</span><div><b>Abra pelo ícone "JG NUTRI"</b><p>Ele aparece junto dos seus outros apps.</p></div></div>`, foot: `<button class="btn block" id="ok">Entendi</button>`, onMount: el => { $("#ok", el).onclick = () => closeSheet(); } });
}

const TOUR = [
  ["Bem-vinda ao JG NUTRI", "Conteúdo do Instagram, consultas, pacientes e dinheiro num lugar só. Tudo fica guardado no seu celular, com senha."],
  ["Embaixo ficam os 5 cantinhos", "<b>Início</b>: o que fazer hoje. <b>Conteúdo</b>: os 3 meses de posts prontos. <b>Agenda</b>: consultas e compromissos. <b>Pacientes</b>: fichas e planos alimentares. <b>Mais</b>: financeiro, IA, editor de vídeo, aprender e ajustes."],
  ["Toque em um dia para ver tudo", "Cada post abre numa janelinha com o cenário, a roupa, a fala em tópicos, a legenda pronta e os botões de gravar, editar, postar e agendar."],
  ["Tudo pode ser mudado", "Textos, datas, cores, tamanho da letra, o que aparece no Início. Apagou sem querer? A cópia de segurança em Mais → Manutenção resolve."],
  ["Palavra difícil? Toque no ⓘ", "Sempre que aparecer um termo técnico com ⓘ, toque nele e o app explica em português simples."]
];
export function welcomeTour(i = 0, swap = false) {
  if (typeof i !== "number") i = 0;
  const [t, b] = TOUR[i];
  (swap ? swapSheet : sheet)({ title: `${i + 1} de ${TOUR.length}`, body: `<h2 style="margin-top:12px">${t}</h2><p style="font-size:18px">${b}</p>`,
    foot: `${i > 0 ? `<button class="btn sec" id="ant">Voltar</button>` : ""}<button class="btn" id="prx">${i < TOUR.length - 1 ? "Próximo" : "Começar"}</button>`,
    onMount: el => {
      const a = $("#ant", el); if (a) a.onclick = () => welcomeTour(i - 1, true);
      $("#prx", el).onclick = () => { if (i < TOUR.length - 1) welcomeTour(i + 1, true); else if (!standalone()) installGuide(true); else closeSheet(); };
    } });
}
