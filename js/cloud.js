// Nuvem (Supabase) — opcional. Login com Google, cópia na nuvem, página pública de agendamento,
// Instagram automático e Pix com confirmação automática. Tudo fica desligado até a Jade ativar.
import * as St from "./store.js";

// A sessão da nuvem fica dentro dos dados criptografados do app (não no armazenamento aberto do navegador).
// Enquanto o app está trancado (logo depois de voltar do login do Google), fica só na memória.
const LS = "jn-sb";
let pend = null;
const lsGet = () => {
  if (!St.isOpen()) return pend;
  const N = St.S.nuvem; let mudou = false;
  if (pend) { N.sessao = pend; pend = null; mudou = true; }
  try { const antigo = localStorage.getItem(LS); if (antigo) { if (!N.sessao) N.sessao = JSON.parse(antigo); localStorage.removeItem(LS); mudou = true; } } catch (e) {}
  if (mudou) St.save();
  return N.sessao || null;
};
const lsSet = v => { if (St.isOpen()) { St.S.nuvem.sessao = v || null; St.save(); } else pend = v || null; try { localStorage.removeItem(LS); } catch (e) {} };

export const cfg = () => St.S?.nuvem || {};
export const configured = () => !!(cfg().url && cfg().anon);
export const session = () => lsGet();
export const logged = () => !!lsGet()?.refresh;
const base = () => String(cfg().url || "").replace(/\/+$/, "");

// Chamado no início do app: se voltou do login do Google, guarda a sessão e limpa o endereço
export function handleAuthRedirect() {
  const h = location.hash || "";
  if (!h.includes("access_token=") && !h.includes("error_description=")) return null;
  const q = new URLSearchParams(h.slice(1));
  // só aceita o login que o próprio app iniciou (protege contra link falso com tokens de outra pessoa)
  const nonce = new URLSearchParams(location.search).get("n");
  let esperado = null; try { esperado = sessionStorage.getItem("jn-sb-n"); sessionStorage.removeItem("jn-sb-n"); } catch (e) {}
  history.replaceState(null, "", location.pathname + "#/integracoes/google");
  if (q.get("error_description")) return { erro: q.get("error_description") };
  if (!nonce || !esperado || nonce !== esperado) return { erro: "login não iniciado por este app (ignorado)" };
  const access = q.get("access_token"), refresh = q.get("refresh_token");
  const exp = Date.now() + (Number(q.get("expires_in")) || 3600) * 1000;
  let email = "", id = "";
  try { const pl = JSON.parse(atob(access.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); email = pl.email; id = pl.sub; } catch (e) {}
  let dono = null; try { dono = localStorage.getItem("jn-sb-dono"); } catch (e) {}
  if (dono && id !== dono) return { erro: "essa não é a conta Google já conectada a este app" };
  try { if (!dono && id) localStorage.setItem("jn-sb-dono", id); } catch (e) {}
  lsSet({ access, refresh, exp, email, id });
  return { ok: true, email };
}
export function loginGoogle() {
  if (!configured()) throw new Error("Ative a nuvem primeiro");
  const n = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
  try { sessionStorage.setItem("jn-sb-n", n); } catch (e) {}
  const back = location.origin + location.pathname + "?n=" + n;
  location.href = `${base()}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(back)}`;
}
export async function logout() {
  const s = lsGet();
  if (s) try { await fetch(`${base()}/auth/v1/logout`, { method: "POST", headers: { apikey: cfg().anon, authorization: "Bearer " + s.access } }); } catch (e) {}
  lsSet(null);
}
async function token() {
  const s = lsGet(); if (!s) throw new Error("Entre com sua conta Google na nuvem (Mais → Integrações → Nuvem).");
  if (Date.now() < s.exp - 60000) return s;
  const r = await fetch(`${base()}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: { apikey: cfg().anon, "content-type": "application/json" }, body: JSON.stringify({ refresh_token: s.refresh }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { lsSet(null); throw new Error("Sua sessão na nuvem venceu. Entre com o Google de novo."); }
  const n = { ...s, access: j.access_token, refresh: j.refresh_token || s.refresh, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  lsSet(n); return n;
}
async function req(path, { method = "GET", body, headers = {}, raw = false } = {}) {
  const s = await token();
  let r;
  try {
    r = await fetch(base() + path, { method, headers: { apikey: cfg().anon, authorization: "Bearer " + s.access, ...(body && !(body instanceof Blob) ? { "content-type": "application/json" } : {}), ...headers }, body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined });
  } catch (e) { throw new Error("Sem conexão com a nuvem."); }
  if (raw) return r;
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
  if (!r.ok) throw new Error((j && (j.message || j.erro || j.error_description || j.error)) || "Erro da nuvem " + r.status);
  return j;
}
const rest = (t, o) => req("/rest/v1/" + t, o);

// Primeiro login vira a dona da nuvem; qualquer outra conta Google fica sem acesso a nada (ver setup.sql)
export async function reivindicar() { return !!(await rest("rpc/reivindicar", { method: "POST", body: {} })); }

// Testa se o endereço e a chave estão certos e se o SQL foi rodado
export async function ping() {
  const r = await fetch(`${base()}/rest/v1/agenda_publica?select=slug&limit=1`, { headers: { apikey: cfg().anon } }).catch(() => null);
  if (!r) throw new Error("Não consegui falar com a nuvem. Confira o endereço (Project URL).");
  if (r.status === 401) throw new Error("A chave (anon/publishable) não foi aceita.");
  if (r.status === 404 || r.status === 400) throw new Error("A nuvem respondeu, mas as tabelas ainda não existem. Rode o SQL do passo 3.");
  return true;
}

// ---------- cópia de segurança ----------
export async function backupUp() {
  const b = await St.exportBackup();
  await rest("backups?on_conflict=user_id", { method: "POST", headers: { prefer: "resolution=merge-duplicates,return=minimal" }, body: { user_id: (await token()).id, dados: b, atualizado: new Date().toISOString() } });
  St.S.manut.ultimoBackupNuvem = St.nowISO(); St.save();
}
export async function backupDown() {
  const j = await rest("backups?select=dados,atualizado&limit=1");
  return j && j[0] ? j[0] : null;
}

// ---------- agenda pública ----------
export async function publishAgenda({ slug, horarios }) {
  const p = St.S.perfil, c = St.S.consultorio;
  const mods = Object.entries(c.modalidades).filter(([, v]) => v).map(([k]) => k);
  await rest("agenda_publica?on_conflict=user_id", { method: "POST", headers: { prefer: "resolution=merge-duplicates,return=minimal" },
    body: { user_id: (await token()).id, slug, nome: p.nome, crn: p.crn, cidade: p.cidade, endereco: c.modalidades.presencial ? p.endereco : "", valor: c.valor ? String(c.valor) : "", modalidades: mods, horarios, ativo: true, atualizado: new Date().toISOString() } });
}
export async function unpublishAgenda() { await rest("agenda_publica?user_id=eq." + (await token()).id, { method: "PATCH", body: { ativo: false } }); }
export const pedidos = () => rest("pedidos?select=*&status=eq.novo&order=horario.asc");
// depois de aceito ou recusado, o pedido é apagado da nuvem (os dados da paciente ficam só no celular)
export const marcarPedido = id => rest("pedidos?id=eq." + encodeURIComponent(id), { method: "DELETE" });
export function bookingLink(slug) {
  const k = btoa(JSON.stringify({ u: base(), k: cfg().anon, s: slug })).replace(/=+$/, "");
  return location.origin + location.pathname.replace(/[^/]*$/, "") + "agendar.html#" + k;
}

// ---------- Instagram automático ----------
export async function igConnect(igUserId, tok) {
  await rest("instagram_conta?on_conflict=user_id", { method: "POST", headers: { prefer: "resolution=merge-duplicates,return=minimal" }, body: { user_id: (await token()).id, ig_user_id: String(igUserId).trim(), token: String(tok).trim(), renovado: new Date().toISOString() } });
}
export async function igTest(igUserId, tok) {
  const r = await fetch(`https://graph.instagram.com/v21.0/${encodeURIComponent(igUserId)}?fields=username&access_token=${encodeURIComponent(tok)}`).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  if (!j.username) throw new Error((j.error && j.error.message) || "Instagram não aceitou o ID/token");
  return j.username;
}
export async function scheduleInstagram(p) {
  const { blobGet } = await import("./db.js");
  const b = p.videoId ? await blobGet(p.videoId) : null;
  if (!b) throw new Error("Este post ainda não tem vídeo salvo no app. Grave ou envie o vídeo primeiro.");
  const s = await token();
  const ext = (b.type || "").includes("mp4") ? "mp4" : (b.type || "").includes("quicktime") ? "mov" : (b.type || "").startsWith("image/") ? "jpg" : "mp4";
  if (ext === "mp4" && !(b.type || "").includes("mp4")) throw new Error("O Instagram só aceita MP4. Abra 'Editar vídeo' e exporte o vídeo primeiro (ele sai em MP4).");
  const path = `${s.id}/${p.id}-${Date.now()}.${ext}`;
  await req(`/storage/v1/object/videos/${path}`, { method: "POST", body: b, headers: { "content-type": b.type || "video/mp4", "x-upsert": "true" } });
  const quando = new Date(`${p.d}T${p.h || "19:00"}:00`).toISOString();
  const legenda = `${p.leg || ""}\n\n${p.tags || ""}`.trim().slice(0, 2200);
  const r = await rest("agendamentos", { method: "POST", headers: { prefer: "return=representation" }, body: { post_ref: p.id, quando, arquivo: path, legenda, tipo: ext === "jpg" ? "IMAGE" : "REELS" } });
  p.agendado = { ...(p.agendado || {}), nuvemId: r && r[0] && r[0].id, modo: "nuvem" }; St.save();
}
export const agendamentos = () => rest("agendamentos?select=id,post_ref,quando,status,erro&order=quando.desc&limit=50");
export const cancelarAgendamento = id => rest("agendamentos?id=eq." + encodeURIComponent(id), { method: "DELETE" });

// ---------- Pix com confirmação automática ----------
export async function cobrarPix({ valor, descricao, ref, email, nome }) {
  const j = await req("/functions/v1/cobranca", { method: "POST", body: { valor, descricao, ref, email, nome } });
  if (j.erro) throw new Error(j.erro);
  return j;
}
export const pagamentos = () => rest("pagamentos?select=*&order=criado.desc&limit=100");

// ---------- instalação ----------
export function segredo() {
  if (!St.S.nuvem.segredo) { const a = new Uint8Array(24); crypto.getRandomValues(a); St.S.nuvem.segredo = [...a].map(b => b.toString(16).padStart(2, "0")).join(""); St.save(); }
  return St.S.nuvem.segredo;
}
export async function setupSQL() {
  const t = await (await fetch("nuvem/setup.sql")).text();
  return t.replaceAll("{{FUNCOES}}", base() + "/functions/v1").replaceAll("{{SEGREDO}}", segredo());
}
export async function functionCode(nome) { return (await fetch(`nuvem/funcoes/${nome}/index.ts`)).text(); }
