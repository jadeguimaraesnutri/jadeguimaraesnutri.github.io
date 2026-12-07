import { logo, assinatura, setMarca, marcaAtual } from "./logo.js";
import { blobGet } from "./db.js";
// Entrada do app: trava/primeiro acesso, rotas, lembretes.
import * as St from "./store.js";
import "./fx.js";
import { trocarTela } from "./motion.js";
import * as Voz from "./voz.js";
import { esc, $, $$, toast, sheet, closeAllSheets, sheetOpen, copy, fecharCamada, ask } from "./ui.js";
import { hasVault } from "./store.js";
import { ic } from "./icons.js";

const app = $("#app");
const ROUTES = {
  inicio: () => import("./views/inicio.js"),
  conteudo: () => import("./views/conteudo.js"),
  agenda: () => import("./views/agenda.js"),
  pacientes: () => import("./views/pacientes.js"),
  paciente: () => import("./views/paciente.js"),
  mais: () => import("./views/mais.js"),
  editor: () => import("./views/editor.js"),
  financeiro: () => import("./views/financeiro.js"),
  ia: () => import("./views/ia.js"),
  integracoes: () => import("./views/integracoes.js"),
  aprender: () => import("./views/aprender.js"),
  carreira: () => import("./views/carreira.js"),
  manutencao: () => import("./views/manutencao.js"),
  ajustes: () => import("./views/ajustes.js"),
  bancos: () => import("./views/bancos.js"),
  materiais: () => import("./views/materiais.js")
};
const TAB_OF = { inicio: "inicio", conteudo: "conteudo", editor: "conteudo", bancos: "conteudo", agenda: "agenda", pacientes: "pacientes", paciente: "pacientes", materiais: "pacientes" };

// ---------- marca (logo e assinatura): escolhida em Ajustes → Sua marca ----------
// Fica também fora do cofre (sem dados sensíveis) para aparecer já na tela de senha.
let urlImg = "";
export async function carregarMarca(m) {
  if (!m) { try { m = JSON.parse(localStorage.getItem("jn-marca") || "null"); } catch (e) { m = null; } }
  m = m || {};
  let img = "";
  if (m.temImg) { try { const b = await blobGet("marca-img"); if (b) { if (urlImg) URL.revokeObjectURL(urlImg); urlImg = img = URL.createObjectURL(b); } } catch (e) {} }
  setMarca({ estilo: m.estilo || "C", titulo: m.titulo ?? "Jade Guimarães", sub: m.sub ?? "JG NUTRI · Saúde da Mulher", img });
  try { localStorage.setItem("jn-marca", JSON.stringify({ estilo: m.estilo || "C", titulo: m.titulo ?? "Jade Guimarães", sub: m.sub ?? "JG NUTRI · Saúde da Mulher", temImg: !!m.temImg })); } catch (e) {}
  await aplicarIcone();
}
// ícone da aba e da tela inicial do iPhone (vale ao adicionar o atalho de novo)
async function aplicarIcone() {
  const M = marcaAtual(); let href = `icons/marca-${M.estilo}.png`;
  if (M.img) try {
    const im = new Image(); im.src = M.img; await im.decode();
    const c = document.createElement("canvas"); c.width = c.height = 180; const x = c.getContext("2d");
    const s = Math.min(im.naturalWidth, im.naturalHeight); x.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 180, 180);
    href = c.toDataURL("image/png");
  } catch (e) {}
  for (const rel of ["apple-touch-icon", "icon"]) { const l = document.querySelector(`link[rel="${rel}"]`); if (l) { l.href = href; l.removeAttribute("type"); } }
}
export function applyUI() {
  const r = document.documentElement;
  if (!St.S) return;
  r.style.setProperty("--fs", (St.S.ui.tamanho || 17) + "px");
  r.style.setProperty("--accent", St.S.ui.cor || "#c9ad95");
  if (St.S.ui.tema && St.S.ui.tema !== "auto") r.dataset.theme = St.S.ui.tema; else delete r.dataset.theme;
}

let current = null;
async function route() {
  if (!St.isOpen()) return;
  const h = (location.hash || "#/inicio").slice(2);
  const [name, ...rest] = h.split("/");
  const key = ROUTES[name] ? name : "inicio";
  if (sheetOpen()) closeAllSheets(true);
  $$("#tabs a").forEach(a => a.classList.toggle("on", a.dataset.tab === (TAB_OF[key] || "mais")));
  try {
    const mod = await ROUTES[key]();
    current = { key, params: rest.map(decodeURIComponent) };
    const view = document.createElement("div");
    let erro = null;
    await trocarTela(async () => { try { app.replaceChildren(view); await mod.render(view, current.params); window.scrollTo(0, 0); } catch (e) { erro = e; } });
    if (erro) throw erro;
    Voz.fab();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="wrap"><div class="warnbox"><b>Algo deu errado ao abrir esta tela.</b><br>Tente voltar ao início. Se continuar, abra Mais → Manutenção.</div><a class="btn" href="#/inicio">Voltar ao início</a></div>`;
  }
}
export function refresh() { if (current) route(); }
window.addEventListener("hashchange", route);

// ---------- teclado de senha ----------
function keypad({ title, sub, onDone, extra = "" }) {
  let v = "";
  app.innerHTML = `<div class="wrap" style="text-align:center;padding-top:max(40px,env(safe-area-inset-top))">
    <div style="display:grid;place-items:center">${logo(64)}</div><h1 style="margin-top:14px">${esc(title)}</h1><p class="muted">${esc(sub)}</p>
    <div class="pin" id="pd">${"<i></i>".repeat(6)}</div>
    <div class="keys" id="kp">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join("")}<button type="button" data-k="del" aria-label="Apagar">${ic("apagar_tecla")}</button><button type="button" data-k="0">0</button><span></span></div>
    <div style="margin-top:22px">${extra}</div></div>`;
  const dots = () => $$("#pd i").forEach((i, n) => i.classList.toggle("f", n < v.length));
  $("#kp").addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"); if (!b) return;
    if (b.dataset.k === "del") v = v.slice(0, -1); else if (v.length < 6) v += b.dataset.k;
    dots();
    if (v.length === 6) { const val = v; v = ""; const ok = await onDone(val); if (ok === false) { dots(); toast("Senha incorreta"); } else if (ok === "espera") dots(); }
  });
}

// ---------- primeiro acesso ----------
const instalado = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
const iosSafari = () => /iPad|iPhone|iPod/.test(navigator.userAgent) && !instalado();
const temChave = () => { try { return !!sessionStorage.getItem("jn-ia"); } catch (e) { return false; } };
async function onboarding() {
  $("#tabs").hidden = true;
  app.innerHTML = `<div class="top"><div class="wrap"><div class="brand">${logo(54)}${assinatura()}</div><h1 style="margin-top:16px">Oi, Jade!</h1><p>Seu conteúdo, suas consultas e seu dinheiro, tudo num lugar só.</p></div></div>
  <div class="wrap">
    <div class="card"><h3>O que tem aqui</h3><p>${ic("agenda")} 3 meses de posts prontos, com roteiro, legenda e horário</p><p>${ic("camera")} Câmera com teleprompter e editor de vídeo</p><p>${ic("ficha")} Agenda, pacientes, plano alimentar com a Tabela TACO</p><p>${ic("dinheiro")} Cobrança por Pix e controle financeiro</p><p>${ic("brilho")} IA para criar conteúdo com você</p></div>
    ${iosSafari() ? `<div class="warnbox"><b>Antes de começar, instale o app.</b> Toque em Compartilhar e depois em "Adicionar à Tela de Início". Depois abra pelo ícone novo e comece por lá. O que for criado aqui no Safari não aparece no ícone.</div>` : ""}
    <div class="hint"><b>Seus dados ficam só no seu celular, protegidos por senha.</b> Ninguém mais tem acesso, nem quem fez o app.</div>
    ${temChave() ? "" : `<label>Chave da Bella <small>(opcional: veio na mensagem do Gabriel)</small><input id="chv" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Cole aqui a chave"></label>`}
    <button class="btn ${iosSafari() ? "sec " : ""}block" id="go">${iosSafari() ? "Começar aqui no Safari mesmo assim" : "Começar"}</button>
    <p class="small muted" style="margin-top:14px;text-align:center">Trocou de celular? <button class="btn sec sm" id="rest">Restaurar uma cópia</button></p>
  </div>`;
  $("#go").onclick = () => { const c = $("#chv")?.value.trim(); if (c && c.length >= 20) try { sessionStorage.setItem("jn-ia", c); } catch (e) {} createPin(); };
  $("#rest").onclick = () => import("./views/manutencao.js").then(m => m.restoreFlow(true));
}
function createPin() {
  keypad({ title: "Crie sua senha", sub: "6 números. Você vai usar para abrir o app.", onDone: first => {
    keypad({ title: "Repita a senha", sub: "Só para confirmar.", onDone: async second => {
      if (first !== second) { toast("As senhas não são iguais. Vamos de novo."); createPin(); return; }
      app.innerHTML = `<div class="boot">${logo(72)}<p>Preparando tudo para você…</p></div>`;
      const seed = St.defaults();
      Voz.aplicarChave(seed);
      try { const r = await fetch("data/posts.json"); if (r.ok) { const posts = await r.json(); seed.posts = posts.map(p => ({ ...p, id: St.uid("p"), status: "planejado" })); } } catch (e) {}
      const code = await St.createVault(first, seed);
      showRecovery(code);
    } });
  } });
}
function showRecovery(code) {
  app.innerHTML = `<div class="wrap" style="padding-top:max(30px,env(safe-area-inset-top))"><h1>Seu código de recuperação</h1>
  <p>Se um dia você esquecer a senha, este código é a única forma de abrir seus dados. <b>Anote num papel ou tire um print e guarde.</b></p>
  <div class="card" style="text-align:center"><div style="font:28px/1.4 ui-monospace,Menlo,monospace;letter-spacing:.04em" id="rc">${esc(code)}</div></div>
  <button class="btn sec block" id="cp">Copiar código</button>
  <label class="ck" style="margin-top:14px"><input type="checkbox" id="ok"> Guardei meu código em um lugar seguro</label>
  <label class="ck"><input type="checkbox" id="rem"> Não pedir senha toda vez neste celular</label>
  <p class="small muted">Desmarcado (mais seguro): o app pede a senha se você ficar mais de 5 minutos fora dele. Marcado: só depois de 30 minutos. Marque só se ninguém mais usa seu celular.</p>
  <button class="btn block" id="fim" disabled>Entrar no app</button></div>`;
  $("#cp").onclick = () => copy(code, "Código copiado");
  $("#ok").onchange = e => $("#fim").disabled = !e.target.checked;
  $("#fim").onclick = async () => { try { speechSynthesis.speak(new SpeechSynthesisUtterance(" ")); } catch (e) {} St.S.ui.lembrar = $("#rem").checked; await setLembrar($("#rem").checked); lsSet(LA, String(Date.now())); St.save(); enter(true); };
}
function lockScreen() {
  document.getElementById("fabvoz")?.remove();
  $("#tabs").hidden = true;
  keypad({ title: "Bem-vinda de volta", sub: "Digite sua senha", onDone: async pin => {
    // freio contra tentativas: depois de 5 erros, espera cada vez maior (até 15 min)
    const falhas = Number(lsGet("jn-fail") || 0), ate = Number(lsGet("jn-fail-t") || 0);
    if (Date.now() < ate) { toast(`Muitas tentativas. Espere ${Math.ceil((ate - Date.now()) / 1000)} segundos.`, 3500); return "espera"; }
    app.innerHTML = `<div class="boot"><p>Abrindo…</p></div>`;
    const ok = await St.unlock(pin);
    if (!ok) {
      const n = falhas + 1; lsSet("jn-fail", String(n));
      if (n >= 5) lsSet("jn-fail-t", String(Date.now() + Math.min(900, 30 * 2 ** (n - 5)) * 1000));
      lockScreen(); toast(n >= 5 ? "Senha incorreta. Espere um pouco para tentar de novo." : "Senha incorreta"); return false;
    }
    lsSet("jn-fail", "0"); lsSet("jn-fail-t", "0");
    await setLembrar(!!St.S.ui.lembrar);
    lsSet(LA, String(Date.now()));
    enter();
  }, extra: `<button class="btn sec" id="esq">Esqueci minha senha</button>` });
  $("#esq").onclick = forgot;
}
function forgot() {
  sheet({ title: "Esqueci minha senha", body: `<p style="margin-top:10px">Digite o código de recuperação que apareceu quando você criou o app (ex.: ABCD-EFGH-JKLM-NPQR).</p><input id="rcode" autocomplete="off" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX-XXXX">`,
    foot: `<button class="btn block" id="rgo">Continuar</button>`,
    onMount: el => { $("#rgo", el).onclick = () => { const c = $("#rcode", el).value; closeAllSheets(); keypad({ title: "Crie uma nova senha", sub: "6 números", onDone: async np => { const ok = await St.unlockRecovery(c, np); if (!ok) { toast("Código não confere"); lockScreen(); return; } toast("Senha trocada!"); enter(); } }); }; } });
}
function enter(first) {
  applyUI();
  // a marca guardada no cofre manda (ex.: depois de restaurar uma cópia em outro celular)
  try { const m = St.S.ui.marca, ls = JSON.parse(localStorage.getItem("jn-marca") || "{}"); if (m && (m.estilo !== ls.estilo || m.titulo !== ls.titulo || m.sub !== ls.sub || !!m.temImg !== !!ls.temImg)) carregarMarca(m).then(() => route()); } catch (e) {}
  $("#tabs").hidden = false;
  if (!location.hash || location.hash === "#") location.hash = "#/inicio"; else route();
  if (!first) {
    // chave nova vinda de um link: entra sozinha só se ainda não houver chave; se já houver, pergunta antes de trocar
    const k = Voz.chavePendente();
    if (k && !St.S.ia.chave) { Voz.usarChave(St.S, k); St.S.ia.saudou = true; St.save(); toast("A Bella, sua secretária, está pronta", 3500); if (!St.S.ui.tourFeito) setTimeout(() => import("./tour.js").then(m => m.iniciar()), 900); else setTimeout(() => Voz.abrir({ saudacao: true }), 900); }
    else if (k && k !== St.S.ia.chave) setTimeout(async () => {
      if (await ask("Trocar a chave da assistente de IA?", { ok: "Trocar", detail: "Esse link trouxe uma chave diferente da que está no app. Só confirme se foi você que pediu essa troca." })) { Voz.usarChave(St.S, k); St.save(); toast("Chave da assistente trocada"); }
    }, 700);
  }
  Voz.fab();
  if (first) setTimeout(() => { if (St.S.ia.chave) { St.S.ia.saudou = true; St.save(); import("./tour.js").then(m => m.iniciar()); } else import("./views/inicio.js").then(m => m.welcomeTour && m.welcomeTour()); }, 500);
  startReminders();
  if (window.__auth) {
    const a = window.__auth; window.__auth = null;
    if (a.ok) import("./cloud.js").then(async c => {
      let dona = false; try { dona = await c.reivindicar(); } catch (e) { dona = null; }
      if (dona === false) { await c.logout(); St.S.integ.google = ""; St.save(); return toast("Essa nuvem já pertence a outra conta Google. Login cancelado.", 5000); }
      St.S.integ.google = "ok"; St.save(); toast("Conectada à nuvem como " + a.email, 4000);
    });
    else setTimeout(() => toast("Login não concluído: " + a.erro, 4000), 600);
  }
}

// ---------- trava por inatividade ----------
// Com "lembrar" ligado: pede a senha só se ficar mais de 30 min fora. Desligado: depois de 5 min fora.
const LA = "jn-last", LM = "jn-lembrar";
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const limite = () => (lsGet(LM) === "1" ? 30 : 5) * 60 * 1000;
setInterval(() => { if (St.isOpen() && document.visibilityState === "visible") lsSet(LA, String(Date.now())); }, 20000);
document.addEventListener("visibilitychange", async () => {
  if (document.visibilityState === "hidden") { if (St.isOpen()) lsSet(LA, String(Date.now())); return; }
  const last = Number(lsGet(LA) || 0);
  if (St.isOpen() && last && Date.now() - last > limite() && !St.isBusy()) { await St.saveNow(); fecharCamada(); St.lock(); closeAllSheets(true); lockScreen(); }
});
export async function lockNow() { await St.saveNow(); fecharCamada(); St.lock(); closeAllSheets(true); lockScreen(); }
export function setLembrar(on) { lsSet(LM, on ? "1" : "0"); return St.remember(on); }

// ---------- lembretes (enquanto o app está aberto) ----------
let remT = null; const avisados = new Set();
function startReminders() {
  clearInterval(remT);
  const tick = async () => {
    if (!St.isOpen() || !St.S.notif.ativo || !("Notification" in window) || Notification.permission !== "granted") return;
    const now = Date.now(), ant = (St.S.notif.antes || 30) * 60000;
    const items = [];
    for (const p of St.S.posts) if (p.status !== "postado" && p.d && p.h) items.push({ id: "p" + p.id, t: new Date(p.d + "T" + p.h + ":00").getTime(), msg: `Em ${St.S.notif.antes} min: postar "${p.t}"` });
    for (const e of St.S.eventos) if (e.inicio) items.push({ id: "e" + e.id, t: new Date(e.inicio).getTime(), msg: e.tipo === "consulta" ? `Em ${St.S.notif.antes} min: consulta` : `Em ${St.S.notif.antes} min: ${e.titulo}` });
    // uma vez por dia (a partir das 9h): retornos e resultados pendentes, sem nome de paciente na notificação
    const hj = St.today();
    if (new Date().getHours() >= 9 && St.S.ui.avisoDia !== hj) {
      const [cl, rs] = await Promise.all([import("./clinic.js"), import("./resultados.js")]);
      const nr = St.S.consultorio.configurado ? cl.retornosPendentes().length : 0, np = rs.pendentes().length;
      const partes = [nr ? `${nr} paciente${nr > 1 ? "s" : ""} para convidar ao retorno` : "", np ? `${np} post${np > 1 ? "s" : ""} esperando os números` : ""].filter(Boolean);
      St.S.ui.avisoDia = hj; St.save();
      if (partes.length) items.push({ id: "dia" + hj, t: now + 1000, msg: partes.join(" · ") + ". Abra o app para ver." });
    }
    for (const it of items) {
      const d = it.t - now;
      if (d > 0 && d <= ant && !avisados.has(it.id)) {
        avisados.add(it.id);
        try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) reg.showNotification("JG NUTRI", { body: it.msg, icon: "icons/icon-192.png", tag: it.id }); else new Notification("JG NUTRI", { body: it.msg }); } catch (e) {}
      }
    }
  };
  tick(); remT = setInterval(tick, 60000);
}

// ---------- início ----------
async function boot() {
  await carregarMarca();
  // não abre dentro de outro site (proteção contra páginas falsas por cima do app)
  if (window.top !== window.self) { document.body.textContent = ""; return; }
  Voz.pegarChaveDoLink();
  try { const c = await import("./cloud.js"); const r = c.handleAuthRedirect(); if (r) window.__auth = r; } catch (e) {}
  if ("serviceWorker" in navigator) {
    try {
      const tinhaAntes = !!navigator.serviceWorker.controller;
      const reg = await navigator.serviceWorker.register("sw.js");
      // Versão nova baixada: troca quando nada importante estiver acontecendo e recarrega a tela (os dados já ficam salvos)
      const trocar = w => { const tenta = () => { if (St.isBusy() || sheetOpen()) return setTimeout(tenta, 4000); w.postMessage("pular"); }; tenta(); };
      if (reg.waiting && navigator.serviceWorker.controller) trocar(reg.waiting);
      reg.addEventListener("updatefound", () => { const w = reg.installing; w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) trocar(w); }); });
      // só recarrega quando é TROCA de versão (na primeira instalação não há versão antiga e nada precisa recarregar)
      let recarregou = false, tinha = tinhaAntes;
      navigator.serviceWorker.addEventListener("controllerchange", async () => { if (!tinha) { tinha = true; return; } if (recarregou) return; recarregou = true; try { await St.saveNow(); } catch (e) {} location.reload(); });
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    } catch (e) {}
  }
  import("./db.js").then(m => m.persist());
  if (!(await hasVault())) return onboarding();
  const last = Number(lsGet(LA) || 0);
  if (lsGet(LM) === "1" && last && Date.now() - last < limite() && await St.tryRemembered()) { lsSet(LA, String(Date.now())); return enter(); }
  St.lock(); lockScreen();
}
boot();
