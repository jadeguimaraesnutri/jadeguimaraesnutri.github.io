// Consultório: configuração inicial, horários livres, consultas, cobrança Pix, lembretes de WhatsApp, .ics
import * as St from "./store.js";
import { esc, $, $$, sheet, swapSheet, closeSheet, toast, ask, copy, field, select, formData, fmtDL, fmtD, fmtMoney, parseMoney, pd, iso, addDays, waLink, onlyDigits, download, term } from "./ui.js";
import { ic } from "./icons.js";

const WDN = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const C = () => St.S.consultorio;

// ---------- configuração (primeira vez) ----------
export function setupConsultorio(onDone, swap = false, next = null) {
  const c = C();
  (swap ? swapSheet : sheet)({ title: "Configurar consultas", body: `
    <p style="margin-top:8px">Vamos deixar suas consultas prontas. Leva 2 minutos e você pode mudar tudo depois em Pacientes → ${ic("ajustes")}.</p>
    <h3>Como você atende?</h3>
    <label class="ck"><input type="checkbox" name="presencial" ${c.modalidades.presencial ? "checked" : ""}> Presencial</label>
    <label class="ck"><input type="checkbox" name="online" ${c.modalidades.online ? "checked" : ""}> Online (vídeo, link gerado sozinho)</label>
    ${field("endereco", "Endereço do consultório", St.S.perfil.endereco)}
    <h3>Valores</h3>
    <div class="grid2">${field("valor", "Primeira consulta (R$)", c.valor, { attrs: 'inputmode="decimal"', ph: "ex.: 200" })}${field("valorRetorno", "Retorno (R$)", c.valorRetorno, { attrs: 'inputmode="decimal"', ph: "ex.: 150" })}</div>
    <h3>Horários</h3>
    <div class="chips">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label class="pill o" style="min-height:42px;padding:4px 12px"><input type="checkbox" name="d${d}" ${c.dias[d] ? "checked" : ""} style="width:18px;height:18px;margin-right:6px">${WDN[d].slice(0, 3)}</label>`).join("")}</div>
    <div class="grid2">${field("inicio", "Começo", c.inicio, { type: "time" })}${field("fim", "Fim", c.fim, { type: "time" })}</div>
    <div class="grid2">${select("duracao", "Duração da consulta", c.duracao, [[30, "30 min"], [45, "45 min"], [60, "1 hora"], [75, "1h15"], [90, "1h30"]])}${field("almoco", "Almoço (sem consultas)", c.almoco, { ph: "12:00-13:00" })}</div>
    <h3>Pix para receber</h3>
    <p class="small muted">Com isso o app gera o ${term("Pix copia e cola")} e o QR Code com o valor certo, sem taxa nenhuma.</p>
    ${select("ptipo", "Tipo de chave", c.pix.tipo, [["cpf", "CPF"], ["cnpj", "CNPJ"], ["telefone", "Celular"], ["email", "E-mail"], ["aleatoria", "Chave aleatória"]])}
    ${field("pchave", "Sua chave Pix", c.pix.chave, { ph: "digite exatamente como está no banco" })}
    ${field("pnome", "Nome que aparece no Pix", c.pix.nome || St.S.perfil.nome)}`,
    foot: `<button class="btn block" id="ok">Salvar</button>`,
    onMount: el => { $("#ok", el).onclick = () => {
      const f = formData(el);
      if (!f.presencial && !f.online) return toast("Marque pelo menos um jeito de atender");
      c.modalidades = { presencial: f.presencial, online: f.online };
      St.S.perfil.endereco = f.endereco;
      c.valor = f.valor; c.valorRetorno = f.valorRetorno; c.inicio = f.inicio || "08:00"; c.fim = f.fim || "18:00"; c.duracao = Number(f.duracao) || 60; c.almoco = f.almoco;
      for (const d of [0, 1, 2, 3, 4, 5, 6]) c.dias[d] = !!f["d" + d];
      c.pix = { ...c.pix, tipo: f.ptipo, chave: f.pchave, nome: f.pnome };
      c.configurado = true; St.save(); toast("Consultas configuradas"); onDone && onDone(); if (next) next(true); else closeSheet();
    }; } });
}
// then(swap): swap=true quando deve trocar a janela de configuração pela próxima
export function ensureSetup(then, swap = false) { if (C().configurado) return then(swap); setupConsultorio(null, swap, then); }

// ---------- horários livres ----------
const hm = s => { const d = String(s || "").match(/(\d{1,2})\D*(\d{2})?/); return d ? Number(d[1]) * 60 + Number(d[2] || 0) : 0; };
const tm = n => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
export function busy(dia) {
  return St.S.eventos.filter(e => (e.inicio || "").slice(0, 10) === dia && e.status !== "cancelada")
    .map(e => [hm(e.inicio.slice(11, 16)), e.fim ? hm(e.fim.slice(11, 16)) : hm(e.inicio.slice(11, 16)) + (C().duracao || 60)]);
}
export function freeSlots(dias = 14, from = St.today()) {
  const c = C(), out = [], dur = Number(c.duracao) || 60;
  const [a0, a1] = String(c.almoco || "").split("-").map(hm);
  const agora = new Date();
  for (let i = 0; i < dias; i++) {
    const dia = addDays(from, i), w = pd(dia).getDay(); if (!c.dias[w]) continue;
    const ocup = busy(dia);
    for (let t = hm(c.inicio); t + dur <= hm(c.fim); t += dur) {
      if (a1 > a0 && t < a1 && t + dur > a0) continue;
      if (ocup.some(([s, e]) => t < e && t + dur > s)) continue;
      if (new Date(`${dia}T${tm(t)}:00`) < new Date(agora.getTime() + 3600e3)) continue;
      out.push(`${dia}T${tm(t)}`);
    }
  }
  return out;
}
export function freeSlotsText(dias = 7) {
  const s = freeSlots(dias); if (!s.length) return "No momento minha agenda está cheia para os próximos dias. Posso te colocar na lista de espera?";
  const by = {}; for (const x of s) (by[x.slice(0, 10)] = by[x.slice(0, 10)] || []).push(x.slice(11));
  return `Oi! Esses são meus horários livres:\n\n${Object.entries(by).map(([d, hs]) => `*${fmtDL(d)}*: ${hs.join(", ")}`).join("\n")}\n\nMe diz qual fica melhor pra você! ${C().modalidades.online && C().modalidades.presencial ? "Atendo presencial e online." : C().modalidades.online ? "Atendimento online." : ""}`;
}

// ---------- consulta ----------
export const jitsi = () => `https://meet.jit.si/JGNutri-${crypto.getRandomValues(new Uint32Array(2)).join("")}`;
function fill(msg, e, pac) {
  const local = e.modalidade === "online" ? `Link da chamada: ${e.link}` : `Endereço: ${St.S.perfil.endereco}.`;
  return String(msg || "").replaceAll("{nome}", (pac?.nome || e.titulo || "").split(" ")[0]).replaceAll("{quando}", `${fmtDL(e.inicio.slice(0, 10))} às ${e.inicio.slice(11, 16)}`)
    .replaceAll("{modalidade}", e.modalidade === "online" ? "online" : "presencial").replaceAll("{local}", local);
}
export const confirmMsg = (e, pac) => fill(C().msgConfirmacao, e, pac);

export function newConsulta({ pacienteId = "", dia = St.today(), hora = "", onDone } = {}, swap = false) {
  ensureSetup(sw => {
    const c = C(), pacs = [...St.S.pacientes].sort((a, b) => a.nome.localeCompare(b.nome));
    const livres = freeSlots(1, dia).map(x => x.slice(11));
    const retorno = pacienteId && St.S.eventos.some(e => e.pacienteId === pacienteId && e.status === "realizada");
    (sw ? swapSheet : sheet)({ title: "Nova consulta", body: `
      ${select("pac", "Paciente", pacienteId, [["", "— Paciente nova(o) —"], ...pacs.map(p => [p.id, p.nome])])}
      <div id="np">${field("nome", "Nome", "")}${field("whats", "WhatsApp com DDD", "", { type: "tel", ph: "71 99999-9999" })}</div>
      <div class="grid2">${field("dia", "Dia", dia, { type: "date" })}${field("hora", "Horário", hora || livres[0] || c.inicio, { type: "time" })}</div>
      <p class="small muted" id="lv">${livres.length ? "Livres neste dia: " + livres.join(", ") : "Sem horários livres neste dia pela sua configuração (você pode marcar assim mesmo)."}</p>
      ${select("mod", "Modalidade", c.modalidades.presencial ? "presencial" : "online", [...(c.modalidades.presencial ? [["presencial", "Presencial"]] : []), ...(c.modalidades.online ? [["online", "Online (vídeo)"]] : [])])}
      <div class="grid2">${select("tipo", "Tipo", retorno ? "retorno" : "primeira", [["primeira", "Primeira consulta"], ["retorno", "Retorno"]])}${field("valor", "Valor (R$)", retorno ? c.valorRetorno : c.valor, { attrs: 'inputmode="decimal"' })}</div>
      ${field("obs", "Observação", "", { type: "textarea", attrs: 'rows="2"' })}`,
      foot: `<button class="btn block" id="ok">Marcar consulta</button>`,
      onMount: el => {
        const sync = () => { $("#np", el).hidden = !!$("[name=pac]", el).value; };
        $("[name=pac]", el).onchange = sync; sync();
        $("[name=tipo]", el).onchange = e => { $("[name=valor]", el).value = e.target.value === "retorno" ? c.valorRetorno : c.valor; };
        $("[name=dia]", el).onchange = e => { const l = freeSlots(1, e.target.value).map(x => x.slice(11)); $("#lv", el).textContent = l.length ? "Livres neste dia: " + l.join(", ") : "Sem horários livres neste dia."; };
        $("#ok", el).onclick = () => {
          const f = formData(el);
          let pid = f.pac;
          if (!pid && !f.nome) return toast("Escreva o nome da paciente");
          if (!f.dia || !f.hora) return toast("Escolha dia e horário");
          if (!pid) { const np = newPatient({ nome: f.nome, whatsapp: onlyDigits(f.whats) }); pid = np.id; }
          const pac = St.byId(St.S.pacientes, pid);
          const ini = `${f.dia}T${f.hora}`, fimMin = hm(f.hora) + (Number(c.duracao) || 60);
          const conflito = busy(f.dia).some(([s, e]) => hm(f.hora) < e && fimMin > s);
          const ev = { id: St.uid("e"), tipo: "consulta", titulo: pac.nome, inicio: ini, fim: `${f.dia}T${tm(Math.min(fimMin, 1439))}`, pacienteId: pid, modalidade: f.mod,
            link: f.mod === "online" ? jitsi() : "", status: "marcada", valor: parseMoney(f.valor), pago: false, retorno: f.tipo === "retorno", obs: f.obs };
          St.S.eventos.push(ev); St.save();
          toast(conflito ? "Marcada (atenção: bate com outro compromisso)" : "Consulta marcada", 3000);
          onDone && onDone(ev);
          openEvent(ev.id, onDone, true);
        };
      } });
  }, swap);
}
export function newPatient(o) {
  const p = { id: St.uid("pc"), nome: o.nome, whatsapp: o.whatsapp || "", email: o.email || "", nasc: "", sexo: "F", objetivo: "", criado: St.nowISO(),
    anamnese: {}, medidas: [], exames: [], planos: [], evolucao: [], recordatorios: [], docs: [] };
  St.S.pacientes.push(p); St.save(); return p;
}

export function newEvento({ dia = St.today(), tipo = "compromisso", onDone } = {}, swap = false) {
  (swap ? swapSheet : sheet)({ title: "Novo compromisso", body: `
    ${select("tipo", "Tipo", tipo, [["compromisso", "Compromisso"], ["estudo", "Estudo / curso"], ["gravacao", "Gravação de conteúdo"], ["pessoal", "Pessoal"]])}
    ${field("titulo", "O quê", "", { ph: "ex.: Curso de nutrição materna" })}
    <div class="grid2">${field("dia", "Dia", dia, { type: "date" })}${field("hora", "Começa", "09:00", { type: "time" })}</div>
    ${field("hfim", "Termina", "10:00", { type: "time" })}${field("local", "Local ou link", "")}${field("obs", "Anotação", "", { type: "textarea", attrs: 'rows="2"' })}`,
    foot: `<button class="btn block" id="ok">Salvar</button>`,
    onMount: el => { $("#ok", el).onclick = () => {
      const f = formData(el); if (!f.titulo) return toast("Escreva o que é");
      const ev = { id: St.uid("e"), tipo: f.tipo, titulo: f.titulo, inicio: `${f.dia}T${f.hora}`, fim: `${f.dia}T${f.hfim || f.hora}`, local: f.local, obs: f.obs, status: "marcada" };
      St.S.eventos.push(ev); St.save(); closeSheet(); toast("Salvo na agenda"); onDone && onDone(ev);
    }; } });
}

const ST_EV = { marcada: "Marcada", confirmada: "Confirmada", realizada: "Realizada", faltou: "Faltou", cancelada: "Cancelada" };
export function openEvent(id, onChange, swap = false) {
  const e = St.byId(St.S.eventos, id); if (!e) return;
  const pac = e.pacienteId ? St.byId(St.S.pacientes, e.pacienteId) : null;
  const isC = e.tipo === "consulta";
  (swap ? swapSheet : sheet)({ title: isC ? "Consulta" : "Compromisso", body: `
    <h2 style="margin-top:10px">${esc(e.titulo)}</h2>
    <p><b>${esc(fmtDL(e.inicio.slice(0, 10)))}</b> · ${e.inicio.slice(11, 16)}${e.fim ? "–" + e.fim.slice(11, 16) : ""}</p>
    ${isC ? `<div class="chips"><span class="pill">${e.modalidade === "online" ? "Online" : "Presencial"}</span><span class="pill o">${ST_EV[e.status] || e.status}</span>${e.valor ? `<span class="pill o">${fmtMoney(e.valor)} ${e.pago ? "· pago" : "· a receber"}</span>` : ""}${e.retorno ? `<span class="pill o">Retorno</span>` : ""}</div>` : ""}
    ${e.local ? `<p>${ic("mapa")} ${esc(e.local)}</p>` : ""}${e.obs ? `<p class="muted">${esc(e.obs)}</p>` : ""}
    ${isC ? `<div class="grid2" style="margin-top:12px">
      ${pac?.whatsapp ? `<button class="btn" data-a="conf">${ic("mensagem")} Confirmar no WhatsApp</button>` : `<button class="btn sec" data-a="conf">${ic("mensagem")} Mensagem de confirmação</button>`}
      ${e.modalidade === "online" ? `<a class="btn" href="${esc(e.link)}" target="_blank" rel="noopener">${ic("camera")} Entrar na chamada</a>` : `<button class="btn sec" data-a="mapa">${ic("mapa")} Endereço</button>`}
      ${pac ? `<a class="btn sec" href="#/paciente/${encodeURIComponent(pac.id)}">${ic("ficha")} Ficha da paciente</a>` : ""}
      <button class="btn sec" data-a="pix">${ic("pix")} Cobrar no Pix</button>
      <button class="btn sec" data-a="ok">${ic("ok")} Foi realizada</button>
      <button class="btn sec" data-a="faltou">Faltou</button>
      <button class="btn sec" data-a="ics">${ic("agenda")} Pôr na agenda do celular</button>
      <button class="btn sec" data-a="pago">${e.pago ? "Desmarcar pago" : "Marcar como pago"}</button></div>
      ${e.modalidade === "online" ? `<div class="hint small">O link do Jitsi é grátis, sem cadastro e sem limite de tempo. A paciente só toca no link (no celular, ele pede para instalar o app Jitsi Meet, também grátis).</div>` : ""}` :
      `<div class="grid2" style="margin-top:12px"><button class="btn sec" data-a="ics">${ic("agenda")} Pôr na agenda do celular</button></div>`}
    <div class="row wrapr" style="margin-top:14px"><button class="btn sec sm" data-a="edit">${ic("lapis")} Editar</button><button class="btn sec sm" data-a="cancel">Cancelar</button><button class="btn sec sm" data-a="del" style="color:var(--red)">Excluir</button></div>`,
    onMount: el => el.onclick = async ev => {
      const b = ev.target.closest("[data-a]"); if (!b) return; const a = b.dataset.a;
      const redo = () => { onChange && onChange(); openEvent(e.id, onChange, true); };
      if (a === "conf") { const msg = confirmMsg(e, pac); if (pac?.whatsapp) window.open(waLink(pac.whatsapp, msg), "_blank", "noopener"); else copy(msg, "Mensagem copiada"); if (e.status === "marcada") { e.status = "confirmada"; St.save(); redo(); } }
      if (a === "mapa") window.open("https://www.google.com/maps/search/" + encodeURIComponent(St.S.perfil.endereco + ", " + St.S.perfil.cidade), "_blank", "noopener");
      if (a === "ok") { e.status = "realizada"; St.save(); toast("Consulta registrada"); redo(); }
      if (a === "faltou") { e.status = "faltou"; St.save(); redo(); }
      if (a === "cancel") { if (await ask("Cancelar este horário?")) { e.status = "cancelada"; St.save(); redo(); } }
      if (a === "del") { if (await ask("Excluir da agenda?", { ok: "Excluir", danger: true })) { St.removeById(St.S.eventos, e.id); St.save(); closeSheet(); onChange && onChange(); } }
      if (a === "ics") download(new Blob([ics([e])], { type: "text/calendar" }), `${e.inicio.slice(0, 10)}-${(e.titulo || "evento").replace(/[^\w]+/g, "-").slice(0, 30)}.ics`);
      if (a === "pago") { setPago(e, !e.pago); redo(); }
      if (a === "pix") cobrar({ valor: e.valor, desc: `Consulta ${fmtD(e.inicio.slice(0, 10))}`, pac, evento: e, onPaid: redo }, true);
      if (a === "edit") moveEvent(e, redo);
    } });
}
export function moveEvent(e, after) {
  const isC = e.tipo === "consulta", c = C();
  swapSheet({ title: isC ? "Editar consulta" : "Editar compromisso", body: `
    ${isC ? "" : `${select("tipo", "Tipo", e.tipo, [["compromisso", "Compromisso"], ["estudo", "Estudo / curso"], ["gravacao", "Gravação de conteúdo"], ["pessoal", "Pessoal"]])}${field("titulo", "O quê", e.titulo)}`}
    <div class="grid2" style="margin-top:8px">${field("dia", "Dia", e.inicio.slice(0, 10), { type: "date" })}${field("hora", "Começa", e.inicio.slice(11, 16), { type: "time" })}</div>
    ${field("hfim", "Termina", (e.fim || e.inicio).slice(11, 16), { type: "time" })}
    ${isC ? `${select("mod", "Modalidade", e.modalidade, [["presencial", "Presencial"], ["online", "Online (vídeo)"]])}
      <div class="grid2">${select("ret", "Tipo", e.retorno ? "retorno" : "primeira", [["primeira", "Primeira consulta"], ["retorno", "Retorno"]])}${field("valor", "Valor (R$)", e.valor ? String(e.valor).replace(".", ",") : "", { attrs: 'inputmode="decimal"' })}</div>
      ${field("link", "Link da chamada (online)", e.link || "")}` : field("local", "Local ou link", e.local || "")}
    ${field("obs", "Observação", e.obs || "", { type: "textarea", attrs: 'rows="2"' })}`,
    foot: `<button class="btn block" id="ok">Salvar</button>`,
    onMount: el => { $("#ok", el).onclick = () => {
      const f = formData(el); if (!f.dia || !f.hora) return toast("Escolha dia e horário");
      const mudouHora = `${f.dia}T${f.hora}` !== e.inicio;
      e.inicio = `${f.dia}T${f.hora}`;
      let fim = hm(f.hfim); if (!(fim > hm(f.hora))) fim = hm(f.hora) + (Number(c.duracao) || 60);
      e.fim = `${f.dia}T${tm(Math.min(fim, 1439))}`; e.obs = f.obs;
      if (isC) {
        e.modalidade = f.mod; e.retorno = f.ret === "retorno"; e.valor = parseMoney(f.valor);
        e.link = f.mod === "online" ? (f.link || e.link || jitsi()) : "";
        const fin = St.S.fin.find(x => x.eventoId === e.id); if (fin) fin.valor = e.valor;
        if (mudouHora && e.status === "confirmada") e.status = "marcada";
      } else { e.tipo = f.tipo; e.titulo = f.titulo || e.titulo; e.local = f.local; }
      St.save(); toast(mudouHora && isC ? "Salvo. Avise a paciente do novo horário" : "Salvo"); after && after();
    }; } });
}
export function setPago(e, pago, forma = "pix") {
  e.pago = pago;
  const f = St.S.fin.find(x => x.eventoId === e.id);
  if (pago && !f) St.S.fin.push({ id: St.uid("f"), tipo: "entrada", data: St.today(), valor: Number(e.valor) || 0, desc: `Consulta · ${e.titulo}`, cat: "Consultas", pacienteId: e.pacienteId || "", eventoId: e.id, pago: true, forma });
  if (pago && f) { f.pago = true; }
  if (!pago && f) St.removeById(St.S.fin, f.id);
  St.save();
}

// ---------- cobrança Pix ----------
export async function cobrar({ valor, desc = "Consulta de nutrição", pac = null, evento = null, onPaid } = {}, swap = false) {
  const c = C();
  if (!c.pix.chave) { toast("Cadastre sua chave Pix primeiro"); return setupConsultorio(null, swap, () => cobrar({ valor, desc, pac, evento, onPaid }, true)); }
  const { pixPayload, qrSVG } = await import("./pix.js");
  let v = Number(valor) || parseMoney(c.valor);
  const build = async () => { const code = pixPayload({ chave: c.pix.chave, tipo: c.pix.tipo, nome: c.pix.nome || St.S.perfil.nome, cidade: c.pix.cidade || "SALVADOR", valor: v, txid: evento ? evento.id.replace(/[^A-Za-z0-9]/g, "").slice(-20) : "", msg: "" }); return { code, svg: await qrSVG(code) }; };
  let r; try { r = await build(); } catch (e) { return toast(e.message, 4000); }
  const cloudOk = St.S.nuvem.ativo && St.S.integ.mercadopago === "ok";
  const body = () => `<div class="row" style="margin-top:10px">${field("v", "Valor (R$)", String(v).replace(".", ","), { attrs: 'inputmode="decimal"' })}</div>
    <div class="qr" style="margin-top:10px">${r.svg}</div>
    <p class="small muted" style="text-align:center">${esc(c.pix.nome || "")} · chave ${esc(c.pix.tipo)}</p>
    <pre class="code" style="font-size:12px">${esc(r.code)}</pre>
    <div class="hint small">Mostre o QR na tela (presencial) ou mande o copia e cola pelo WhatsApp (online). O dinheiro cai direto na sua conta, sem taxa. Confira no app do banco e toque em "Recebi".</div>
    ${cloudOk ? `<button class="btn sec block" id="mp">Gerar Pix com confirmação automática (Mercado Pago)</button>` : ""}`;
  const s = (swap ? swapSheet : sheet)({ title: "Cobrar no Pix", body: body(),
    foot: `<button class="btn sec" id="cp">Copiar</button>${pac?.whatsapp ? `<button class="btn sec" id="wa">WhatsApp</button>` : ""}<button class="btn ok" id="rec">Recebi</button>`,
    onMount: el => {
      const vi = $("[name=v]", el); vi.onchange = async () => { v = parseMoney(vi.value); try { r = await build(); s.update(body()); } catch (e) { toast(e.message); } };
      $("#cp", el).onclick = () => copy(r.code, "Pix copia e cola copiado");
      const wa = $("#wa", el); if (wa) wa.onclick = () => { copy(r.code, "Código copiado: cole numa 2ª mensagem no WhatsApp"); window.open(waLink(pac.whatsapp, `Oi, ${pac.nome.split(" ")[0]}! Segue o Pix da consulta (${fmtMoney(v)}). Vou mandar o código na próxima mensagem: é só copiar e colar no app do seu banco, na opção "Pix copia e cola"`), "_blank", "noopener"); };
      $("#rec", el).onclick = () => {
        if (evento) { evento.valor = v; setPago(evento, true); }
        else St.S.fin.push({ id: St.uid("f"), tipo: "entrada", data: St.today(), valor: v, desc, cat: "Consultas", pacienteId: pac?.id || "", pago: true, forma: "pix" });
        St.save(); window.confete && window.confete(); toast("Recebimento registrado"); if (onPaid) onPaid(); else closeSheet();
      };
      const mp = $("#mp", el); if (mp) mp.onclick = async () => {
        mp.disabled = true; mp.textContent = "Gerando…";
        try {
          const cl = await import("./cloud.js"); const j = await cl.cobrarPix({ valor: v, descricao: desc, ref: evento?.id || "", email: pac?.email, nome: pac?.nome });
          if (evento) { evento.mpId = j.id; St.save(); }
          r = { code: j.copiaecola, svg: `<img alt="QR Code Pix" src="data:image/png;base64,${esc(String(j.qr).replace(/[^A-Za-z0-9+/=]/g, ""))}" style="width:220px;height:220px">` }; s.update(body().replace(/<button class="btn sec block" id="mp">[^<]*<\/button>/, `<div class="hint">Esse Pix confirma sozinho: quando a paciente pagar, aparece como pago em Financeiro → Sincronizar.</div>`));
        } catch (e) { toast(e.message, 4000); mp.disabled = false; mp.textContent = "Tentar de novo"; }
      };
    } });
}

// ---------- calendário do celular (.ics) ----------
const icsD = s => s.replace(/[-:]/g, "") + "00";
const icsT = s => String(s || "").replace(/\\/g, "\\\\").replace(/[,;]/g, m => "\\" + m).replace(/\r\n|\r|\n/g, "\\n");
export function ics(evs) {
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//JG NUTRI//PT-BR", "CALSCALE:GREGORIAN", "BEGIN:VTIMEZONE", "TZID:America/Bahia", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:-0300", "TZOFFSETTO:-0300", "TZNAME:-03", "END:STANDARD", "END:VTIMEZONE"];
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  for (const e of evs) {
    const fim = e.fim || e.inicio;
    L.push("BEGIN:VEVENT", `UID:${e.id}@jadenutri`, `DTSTAMP:${stamp}`, `DTSTART;TZID=America/Bahia:${icsD(e.inicio)}`, `DTEND;TZID=America/Bahia:${icsD(fim > e.inicio ? fim : e.inicio)}`,
      `SUMMARY:${icsT(e.tipo === "consulta" ? "Consulta: " + e.titulo : e.titulo)}`, e.link ? `URL:${String(e.link).replace(/[\r\n]/g, "")}` : "", e.link || e.local ? `LOCATION:${icsT(e.link || e.local)}` : "", e.obs ? `DESCRIPTION:${icsT(e.obs)}` : "",
      "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", "DESCRIPTION:Lembrete", "END:VALARM", "END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return L.filter(Boolean).join("\r\n");
}

// ---------- retornos: quem passou do prazo e ainda não tem consulta marcada ----------
const ultimaConsulta = id => St.S.eventos.filter(e => e.pacienteId === id && e.tipo === "consulta" && e.status === "realizada").sort((a, b) => b.inicio.localeCompare(a.inicio))[0];
const temProxima = id => { const h = St.today(); return St.S.eventos.some(e => e.pacienteId === id && e.tipo === "consulta" && e.inicio >= h && !["cancelada", "realizada", "faltou"].includes(e.status)); };
export function retornosPendentes() {
  const hoje = St.today();
  return St.S.pacientes.map(p => {
    if (p.arquivada || temProxima(p.id)) return null;
    const u = ultimaConsulta(p.id); if (!u) return null;
    const d = Math.floor((Date.now() - new Date(u.inicio).getTime()) / 864e5);
    if (d <= (p.retornoDias || 30)) return null;
    if (p.retornoAdiado && p.retornoAdiado > hoje) return null; // convidou ou adiou: volta a aparecer depois
    return { p, dias: d };
  }).filter(Boolean).sort((a, b) => b.dias - a.dias);
}
export const msgRetorno = p => (C().msgRetorno || "").replaceAll("{nome}", (p.nome || "").split(" ")[0]);
export function adiarRetorno(p, dias = 7) { p.retornoAdiado = addDays(St.today(), dias); St.save(); }
