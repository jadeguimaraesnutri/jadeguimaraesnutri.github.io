import { logo } from "./logo.js";
// Página pública de agendamento: o paciente vê os horários livres e pede um horário.
const app = document.getElementById("app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const WD = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"], MS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
// Horários sempre no fuso de Salvador (UTC-3, sem horário de verão), mesmo se a paciente estiver em outro estado
const BA = d => new Date(d.getTime() - 3 * 3600e3);
let C;
try { C = JSON.parse(atob(location.hash.slice(1).replace(/-/g, "+").replace(/_/g, "/"))); if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(C.u)) throw 0; } catch (e) { C = null; }
const H = () => ({ apikey: C.k, authorization: "Bearer " + C.k, "content-type": "application/json" });
const fail = m => { app.innerHTML = `<div class="wrap"><div class="warnbox">${esc(m)}</div></div>`; };

async function main() {
  if (!C) return fail("Link de agendamento inválido. Peça um novo link para a nutricionista.");
  let a;
  try { const r = await fetch(`${C.u}/rest/v1/agenda_publica?slug=eq.${encodeURIComponent(C.s)}&select=*`, { headers: H() }); a = (await r.json())[0]; } catch (e) {}
  if (!a) return fail("A agenda online está fechada no momento. Entre em contato pelo WhatsApp.");
  const now = Date.now() + 2 * 3600e3;
  const slots = (a.horarios || []).map(s => new Date(s)).filter(d => d.getTime() > now).sort((x, y) => x - y);
  const byDay = {};
  for (const d of slots) { const k = BA(d).toISOString().slice(0, 10); (byDay[k] = byDay[k] || []).push(d); }
  const mods = a.modalidades || [];
  app.innerHTML = `<div class="top"><div class="wrap"><div class="row">${logo(44)}<div><b>${esc(a.nome)}</b><br><small>${esc(a.crn || "")} · Nutricionista</small></div></div>
    <h1 style="margin-top:14px">Agende sua consulta</h1>${a.valor ? `<p>Valor: R$ ${esc(a.valor)}</p>` : ""}</div></div>
    <div class="wrap"><form id="f">
    <h3>1. Escolha um horário</h3><p class="small" style="margin:0">Horários de Salvador (BA).</p>
    ${Object.keys(byDay).length ? Object.values(byDay).map(ds => `<p style="margin:12px 0 6px"><b>${WD[BA(ds[0]).getUTCDay()]}, ${BA(ds[0]).getUTCDate()} ${MS[BA(ds[0]).getUTCMonth()]}</b></p><div class="chips">${ds.map(d => `<label class="pill o" style="min-height:44px;padding:6px 14px;cursor:pointer"><input type="radio" name="h" value="${d.toISOString()}" required style="width:18px;height:18px;margin-right:6px">${String(BA(d).getUTCHours()).padStart(2, "0")}:${String(BA(d).getUTCMinutes()).padStart(2, "0")}</label>`).join("")}</div>`).join("") : `<div class="hint">Sem horários livres agora. Fale direto no WhatsApp.</div>`}
    <h3 style="margin-top:20px">2. Seus dados</h3>
    <label>Nome completo<input name="nome" required minlength="2" maxlength="80" autocomplete="name"></label>
    <label>WhatsApp com DDD<input name="whatsapp" required inputmode="tel" maxlength="20" autocomplete="tel" placeholder="71 99999-9999"></label>
    <label>E-mail (opcional)<input name="email" type="email" maxlength="120" autocomplete="email"></label>
    ${mods.length > 1 ? `<label>Como prefere?<select name="modalidade">${mods.map(m => `<option value="${esc(m)}">${m === "online" ? "Online (vídeo)" : "Presencial"}</option>`).join("")}</select></label>` : `<input type="hidden" name="modalidade" value="${esc(mods[0] || "presencial")}">`}
    ${mods.includes("presencial") && a.endereco ? `<p class="small muted">Presencial: ${esc(a.endereco)}${a.cidade ? ", " + esc(a.cidade) : ""}</p>` : ""}
    <label>Quer contar algo antes? (opcional)<textarea name="obs" maxlength="500" rows="3"></textarea></label>
    <label class="ck"><input type="checkbox" required> Concordo em ser contatada(o) pelo WhatsApp para confirmar a consulta.</label>
    <button class="btn block" style="margin-top:10px" ${slots.length ? "" : "disabled"}>Pedir este horário</button>
    <p class="small muted">Seu pedido só vira consulta depois que a nutricionista confirmar com você.</p></form></div>`;
  document.getElementById("f").onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(e.target); const b = e.target.querySelector("button"); b.disabled = true; b.textContent = "Enviando…";
    const body = { user_id: a.user_id, nome: fd.get("nome").trim(), whatsapp: fd.get("whatsapp").replace(/\D/g, ""), email: fd.get("email") || null, horario: fd.get("h"), modalidade: fd.get("modalidade"), obs: fd.get("obs") || null };
    try {
      const r = await fetch(`${C.u}/rest/v1/pedidos`, { method: "POST", headers: { ...H(), prefer: "return=minimal" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || "erro");
      app.innerHTML = `<div class="wrap" style="text-align:center;padding-top:60px"><div class="mono" style="margin:0 auto"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></div><h1 style="margin-top:14px">Pedido enviado!</h1><p>A nutricionista vai te chamar no WhatsApp para confirmar.</p></div>`;
    } catch (err) { b.disabled = false; b.textContent = "Pedir este horário"; const t = document.getElementById("toast"); t.textContent = "Não foi possível enviar: " + err.message; t.classList.add("on"); setTimeout(() => t.classList.remove("on"), 4000); }
  };
}
main();
