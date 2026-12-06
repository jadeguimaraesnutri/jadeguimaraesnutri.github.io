import * as St from "../store.js";
import { esc, nl2br, $, $$, sheet, swapSheet, closeSheet, toast, ask, copy, field, select, formData, fmtD, fmtDL, idade, onlyDigits, waLink, printHTML, parseMoney } from "../ui.js";
import { newConsulta, openEvent, cobrar } from "../clinic.js";
import * as T from "../taco.js";
import { ic } from "../icons.js";

let aba = "resumo";
const ABAS = [["resumo", "Resumo"], ["anamnese", "Anamnese"], ["medidas", "Medidas"], ["exames", "Exames"], ["plano", "Plano alimentar"], ["recordatorio", "Recordatório"], ["evolucao", "Evolução"], ["docs", "Documentos"]];

export async function render(root, params = []) {
  const p = St.byId(St.S.pacientes, params[0]);
  if (!p) { root.innerHTML = `<div class="wrap"><p>Paciente não encontrada.</p><a class="btn" href="#/pacientes">Voltar</a></div>`; return; }
  for (const k of ["medidas", "exames", "planos", "evolucao", "recordatorios", "docs"]) if (!Array.isArray(p[k])) p[k] = [];
  if (!p.anamnese) p.anamnese = {};
  const refresh = () => render(root, params);
  root.innerHTML = `<div class="top"><div class="wrap"><a href="#/pacientes" style="color:var(--cocoa)">‹ Pacientes</a>
    <div class="row" style="margin-top:8px"><div class="mono">${esc(p.nome.split(" ").map(x => x[0]).slice(0, 2).join("").toUpperCase())}</div><div class="sp"><h1 style="margin:0">${esc(p.nome)}</h1><p>${p.nasc ? idade(p.nasc) + " anos" : "idade não informada"}${p.objetivo ? " · " + esc(p.objetivo) : ""}</p></div></div></div></div>
  <div class="wrap">
    <div class="seg wrapseg">${ABAS.map(([k, t]) => `<button data-aba="${k}" class="${aba === k ? "on" : ""}">${t}</button>`).join("")}</div>
    <div id="ab" style="margin-top:10px"></div></div>`;
  root.onclick = e => { const a = e.target.closest("[data-aba]"); if (a) { aba = a.dataset.aba; refresh(); } };
  const el = $("#ab", root);
  if (["plano", "recordatorio"].includes(aba)) await T.load();
  ({ resumo, anamnese, medidas, exames, plano, recordatorio, evolucao, docs })[aba](el, p, refresh);
}

// ---------- resumo ----------
function resumo(el, p, refresh) {
  const cons = St.S.eventos.filter(e => e.pacienteId === p.id && e.tipo === "consulta").sort((a, b) => b.inicio.localeCompare(a.inicio));
  const m = p.medidas.slice().sort((a, b) => b.data.localeCompare(a.data))[0];
  const pend = cons.filter(c => c.status === "realizada" && !c.pago && c.valor);
  el.innerHTML = `<div class="grid2">
      <button class="btn" id="nc">＋ Marcar consulta</button>
      ${p.whatsapp ? `<a class="btn sec" href="${waLink(p.whatsapp, "")}" target="_blank" rel="noopener">${ic("mensagem")} WhatsApp</a>` : `<button class="btn sec" id="ed2">＋ WhatsApp</button>`}
      <button class="btn sec" id="pix">${ic("pix")} Cobrar Pix</button><button class="btn sec" id="ed">${ic("lapis")} Dados</button></div>
    ${pend.length ? `<div class="warnbox" style="margin-top:12px">${pend.length} consulta${pend.length > 1 ? "s" : ""} realizada${pend.length > 1 ? "s" : ""} ainda sem pagamento registrado.</div>` : ""}
    <div class="card"><dl class="kv"><dt>WhatsApp</dt><dd>${esc(p.whatsapp || "—")}</dd><dt>E-mail</dt><dd>${esc(p.email || "—")}</dd><dt>Nascimento</dt><dd>${p.nasc ? esc(fmtD(p.nasc)) + " · " + idade(p.nasc) + " anos" : "—"}</dd><dt>Objetivo</dt><dd>${esc(p.objetivo || "—")}</dd>
      ${m ? `<dt>Último peso</dt><dd>${esc(m.peso)} kg em ${esc(fmtD(m.data))}${imc(m) ? ` · IMC ${imc(m).toFixed(1).replace(".", ",")}` : ""}</dd>` : ""}
      ${p.anamnese.alergias ? `<dt>Alergias</dt><dd style="color:var(--red);font-weight:700">${esc(p.anamnese.alergias)}</dd>` : ""}</dl></div>
    <h3>Consultas</h3><div class="list">${cons.map(c => `<button class="it" data-ev="${c.id}"><span class="d"><b>${c.inicio.slice(8, 10)}</b>${c.inicio.slice(5, 7)}/${c.inicio.slice(2, 4)}</span><span class="t"><b>${c.retorno ? "Retorno" : "Consulta"} · ${c.modalidade === "online" ? "online" : "presencial"}</b><small>${c.inicio.slice(11, 16)} · ${({ marcada: "marcada", confirmada: "confirmada", realizada: "realizada", faltou: "faltou", cancelada: "cancelada" })[c.status] || c.status}${c.pago ? " · pago" : ""}</small></span><span>›</span></button>`).join("") || `<p class="muted">Nenhuma consulta ainda.</p>`}</div>
    <div class="row wrapr" style="margin-top:16px"><button class="btn sec sm" id="arq">${p.arquivada ? "Reativar paciente" : "Arquivar paciente"}</button><button class="btn sec sm" id="exp">Exportar dados dela</button><button class="btn sec sm" id="del" style="color:var(--red)">Excluir paciente</button></div>`;
  $("#nc", el).onclick = () => newConsulta({ pacienteId: p.id, onDone: refresh });
  $("#pix", el).onclick = () => { const c = pend[0]; cobrar({ valor: c ? c.valor : null, pac: p, evento: c || null, onPaid: () => { closeSheet(); refresh(); } }); };
  $("#ed", el).onclick = () => editDados(p, refresh); const e2 = $("#ed2", el); if (e2) e2.onclick = () => editDados(p, refresh);
  el.onclick = e => { const b = e.target.closest("[data-ev]"); if (b) openEvent(b.dataset.ev, refresh); };
  $("#arq", el).onclick = () => { p.arquivada = !p.arquivada; St.save(); refresh(); };
  $("#exp", el).onclick = () => { const data = { paciente: p, consultas: cons }; import("../ui.js").then(u => u.download(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), `paciente-${p.nome.split(" ")[0].toLowerCase()}.json`)); };
  $("#del", el).onclick = async () => {
    if (!(await ask(`Excluir ${p.nome} e todo o histórico dela?`, { ok: "Excluir para sempre", danger: true, detail: "Isso não pode ser desfeito (a não ser por uma cópia de segurança antiga). Se só quer tirar da lista, use Arquivar." }))) return;
    St.removeById(St.S.pacientes, p.id); St.S.eventos = St.S.eventos.filter(e => e.pacienteId !== p.id); St.save(); location.hash = "#/pacientes";
  };
}
function editDados(p, refresh) {
  sheet({ title: "Dados da paciente", body: `${field("nome", "Nome", p.nome)}${field("whats", "WhatsApp", p.whatsapp, { type: "tel" })}${field("email", "E-mail", p.email, { type: "email" })}
    <div class="grid2">${field("nasc", "Nascimento", p.nasc, { type: "date" })}${select("sexo", "Sexo biológico", p.sexo || "F", [["F", "Feminino"], ["M", "Masculino"]])}</div>
    ${field("obj", "Objetivo", p.objetivo, { type: "textarea", attrs: 'rows="2"' })}${select("ret", "Lembrar de retorno após", p.retornoDias || 30, [[21, "3 semanas"], [30, "1 mês"], [45, "45 dias"], [60, "2 meses"], [90, "3 meses"]])}`,
    foot: `<button class="btn block" id="ok">Salvar</button>`,
    onMount: el => { $("#ok", el).onclick = () => { const f = formData(el); if (!f.nome) return toast("Nome é obrigatório"); Object.assign(p, { nome: f.nome, whatsapp: onlyDigits(f.whats), email: f.email, nasc: f.nasc, sexo: f.sexo, objetivo: f.obj, retornoDias: Number(f.ret) }); St.S.eventos.forEach(e => { if (e.pacienteId === p.id && e.tipo === "consulta") e.titulo = p.nome; }); St.save(); closeSheet(); refresh(); }; } });
}

// ---------- anamnese ----------
const ANA = [
  ["queixa", "Queixa principal / motivo da consulta"], ["saude", "Doenças, diagnósticos e cirurgias"], ["medic", "Medicamentos e suplementos"],
  ["ciclo", "Ciclo menstrual (regularidade, duração, cólica, TPM, anticoncepcional)"], ["gest", "Gestação, amamentação, tentante, menopausa"],
  ["intestino", "Intestino (frequência, consistência, gases)"], ["sono", "Sono"], ["agua", "Água por dia"], ["atividade", "Atividade física"],
  ["rotina", "Rotina alimentar (horários, onde come, quem cozinha)"], ["alergias", "Alergias e intolerâncias"], ["prefer", "Preferências e aversões"],
  ["padrao", "Padrão alimentar (onívora, vegetariana, vegana…)"], ["relacao", "Relação com a comida (fome emocional, culpa, compulsão, dietas anteriores)"],
  ["habitos", "Álcool, cigarro, cafeína"], ["familia", "Histórico familiar"], ["obs", "Outras observações"]];
function anamnese(el, p) {
  el.innerHTML = `<p class="small muted">Preencha durante a consulta. Salva sozinho enquanto você digita.</p>${ANA.map(([k, l]) => field(k, l, p.anamnese[k] || "", { type: "textarea", attrs: 'rows="2"' })).join("")}
    <p class="small muted" id="sv">Tudo salvo.</p>`;
  el.oninput = e => { if (!e.target.name) return; p.anamnese[e.target.name] = e.target.value; p.anamnese._atualizado = St.nowISO(); St.save(); $("#sv", el).textContent = "Salvo"; };
}

// ---------- medidas + gasto energético ----------
// altura em cm; se vier em metros (ex.: 1,65) converte
const cm = a => { const x = Number(a) || 0; return x > 0 && x < 3 ? x * 100 : x; };
const imc = m => m.peso && m.altura ? Number(m.peso) / Math.pow(cm(m.altura) / 100, 2) : 0;
const imcClass = v => v < 18.5 ? "baixo peso" : v < 25 ? "eutrofia" : v < 30 ? "sobrepeso" : v < 35 ? "obesidade I" : v < 40 ? "obesidade II" : "obesidade III";
function chart(pts, label, cor) {
  if (pts.length < 2) return "";
  const W = 320, H = 120, P = 24, xs = pts.map((_, i) => P + i * (W - 2 * P) / (pts.length - 1));
  const vs = pts.map(x => x.v), mn = Math.min(...vs), mx = Math.max(...vs), rg = mx - mn || 1;
  const ys = vs.map(v => H - P - (v - mn) / rg * (H - 2 * P));
  return `<figure style="margin:8px 0"><figcaption class="small"><b>${label}</b></figcaption><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="${label}">
    <polyline fill="none" stroke="${cor}" stroke-width="3" stroke-linejoin="round" points="${xs.map((x, i) => x + "," + ys[i]).join(" ")}"/>
    ${xs.map((x, i) => `<circle cx="${x}" cy="${ys[i]}" r="4" fill="${cor}"/><text x="${x}" y="${ys[i] - 8}" font-size="11" text-anchor="middle" fill="currentColor">${String(vs[i]).replace(".", ",")}</text><text x="${x}" y="${H - 4}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".6">${pts[i].d.slice(8, 10)}/${pts[i].d.slice(5, 7)}</text>`).join("")}</svg></figure>`;
}
function medidas(el, p, refresh) {
  const M = p.medidas.slice().sort((a, b) => a.data.localeCompare(b.data)); const u = M[M.length - 1];
  const ida = p.nasc ? idade(p.nasc) : "";
  el.innerHTML = `<button class="btn block" id="nm">＋ Nova medição</button>
    ${chart(M.filter(m => m.peso).map(m => ({ d: m.data, v: Number(m.peso) })), "Peso (kg)", "var(--leaf)")}
    ${chart(M.filter(m => m.cintura).map(m => ({ d: m.data, v: Number(m.cintura) })), "Cintura (cm)", "#c2456b")}
    <div class="scroll"><table class="t"><thead><tr><th>Data</th><th>Peso</th><th>IMC</th><th>Cintura</th><th>Quadril</th><th>RCQ</th><th>% gord.</th><th></th></tr></thead><tbody>
    ${M.slice().reverse().map(m => `<tr><td>${esc(fmtD(m.data))}</td><td>${esc(m.peso || "")}</td><td>${imc(m) ? imc(m).toFixed(1).replace(".", ",") : ""}</td><td>${esc(m.cintura || "")}</td><td>${esc(m.quadril || "")}</td><td>${m.cintura && m.quadril ? (m.cintura / m.quadril).toFixed(2).replace(".", ",") : ""}</td><td>${esc(m.gordura || "")}</td><td style="white-space:nowrap"><button class="btn sec sm" data-em="${m.id}" aria-label="Editar medição">${ic("lapis")}</button> <button class="btn sec sm" data-dm="${m.id}" aria-label="Apagar medição">${ic("fechar")}</button></td></tr>`).join("") || `<tr><td colspan="8" class="muted">Nenhuma medição.</td></tr>`}</tbody></table></div>
    ${u && imc(u) ? `<p class="small">IMC atual ${imc(u).toFixed(1).replace(".", ",")} (${imcClass(imc(u))}, classificação OMS para adultos).</p>` : ""}
    <div class="card"><h3>Gasto energético (Mifflin-St Jeor)</h3>
      <div class="grid2">${field("gp", "Peso (kg)", u?.peso || "", { attrs: 'inputmode="decimal"' })}${field("ga", "Altura (cm)", u?.altura || "", { attrs: 'inputmode="decimal"' })}</div>
      <div class="grid2">${field("gi", "Idade", ida, { attrs: 'inputmode="numeric"' })}${select("gf", "Atividade", "1.375", [["1.2", "Sedentária (1,2)"], ["1.375", "Leve (1,375)"], ["1.55", "Moderada (1,55)"], ["1.725", "Intensa (1,725)"], ["1.9", "Muito intensa (1,9)"]])}</div>
      <div id="ge" class="hint"></div></div>`;
  const calc = () => {
    const f = formData(el), w = parseMoney(f.gp), h = cm(parseMoney(f.ga)), a = Number(f.gi);
    if (!(w && h && a)) { $("#ge", el).textContent = "Preencha peso, altura e idade."; return; }
    const tmb = 10 * w + 6.25 * h - 5 * a + (p.sexo === "M" ? 5 : -161), get = tmb * Number(f.gf);
    $("#ge", el).innerHTML = `<b>Taxa metabólica basal:</b> ${T.r0(tmb)} kcal/dia<br><b>Gasto energético total:</b> ${T.r0(get)} kcal/dia<br><small>Estimativa populacional para apoiar sua conduta, não substitui o seu julgamento clínico.</small>`;
  };
  el.oninput = e => { if (["gp", "ga", "gi", "gf"].includes(e.target.name)) calc(); }; el.onchange = el.oninput; calc();
  el.onclick = async e => { e.stopPropagation();
    const d = e.target.closest("[data-dm]"); if (d) { if (await ask("Apagar esta medição?", { danger: true, ok: "Apagar" })) { St.removeById(p.medidas, d.dataset.dm); St.save(); refresh(); } return; }
    const ed = e.target.closest("[data-em]"); if (ed) medForm(St.byId(p.medidas, ed.dataset.em)); };
  const v = x => x === "" || x == null ? "" : String(x).replace(".", ",");
  const medForm = m => sheet({ title: m ? "Editar medição" : "Nova medição", body: `${field("data", "Data", m?.data || St.today(), { type: "date" })}
      <div class="grid2">${field("peso", "Peso (kg)", v(m?.peso), { attrs: 'inputmode="decimal"' })}${field("altura", "Altura (cm)", v(m ? m.altura : u?.altura), { attrs: 'inputmode="decimal"' })}</div>
      <div class="grid2">${field("cintura", "Cintura (cm)", v(m?.cintura), { attrs: 'inputmode="decimal"' })}${field("quadril", "Quadril (cm)", v(m?.quadril), { attrs: 'inputmode="decimal"' })}</div>
      <div class="grid2">${field("braco", "Braço (cm)", v(m?.braco), { attrs: 'inputmode="decimal"' })}${field("gordura", "% gordura", v(m?.gordura), { attrs: 'inputmode="decimal"' })}</div>${field("obs", "Observação", m?.obs || "")}`,
    foot: `<button class="btn block" id="ok">Salvar</button>`,
    onMount: s => { $("#ok", s).onclick = () => { const f = formData(s); const n = x => x ? parseMoney(x) : "";
      const dados = { data: f.data, peso: n(f.peso), altura: f.altura ? cm(n(f.altura)) : "", cintura: n(f.cintura), quadril: n(f.quadril), braco: n(f.braco), gordura: n(f.gordura), obs: f.obs };
      if (m) Object.assign(m, dados); else p.medidas.push({ id: St.uid("m"), ...dados }); St.save(); closeSheet(); refresh(); }; } });
  $("#nm", el).onclick = () => medForm(null);
}

// ---------- exames ----------
function exames(el, p, refresh) {
  const E = p.exames.slice().sort((a, b) => b.data.localeCompare(a.data));
  el.innerHTML = `<button class="btn block" id="ne">＋ Registrar exame</button>
    <div class="scroll"><table class="t"><thead><tr><th>Data</th><th>Exame</th><th>Resultado</th><th>Referência</th><th></th></tr></thead><tbody>
    ${E.map(x => `<tr><td>${esc(fmtD(x.data))}</td><td>${esc(x.nome)}</td><td><b>${esc(x.valor)}</b> ${esc(x.unid || "")}</td><td class="small">${esc(x.ref || "")}</td><td style="white-space:nowrap"><button class="btn sec sm" data-ex="${x.id}" aria-label="Editar exame">${ic("lapis")}</button> <button class="btn sec sm" data-dx="${x.id}" aria-label="Apagar">${ic("fechar")}</button></td></tr>`).join("") || `<tr><td colspan="5" class="muted">Nenhum exame.</td></tr>`}</tbody></table></div>
    <p class="small muted">Dica: use a mesma escrita do nome (ex.: "Ferritina") para comparar ao longo do tempo.</p>`;
  el.onclick = async e => {
    const d = e.target.closest("[data-dx]"); if (d) { e.stopPropagation(); if (await ask("Apagar este exame?", { danger: true, ok: "Apagar" })) { St.removeById(p.exames, d.dataset.dx); St.save(); refresh(); } return; }
    const ed = e.target.closest("[data-ex]"); if (!ed) return; e.stopPropagation(); const x = St.byId(p.exames, ed.dataset.ex);
    sheet({ title: "Editar exame", body: `${field("data", "Data da coleta", x.data, { type: "date" })}${field("nome", "Exame", x.nome)}<div class="grid2">${field("valor", "Resultado", x.valor)}${field("unid", "Unidade", x.unid || "")}</div>${field("ref", "Valor de referência", x.ref || "")}`,
      foot: `<button class="btn block" id="ok">Salvar</button>`, onMount: s => { $("#ok", s).onclick = () => { Object.assign(x, formData(s)); St.save(); closeSheet(); refresh(); }; } }); };
  const comuns = ["Hemoglobina", "Ferritina", "Ferro sérico", "Vitamina B12", "Vitamina D (25-OH)", "Ácido fólico", "Glicemia de jejum", "Hemoglobina glicada", "Insulina", "Colesterol total", "HDL", "LDL", "Triglicerídeos", "TSH", "T4 livre", "Zinco", "Magnésio"];
  $("#ne", el).onclick = () => sheet({ title: "Registrar exame", body: `${field("data", "Data da coleta", St.today(), { type: "date" })}
    <label>Exame</label><input name="nome" list="exl" placeholder="ex.: Ferritina"><datalist id="exl">${comuns.map(c => `<option value="${c}">`).join("")}</datalist>
    <div class="grid2">${field("valor", "Resultado", "", { attrs: 'inputmode="decimal"' })}${field("unid", "Unidade", "", { ph: "ng/mL" })}</div>${field("ref", "Valor de referência do laudo", "")}`,
    foot: `<button class="btn sec" id="mais">Salvar e outro</button><button class="btn" id="ok">Salvar</button>`,
    onMount: s => { const sv = () => { const f = formData(s); if (!f.nome || !f.valor) { toast("Preencha exame e resultado"); return false; } p.exames.push({ id: St.uid("x"), ...f }); St.save(); return true; };
      $("#ok", s).onclick = () => { if (sv()) { closeSheet(); refresh(); } };
      $("#mais", s).onclick = () => { if (sv()) { toast("Salvo"); $$("[name=nome],[name=valor],[name=unid],[name=ref]", s).forEach(i => i.value = ""); $("[name=nome]", s).focus(); refresh(); } }; } });
}

// ---------- plano alimentar e recordatório ----------
const REF = [["Café da manhã", "07:00"], ["Lanche da manhã", "10:00"], ["Almoço", "12:30"], ["Lanche da tarde", "16:00"], ["Jantar", "19:30"], ["Ceia", "22:00"]];
function plano(el, p, refresh) { planList(el, p, refresh, "planos", "Plano alimentar"); }
function recordatorio(el, p, refresh) { planList(el, p, refresh, "recordatorios", "Recordatório 24h"); }
function planList(el, p, refresh, key, nome) {
  const L = p[key].slice().sort((a, b) => b.data.localeCompare(a.data));
  el.innerHTML = `<button class="btn block" id="np">＋ Novo ${nome.toLowerCase()}</button>
    ${key === "planos" && L.length ? `<button class="btn sec block" id="dup" style="margin-top:8px">Copiar o último plano como base</button>` : ""}
    <div class="list">${L.map(x => { const tt = T.totals(x.refeicoes.flatMap(r => r.itens)); return `<button class="it" data-pl="${x.id}" style="grid-template-columns:1fr auto"><span class="t"><b>${esc(x.titulo || nome)}</b><small>${esc(fmtD(x.data))} · ${T.r0(tt.kcal)} kcal · ${x.refeicoes.length} refeições</small></span><span>›</span></button>`; }).join("") || `<p class="muted">Nada ainda.</p>`}</div>
    <p class="small muted">Os cálculos usam a ${esc(T.load && "Tabela TACO")} (valores por 100 g). Alimentos fora da tabela podem ser escritos à mão, sem cálculo.</p>`;
  const novo = base => { const x = base ? JSON.parse(JSON.stringify(base)) : { refeicoes: (key === "planos" ? REF : REF.slice(0, 5)).map(([n, h]) => ({ nome: n, hora: h, itens: [], subs: "" })), orient: "" }; x.id = St.uid("pl"); x.data = St.today(); x.titulo = base ? (base.titulo || nome) + " (cópia)" : nome; p[key].push(x); St.save(); editPlan(p, x, key, refresh); };
  $("#np", el).onclick = () => novo(null);
  const d = $("#dup", el); if (d) d.onclick = () => novo(L[0]);
  el.onclick = e => { const b = e.target.closest("[data-pl]"); if (b) { e.stopPropagation(); editPlan(p, St.byId(p[key], b.dataset.pl), key, refresh); } };
}
function editPlan(p, x, key, refresh) {
  const isP = key === "planos";
  const body = () => { const all = x.refeicoes.flatMap(r => r.itens), tt = T.totals(all);
    return `${field("titulo", "Título", x.titulo)}${field("data", "Data", x.data, { type: "date" })}
    <div class="card" style="position:sticky;top:0;z-index:2"><b>Total do dia:</b> ${T.r0(tt.kcal)} kcal · P ${T.r1(tt.prot)} g · C ${T.r1(tt.carb)} g · G ${T.r1(tt.lip)} g · Fibra ${T.r1(tt.fibra)} g<br><small>Ferro ${T.r1(tt.ferro)} mg · Cálcio ${T.r0(tt.calcio)} mg · Vit. C ${T.r0(tt.vitC)} mg</small></div>
    ${x.refeicoes.map((r, ri) => { const t = T.totals(r.itens); return `<div class="card line"><div class="row"><input data-rn="${ri}" value="${esc(r.nome)}" style="flex:1;font-weight:700"><input data-rh="${ri}" type="time" value="${esc(r.hora)}" style="width:110px"></div>
      ${r.itens.map((it, ii) => `<div class="row" style="margin-top:6px"><span class="sp small">${esc(it.nome)}${it.medida ? ` <i class="muted">(${esc(it.medida)})</i>` : ""}</span>${it.tacoId ? `<input data-g="${ri}.${ii}" value="${esc(it.g)}" inputmode="decimal" style="width:70px" aria-label="gramas"> g` : ""}<button class="btn sec sm" data-di="${ri}.${ii}" aria-label="Tirar">${ic("fechar")}</button></div>`).join("")}
      <p class="small muted" style="margin:6px 0">${r.itens.some(i => i.tacoId) ? `${T.r0(t.kcal)} kcal · P ${T.r1(t.prot)} · C ${T.r1(t.carb)} · G ${T.r1(t.lip)}` : ""}</p>
      <div class="row wrapr"><button class="btn sec sm" data-add="${ri}">＋ Alimento</button>${isP ? `<button class="btn sec sm" data-sub="${ri}">Substituições</button>` : ""}<button class="btn sec sm" data-dr="${ri}" style="color:var(--red)">Tirar refeição</button></div>
      ${isP && r.subs ? `<p class="small"><b>Pode trocar por:</b> ${nl2br(r.subs)}</p>` : ""}</div>`; }).join("")}
    <button class="btn sec block" data-nr>＋ Refeição</button>
    ${field("orient", isP ? "Orientações gerais" : "Observações", x.orient || "", { type: "textarea", attrs: 'rows="4"' })}`; };
  const foot = `<button class="btn sec" data-print>${ic("imprimir")} PDF</button>${isP && p.whatsapp ? `<button class="btn sec" data-wa>WhatsApp</button>` : ""}<button class="btn" data-ok>Pronto</button>`;
  const s = sheet({ title: isP ? "Plano alimentar" : "Recordatório 24h", body: body(), foot, onClose: () => { St.save(); refresh(); },
    onMount: el => {
      el.oninput = e => { const t = e.target, d = t.dataset;
        if (t.name === "titulo") x.titulo = t.value; else if (t.name === "data") x.data = t.value; else if (t.name === "orient") x.orient = t.value;
        else if (d.rn) x.refeicoes[d.rn].nome = t.value; else if (d.rh) x.refeicoes[d.rh].hora = t.value; St.save(); };
      el.onchange = e => { const d = e.target.dataset; if (d.g) { const [a, b] = d.g.split(".").map(Number); x.refeicoes[a].itens[b].g = parseMoney(e.target.value); St.save(); s.update(body()); } };
      el.onclick = async e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
        if (d.add) addFood(x.refeicoes[d.add], () => s.update(body()));
        else if (d.di) { const [a, c] = d.di.split(".").map(Number); x.refeicoes[a].itens.splice(c, 1); St.save(); s.update(body()); }
        else if (d.dr !== undefined && d.dr !== "") { if (await ask(`Tirar "${x.refeicoes[d.dr].nome}"?`)) { x.refeicoes.splice(Number(d.dr), 1); St.save(); s.update(body()); } }
        else if (d.sub) { const r = x.refeicoes[d.sub]; sheet({ title: "Substituições · " + r.nome, body: `<p class="small muted" style="margin-top:8px">Uma opção por linha. Ex.: 1 pão francês = 2 fatias de pão integral = 4 col. de sopa de cuscuz.</p><textarea id="sb" rows="8">${esc(r.subs || "")}</textarea>`, foot: `<button class="btn block" id="ok">Salvar</button>`, onMount: z => { $("#ok", z).onclick = () => { r.subs = $("#sb", z).value; St.save(); closeSheet(); s.update(body()); }; } }); }
        else if ("nr" in d) { x.refeicoes.push({ nome: "Nova refeição", hora: "15:00", itens: [], subs: "" }); St.save(); s.update(body()); }
        else if ("print" in d) printPlan(p, x, isP);
        else if ("wa" in d) window.open(waLink(p.whatsapp, planText(p, x)), "_blank", "noopener");
        else if ("ok" in d) closeSheet();
        else if ("del" in d) { /* reservado */ }
      };
    } });
}
function addFood(r, after) {
  let res = [];
  sheet({ title: "Adicionar a " + r.nome, body: `<input id="q" type="search" placeholder="Buscar na TACO: ex.: feijão, banana, tofu" autofocus style="margin-top:8px">
    <div id="rs" class="list"></div>
    <details style="margin-top:12px"><summary><b>Escrever à mão (sem cálculo)</b></summary>${field("livre", "Alimento", "", { ph: "ex.: Tofu grelhado" })}${field("med", "Quantidade caseira", "", { ph: "ex.: 2 fatias médias" })}<button class="btn sec block" id="addl">Adicionar</button></details>`,
    onMount: el => {
      const q = $("#q", el), rs = $("#rs", el);
      q.oninput = () => { res = T.search(q.value); rs.innerHTML = res.map((a, i) => `<button class="it" data-i="${i}" style="grid-template-columns:1fr auto"><span class="t"><b>${esc(a.nome)}</b><small>${T.r0(a.kcal || 0)} kcal · P ${T.r1(a.prot || 0)} · C ${T.r1(a.carb || 0)} · G ${T.r1(a.lip || 0)} (100 g)</small></span><span>＋</span></button>`).join("") || (q.value.length > 1 ? `<p class="muted">Nada na TACO com esse nome. Tente outra palavra ou escreva à mão abaixo.</p>` : ""); };
      rs.onclick = e => { const b = e.target.closest("[data-i]"); if (!b) return; const a = res[b.dataset.i];
        swapSheet({ title: a.nome, body: `${field("g", "Quantidade (gramas)", "100", { attrs: 'inputmode="decimal" autofocus' })}${field("med", "Medida caseira (aparece para a paciente)", "", { ph: "ex.: 1 concha média" })}`, foot: `<button class="btn block" id="ok">Adicionar</button>`,
          onMount: z => { $("#ok", z).onclick = () => { const f = formData(z); r.itens.push({ tacoId: a.id, nome: a.nome, g: parseMoney(f.g) || 100, medida: f.med }); St.save(); closeSheet(); after(); }; } }); };
      $("#addl", el).onclick = () => { const f = formData(el); if (!f.livre) return toast("Escreva o alimento"); r.itens.push({ nome: f.livre, medida: f.med }); St.save(); closeSheet(); after(); };
    } });
}
function planText(p, x) {
  return `*${x.titulo}* — ${p.nome.split(" ")[0]}\n\n${x.refeicoes.map(r => `*${r.nome}* (${r.hora})\n${r.itens.map(i => `• ${i.nome}${i.medida ? " — " + i.medida : i.g ? " — " + i.g + " g" : ""}`).join("\n")}${r.subs ? `\n_Pode trocar por:_ ${r.subs.replace(/\n/g, "; ")}` : ""}`).join("\n\n")}${x.orient ? `\n\n*Orientações*\n${x.orient}` : ""}\n\n${St.S.perfil.nome} · ${St.S.perfil.crn}`;
}
function cab() { const P = St.S.perfil; return `<div style="display:flex;justify-content:space-between;border-bottom:1px solid #b8955a;padding-bottom:8px;margin-bottom:14px"><div><b style="font-size:16pt">${esc(P.nome)}</b><br>Nutricionista · ${esc(P.crn)}<br>${esc(P.especialidade || "")}</div><div style="text-align:right;font-size:10pt">${esc(P.endereco || "")}<br>${esc(P.cidade || "")}<br>@${esc(P.instagram || "")} · ${esc(P.whatsapp || "")}</div></div>`; }
function printPlan(p, x, isP) {
  const tt = T.totals(x.refeicoes.flatMap(r => r.itens));
  printHTML(`${cab()}<h1 style="font-size:18pt">${esc(x.titulo)}</h1><p>Paciente: <b>${esc(p.nome)}</b> · ${esc(fmtDL(x.data))}</p>
    ${x.refeicoes.map(r => `<div style="break-inside:avoid;margin:10px 0;padding:8px 10px;border:1px solid #ddd;border-radius:8px"><b>${esc(r.nome)}</b> · ${esc(r.hora)}<ul style="margin:6px 0">${r.itens.map(i => `<li>${esc(i.nome)}${i.medida ? " — " + esc(i.medida) : ""}${i.g && !isP ? " (" + i.g + " g)" : i.g && !i.medida ? " — " + i.g + " g" : ""}</li>`).join("")}</ul>${r.subs ? `<p style="font-size:10pt"><b>Substituições:</b> ${nl2br(r.subs)}</p>` : ""}</div>`).join("")}
    ${x.orient ? `<h2 style="font-size:13pt">${isP ? "Orientações" : "Observações"}</h2><p>${nl2br(x.orient)}</p>` : ""}
    ${!isP ? `<p style="font-size:10pt">Estimativa: ${T.r0(tt.kcal)} kcal · proteína ${T.r1(tt.prot)} g · carboidrato ${T.r1(tt.carb)} g · gordura ${T.r1(tt.lip)} g (TACO).</p>` : ""}
    <p style="margin-top:30px;text-align:center">_______________________________<br>${esc(St.S.perfil.nome)} · ${esc(St.S.perfil.crn)}</p>`);
}

// ---------- evolução ----------
function evolucao(el, p, refresh) {
  const E = p.evolucao.slice().sort((a, b) => b.data.localeCompare(a.data));
  el.innerHTML = `${field("txt", "Anotação de hoje", "", { type: "textarea", attrs: 'rows="4" placeholder="Como ela chegou, o que mudou, conduta, próximos passos…"' })}<button class="btn block" id="sv">Salvar anotação</button>
    <div class="list">${E.map(x => `<div class="card line"><div class="row"><b class="sp">${esc(fmtDL(x.data))}</b><button class="btn sec sm" data-ee="${x.id}" aria-label="Editar">${ic("lapis")}</button> <button class="btn sec sm" data-de="${x.id}" aria-label="Apagar">${ic("fechar")}</button></div><p>${nl2br(x.txt)}</p></div>`).join("") || `<p class="muted">Sem anotações.</p>`}</div>`;
  $("#sv", el).onclick = () => { const t = $("[name=txt]", el).value.trim(); if (!t) return; p.evolucao.push({ id: St.uid("ev"), data: St.today(), txt: t }); St.save(); toast("Anotado"); refresh(); };
  el.onclick = async e => { const d = e.target.closest("[data-de]"); if (d) { e.stopPropagation(); if (await ask("Apagar esta anotação?", { danger: true, ok: "Apagar" })) { St.removeById(p.evolucao, d.dataset.de); St.save(); refresh(); } return; }
    const ed = e.target.closest("[data-ee]"); if (!ed) return; e.stopPropagation(); const x = St.byId(p.evolucao, ed.dataset.ee);
    sheet({ title: "Editar anotação", body: `${field("data", "Data", x.data, { type: "date" })}${field("txt", "Anotação", x.txt, { type: "textarea", attrs: 'rows="8"' })}`,
      foot: `<button class="btn block" id="ok">Salvar</button>`, onMount: s => { $("#ok", s).onclick = () => { const f = formData(s); if (!f.txt) return toast("A anotação está vazia"); x.data = f.data || x.data; x.txt = f.txt; St.save(); closeSheet(); refresh(); }; } }); };
}

// ---------- documentos ----------
function docs(el, p) {
  const P = St.S.perfil, hoje = fmtDL(St.today());
  const D = {
    atestado: ["Declaração de comparecimento", () => `<p>Declaro, para os devidos fins, que <b>${esc(p.nome)}</b> esteve em consulta de nutrição nesta data, ${esc(hoje)}, no período das ____:____ às ____:____.</p>`],
    recibo: ["Recibo", () => `<p>Recebi de <b>${esc(p.nome)}</b> a quantia de R$ ____________ (______________________________________) referente a consulta de nutrição realizada em ${esc(hoje)}.</p>`],
    exames: ["Solicitação de exames", () => `<p>Solicito para <b>${esc(p.nome)}</b> os seguintes exames laboratoriais:</p><ul>${["Hemograma completo", "Ferritina", "Ferro sérico", "Vitamina B12", "Vitamina D (25-OH)", "Ácido fólico", "Glicemia de jejum", "Hemoglobina glicada", "Perfil lipídico", "TSH e T4 livre"].map(x => `<li>${x}</li>`).join("")}</ul><p style="font-size:10pt">(Edite a lista antes de imprimir, se quiser.)</p>`],
    orient: ["Orientações", () => `<p>Orientações para <b>${esc(p.nome)}</b>:</p><p style="min-height:300px">&nbsp;</p>`]
  };
  el.innerHTML = `<p class="small muted">Gera o documento com seu nome e CRN. No celular, escolha "Salvar como PDF" na tela de impressão para mandar pelo WhatsApp.</p>
    <div class="list">${Object.entries(D).map(([k, [t]]) => `<button class="it" data-doc="${k}" style="grid-template-columns:1fr auto"><span class="t"><b>${t}</b></span><span>›</span></button>`).join("")}</div>`;
  el.onclick = e => { const b = e.target.closest("[data-doc]"); if (!b) return; e.stopPropagation(); const [t, f] = D[b.dataset.doc];
    sheet({ title: t, body: `<p class="small muted" style="margin-top:8px">Você pode editar o texto abaixo antes de gerar.</p><div id="dc" contenteditable="true" class="card line" style="min-height:200px">${f()}</div>`,
      foot: `<button class="btn block" id="pr">${ic("imprimir")} Gerar PDF</button>`, onMount: z => { $("#pr", z).onclick = () => printHTML(`${cab()}<h1 style="font-size:18pt;text-align:center">${esc(t)}</h1>${$("#dc", z).innerHTML}<p style="margin-top:20px">${esc(P.cidade || "Salvador - BA")}, ${esc(hoje)}.</p><p style="margin-top:50px;text-align:center">_______________________________<br>${esc(P.nome)}<br>Nutricionista · ${esc(P.crn)}</p>`); } }); };
}
