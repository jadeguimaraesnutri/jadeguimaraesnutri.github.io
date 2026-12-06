import * as St from "../store.js";
import { esc, $, sheet, closeSheet, toast, ask, field, select, formData, fmtMoney, parseMoney, fmtD, mesNome, download, printHTML } from "../ui.js";
import { cobrar, setPago } from "../clinic.js";
import { ic } from "../icons.js";

let ym = null;
const CAT_E = ["Consultas", "Pacotes", "Parcerias", "Cursos/palestras", "Outros"];
const CAT_S = ["Aluguel/sala", "Internet e celular", "Ferramentas e apps", "Cursos e estudos", "Anúncios", "Material", "Transporte", "Impostos e taxas", "Outros"];

export function render(root) {
  const hoje = St.today(); if (!ym) ym = hoje.slice(0, 7);
  const [Y, M] = ym.split("-").map(Number);
  const F = St.S.fin.filter(f => (f.data || "").startsWith(ym)).sort((a, b) => b.data.localeCompare(a.data));
  const ent = F.filter(f => f.tipo === "entrada" && f.pago).reduce((a, f) => a + Number(f.valor || 0), 0);
  const sai = F.filter(f => f.tipo === "saida").reduce((a, f) => a + Number(f.valor || 0), 0);
  const aRec = St.S.eventos.filter(e => e.tipo === "consulta" && e.status === "realizada" && !e.pago && Number(e.valor) > 0);
  const refresh = () => render(root);
  // últimos 6 meses
  const meses = [...Array(6)].map((_, i) => { const d = new Date(Y, M - 1 - (5 - i), 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; });
  const serie = meses.map(m => { const f = St.S.fin.filter(x => (x.data || "").startsWith(m)); return { m, e: f.filter(x => x.tipo === "entrada" && x.pago).reduce((a, x) => a + Number(x.valor || 0), 0), s: f.filter(x => x.tipo === "saida").reduce((a, x) => a + Number(x.valor || 0), 0) }; });
  const mx = Math.max(1, ...serie.flatMap(x => [x.e, x.s]));
  root.innerHTML = `<div class="top"><div class="wrap"><h1>Financeiro</h1><p>Quanto entrou, quanto saiu e quem falta pagar.</p></div></div>
  <div class="wrap">
    <div class="row" style="margin-bottom:8px"><button class="btn sec sm" data-mv="-1" aria-label="Mês anterior">‹</button><h2 class="sp" style="text-align:center;margin:0">${mesNome(Y, M - 1)}</h2><button class="btn sec sm" data-mv="1" aria-label="Próximo mês">›</button></div>
    <div class="fin3"><div class="card" style="margin:0"><small class="muted">Entrou</small><h3 style="color:var(--leaf)">${fmtMoney(ent)}</h3></div><div class="card" style="margin:0"><small class="muted">Saiu</small><h3 style="color:var(--red)">${fmtMoney(sai)}</h3></div><div class="card" style="margin:0"><small class="muted">Sobrou</small><h3>${fmtMoney(ent - sai)}</h3></div></div>
    <figure style="margin:14px 0"><svg viewBox="0 0 330 130" style="width:100%;height:auto" role="img" aria-label="Entradas e saídas dos últimos 6 meses">${serie.map((x, i) => { const X = 10 + i * 54, he = x.e / mx * 90, hs = x.s / mx * 90; return `<rect x="${X}" y="${100 - he}" width="20" height="${he}" rx="3" fill="var(--leaf)"/><rect x="${X + 22}" y="${100 - hs}" width="20" height="${hs}" rx="3" fill="var(--red)" opacity=".7"/><text x="${X + 21}" y="118" font-size="11" text-anchor="middle" fill="currentColor">${["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(x.m.slice(5)) - 1]}</text>`; }).join("")}</svg>
      <figcaption class="small muted">Verde: entradas · vermelho: saídas</figcaption></figure>
    ${aRec.length ? `<div class="warnbox"><b>A receber: ${fmtMoney(aRec.reduce((a, e) => a + Number(e.valor), 0))}</b>${aRec.map(e => `<div class="row" style="margin-top:6px"><span class="sp small">${esc(e.titulo)} · ${esc(fmtD(e.inicio.slice(0, 10)))} · ${fmtMoney(e.valor)}</span><button class="btn sec sm" data-cob="${e.id}">Cobrar</button><button class="btn ok sm" data-pg="${e.id}">Pago</button></div>`).join("")}</div>` : ""}
    <div class="grid2" style="margin-top:12px"><button class="btn ok" id="ne">＋ Entrada</button><button class="btn sec" id="ns">－ Saída</button><button class="btn sec" id="pix">${ic("pix")} Cobrar Pix</button><button class="btn sec" id="csv">${ic("baixar")} Planilha do mês</button></div>
    ${St.S.nuvem.ativo && St.S.integ.mercadopago === "ok" ? `<button class="btn sec block" id="sync" style="margin-top:8px">${ic("atualizar")} Sincronizar pagamentos do Mercado Pago</button>` : ""}
    <h2>Lançamentos</h2>
    <div class="list">${F.map(f => `<button class="it" data-f="${f.id}" style="grid-template-columns:54px 1fr auto"><span class="d"><b style="font-size:18px">${f.data.slice(8, 10)}</b></span><span class="t"><b>${esc(f.desc || f.cat)}</b><small>${esc(f.cat || "")}${f.forma ? " · " + esc(f.forma) : ""}</small></span><b style="color:${f.tipo === "entrada" ? "var(--leaf)" : "var(--red)"}">${f.tipo === "entrada" ? "+" : "−"}${fmtMoney(f.valor)}</b></button>`).join("") || `<p class="muted">Nada lançado neste mês.</p>`}</div>
    <div class="hint small" style="margin-top:14px"><b>Dica:</b> separe uma conta só para o consultório (pode ser uma conta digital gratuita). Fica muito mais fácil ver se o consultório está dando lucro e declarar o imposto de renda.</div>
  </div>`;
  root.onclick = async e => {
    const mv = e.target.closest("[data-mv]"); if (mv) { const d = new Date(Y, M - 1 + Number(mv.dataset.mv), 1); ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; return refresh(); }
    const f = e.target.closest("[data-f]"); if (f) return lanc(St.byId(St.S.fin, f.dataset.f), refresh);
    const pg = e.target.closest("[data-pg]"); if (pg) { setPago(St.byId(St.S.eventos, pg.dataset.pg), true); toast("Marcado como pago"); return refresh(); }
    const cb = e.target.closest("[data-cob]"); if (cb) { const ev = St.byId(St.S.eventos, cb.dataset.cob); return cobrar({ valor: ev.valor, pac: St.byId(St.S.pacientes, ev.pacienteId), evento: ev, desc: "Consulta", onPaid: () => { closeSheet(); refresh(); } }); }
    if (e.target.closest("#ne")) return lanc({ tipo: "entrada", data: hoje, pago: true }, refresh, true);
    if (e.target.closest("#ns")) return lanc({ tipo: "saida", data: hoje, pago: true }, refresh, true);
    if (e.target.closest("#pix")) return cobrar({ desc: "Pix avulso", onPaid: () => { closeSheet(); refresh(); } });
    if (e.target.closest("#csv")) return csv(F);
    if (e.target.closest("#sync")) return sync(refresh);
  };
}
function lanc(f, refresh, isNew = false) {
  const cats = f.tipo === "entrada" ? CAT_E : CAT_S;
  sheet({ title: isNew ? (f.tipo === "entrada" ? "Nova entrada" : "Nova saída") : "Lançamento", body: `
    ${field("valor", "Valor (R$)", f.valor ? String(f.valor).replace(".", ",") : "", { attrs: 'inputmode="decimal" autofocus' })}${field("desc", "Descrição", f.desc || "", { ph: f.tipo === "entrada" ? "ex.: Consulta Maria" : "ex.: Aluguel da sala" })}
    <div class="grid2">${field("data", "Data", f.data, { type: "date" })}${select("cat", "Categoria", f.cat || cats[0], cats)}</div>
    ${select("forma", "Forma", f.forma || "pix", [["pix", "Pix"], ["dinheiro", "Dinheiro"], ["cartao", "Cartão"], ["transferencia", "Transferência"], ["boleto", "Boleto"]])}`,
    foot: `${isNew ? "" : `<button class="btn sec" id="rc">Recibo</button><button class="btn sec" id="del" style="color:var(--red)">Excluir</button>`}<button class="btn" id="ok">Salvar</button>`,
    onMount: el => {
      $("#ok", el).onclick = () => { const v = formData(el); const val = parseMoney(v.valor); if (!(val > 0)) return toast("Digite o valor"); Object.assign(f, { valor: val, desc: v.desc, data: v.data, cat: v.cat, forma: v.forma }); if (isNew) { f.id = St.uid("f"); St.S.fin.push(f); } St.save(); closeSheet(); refresh(); };
      const d = $("#del", el); if (d) d.onclick = async () => { if (await ask("Excluir este lançamento?", { danger: true, ok: "Excluir" })) { if (f.eventoId) { const ev = St.byId(St.S.eventos, f.eventoId); if (ev) ev.pago = false; } St.removeById(St.S.fin, f.id); St.save(); closeSheet(); refresh(); } };
      const rc = $("#rc", el); if (rc) rc.onclick = () => recibo(f);
    } });
}
function recibo(f) {
  const P = St.S.perfil, pac = f.pacienteId ? St.byId(St.S.pacientes, f.pacienteId) : null;
  const ext = n => { try { return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); } catch (e) { return n; } };
  printHTML(`<div style="border-bottom:1px solid #b8955a;padding-bottom:8px;margin-bottom:24px"><b style="font-size:16pt">${esc(P.nome)}</b><br>Nutricionista · ${esc(P.crn)}<br>${esc(P.endereco)} · ${esc(P.cidade)}</div>
    <h1 style="text-align:center;font-size:20pt">RECIBO</h1><p style="text-align:right;font-size:16pt"><b>${ext(Number(f.valor))}</b></p>
    <p style="font-size:13pt;line-height:1.8">Recebi de <b>${esc(pac ? pac.nome : "______________________________")}</b> a importância de <b>${ext(Number(f.valor))}</b>, referente a ${esc(f.desc || "serviços de nutrição")}, paga via ${esc(f.forma || "pix")} em ${esc(fmtD(f.data))}.</p>
    <p style="margin-top:20px">${esc(P.cidade)}, ${esc(new Date(f.data + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }))}.</p>
    <p style="margin-top:60px;text-align:center">_______________________________<br>${esc(P.nome)}<br>${esc(P.crn)}</p>`);
}
// data do pagamento no dia de Salvador (o Mercado Pago manda em horário universal)
function diaLocal(s) { const d = new Date(s || ""); if (isNaN(d)) return St.today(); const b = new Date(d.getTime() - 3 * 3600e3); return b.toISOString().slice(0, 10); }
function csv(F) {
  const q = s => { let t = String(s ?? ""); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
  const L = [["Data", "Tipo", "Descrição", "Categoria", "Forma", "Valor"].join(";"), ...F.map(f => [f.data, f.tipo, q(f.desc), q(f.cat), f.forma || "", String(f.valor).replace(".", ",")].join(";"))];
  download(new Blob(["﻿" + L.join("\r\n")], { type: "text/csv;charset=utf-8" }), `financeiro-${ym}.csv`); toast("Planilha baixada (abre no Excel ou Google Planilhas)");
}
async function sync(refresh) {
  try {
    const cl = await import("../cloud.js"); const ps = await cl.pagamentos(); let n = 0;
    for (const p of ps.filter(x => x.status === "approved")) {
      if (St.S.fin.some(f => f.mpId === p.id)) continue;
      const ev = p.ref ? St.byId(St.S.eventos, p.ref) : null;
      if (ev && !(ev.mpId === p.id && Number(p.valor) >= Number(ev.valor || 0))) { toast("Um pagamento não bate com a consulta: confira no Mercado Pago", 4000); continue; }
      if (ev) { ev.pago = true; const ja = St.S.fin.find(f => f.eventoId === ev.id); if (ja) { ja.mpId = p.id; continue; } }
      St.S.fin.push({ id: St.uid("f"), tipo: "entrada", data: diaLocal(p.pago_em || p.criado), valor: Number(p.valor), desc: p.descricao || "Pix Mercado Pago", cat: "Consultas", pacienteId: ev?.pacienteId || "", eventoId: ev?.id || "", pago: true, forma: "pix", mpId: p.id });
      n++;
    }
    St.save(); toast(n ? `${n} pagamento(s) novo(s) registrado(s)` : "Nenhum pagamento novo"); refresh();
  } catch (e) { toast(e.message, 4000); }
}
