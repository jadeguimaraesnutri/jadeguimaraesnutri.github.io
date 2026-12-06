// Entrada do app: trava/primeiro acesso, rotas, lembretes.
import * as St from "./store.js";
import "./fx.js";
import * as Voz from "./voz.js";
import { esc, $, $$, toast, sheet, closeAllSheets, sheetOpen, copy } from "./ui.js";
import { hasVault } from "./store.js";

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

export function applyUI() {
  const r = document.documentElement;
  if (!St.S) return;
  r.style.setProperty("--fs", (St.S.ui.tamanho || 17) + "px");
  r.style.setProperty("--accent", St.S.ui.cor || "#e3a92b");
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
    app.innerHTML = "";
    const view = document.createElement("div"); app.appendChild(view);
    await mod.render(view, current.params);
    Voz.fab();
    window.scrollTo(0, 0);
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
    <div class="mono" style="margin:0 auto">JG</div><h1 style="margin-top:14px">${esc(title)}</h1><p class="muted">${esc(sub)}</p>
    <div class="pin" id="pd">${"<i></i>".repeat(6)}</div>
    <div class="keys" id="kp">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join("")}<button type="button" data-k="del" aria-label="Apagar">⌫</button><button type="button" data-k="0">0</button><span></span></div>
    <div style="margin-top:22px">${extra}</div></div>`;
  const dots = () => $$("#pd i").forEach((i, n) => i.classList.toggle("f", n < v.length));
  $("#kp").addEventListener("click", async e => {
    const b = e.target.closest("[data-k]"); if (!b) return;
    if (b.dataset.k === "del") v = v.slice(0, -1); else if (v.length < 6) v += b.dataset.k;
    dots();
    if (v.length === 6) { const val = v; v = ""; const ok = await onDone(val); if (ok === false) { dots(); toast("Senha incorreta"); } }
  });
}

// ---------- primeiro acesso ----------
async function onboarding() {
  $("#tabs").hidden = true;
  app.innerHTML = `<div class="top"><div class="wrap"><div class="row"><div class="mono">JG</div><b>Jade Nutri</b></div><h1 style="margin-top:16px">Oi, Jade! 🤎</h1><p>Seu conteúdo, suas consultas e seu dinheiro, tudo num lugar só.</p></div></div>
  <div class="wrap">
    <div class="card"><h3>O que tem aqui</h3><p>📅 3 meses de posts prontos, com roteiro, legenda e horário</p><p>🎥 Câmera com teleprompter e editor de vídeo</p><p>🩺 Agenda, pacientes, plano alimentar com a Tabela TACO</p><p>💰 Cobrança por Pix e controle financeiro</p><p>✨ IA para criar conteúdo com você</p></div>
    <div class="hint"><b>Seus dados ficam só no seu celular, protegidos por senha.</b> Ninguém mais tem acesso, nem quem fez o app.</div>
    <button class="btn block" id="go">Começar</button>
    <p class="small muted" style="margin-top:14px;text-align:center">Trocou de celular? <button class="btn sec sm" id="rest">Restaurar uma cópia</button></p>
  </div>`;
  $("#go").onclick = () => createPin();
  $("#rest").onclick = () => import("./views/manutencao.js").then(m => m.restoreFlow(true));
}
function createPin() {
  keypad({ title: "Crie sua senha", sub: "6 números. Você vai usar para abrir o app.", onDone: first => {
    keypad({ title: "Repita a senha", sub: "Só para confirmar.", onDone: async second => {
      if (first !== second) { toast("As senhas não são iguais. Vamos de novo."); createPin(); return; }
      app.innerHTML = `<div class="boot"><div class="mono">JG</div><p>Preparando tudo para você…</p></div>`;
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
    if (Date.now() < ate) { toast(`Muitas tentativas. Espere ${Math.ceil((ate - Date.now()) / 1000)} segundos.`, 3500); return; }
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
  $("#tabs").hidden = false;
  if (!location.hash || location.hash === "#") location.hash = "#/inicio"; else route();
  if (!first && Voz.aplicarChave(St.S)) { St.save(); toast("Assistente de IA conectada 🎙", 3500); }
  Voz.fab();
  if (first) setTimeout(() => { if (St.S.ia.chave) Voz.abrir({ saudacao: true }); else import("./views/inicio.js").then(m => m.welcomeTour && m.welcomeTour()); }, 500);
  startReminders();
  if (window.__auth) { const a = window.__auth; window.__auth = null; if (a.ok) { St.S.integ.google = "ok"; St.save(); } setTimeout(() => toast(a.erro ? "Login não concluído: " + a.erro : "Conectada à nuvem como " + a.email, 4000), 600); }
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
  if (St.isOpen() && last && Date.now() - last > limite()) { await St.saveNow(); St.lock(); closeAllSheets(); lockScreen(); }
});
export async function lockNow() { await St.saveNow(); St.lock(); closeAllSheets(true); lockScreen(); }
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
    for (const e of St.S.eventos) if (e.inicio) items.push({ id: "e" + e.id, t: new Date(e.inicio).getTime(), msg: `Em ${St.S.notif.antes} min: ${e.titulo}` });
    for (const it of items) {
      const d = it.t - now;
      if (d > 0 && d <= ant && !avisados.has(it.id)) {
        avisados.add(it.id);
        try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) reg.showNotification("Jade Nutri", { body: it.msg, icon: "icons/icon-192.png", tag: it.id }); else new Notification("Jade Nutri", { body: it.msg }); } catch (e) {}
      }
    }
  };
  tick(); remT = setInterval(tick, 60000);
}

// ---------- início ----------
async function boot() {
  Voz.pegarChaveDoLink();
  try { const c = await import("./cloud.js"); const r = c.handleAuthRedirect(); if (r) window.__auth = r; } catch (e) {}
  if ("serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.register("sw.js");
      reg.addEventListener("updatefound", () => { const w = reg.installing; w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) toast("Nova versão do app pronta. Feche e abra de novo para atualizar.", 5000); }); });
    } catch (e) {}
  }
  import("./db.js").then(m => m.persist());
  if (!(await hasVault())) return onboarding();
  const last = Number(lsGet(LA) || 0);
  if (lsGet(LM) === "1" && last && Date.now() - last < limite() && await St.tryRemembered()) { lsSet(LA, String(Date.now())); return enter(); }
  St.lock(); lockScreen();
}
boot();
