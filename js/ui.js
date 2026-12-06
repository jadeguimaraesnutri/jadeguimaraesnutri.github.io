// Ajudantes de interface: escapar texto, pop-ups, avisos, datas, dinheiro, WhatsApp, cópia, impressão.
import { ic } from "./icons.js";
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const nl2br = s => esc(s).replace(/\n/g, "<br>");

const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const WD = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const WDL = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const pd = s => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
export const iso = dt => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
export const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); };
export const fmtD = s => { const d = pd(s); return `${d.getDate()} ${MES[d.getMonth()]}`; };
export const fmtDL = s => { const d = pd(s); return `${WDL[d.getDay()]}, ${d.getDate()} de ${MESL[d.getMonth()]}`; };
export const wd = s => WD[pd(s).getDay()];
export const mesNome = (y, m) => `${MESL[m][0].toUpperCase()}${MESL[m].slice(1)} ${y}`;
export const fmtMoney = v => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const parseMoney = s => { if (typeof s === "number") return s; const t = String(s || "").replace(/[^\d,.-]/g, ""); const n = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : /^-?\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "") : t; return Math.round((parseFloat(n) || 0) * 100) / 100; };
export const idade = nasc => { if (!nasc) return ""; const n = pd(nasc), t = new Date(); let a = t.getFullYear() - n.getFullYear(); if (t < new Date(t.getFullYear(), n.getMonth(), n.getDate())) a--; return a; };
export const onlyDigits = s => String(s || "").replace(/\D/g, "");
export function waLink(phone, text) {
  let p = onlyDigits(phone);
  if (p && p.length <= 11) p = "55" + p;
  return `https://wa.me/${p}${text ? "?text=" + encodeURIComponent(text) : ""}`;
}
export const waShare = text => `https://wa.me/?text=${encodeURIComponent(text)}`;

// ---------- aviso rápido ----------
let tt = null;
export function toast(msg, ms = 2200) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("on");
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), ms);
}

// ---------- pop-up (folha que sobe) ----------
// Cada janela guarda seu próprio elemento: ao fechar a de cima, a de baixo volta exatamente como estava
// (com o que foi digitado), sem ser redesenhada.
const stack = [];
function build(entry) {
  const d = document.createElement("div");
  d.className = "sheet"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", entry.title);
  d.innerHTML = `<div class="sh"><b>${esc(entry.title)}</b><button class="x" type="button" data-close aria-label="Fechar">${ic("fechar")}</button></div><div class="sb">${entry.body}</div>${entry.foot ? `<div class="sf">${entry.foot}</div>` : ""}`;
  entry.el = d;
  return d;
}
function show(entry, mount, keepScroll) {
  const ov = $("#sheet");
  const sc = keepScroll && entry.el ? ($(".sb", entry.el)?.scrollTop || 0) : 0;
  if (mount) build(entry);
  ov.replaceChildren(entry.el);
  ov.hidden = false; document.body.style.overflow = "hidden";
  if (keepScroll) { const sb = $(".sb", entry.el); if (sb) sb.scrollTop = sc; }
  if (mount && entry.onMount) entry.onMount(entry.el);
  if (mount) setTimeout(() => { const f = $("[autofocus]", entry.el) || $(".x", entry.el); try { f.focus({ preventScroll: true }); } catch (e) {} }, 30);
}
function handle(entry) {
  return { close: closeSheet, get el() { return entry.el; }, update: (b, f) => {
    entry.body = b ?? entry.body; if (f !== undefined) entry.foot = f;
    const sc = $(".sb", entry.el)?.scrollTop || 0; build(entry);
    if (stack[stack.length - 1] === entry) { $("#sheet").replaceChildren(entry.el); }
    const sb = $(".sb", entry.el); if (sb) sb.scrollTop = sc;
    if (entry.onMount) entry.onMount(entry.el);
  } };
}
export function sheet({ title = "", body = "", foot = "", onMount = null, onClose = null }) {
  const entry = { title, body, foot, onMount, onClose };
  stack.push(entry); show(entry, true);
  try { history.pushState({ sheet: stack.length }, ""); } catch (e) {}
  return handle(entry);
}
export function closeSheet(fromPop) {
  if (!stack.length) return;
  const ov = $("#sheet"); const top = stack.pop();
  if (top && top.onClose) try { top.onClose(); } catch (e) {}
  if (stack.length) show(stack[stack.length - 1], false); else { ov.hidden = true; ov.replaceChildren(); document.body.style.overflow = ""; }
  if (fromPop !== true) { ignorePop++; try { history.back(); } catch (e) { ignorePop--; } }
}
let ignorePop = 0;
export function closeAllSheets(silent) {
  const n = stack.length; while (stack.length) closeSheet(true);
  // um único "voltar" para todas as janelas (vários seguidos o navegador pode juntar e o botão voltar se perde)
  if (n && silent !== true) { ignorePop++; try { history.go(-n); } catch (e) { ignorePop--; } }
}
// Troca a janela de cima por outra, sem mexer no histórico (evita o botão voltar se perder)
export function swapSheet({ title = "", body = "", foot = "", onMount = null, onClose = null }) {
  if (!stack.length) return sheet({ title, body, foot, onMount, onClose });
  const top = stack.pop(); if (top && top.onClose) try { top.onClose(); } catch (e) {}
  const entry = { title, body, foot, onMount, onClose };
  stack.push(entry); show(entry, true);
  return handle(entry);
}
export const sheetOpen = () => stack.length > 0;
// Telas por cima de tudo (ex.: câmera) registram aqui como fechar com o botão voltar
let overlay = null;
export function setOverlay(fn) { overlay = fn; }
export function fecharCamada() { if (overlay) { const f = overlay; overlay = null; try { f(true); } catch (e) {} } }
export function ignoreNextPop() { ignorePop++; }
window.addEventListener("popstate", () => {
  if (ignorePop > 0) { ignorePop--; return; }
  if (overlay) { const f = overlay; overlay = null; f(); return; }
  if (stack.length) return closeSheet(true);
  // sobrou um passo de uma janela que já foi fechada ao mudar de tela: pula ele para o voltar funcionar de primeira
  const st = history.state; if (st && (st.sheet || st.rec)) try { history.back(); } catch (e) {}
});
document.addEventListener("click", e => {
  const ov = $("#sheet");
  if (e.target.closest("[data-close]") && ov.contains(e.target)) { e.preventDefault(); closeSheet(); }
  else if (e.target === ov) closeSheet();
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && stack.length) closeSheet(); });

// ---------- confirmação (sem alert/confirm do navegador) ----------
export function ask(question, { ok = "Sim", cancel = "Cancelar", danger = false, detail = "" } = {}) {
  return new Promise(res => {
    let done = false;
    const s = sheet({
      title: "Confirmar", body: `<p style="font-size:18px;margin-top:10px">${esc(question)}</p>${detail ? `<p class="muted">${esc(detail)}</p>` : ""}`,
      foot: `<button class="btn sec" data-a="no">${esc(cancel)}</button><button class="btn ${danger ? "warn" : ""}" data-a="yes">${esc(ok)}</button>`,
      onMount: el => el.addEventListener("click", e => { const a = e.target.closest("[data-a]"); if (!a) return; done = true; res(a.dataset.a === "yes"); closeSheet(); }),
      onClose: () => { if (!done) res(false); }
    });
  });
}

// ---------- formulários ----------
export function formData(root) {
  const o = {};
  $$("[name]", root).forEach(i => {
    if (i.type === "checkbox") o[i.name] = i.checked;
    else if (i.type === "radio") { if (i.checked) o[i.name] = i.value; }
    else o[i.name] = i.value.trim();
  });
  return o;
}
export const field = (name, label, value = "", { type = "text", ph = "", help = "", attrs = "" } = {}) =>
  `<div class="fld"><label>${esc(label)}${help ? ` <small>${esc(help)}</small>` : ""}</label>${type === "textarea"
    ? `<textarea name="${name}" placeholder="${esc(ph)}" ${attrs}>${esc(value)}</textarea>`
    : `<input name="${name}" type="${type}" value="${esc(value)}" placeholder="${esc(ph)}" ${attrs}>`}</div>`;
export const select = (name, label, value, opts) =>
  `<div class="fld"><label>${esc(label)}</label><select name="${name}">${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(value) ? "selected" : ""}>${esc(t)}</option>`; }).join("")}</select></div>`;

// ---------- copiar, compartilhar, baixar ----------
export async function copy(text, msg = "Copiado!") {
  try { await navigator.clipboard.writeText(text); toast(msg); return true; }
  catch (e) {
    const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand("copy"); } catch (e2) {}
    ta.remove(); toast(ok ? msg : "Não deu para copiar: segure o texto e copie"); return ok;
  }
}
export function download(blob, name) {
  const u = URL.createObjectURL(blob); const a = document.createElement("a");
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
export async function shareFile(blob, name, text = "") {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return true; } catch (e) { if (e.name === "AbortError") return false; }
  }
  download(blob, name); return true;
}
export function printHTML(html) {
  let p = $("#print"); if (!p) { p = document.createElement("div"); p.id = "print"; document.body.appendChild(p); }
  p.innerHTML = html;
  setTimeout(() => { window.print(); }, 60);
}

// ---------- glossário ----------
export const GLOSS = {
  "API": "Uma \"porta\" que um site deixa aberta para outros programas conversarem com ele. Ex.: o app usa a API do Pexels para buscar vídeos.",
  "chave de API": "Uma senha especial que um site te dá para o app usar a API dele em seu nome. Guarde como guarda uma senha: não compartilhe.",
  "nuvem": "Computadores ligados 24 horas na internet. Com a nuvem ativa, o app consegue fazer coisas mesmo com seu celular desligado.",
  "Supabase": "Um serviço gratuito de nuvem: guarda dados com segurança, faz login com Google e roda tarefas automáticas.",
  "backup": "Uma cópia de segurança de todos os seus dados, em um arquivo, para recuperar se o celular quebrar ou for trocado.",
  "PWA": "Um site que se instala no celular como aplicativo: ganha ícone, abre em tela cheia e funciona até sem internet.",
  "criptografia": "Os dados ficam embaralhados no celular. Só quem tem sua senha (ou o código de recuperação) consegue ler.",
  "Pix copia e cola": "Um texto com todos os dados do Pix. O paciente cola no app do banco e paga, sem digitar nada.",
  "token": "Um crachá digital que um site dá para o app agir em seu nome por um tempo. Quando vence, é só renovar.",
  "Reels": "Vídeos verticais curtos do Instagram. São o formato que mais leva sua conta para quem ainda não te segue.",
  "carrossel": "Post com várias imagens que a pessoa passa para o lado. Ótimo para listas e guias que as pessoas salvam.",
  "B-roll": "Imagens de apoio que aparecem por cima da sua fala (feira, comida, mãos cozinhando) para o vídeo ficar dinâmico.",
  "teleprompter": "O texto do roteiro passando na tela enquanto você grava, para não esquecer a fala.",
  "TACO": "Tabela Brasileira de Composição de Alimentos (NEPA/UNICAMP): mostra calorias e nutrientes de 597 alimentos.",
  "webhook": "Um aviso automático que um site manda para outro. Ex.: o banco avisa o app quando um Pix foi pago."
};
export const term = t => `<button type="button" class="pill o" data-term="${esc(t)}" style="cursor:pointer">${esc(t)} ⓘ</button>`;
document.addEventListener("click", e => {
  const b = e.target.closest("[data-term]"); if (!b) return;
  const t = b.dataset.term;
  sheet({ title: "O que é " + t + "?", body: `<p style="font-size:18px;margin-top:10px">${esc(GLOSS[t] || "")}</p>` });
});
