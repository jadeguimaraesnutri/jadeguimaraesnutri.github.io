import * as St from "../store.js";
import { esc, $, sheet, swapSheet, closeSheet, toast, ask, fmtDL, pd, iso, mesNome, field, formData } from "../ui.js";
import { sorted, postRow, openPost, editPost, PIL, pil, FMT, STATUS } from "../content.js";
import { ic } from "../icons.js";

let modo = "cal", ym = null, filtro = "todos";

export function render(root, params = []) {
  const hoje = St.today();
  if (params[0] === "atrasados") { modo = "lista"; filtro = "atrasados"; }
  if (!ym) ym = hoje.slice(0, 7);
  const [Y, M] = ym.split("-").map(Number);
  root.innerHTML = `<div class="top"><div class="wrap"><h1>Conteúdo</h1><p>Toque num dia para ver o roteiro, gravar e postar.</p></div></div>
  <div class="wrap">
    <div class="seg" role="tablist">${[["cal", "Calendário"], ["lista", "Lista"], ["ideias", "Ideias"]].map(([k, t]) => `<button data-m="${k}" class="${modo === k ? "on" : ""}">${t}</button>`).join("")}</div>
    <div id="body"></div>
    <div class="grid2" style="margin-top:16px">
      <button class="btn" id="novo">＋ Novo post</button>
      <a class="btn sec" href="#/ia">${ic("brilho")} Criar com IA</a>
      <a class="btn sec" href="#/editor">${ic("editar_video")} Editor de vídeo</a>
      <a class="btn sec" href="#/bancos">${ic("imagem")} Bancos de imagens</a>
      <button class="btn sec" id="grade">${ic("grade")} Minha grade</button>
      <button class="btn sec" id="resul">${ic("grafico")} Resultados</button>
    </div>
    <div class="card line" style="margin-top:16px"><h3>Ritmo da semana</h3>
      <p class="small">Seg, Ter, Qua, Qui e Sáb: post no feed · Sexta: só stories (bastidor, enquete, caixinha) · Domingo: gravar os vídeos da semana.</p>
      <p class="small"><b>Horários que mais funcionam:</b> Reels 19h (sábado 18h) · Carrossel 12h · Stories 8h, 12h e 19h30.</p>
      <p class="small">Na primeira hora depois de postar, responda os comentários: isso mostra ao Instagram que o post está gerando conversa.</p></div>
  </div>`;
  const body = $("#body", root);
  const refresh = () => render(root, []);
  if (modo === "cal") calendar(body, Y, M - 1, hoje, refresh);
  else if (modo === "lista") list(body, hoje, refresh);
  else ideas(body, refresh);
  root.onclick = e => {
    const m = e.target.closest("[data-m]"); if (m) { modo = m.dataset.m; filtro = "todos"; return refresh(); }
    const p = e.target.closest("[data-post]"); if (p) return openPost(p.dataset.post, refresh);
    if (e.target.closest("#grade")) return import("../artes.js").then(m => m.grade());
    if (e.target.closest("#resul")) return import("../resultados.js").then(m => m.painel());
    if (e.target.closest("#novo")) return editPost({ d: hoje, h: "19:00", f: "R", p: "rel", cen: "casa", cenas: [], slides: [] }, refresh, true);
  };
}

function calendar(el, y, m, hoje, refresh) {
  const first = new Date(y, m, 1), start = new Date(first); start.setDate(1 - first.getDay());
  const byDay = {}; for (const p of St.S.posts) (byDay[p.d] = byDay[p.d] || []).push(p);
  let cells = "";
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const k = iso(d); const ps = byDay[k] || [];
    if (i >= 35 && d.getMonth() !== m) break;
    const dow = d.getDay();
    const lbl = ps.length ? (ps.every(p => p.status === "postado") ? "feito" : FMT[ps[0].f] === "Carrossel" ? "Slides" : FMT[ps[0].f] === "Reels" ? "Reel" : "Post") : dow === 5 ? "stories" : dow === 0 ? "gravar" : "";
    cells += `<button class="c ${d.getMonth() !== m ? "out" : ""} ${k === hoje ? "today" : ""}" data-day="${k}" aria-label="${fmtDL(k)}${ps.length ? ", " + ps.length + " post" : ""}" style="border:0;text-align:left;cursor:pointer;color:inherit">
      <b>${d.getDate()}</b><span class="dots">${ps.map(p => `<i style="--pc:${pil(p.p)[1]};${p.status === "postado" ? "" : "opacity:.55"}"></i>`).join("")}</span><small style="font-size:10.5px;line-height:1.1;overflow:hidden">${lbl}</small></button>`;
  }
  el.innerHTML = `<div class="row" style="margin:14px 0 8px"><button class="btn sec sm" data-nav="-1" aria-label="Mês anterior">‹</button><h2 class="sp" style="text-align:center;margin:0">${mesNome(y, m)}</h2><button class="btn sec sm" data-nav="1" aria-label="Próximo mês">›</button></div>
    <div class="cal">${["D", "S", "T", "Q", "Q", "S", "S"].map(w => `<div class="wd">${w}</div>`).join("")}${cells}</div>
    <div class="chips" style="margin-top:10px">${Object.values(PIL).map(([n, c]) => `<span class="pill o" style="font-size:12px"><i style="width:9px;height:9px;border-radius:50%;background:${c};margin-right:5px;display:inline-block"></i>${n}</span>`).join("")}</div>
    ${y + "-" + String(m + 1).padStart(2, "0") !== hoje.slice(0, 7) ? `<p style="text-align:center"><button class="btn sec sm" data-hoje>Voltar para hoje</button></p>` : ""}`;
  el.onclick = e => {
    const n = e.target.closest("[data-nav]"); if (n) { const d = new Date(y, m + Number(n.dataset.nav), 1); ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; return refresh(); }
    if (e.target.closest("[data-hoje]")) { ym = hoje.slice(0, 7); return refresh(); }
    const c = e.target.closest("[data-day]"); if (!c) return;
    e.stopPropagation();
    const k = c.dataset.day, ps = byDay[k] || [];
    if (ps.length === 1) return openPost(ps[0].id, refresh);
    daySheet(k, ps, refresh);
  };
}
function daySheet(k, ps, refresh) {
  const dow = pd(k).getDay();
  sheet({ title: fmtDL(k), body: ps.length ? `<div class="list" style="margin-top:8px">${ps.map(postRow).join("")}</div>` :
    `<p style="margin-top:12px">${dow === 5 ? "Sexta é dia de <b>stories livres</b>: bastidor do consultório, enquete (\"você come quando está triste?\"), caixinha de perguntas ou o que você comeu hoje." : dow === 0 ? "Domingo é dia de <b>gravar</b> os Reels da semana de uma vez. Separe 1 hora, a roupa e luz de janela." : "Nenhum post planejado para este dia."}</p>`,
    foot: `<button class="btn" id="np">＋ Post neste dia</button>`,
    onMount: el => {
      el.onclick = e => { const p = e.target.closest("[data-post]"); if (p) openPost(p.dataset.post, refresh, true); };
      $("#np", el).onclick = () => editPost({ d: k, h: dow === 6 ? "18:00" : "19:00", f: "R", p: "rel", cen: "casa", cenas: [], slides: [] }, refresh, true, true);
    } });
}

function list(el, hoje, refresh) {
  const F = { todos: "Todos", proximos: "Próximos", atrasados: "Ficaram para trás", postados: "Postados", ...Object.fromEntries(Object.entries(PIL).map(([k, v]) => [k, v[0]])) };
  let ps = sorted();
  if (filtro === "proximos") ps = ps.filter(p => p.d >= hoje && p.status !== "postado");
  else if (filtro === "atrasados") ps = ps.filter(p => p.d < hoje && p.status !== "postado");
  else if (filtro === "postados") ps = ps.filter(p => p.status === "postado");
  else if (PIL[filtro]) ps = ps.filter(p => p.p === filtro);
  let busca = "";
  el.innerHTML = `<div style="margin-top:12px"><select id="flt">${Object.entries(F).map(([k, v]) => `<option value="${k}" ${k === filtro ? "selected" : ""}>${v}</option>`).join("")}</select>
    <input id="q" type="search" placeholder="Buscar por tema, ex.: TPM, ferro, feira" style="margin-top:8px"></div>
    <p class="small muted" id="cnt">${ps.length} post${ps.length === 1 ? "" : "s"}</p><div class="list" id="ls">${ps.map(postRow).join("")}</div>
    ${filtro === "atrasados" && ps.length ? `<button class="btn sec block" id="rep">Empurrar os atrasados para os próximos dias livres</button>` : ""}`;
  $("#flt", el).onchange = e => { filtro = e.target.value; refresh(); };
  $("#q", el).oninput = e => {
    busca = e.target.value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const f = ps.filter(p => !busca || JSON.stringify([p.t, p.g, p.leg, p.tags]).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(busca));
    $("#ls", el).innerHTML = f.map(postRow).join(""); $("#cnt", el).textContent = `${f.length} post${f.length === 1 ? "" : "s"}`;
  };
  const rep = $("#rep", el);
  if (rep) rep.onclick = async () => {
    if (!(await ask(`Mover ${ps.length} post(s) atrasado(s) para os próximos dias sem post (seg a sáb, menos sexta)?`))) return;
    const ocupados = new Set(St.S.posts.filter(p => p.d >= hoje).map(p => p.d));
    let d = pd(hoje);
    for (const p of ps) {
      while (true) { d.setDate(d.getDate() + 1); const k = iso(d), w = d.getDay(); if (w !== 0 && w !== 5 && !ocupados.has(k)) { p.d = k; ocupados.add(k); break; } }
    }
    St.save(); toast("Posts reorganizados"); filtro = "proximos"; refresh();
  };
}

function ideas(el, refresh) {
  const I = St.S.ideias;
  el.innerHTML = `<div class="card line" style="margin-top:12px"><p class="small">Teve uma ideia na rua, na consulta, no banho? Anote aqui antes que ela fuja. Depois transforme em post com um toque.</p>
    <div class="row"><input id="ni" placeholder="Ex.: o que comer na semana da TPM" style="flex:1"><button class="btn sm" id="add">Anotar</button></div></div>
    <div class="list">${I.map(i => `<div class="it" style="grid-template-columns:1fr auto auto"><span class="t" data-ed="${i.id}" style="cursor:pointer"><b>${esc(i.txt)} ${ic("lapis")}</b><small>${new Date(i.criado).toLocaleDateString("pt-BR")}</small></span>
      <button class="btn sec sm" data-vira="${i.id}">Virar post</button><button class="btn sec sm" data-del="${i.id}" aria-label="Apagar ideia">${ic("fechar")}</button></div>`).join("") || `<p class="muted">Nenhuma ideia anotada ainda.</p>`}</div>`;
  const add = () => { const v = $("#ni", el).value.trim(); if (!v) return; I.unshift({ id: St.uid("i"), txt: v, criado: St.nowISO() }); St.save(); refresh(); };
  $("#add", el).onclick = add; $("#ni", el).onkeydown = e => { if (e.key === "Enter") add(); };
  el.onclick = async e => {
    const d = e.target.closest("[data-del]"); if (d) { e.stopPropagation(); St.removeById(I, d.dataset.del); St.save(); return refresh(); }
    const ed = e.target.closest("[data-ed]"); if (ed) { e.stopPropagation(); const i = St.byId(I, ed.dataset.ed);
      return sheet({ title: "Editar ideia", body: `<textarea id="it" rows="4" style="margin-top:8px">${esc(i.txt)}</textarea>`, foot: `<button class="btn block" id="ok">Salvar</button>`,
        onMount: el => { $("#ok", el).onclick = () => { const v = $("#it", el).value.trim(); if (!v) return toast("A ideia está vazia"); i.txt = v; St.save(); closeSheet(); refresh(); }; } }); }
    const v = e.target.closest("[data-vira]"); if (v) { e.stopPropagation(); const i = St.byId(I, v.dataset.vira); editPost({ t: i.txt, g: "", d: St.today(), h: "19:00", f: "R", p: "rel", cen: "casa", cenas: [], slides: [] }, () => { St.removeById(I, i.id); St.save(); refresh(); }, true); }
  };
}
