// Estado do app: um único documento JSON, salvo criptografado no aparelho.
import { kvGet, kvSet, kvDel, blobDel } from "./db.js";
import * as C from "./crypto.js";

export const VERSION = "1.5.8";
let key = null;          // chave dos dados (em memória enquanto o app está aberto)
export let S = null;     // estado
let saveT = null, saving = Promise.resolve();
const listeners = new Set();
export const onChange = fn => listeners.add(fn);

export const uid = (p = "") => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const pad = n => String(n).padStart(2, "0");
export const today = () => { const t = new Date(); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
export const nowISO = () => new Date().toISOString();

export function defaults() {
  return {
    v: 1, criado: nowISO(),
    perfil: { nome: "Jade Guimarães Fonseca", crn: "CRN5 27340", email: "jadeguimaraesnutricao@gmail.com", whatsapp: "71999562237", instagram: "jadeguimaraesnutri",
      endereco: "Centro Médico Alexander Fleming, Av. Anita Garibaldi, 1477", cidade: "Salvador - BA", especialidade: "Nutrição e Saúde da Mulher" },
    ui: { tamanho: 17, cor: "#c9ad95", marca: { estilo: "C", titulo: "Jade Guimarães", sub: "JG NUTRI · Saúde da Mulher", temImg: false }, tema: "auto", inicio: ["hoje", "consultas", "proximos", "atalhos"], modulos: { conteudo: true, editor: true, agenda: true, pacientes: true, financeiro: true, ia: true, carreira: true, aprender: true } },
    consultorio: { configurado: false, modalidades: { presencial: true, online: true }, valor: "", valorRetorno: "", duracao: 60, intervalo: 0,
      dias: { 1: true, 2: true, 3: true, 4: true, 5: true, 6: false, 0: false }, inicio: "08:00", fim: "18:00", almoco: "12:00-13:00",
      pix: { chave: "", tipo: "cpf", nome: "", cidade: "SALVADOR" },
      msgConfirmacao: "Olá, {nome}! Aqui é a Jade, nutricionista. Passando para confirmar sua consulta {quando} ({modalidade}). {local} Qualquer coisa é só me chamar!",
      msgRetorno: "Olá, {nome}! Tudo bem? Já faz um tempinho desde a nossa última consulta. Que tal marcarmos seu retorno?" },
    posts: [], eventos: [], pacientes: [], fin: [], materiais: [], ideias: [],
    editor: { projetos: [], modelos: [], exportsManuais: 0, auto: false, estilo: null, videos: [] },
    ia: { provedor: "gemini", chave: "", modelo: "" },
    chaves: { pexels: "", pixabay: "" },
    nuvem: { url: "", anon: "", ativo: false, sessao: null },
    integ: {},
    carreira: {},
    manut: { ultimoBackup: null, checklist: {} },
    notif: { ativo: false, antes: 30 },
    lidos: {}
  };
}

// ---------- cofre ----------
export async function hasVault() { return !!(await kvGet("vault")); }

export async function createVault(pin, seed) {
  const dk = await C.newDataKey();
  const code = C.recoveryCode();
  const vault = { pin: await C.wrap(dk, pin), rec: await C.wrap(dk, code.replace(/-/g, "")), criado: nowISO() };
  await kvSet("vault", vault);
  key = await C.unwrap(vault.pin, pin, false);
  S = seed;
  await saveNow();
  return code;
}
export async function unlock(pin) {
  const vault = await kvGet("vault");
  try { key = await C.unwrap(vault.pin, pin, false); } catch (e) { return false; }
  return load();
}
export async function unlockRecovery(code, newPin) {
  const vault = await kvGet("vault");
  let dk;
  try { dk = await C.unwrap(vault.rec, C.normCode(code).replace(/-/g, ""), true); } catch (e) { return false; }
  vault.pin = await C.wrap(dk, newPin);
  await kvSet("vault", vault);
  key = await C.unwrap(vault.pin, newPin, false);
  return load();
}
export async function changePin(oldPin, newPin) {
  const vault = await kvGet("vault");
  let dk;
  try { dk = await C.unwrap(vault.pin, oldPin, true); } catch (e) { return false; }
  vault.pin = await C.wrap(dk, newPin);
  await kvSet("vault", vault);
  return true;
}
// "Lembrar neste aparelho": guarda a chave como objeto não exportável (o código não consegue extrair os bytes).
export async function remember(on) { if (on && key) await kvSet("devkey", key); else await kvDel("devkey"); }
export async function tryRemembered() {
  const k = await kvGet("devkey");
  if (!k) return false;
  key = k;
  try { return await load(); } catch (e) { key = null; return false; }
}
export function lock() { key = null; S = null; }
export const isOpen = () => !!(key && S);

async function load() {
  const box = await kvGet("state");
  if (!box) return false;
  try { S = await C.decryptJSON(key, box); } catch (e) { key = null; return false; }
  migrate();
  return true;
}
function migrate() {
  const d = defaults();
  for (const k of Object.keys(d)) if (S[k] === undefined) S[k] = d[k];
  for (const k of ["perfil", "ui", "consultorio", "editor", "ia", "chaves", "nuvem", "manut", "notif"])
    for (const kk of Object.keys(d[k])) if (S[k][kk] === undefined) S[k][kk] = d[k][kk];
  if (!S.ui.marca || typeof S.ui.marca !== "object") S.ui.marca = { ...d.ui.marca };
  for (const kk of Object.keys(d.ui.modulos)) if (S.ui.modulos[kk] === undefined) S.ui.modulos[kk] = true;
  // calendário começa em 08/12/2026: traz 2 posts de março para os dias 8 e 9 (só em quem já tinha os posts antigos)
  if (!S.ui.datas0812) {
    const mv = { "Por que eu escolhi a saúde da mulher": ["2026-12-08", "19:00", "2027-03-06"], "Proteína ao longo do dia (40+)": ["2026-12-09", "12:00", "2027-03-03"] };
    for (const p of S.posts || []) { const m = mv[p.t]; if (m && p.d === m[2] && (p.status || "planejado") === "planejado") { p.d = m[0]; p.h = m[1]; } }
    S.ui.datas0812 = true;
  }
  // carrosséis: guarda o título original para achar as 5 opções prontas mesmo se ela mudar o título depois
  if (!S.ui.opk1) { for (const p of S.posts || []) if (p.f === "C" && !p.opk) p.opk = p.t; S.ui.opk1 = true; }
  if (S.ui.cor === "#e3a92b" || S.ui.cor === "#c6a46a") S.ui.cor = "#c9ad95"; // nova identidade (nude editorial)
  if (typeof S.consultorio.msgConfirmacao === "string") S.consultorio.msgConfirmacao = S.consultorio.msgConfirmacao.replace("nutricionista Passando", "nutricionista. Passando");
}
export function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { saveNow(); }, 150);
  listeners.forEach(fn => { try { fn(); } catch (e) {} });
}
// Aviso visível quando o celular não consegue guardar (ex.: memória cheia)
let ultimoAviso = 0;
export function avisarErro(e) {
  if (Date.now() - ultimoAviso < 15000) return; ultimoAviso = Date.now();
  const cheio = /quota|space|full/i.test(String(e && (e.name + " " + e.message)));
  const t = document.getElementById("toast"); if (!t) return;
  t.textContent = cheio ? "O celular está sem espaço: não consegui guardar. Libere espaço e tente de novo." : "Não consegui guardar a última alteração. Tente de novo.";
  t.classList.add("on"); setTimeout(() => t.classList.remove("on"), 6000);
}
// Tarefas longas (gravação, exportação) avisam aqui para o app não travar nem atualizar no meio
let ocupado = 0;
export const busy = d => { ocupado = Math.max(0, ocupado + d); };
export const isBusy = () => ocupado > 0;
export function saveNow() {
  clearTimeout(saveT);
  if (!key || !S) return saving;
  const snap = JSON.parse(JSON.stringify(S));
  saving = saving.then(async () => { const box = await C.encryptJSON(key, snap); await kvSet("state", box); }).catch(e => { console.error("save", e); avisarErro(e); });
  return saving;
}
window.addEventListener("pagehide", () => { saveNow(); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveNow(); });

// ---------- backup ----------
export async function exportBackup() {
  await saveNow();
  // A cópia leva só a chave protegida pelo código de recuperação (16 caracteres). A senha de 6 números
  // nunca sai do celular: assim, quem pegar o arquivo não consegue adivinhá-la por tentativa.
  const v = await kvGet("vault");
  return { app: "jade-nutri", versao: VERSION, data: nowISO(), vault: { rec: v.rec, criado: v.criado }, state: await kvGet("state") };
}
export async function importBackup(obj, code, newPin) {
  clearTimeout(saveT); await saving;
  if (!obj || obj.app !== "jade-nutri" || !obj.vault || !obj.state || !obj.vault.rec) throw new Error("Arquivo de cópia inválido");
  if (!/^\d{6}$/.test(String(newPin || ""))) throw new Error("Crie uma senha nova de 6 números");
  let dk = null;
  try { dk = await C.unwrap(obj.vault.rec, C.normCode(code).replace(/-/g, ""), true); } catch (e) {}
  if (!dk) throw new Error("O código de recuperação não confere com essa cópia");
  const st = await C.decryptJSON(dk, obj.state);
  if (!st || typeof st !== "object" || !Array.isArray(st.posts)) throw new Error("A cópia está danificada");
  const vault = { rec: obj.vault.rec, pin: await C.wrap(dk, String(newPin)), criado: obj.vault.criado || nowISO() };
  await kvSet("vault", vault); await kvSet("state", obj.state); await kvDel("devkey");
  key = await C.unwrap(vault.pin, String(newPin), false); S = st; migrate();
  return true;
}

// ---------- utilidades de dados ----------
export const byId = (arr, id) => arr.find(x => x.id === id);
export function removeById(arr, id) { const i = arr.findIndex(x => x.id === id); if (i >= 0) arr.splice(i, 1); }
export async function deleteBlob(id) { if (id) try { await blobDel(id); } catch (e) {} }
