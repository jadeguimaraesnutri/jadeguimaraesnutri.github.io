import * as St from "../store.js";
import { esc, $, sheet, closeSheet, toast, copy, fmtDL, pd, iso, addDays, mesNome, waShare, waLink, download, parseMoney, onlyDigits } from "../ui.js";
import { postRow, openPost, pil } from "../content.js";
import { newConsulta, newEvento, openEvent, freeSlotsText, ics, newPatient, jitsi, confirmMsg, freeSlots } from "../clinic.js";
import { ic } from "../icons.js";

let sel = null, mes = false;
const COR = { consulta: "var(--leaf)", estudo: "#3d6f8c", gravacao: "#c2456b", pessoal: "#8a6d5a", compromisso: "var(--must)" };
const NOME = { consulta: "Consulta", estudo: "Estudo", gravacao: "Gravação", pessoal: "Pessoal", compromisso: "Compromisso" };

export function render(root, params = []) {
  const hoje = St.today();
  if (params[0] && /^\d{4}-\d\d-\d\d$/.test(params[0])) sel = params[0];
  if (!sel) sel = hoje;
  const refresh = () => render(root, []);
  const evs = St.S.eventos, ps = St.S.posts;
  const marks = d => ({ e: evs.filter(e => (e.inicio || "").startsWith(d) && e.status !== "cancelada"), p: ps.filter(p => p.d === d) });
  // faixa da semana
  const w0 = addDays(sel, -pd(sel).getDay());
  const week = [...Array(7)].map((_, i) => addDays(w0, i));
  const dayHTML = d => { const m = marks(d); return `<button class="c ${d === hoje ? "today" : ""}" data-d="${d}" style="border:0;cursor:pointer;color:inherit;${d === sel ? "background:var(--must);color:var(--cocoa)" : ""}"><small>${["D", "S", "T", "Q", "Q", "S", "S"][pd(d).getDay()]}</small><b>${pd(d).getDate()}</b><span class="dots">${m.e.map(e => `<i style="--pc:${COR[e.tipo] || "var(--must)"}"></i>`).join("")}${m.p.map(p => `<i style="--pc:${pil(p.p)[1]};opacity:.5"></i>`).join("")}</span></button>`; };
  let grid;
  if (mes) {
    const [y, m] = sel.split("-").map(Number); const first = new Date(y, m - 1, 1); const st = new Date(first); st.setDate(1 - first.getDay());
    const cells = []; for (let i = 0; i < 42; i++) { const d = new Date(st); d.setDate(st.getDate() + i); if (i >= 35 && d.getMonth() !== m - 1) break; cells.push(iso(d)); }
    grid = `<div class="row" style="margin:10px 0 6px"><button class="btn sec sm" data-mv="-1" aria-label="Mês anterior">‹</button><b class="sp" style="text-align:center">${mesNome(y, m - 1)}</b><button class="btn sec sm" data-mv="1" aria-label="Próximo mês">›</button></div>
      <div class="cal">${["D", "S", "T", "Q", "Q", "S", "S"].map(x => `<div class="wd">${x}</div>`).join("")}${cells.map(d => dayHTML(d).replace('class="c ', `class="c ${d.slice(5, 7) !== sel.slice(5, 7) ? "out " : ""}`).replace(/<small>.<\/small>/, "")).join("")}</div>`;
  } else {
    grid = `<div class="row" style="margin:10px 0 6px"><button class="btn sec sm" data-wk="-7" aria-label="Semana anterior">‹</button><b class="sp" style="text-align:center">${esc(fmtDL(sel))}</b><button class="btn sec sm" data-wk="7" aria-label="Próxima semana">›</button></div><div class="cal">${week.map(dayHTML).join("")}</div>`;
  }
  const m = marks(sel);
  const evSel = m.e.sort((a, b) => a.inicio.localeCompare(b.inicio));
  const futuras = evs.filter(e => e.tipo === "consulta" && e.inicio >= hoje && e.status !== "cancelada").length;

  root.innerHTML = `<div class="top"><div class="wrap"><h1>Agenda</h1><p>Consultas, posts, estudos e compromissos juntos. ${futuras ? `${futuras} consulta${futuras > 1 ? "s" : ""} marcada${futuras > 1 ? "s" : ""}.` : ""}</p></div></div>
  <div class="wrap">
    <div class="seg"><button data-vm="0" class="${mes ? "" : "on"}">Semana</button><button data-vm="1" class="${mes ? "on" : ""}">Mês</button></div>
    ${grid}
    ${sel !== hoje ? `<p style="text-align:center;margin:6px 0"><button class="btn sec sm" data-d="${hoje}">Hoje</button></p>` : ""}
    <h2>${sel === hoje ? "Hoje" : esc(fmtDL(sel))}</h2>
    <div class="list">${evSel.map(e => `<button class="it" data-ev="${e.id}" style="--pc:${COR[e.tipo] || "var(--must)"}"><span class="d"><b style="font-size:17px">${e.inicio.slice(11, 16)}</b></span><span class="t"><b>${esc(e.titulo)}</b><small>${NOME[e.tipo] || e.tipo}${e.tipo === "consulta" ? " · " + (e.modalidade === "online" ? "online" : "presencial") + (e.status === "confirmada" ? " · confirmada" : e.status === "realizada" ? " · realizada" : "") : ""}</small></span><span class="st ${e.status === "realizada" ? "done" : e.status === "confirmada" ? "half" : ""}">${e.status === "realizada" ? ic("ok") : ""}</span></button>`).join("")}
      ${m.p.map(postRow).join("")}
      ${!evSel.length && !m.p.length ? `<p class="muted">Dia livre.</p>` : ""}</div>
    <div class="grid2" style="margin-top:14px">
      <button class="btn" id="nc">＋ Consulta</button><button class="btn sec" id="ne">＋ Compromisso</button>
      <button class="btn sec" id="livres">${ic("agenda")} Enviar horários livres</button><button class="btn sec" id="exp">${ic("agenda")} Levar para o Google Agenda</button>
    </div>
    <div id="ped"></div>
  </div>`;

  root.onclick = e => {
    const d = e.target.closest("[data-d]"); if (d) { sel = d.dataset.d; return refresh(); }
    const wk = e.target.closest("[data-wk]"); if (wk) { sel = addDays(sel, Number(wk.dataset.wk)); return refresh(); }
    const mv = e.target.closest("[data-mv]"); if (mv) { const [y, mm] = sel.split("-").map(Number); const nd = new Date(y, mm - 1 + Number(mv.dataset.mv), 1); sel = iso(nd); return refresh(); }
    const vm = e.target.closest("[data-vm]"); if (vm) { mes = vm.dataset.vm === "1"; return refresh(); }
    const ev = e.target.closest("[data-ev]"); if (ev) return openEvent(ev.dataset.ev, refresh);
    const p = e.target.closest("[data-post]"); if (p) return openPost(p.dataset.post, refresh);
    if (e.target.closest("#nc")) return newConsulta({ dia: sel, onDone: refresh });
    if (e.target.closest("#ne")) return newEvento({ dia: sel, onDone: refresh });
    if (e.target.closest("#livres")) return livres();
    if (e.target.closest("#exp")) return exportar();
  };
  pedidos($("#ped", root), refresh);
}

function livres() {
  const txt = freeSlotsText(7);
  sheet({ title: "Horários livres (7 dias)", body: `<p class="small muted" style="margin-top:8px">Calculado pela sua configuração de horários, tirando o que já está marcado.</p><pre class="code">${esc(txt)}</pre>`,
    foot: `<button class="btn sec" id="cp">Copiar</button><a class="btn" href="${waShare(txt)}" target="_blank" rel="noopener">Mandar no WhatsApp</a>`,
    onMount: el => { $("#cp", el).onclick = () => copy(txt, "Horários copiados"); } });
}
function exportar() {
  const hoje = St.today();
  const evs = St.S.eventos.filter(e => e.inicio >= hoje && e.status !== "cancelada");
  sheet({ title: "Levar para o Google Agenda", body: `
    <p style="margin-top:8px">Gera um arquivo com seus ${evs.length} próximos compromissos. Ao abrir no celular, eles entram na agenda (Google Agenda ou Calendário do iPhone) com lembrete 30 min antes.</p>
    <label class="ck"><input type="checkbox" id="cp" checked> Incluir os posts do Instagram como lembrete</label>
    <div class="hint small"><b>Android:</b> toque no arquivo baixado → "Agenda". <b>iPhone:</b> toque no arquivo → "Adicionar tudo". <b>Computador:</b> Google Agenda → ${ic("ajustes")} Configurações → Importar e exportar → Importar.</div>
    <p class="small muted">Os nomes das pacientes entram no arquivo. Se preferir, desmarque abaixo.</p>
    <label class="ck"><input type="checkbox" id="an"> Esconder nomes (aparece só "Consulta")</label>`,
    foot: `<button class="btn block" id="go">Baixar arquivo</button>`,
    onMount: el => { $("#go", el).onclick = () => {
      let lista = evs.map(e => $("#an", el).checked && e.tipo === "consulta" ? { ...e, titulo: "Paciente", obs: "" } : e);
      if ($("#cp", el).checked) lista = lista.concat(St.S.posts.filter(p => p.d >= hoje && p.status !== "postado").map(p => ({ id: "post-" + p.id, tipo: "post", titulo: `Postar: ${p.t}`, inicio: `${p.d}T${p.h || "19:00"}`, fim: `${p.d}T${p.h || "19:00"}`, obs: p.g })));
      download(new Blob([ics(lista)], { type: "text/calendar" }), "agenda-jade.ics"); closeSheet(); toast("Arquivo baixado. Toque nele para importar.", 3500);
    }; } });
}

async function pedidos(el, refresh) {
  if (!St.S.nuvem.ativo || !St.S.nuvem.agendaPublica) return;
  const cl = await import("../cloud.js"); if (!cl.logged()) return;
  // mantém a página pública com os horários livres atualizados (no máximo a cada 20 min)
  const n = St.S.nuvem;
  if (!n.agendaSync || Date.now() - n.agendaSync > 20 * 60000) {
    try { await cl.publishAgenda({ slug: n.agendaPublica, horarios: freeSlots(21).map(k => new Date(k + ":00").toISOString()) }); n.agendaSync = Date.now(); St.save(); } catch (e) {}
  }
  let ls = []; try { ls = await cl.pedidos(); } catch (e) { el.innerHTML = `<p class="small muted">Não consegui ver os pedidos da página de agendamento agora.</p>`; return; }
  if (!ls.length) { el.innerHTML = `<p class="small muted" style="margin-top:14px">Nenhum pedido novo pela sua página de agendamento.</p>`; return; }
  el.innerHTML = `<h2>Pedidos pela página (${ls.length})</h2><div class="list">${ls.map(p => { const d = new Date(p.horario); const k = `${iso(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    return `<div class="card line"><b>${esc(p.nome)}</b> · ${esc(fmtDL(k.slice(0, 10)))} às ${k.slice(11)}<br><small>${p.modalidade === "online" ? "Online" : "Presencial"} · WhatsApp ${esc(p.whatsapp)}${p.obs ? `<br>“${esc(p.obs)}”` : ""}</small>
      <div class="row" style="margin-top:8px"><button class="btn ok sm" data-ac="${p.id}" data-k="${k}">Aceitar</button><button class="btn sec sm" data-rc="${p.id}">Recusar</button></div></div>`; }).join("")}</div>`;
  el.onclick = async e => {
    e.stopPropagation();
    const a = e.target.closest("[data-ac]"), r = e.target.closest("[data-rc]");
    if (r) { await cl.marcarPedido(r.dataset.rc, "recusado"); toast("Pedido recusado"); return refresh(); }
    if (!a) return;
    const p = ls.find(x => x.id === a.dataset.ac), k = a.dataset.k;
    const nWa = w => onlyDigits(w).replace(/^55(?=\d{10,11}$)/, ""); let pac = St.S.pacientes.find(x => x.whatsapp && nWa(x.whatsapp) === nWa(p.whatsapp));
    if (!pac) pac = newPatient({ nome: p.nome, whatsapp: p.whatsapp, email: p.email || "" });
    const dur = Number(St.S.consultorio.duracao) || 60; const [h, mi] = k.slice(11).split(":").map(Number); const f = h * 60 + mi + dur;
    const ev = { id: St.uid("e"), tipo: "consulta", titulo: pac.nome, inicio: k, fim: `${k.slice(0, 10)}T${String(Math.floor(f / 60)).padStart(2, "0")}:${String(f % 60).padStart(2, "0")}`, pacienteId: pac.id, modalidade: p.modalidade || "presencial", link: p.modalidade === "online" ? jitsi() : "", status: "confirmada", valor: parseMoney(St.S.consultorio.valor), pago: false, obs: p.obs || "" };
    St.S.eventos.push(ev); St.save();
    try { await cl.marcarPedido(p.id, "aceito"); } catch (err) {}
    window.open(waLink(pac.whatsapp, confirmMsg(ev, pac)), "_blank", "noopener");
    toast("Consulta marcada e confirmação aberta no WhatsApp"); refresh();
  };
}
