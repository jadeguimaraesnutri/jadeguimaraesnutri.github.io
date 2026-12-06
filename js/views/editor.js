// Editor de vídeo: rascunhos, linha do tempo, textos, legendas, música, modelos, exportação e modo automático.
import * as St from "../store.js";
import { esc, $, $$, sheet, swapSheet, closeSheet, toast, ask, copy, field, select, formData, download, shareFile } from "../ui.js";
import { blobGet, blobSet } from "../db.js";
import * as E from "../editor-core.js";
import { ic } from "../icons.js";

const ED = () => St.S.editor;
const urls = new Map(), thumbs = new Map();
function url(blob, id) { if (!urls.has(id)) urls.set(id, URL.createObjectURL(blob)); return urls.get(id); }
async function urlOf(id) { if (urls.has(id)) return urls.get(id); const b = await blobGet(id); return b ? url(b, id) : ""; }
function cleanup() { stopLoop && stopLoop(); for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear(); }
let stopLoop = null, lastHash = "";
window.addEventListener("hashchange", () => { if (!location.hash.startsWith("#/editor/p/") || location.hash !== lastHash) { if (stopLoop) stopLoop(); } if (!location.hash.startsWith("#/editor")) cleanup(); });

const fmtT = s => { s = Math.max(0, s || 0); return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}${s < 60 ? "," + Math.floor((s % 1) * 10) : ""}`; };
const fmtMB = b => (b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " MB";
const isImg = t => String(t || "").startsWith("image/");

const BUILTIN = [
  { id: "m-fala", nome: "Fala + legendas", desc: "Você falando para a câmera, com gancho no topo e legenda embaixo.", builtin: true, filtro: "claro", volVoz: 1, legendas: true, textos: [{ txt: "{gancho}", ini: 0, fim: 3, pos: "top", tam: 64 }] },
  { id: "m-receita", nome: "Receita rápida (cortes de 2s)", desc: "Cortes curtos de 2 segundos, música mais alta, ótimo para mãos na cozinha.", builtin: true, filtro: "quente", volVoz: 0.6, musicaVol: 0.5, corte: 2, textos: [{ txt: "{gancho}", ini: 0, fim: 3, pos: "top", tam: 72 }] },
  { id: "m-dica3", nome: "Dica com 3 tópicos", desc: "Gancho e 3 tópicos aparecendo na tela, um de cada vez.", builtin: true, filtro: "nenhum", volVoz: 1, legendas: true,
    textos: [{ txt: "{gancho}", ini: 0, fim: 3, pos: "top", tam: 64 }, { txt: "1. Primeira dica", ini: 3, fim: 8, pos: "mid", tam: 64 }, { txt: "2. Segunda dica", ini: 8, fim: 13, pos: "mid", tam: 64 }, { txt: "3. Terceira dica", ini: 13, fim: 18, pos: "mid", tam: 64 }] }
];
const modelos = () => [...BUILTIN, ...(ED().modelos || [])];

export async function render(root, params = []) {
  lastHash = location.hash; if (stopLoop) stopLoop();
  const S = ED(); S.projetos = S.projetos || []; S.modelos = S.modelos || []; S.videos = S.videos || [];
  if (params[0] === "novo") return novoDoPost(root, params[1]);
  if (params[0] === "p") { const p = St.byId(S.projetos, params[1]); if (p) return editorView(root, p); location.hash = "#/editor"; return; }
  home(root);
}

// ---------- tela inicial ----------
function home(root) {
  const S = ED(), n = S.exportsManuais || 0, lib = n >= 5;
  const proj = [...S.projetos].sort((a, b) => (b.atualizado || "").localeCompare(a.atualizado || ""));
  const vids = [...S.videos].sort((a, b) => (b.criado || "").localeCompare(a.criado || ""));
  const tot = vids.reduce((a, v) => a + (v.tam || 0), 0);
  root.innerHTML = `<div class="top"><div class="wrap"><a href="#/conteudo" style="color:var(--cocoa)">‹ Conteúdo</a><h1 style="margin-top:6px">Editor de vídeo</h1><p>Corte, junte, escreva na tela, legende e exporte em alta qualidade.</p></div></div>
  <div class="wrap">
    <button class="btn block" id="novo">＋ Novo vídeo</button>
    <div class="card">${lib ? `<div class="row"><div class="sp"><h3 style="margin:0">Edição automática</h3><p class="small muted" style="margin:4px 0 0">O app corta os silêncios, coloca o texto do roteiro e as legendas no seu estilo. Você revisa antes de exportar.</p></div></div>
        <label class="ck"><input type="checkbox" id="auto" ${S.auto ? "checked" : ""}> Ligar modo automático</label>${S.auto ? `<button class="btn ok block" id="autogo">${ic("brilho")} Fazer edição automática</button>` : ""}` :
      `<h3 style="margin:0">Edição automática ${ic("cadeado")}</h3><p class="small" style="margin:6px 0">Libera depois de ${5} edições feitas por você, para o app aprender o seu estilo.</p><div class="bar"><i style="width:${n / 5 * 100}%"></i></div><p class="small muted" style="margin:6px 0 0">${n} de 5 edições</p>`}</div>
    <h2>Rascunhos</h2>
    <div class="list">${proj.map(p => `<div class="it" style="grid-template-columns:1fr auto"><a href="#/editor/p/${encodeURIComponent(p.id)}" class="t" style="color:inherit;text-decoration:none"><b>${esc(p.nome)}</b><small>${p.clips.length} trecho${p.clips.length === 1 ? "" : "s"} · ${fmtT(E.totalDur(p))} · ${new Date(p.atualizado || p.criado).toLocaleDateString("pt-BR")}${p.exportado ? " · exportado" : ""}</small></a><button class="btn sec sm" data-delp="${p.id}" aria-label="Apagar rascunho">${ic("fechar")}</button></div>`).join("") || `<p class="muted">Nenhum rascunho. Tudo que você editar fica guardado aqui sozinho.</p>`}</div>
    <h2>Vídeos e imagens guardados</h2>
    <p class="small muted">${vids.length} arquivo${vids.length === 1 ? "" : "s"} · ${fmtMB(tot)} no celular${tot > 300 * 1048576 ? ` · <b style="color:var(--red)">ocupando bastante espaço: apague o que já postou</b>` : ""}</p>
    <div class="list">${vids.map(v => `<button class="it" data-vid="${v.id}" style="grid-template-columns:1fr auto"><span class="t"><b>${isImg(v.tipo) ? ic("imagem") : v.final ? ic("ok") : ic("camera")} ${esc(v.nome)}</b><small>${new Date(v.criado).toLocaleDateString("pt-BR")} · ${fmtMB(v.tam || 0)}</small></span><span>›</span></button>`).join("") || `<p class="muted">Grave pelo botão ${ic("camera")} de um post, ou adicione da galeria.</p>`}</div>
    <h2>Modelos</h2>
    <div class="list">${modelos().map(m => `<div class="it" style="grid-template-columns:1fr auto"><span class="t"><b>${esc(m.nome)}</b><small>${esc(m.desc || "Seu modelo")}</small></span>${m.builtin ? "" : `<button class="btn sec sm" data-delm="${m.id}" aria-label="Apagar modelo">${ic("fechar")}</button>`}</div>`).join("")}</div>
  </div>`;
  $("#novo", root).onclick = () => novoSheet();
  const a = $("#auto", root); if (a) a.onchange = () => { S.auto = a.checked; St.save(); home(root); };
  const ag = $("#autogo", root); if (ag) ag.onclick = () => escolherVideo("Qual gravação editar?", v => autoEdit(v.id, v.postId));
  root.onclick = async e => {
    const dp = e.target.closest("[data-delp]"); if (dp) { if (await ask("Apagar este rascunho?", { danger: true, ok: "Apagar", detail: "Os vídeos originais continuam guardados." })) { St.removeById(S.projetos, dp.dataset.delp); St.save(); home(root); } return; }
    const dm = e.target.closest("[data-delm]"); if (dm) { St.removeById(S.modelos, dm.dataset.delm); St.save(); home(root); return; }
    const v = e.target.closest("[data-vid]"); if (v) verArquivo(St.byId(S.videos, v.dataset.vid), () => home(root));
  };
}

async function verArquivo(v, after) {
  const b = await blobGet(v.id); if (!b) { toast("Esse arquivo não está mais no celular"); St.removeById(ED().videos, v.id); St.save(); return after(); }
  const u = url(b, v.id);
  sheet({ title: v.nome, body: `<div class="prev" style="margin-top:8px">${isImg(v.tipo) ? `<img src="${u}" alt="">` : `<video src="${u}" controls playsinline></video>`}</div>`,
    foot: `<button class="btn sec" id="del" style="color:var(--red)">Excluir</button><button class="btn sec" id="sv">Salvar no celular</button><button class="btn" id="ed">Editar</button>`,
    onMount: el => {
      $("#sv", el).onclick = () => salvarCelular(b, v.nome);
      $("#ed", el).onclick = async () => { const p = await novoProjeto({ nome: v.nome.replace(/^Gravação · /, ""), postId: v.postId, arquivos: [v] }); if (p) location.hash = "#/editor/p/" + p.id; };
      $("#del", el).onclick = async () => {
        const usado = St.S.posts.find(x => x.videoId === v.id);
        if (!(await ask("Excluir este arquivo do celular?", { danger: true, ok: "Excluir", detail: usado ? `Ele está ligado ao post "${usado.t}".` : "" }))) return;
        await St.deleteBlob(v.id); St.removeById(ED().videos, v.id); if (usado) delete usado.videoId; St.save(); closeSheet(); after();
      };
    } });
}
async function salvarCelular(b, nome) {
  const n = (nome || "video").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").slice(0, 40) + (isImg(b.type) ? ".jpg" : b.type.includes("mp4") ? ".mp4" : ".webm");
  if (/iphone|ipad/i.test(navigator.userAgent)) { await shareFile(b, n, ""); toast("Escolha \"Salvar vídeo\" na lista"); }
  else { download(b, n); toast("Vídeo salvo em Downloads (aparece na galeria)", 3500); }
}

// ---------- novo projeto ----------
function novoSheet() {
  sheet({ title: "Novo vídeo", body: `<div class="list" style="margin-top:8px">
    <button class="it" data-o="gal" style="grid-template-columns:40px 1fr"><span style="font-size:26px">${ic("celular")}</span><span class="t"><b>Da galeria do celular</b><small>Vídeos e fotos que você já tem</small></span></button>
    <button class="it" data-o="guard" style="grid-template-columns:40px 1fr"><span style="font-size:26px">${ic("camera")}</span><span class="t"><b>Das gravações do app</b><small>Gravados pelo teleprompter ou vindos dos bancos de imagens</small></span></button></div>
    ${select("modelo", "Começar com um modelo (opcional)", "", [["", "Sem modelo"], ...modelos().map(m => [m.id, m.nome])])}
    <input type="file" id="fi" accept="video/*,image/*" multiple hidden>`,
    onMount: el => {
      const fi = $("#fi", el);
      fi.onchange = async () => { const fs = [...fi.files]; if (!fs.length) return; const m = $("[name=modelo]", el).value; const p = await novoProjeto({ nome: "Vídeo " + new Date().toLocaleDateString("pt-BR"), files: fs, modelo: m }); if (p) location.hash = "#/editor/p/" + p.id; };
      el.onclick = e => { const o = e.target.closest("[data-o]"); if (!o) return;
        if (o.dataset.o === "gal") fi.click();
        else { const m = $("[name=modelo]", el).value; escolherVideo("Escolha os arquivos", async v => { const p = await novoProjeto({ nome: v.nome.replace(/^Gravação · /, ""), postId: v.postId, arquivos: [v], modelo: m }); if (p) location.hash = "#/editor/p/" + p.id; }, true); } };
    } });
}
function escolherVideo(titulo, cb, swap = false, fechar = false) {
  const vs = [...ED().videos].sort((a, b) => (b.criado || "").localeCompare(a.criado || ""));
  (swap ? swapSheet : sheet)({ title: titulo, body: vs.length ? `<div class="list" style="margin-top:8px">${vs.map(v => `<button class="it" data-v="${v.id}" style="grid-template-columns:1fr auto"><span class="t"><b>${isImg(v.tipo) ? ic("imagem") : ic("camera")} ${esc(v.nome)}</b><small>${new Date(v.criado).toLocaleDateString("pt-BR")}</small></span><span>›</span></button>`).join("")}</div>` : `<p style="margin-top:10px">Nenhum vídeo guardado ainda. Grave pelo botão ${ic("camera")} de um post ou adicione da galeria.</p>`,
    onMount: el => { el.onclick = e => { const b = e.target.closest("[data-v]"); if (!b) return; if (fechar) closeSheet(); else toast("Preparando…"); cb(St.byId(ED().videos, b.dataset.v)); }; } });
}

async function guardarArquivo(f, nome) {
  const id = St.uid("v");
  try { await blobSet(id, f); } catch (e) { St.avisarErro(e); throw e; }
  const meta = { id, nome: nome || f.name || "Arquivo", criado: St.nowISO(), postId: null, tipo: f.type, tam: f.size };
  ED().videos.push(meta); St.save(); return meta;
}
async function clipDe(meta, blob) {
  blob = blob || await blobGet(meta.id); if (!blob) return null;
  if (isImg(blob.type || meta.tipo)) return { id: St.uid("c"), blobId: meta.id, tipo: "image", ini: 0, fim: 3, src: 3, muted: true };
  let d = await E.mediaDur(url(blob, meta.id));
  if (!d) { try { d = (await E.probe(meta.id, blob)).dur; } catch (e) { d = 0; } }
  if (!d) { toast("Não consegui ler esse vídeo"); return null; }
  return { id: St.uid("c"), blobId: meta.id, tipo: "video", ini: 0, fim: +d.toFixed(2), src: +d.toFixed(2), muted: false };
}
async function novoProjeto({ nome, postId = null, files = [], arquivos = [], modelo = "" }) {
  toast("Preparando…");
  const p = { id: St.uid("pj"), nome, postId, criado: St.nowISO(), atualizado: St.nowISO(), clips: [], textos: [], legendas: [], musica: null, volVoz: 1, filtro: "nenhum", posLegenda: "bottom" };
  for (const f of files) arquivos.push(await guardarArquivo(f));
  for (const a of arquivos) { const c = await clipDe(a); if (c) p.clips.push(c); }
  if (!p.clips.length) { toast("Nenhum arquivo pôde ser usado"); return null; }
  const est = ED().estilo; if (est && est.filtro) p.filtro = est.filtro;
  if (modelo) aplicarModelo(p, modelos().find(m => m.id === modelo));
  ED().projetos.push(p); St.save(); return p;
}
async function novoDoPost(root, postId) {
  const post = St.byId(St.S.posts, postId);
  if (post && post.videoId && St.byId(ED().videos, post.videoId)) {
    root.innerHTML = `<div class="boot"><p>Abrindo o vídeo do post…</p></div>`;
    const ex = ED().projetos.find(p => p.postId === postId && p.clips.some(c => c.blobId === post.videoId));
    if (ex) { location.replace("#/editor/p/" + ex.id); return; }
    const p = await novoProjeto({ nome: post.t, postId, arquivos: [St.byId(ED().videos, post.videoId)] });
    if (p) { if (post.cenas && post.cenas.some(c => c.tela)) textosRoteiro(p, true); St.save(); location.replace("#/editor/p/" + p.id); }
    else location.replace("#/editor");
    return;
  }
  root.innerHTML = `<div class="top"><div class="wrap"><a href="#/editor" style="color:var(--cocoa)">‹ Editor</a><h1 style="margin-top:6px">${esc(post ? post.t : "Novo vídeo")}</h1></div></div>
    <div class="wrap"><div class="card"><p>Este post ainda não tem vídeo gravado. Escolha os vídeos ou fotos da galeria para montar.</p><button class="btn block" id="gal">${ic("celular")} Escolher da galeria</button><input type="file" id="fi" accept="video/*,image/*" multiple hidden></div>
    <p class="small muted">Dica: grave pelo botão "${ic("camera")} Gravar com teleprompter" dentro do post, que o vídeo já chega aqui sozinho.</p></div>`;
  const fi = $("#fi", root); $("#gal", root).onclick = () => fi.click();
  fi.onchange = async () => { const fs = [...fi.files]; if (!fs.length) return; const p = await novoProjeto({ nome: post ? post.t : "Vídeo", postId: post ? postId : null, files: fs }); if (p) { if (post) textosRoteiro(p, true); location.replace("#/editor/p/" + p.id); } };
}

// ---------- modelos e estilo ----------
function aplicarModelo(p, m) {
  if (!m) return;
  const post = p.postId ? St.byId(St.S.posts, p.postId) : null;
  p.filtro = m.filtro || p.filtro; p.volVoz = m.volVoz ?? p.volVoz;
  if (p.musica && m.musicaVol != null) p.musica.vol = m.musicaVol;
  p.musicaVolModelo = m.musicaVol;
  p.textos = (m.textos || []).map(t => ({ ...t, id: St.uid("t"), txt: t.txt.replace("{gancho}", post?.g || "Escreva o gancho aqui") }));
  if (m.corte) {
    const out = [];
    for (const c of p.clips) { if (c.tipo !== "video") { out.push(c); continue; } for (let t = c.ini; t < c.fim - 0.3; t += m.corte) out.push({ ...c, id: St.uid("c"), ini: +t.toFixed(2), fim: +Math.min(c.fim, t + m.corte).toFixed(2) }); }
    p.clips = out;
  }
  p.modeloLegendas = !!m.legendas;
}
function salvarModelo(p) {
  const T = E.totalDur(p) || 1;
  sheet({ title: "Salvar como modelo", body: `<p class="small muted" style="margin-top:8px">Guarda o jeito deste vídeo (posição e tempo dos textos, filtro, volumes), sem os vídeos. Depois é só aplicar num vídeo novo.</p>${field("nome", "Nome do modelo", p.nome + " (modelo)")}`,
    foot: `<button class="btn block" id="ok">Salvar modelo</button>`,
    onMount: el => { $("#ok", el).onclick = () => {
      const nome = formData(el).nome || "Meu modelo";
      const lens = p.clips.map(E.clipDur); const corte = lens.length > 3 && Math.max(...lens) <= 3 ? +(lens.reduce((a, b) => a + b, 0) / lens.length).toFixed(1) : null;
      ED().modelos.push({ id: St.uid("md"), nome, desc: `${p.textos.length} texto(s) · filtro ${p.filtro}`, filtro: p.filtro, volVoz: p.volVoz, musicaVol: p.musica?.vol, legendas: (p.legendas || []).length > 0, corte,
        textos: p.textos.map(t => ({ txt: t.txt, ini: +(t.ini).toFixed(2), fim: +Math.min(t.fim, T).toFixed(2), pos: t.pos, tam: t.tam })) });
      St.save(); closeSheet(); toast("Modelo salvo");
    }; } });
}
function aprenderEstilo(p) {
  const e = ED().estilo || { n: 0, mediaClip: 0, pos: {}, musica: 0, filtros: {}, legendas: 0 };
  const lens = p.clips.map(E.clipDur), m = lens.reduce((a, b) => a + b, 0) / (lens.length || 1);
  e.mediaClip = (e.mediaClip * e.n + m) / (e.n + 1);
  for (const t of p.textos) e.pos[t.pos] = (e.pos[t.pos] || 0) + 1;
  e.filtros[p.filtro] = (e.filtros[p.filtro] || 0) + 1;
  if (p.musica) e.musica++; if ((p.legendas || []).length) e.legendas++;
  e.n++;
  e.filtro = Object.entries(e.filtros).sort((a, b) => b[1] - a[1])[0][0];
  e.posTexto = Object.entries(e.pos).sort((a, b) => b[1] - a[1])[0]?.[0] || "top";
  ED().estilo = e;
}

// ---------- textos do roteiro ----------
function textosRoteiro(p, silencioso = false) {
  const post = p.postId ? St.byId(St.S.posts, p.postId) : null;
  const telas = (post?.cenas || []).filter(c => c.tela);
  if (!telas.length) { if (!silencioso) toast("Esse vídeo não tem roteiro com texto na tela"); return; }
  const T = E.totalDur(p) || 15; const pos = ED().estilo?.posTexto || "top";
  const parse = s => { const m = String(s || "").match(/(\d+(?:[.,]\d+)?)\s*(?:s)?\s*[-–a]\s*(\d+(?:[.,]\d+)?)/); return m ? [parseFloat(m[1].replace(",", ".")), parseFloat(m[2].replace(",", "."))] : null; };
  const total = (post.cenas || []).map(c => parse(c.tempo)).filter(Boolean).reduce((a, x) => Math.max(a, x[1]), 0);
  p.textos = p.textos.filter(t => !t.roteiro);
  telas.forEach((c, i) => {
    let r = parse(c.tempo);
    // se a gravação tem mais ou menos o tempo do roteiro, segue os tempos dele; se não, divide por igual
    if (r && total && T >= total * 0.6) r = [r[0] / total * T, r[1] / total * T]; else r = [i * T / telas.length, (i + 1) * T / telas.length];
    if (i === 0) r = [0, Math.max(r[1], Math.min(3, T))];
    const prev = p.textos.filter(x => x.roteiro).reduce((m, x) => Math.max(m, x.fim), 0);
    if (r[0] < prev) r[0] = prev;
    if (r[1] - r[0] < 1.5) r[1] = Math.min(T, r[0] + 1.5);
    if (r[1] - r[0] < 0.5) return;
    p.textos.push({ id: St.uid("t"), txt: c.tela, ini: +r[0].toFixed(2), fim: +Math.min(T, r[1]).toFixed(2), pos: i === 0 ? "top" : pos, tam: 64, roteiro: true });
  });
  if (!silencioso) toast(`${telas.length} texto(s) do roteiro colocados`);
}

// ---------- legendas automáticas ----------
async function legendasIA(p, onStep = () => {}) {
  const ai = await import("../ai.js");
  if (!ai.hasKey()) throw new Error("SEMCHAVE");
  if ((St.S.ia.provedor || "gemini") !== "gemini") throw new Error("A legenda automática funciona com o Google Gemini. Troque em Mais → Inteligência Artificial.");
  onStep("Separando o áudio…");
  const a = await E.timelineAudio(p);
  const b64 = await new Promise((ok, err) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = err; r.readAsDataURL(a); });
  onStep("A IA está ouvindo e escrevendo…");
  const T = E.totalDur(p);
  const t = await ai.ask(`Transcreva a fala deste áudio (português do Brasil) para legendas de vídeo. O áudio tem ${T.toFixed(1)} segundos.
Responda SOMENTE com uma lista JSON de objetos {"ini": segundos, "fim": segundos, "txt": "texto"}. Cada legenda com no máximo 7 palavras e no máximo 3 segundos, na ordem, sem sobrepor. Escreva exatamente o que foi dito, com pontuação. Se não houver fala, responda [].`,
    { system: "Você é uma transcritora precisa de áudio para legendas. Não invente falas.", images: [{ mime: "audio/mp3", b64 }], json: true, maxTokens: 6000 });
  let arr = ai.parseJSON(t); if (!Array.isArray(arr)) arr = arr.legendas || arr.items || [];
  return arr.map(x => ({ ini: Math.max(0, Number(x.ini) || 0), fim: Math.min(T, Number(x.fim) || 0), txt: String(x.txt || "").trim() })).filter(x => x.txt && x.fim > x.ini).sort((x, y) => x.ini - y.ini);
}
function legendasRoteiro(p) {
  const post = p.postId ? St.byId(St.S.posts, p.postId) : null;
  const fala = (post?.cenas || []).map(c => c.fala).filter(Boolean).join(" ");
  if (!fala) return toast("Esse vídeo não tem fala no roteiro");
  const pedacos = []; const w = fala.split(/\s+/); for (let i = 0; i < w.length; i += 6) pedacos.push(w.slice(i, i + 6).join(" "));
  const T = E.totalDur(p), d = T / pedacos.length;
  p.legendas = pedacos.map((t, i) => ({ ini: +(i * d).toFixed(2), fim: +((i + 1) * d).toFixed(2), txt: t }));
  toast("Legendas com tempo aproximado: confira na prévia e ajuste");
}

// ---------- edição automática ----------
async function autoEdit(blobId, postId) {
  const s = sheet({ title: "Edição automática", body: `<p style="margin-top:10px" id="st">Começando…</p><div class="bar"><i id="pb" style="width:5%"></i></div><p class="small muted">Mantenha o app aberto e a tela ligada.</p>` });
  const step = (t, f) => { const a = $("#st"), b = $("#pb"); if (a) a.textContent = t; if (b && f != null) b.style.width = Math.round(f * 100) + "%"; };
  try {
    if (isImg(St.byId(ED().videos, blobId)?.tipo)) throw new Error("A edição automática funciona com vídeos gravados, não com fotos.");
    step("Carregando o editor (na primeira vez baixa uns 30 MB)…", 0.05);
    await E.load();
    step("Procurando os silêncios…", 0.2);
    const { silencios, dur } = await E.silences(blobId);
    const keep = E.keepRanges(silencios, dur);
    const post = postId ? St.byId(St.S.posts, postId) : null;
    const meta = St.byId(ED().videos, blobId);
    const p = { id: St.uid("pj"), nome: (post?.t || meta?.nome || "Vídeo") + " (auto)", postId, criado: St.nowISO(), atualizado: St.nowISO(), auto: true,
      clips: keep.map(([a, b]) => ({ id: St.uid("c"), blobId, tipo: "video", ini: +a.toFixed(2), fim: +b.toFixed(2), src: +dur.toFixed(2), muted: false })),
      textos: [], legendas: [], musica: null, volVoz: 1, filtro: ED().estilo?.filtro || "claro", posLegenda: "bottom" };
    step(`Cortei ${silencios.length} silêncio(s). Colocando os textos…`, 0.45);
    if (post) textosRoteiro(p, true);
    if (!p.textos.length && post?.g) p.textos.push({ id: St.uid("t"), txt: post.g, ini: 0, fim: Math.min(3, E.totalDur(p)), pos: "top", tam: 64 });
    try { step("Criando as legendas…", 0.6); p.legendas = await legendasIA(p, t => step(t, 0.7)); }
    catch (e) { if (e.message !== "SEMCHAVE") toast("Legendas não saíram: " + e.message, 3500); }
    ED().projetos.push(p); St.save();
    step("Pronto! Revise e exporte.", 1);
    setTimeout(() => { location.hash = "#/editor/p/" + p.id; }, 600);
  } catch (e) { s.update(`<div class="warnbox" style="margin-top:10px">${esc(e.message)}</div>`); }
}

// ---------- editor ----------
function editorView(root, p) {
  let sel = p.clips[0]?.id || null, aba = "textos", t = 0, playing = false;
  const save = () => { p.atualizado = St.nowISO(); St.save(); };
  const starts = () => { let a = 0; return p.clips.map(c => { const s = a; a += E.clipDur(c); return s; }); };
  const at = tt => { const st = starts(); for (let i = p.clips.length - 1; i >= 0; i--) if (tt >= st[i] - 1e-6) return { i, c: p.clips[i], local: tt - st[i], start: st[i] }; return { i: 0, c: p.clips[0], local: 0, start: 0 }; };

  root.innerHTML = `<div class="wrap" style="padding-top:max(10px,env(safe-area-inset-top))">
    <div class="row"><a class="btn sec sm" href="#/editor">‹ Sair</a><button class="sp" id="nome" style="border:0;background:none;font-weight:700;text-align:left;font-size:16px;cursor:pointer;color:inherit">${esc(p.nome)} ${ic("lapis")}</button><button class="btn sm" id="exp">Exportar</button></div>
    <div class="prev" id="pv" style="margin-top:10px"><video playsinline preload="auto"></video><img alt="" hidden><div id="ov"></div></div>
    <div class="row" style="margin-top:8px"><button class="btn sec sm" id="play" aria-label="Tocar">${ic("play")}</button><input type="range" id="scr" min="0" step="0.05" style="flex:1"><span class="small" id="tm" style="min-width:86px;text-align:right">0:00</span></div>
    <div class="tl" id="tl"></div>
    <div id="tools"></div>
    <div class="seg wrapseg" style="margin-top:12px">${[["textos", "Textos"], ["legendas", "Legendas"], ["musica", "Música"], ["estilo", "Estilo"], ["dicas", "Dicas"]].map(([k, l]) => `<button data-aba="${k}">${l}</button>`).join("")}</div>
    <div id="pn" style="margin-top:8px"></div>
    <input type="file" id="fi" accept="video/*,image/*" multiple hidden><input type="file" id="fm" accept="audio/*" hidden>
  </div>`;
  const pv = $("#pv video", root), pi = $("#pv img", root), ov = $("#ov", root), scr = $("#scr", root);
  const audio = new Audio(); audio.loop = true;
  const cssF = { nenhum: "", quente: "sepia(.18) saturate(1.12)", claro: "brightness(1.05) contrast(1.05) saturate(1.12)", pb: "grayscale(1)" };

  // ---- prévia ----
  let curClip = null, raf = 0, lastTs = 0, carregando = false;
  async function show(tt, keepPlaying = false) {
    carregando = true; try { await show_(tt, keepPlaying); } finally { carregando = false; }
  }
  async function show_(tt, keepPlaying) {
    const T = E.totalDur(p); t = Math.max(0, Math.min(tt, T));
    const { c, local } = at(t); if (!c) return;
    if (curClip !== c.id) {
      curClip = c.id;
      const u = await urlOf(c.blobId);
      if (c.tipo === "image") { pv.pause(); pv.hidden = true; pi.hidden = false; pi.src = u; }
      else { pi.hidden = true; pv.hidden = false; if (pv.dataset.b !== c.blobId) { pv.src = u; pv.dataset.b = c.blobId; await new Promise(r => { pv.onloadedmetadata = r; setTimeout(r, 1500); }); } }
    }
    if (c.tipo === "video") { pv.muted = !!c.muted; pv.volume = Math.min(1, p.volVoz ?? 1); try { pv.currentTime = c.ini + local; } catch (e) {} if (keepPlaying) pv.play().catch(() => {}); }
    $("#pv", root).style.filter = cssF[p.filtro] || "";
    overlays(); ui();
  }
  function overlays() {
    const T = [...p.textos.filter(x => t >= x.ini && t < x.fim).map(x => ({ ...x, cls: "" })), ...(p.legendas || []).filter(x => t >= x.ini && t < x.fim).map(x => ({ ...x, pos: p.posLegenda || "bottom", tam: 54 }))];
    const Y = { top: "12%", mid: "45%", bottom: "74%" };
    const pw = $("#pv", root).clientWidth || 300;
    ov.innerHTML = T.map(x => `<div class="ovt" style="top:${Y[x.pos] || "74%"};font-size:${Math.round((x.tam || 64) / 1080 * pw)}px"><span style="background:rgba(0,0,0,.45);padding:.1em .35em;border-radius:.3em;box-decoration-break:clone;-webkit-box-decoration-break:clone">${esc(x.txt).replace(/\n/g, "<br>")}</span></div>`).join("");
  }
  function ui() { const T = E.totalDur(p); scr.max = T.toFixed(2); scr.value = t; $("#tm", root).textContent = `${fmtT(t)} / ${fmtT(T)}`; $("#play", root).innerHTML = playing ? ic("pausa") : ic("play"); }
  function loop(ts) {
    if (!playing) return;
    const dt = lastTs ? (ts - lastTs) / 1000 : 0; lastTs = ts;
    if (carregando) { raf = requestAnimationFrame(loop); return; }
    const { c, start } = at(t);
    if (c.tipo === "video" && !pv.paused) t = start + (pv.currentTime - c.ini); else t += dt;
    const end = start + E.clipDur(c);
    if (t >= end - 0.03) {
      if (t >= E.totalDur(p) - 0.05) { pause(); show(0); return; }
      show(end + 0.001, true);
    } else { overlays(); ui(); }
    if (p.musica && audio.src && audio.paused) audio.play().catch(() => {});
    raf = requestAnimationFrame(loop);
  }
  function play() { if (!p.clips.length) return; playing = true; lastTs = 0; const { c } = at(t); if (c.tipo === "video") pv.play().catch(() => {}); if (p.musica && audio.src) { audio.volume = Math.min(1, p.musica.vol ?? 0.25); try { audio.currentTime = audio.duration ? t % audio.duration : 0; } catch (e) {} audio.play().catch(() => {}); } raf = requestAnimationFrame(loop); ui(); }
  function pause() { playing = false; cancelAnimationFrame(raf); pv.pause(); audio.pause(); ui(); }
  stopLoop = () => { pause(); audio.removeAttribute("src"); };
  $("#play", root).onclick = () => playing ? pause() : play();
  scr.oninput = () => { const v = Number(scr.value); pause(); show(v); };
  if (p.musica) urlOf(p.musica.blobId).then(u => { if (u) audio.src = u; });

  // ---- linha do tempo ----
  async function timeline() {
    const st = starts();
    $("#tl", root).innerHTML = p.clips.map((c, i) => `<div class="clip ${c.id === sel ? "sel" : ""}" data-c="${c.id}" role="button" tabindex="0"><img alt="" data-th="${c.blobId}" src="${(c.tipo === "image" ? urls.get(c.blobId) : thumbs.get(c.blobId)) || ""}"><div>${i + 1}. ${fmtT(E.clipDur(c))}${c.muted && c.tipo === "video" ? ic("mudo") : c.tipo === "image" ? ic("imagem") : ""}</div><small class="muted">em ${fmtT(st[i])}</small></div>`).join("") +
      `<button class="clip" id="addc" style="display:grid;place-items:center;font-size:15px;font-weight:700;min-height:180px">＋<br>Adicionar</button>`;
    for (const c of p.clips) if (c.tipo === "image" ? !urls.has(c.blobId) : !thumbs.has(c.blobId)) {
      const u = await urlOf(c.blobId); const im = c.tipo === "image" ? u : await E.thumb(u); if (c.tipo !== "image") thumbs.set(c.blobId, im);
      $$(`[data-th="${c.blobId}"]`, root).forEach(x => x.src = im);
    }
  }
  function tools() {
    const c = St.byId(p.clips, sel); const el = $("#tools", root);
    if (!c) { el.innerHTML = p.clips.length ? "" : `<div class="hint">Toque em ＋ Adicionar para colocar vídeos ou fotos.</div>`; return; }
    const i = p.clips.indexOf(c);
    el.innerHTML = `<div class="card" style="margin:6px 0"><div class="row wrapr">
      <button class="btn sec sm" data-t="esq" ${i === 0 ? "disabled" : ""} aria-label="Mover para a esquerda">${ic("voltar")}</button><button class="btn sec sm" data-t="dir" ${i === p.clips.length - 1 ? "disabled" : ""} aria-label="Mover para a direita">${ic("avancar")}</button>
      <button class="btn sec sm" data-t="div">${ic("editar_video")} Dividir aqui</button><button class="btn sec sm" data-t="dup">${ic("duplicar")} Duplicar</button>
      ${c.tipo === "video" ? `<button class="btn sec sm" data-t="som">${c.muted ? ic("som") + " Ligar som" : ic("mudo") + " Tirar som"}</button>` : ""}<button class="btn sec sm" data-t="del" style="color:var(--red)">${ic("lixo")} Tirar</button></div>
      ${c.tipo === "video" ? `<label>Começa em <b id="vi">${fmtT(c.ini)}</b></label><input type="range" data-r="ini" min="0" max="${c.src}" step="0.05" value="${c.ini}">
        <label>Termina em <b id="vf">${fmtT(c.fim)}</b></label><input type="range" data-r="fim" min="0" max="${c.src}" step="0.05" value="${c.fim}">` :
        `<label>Duração da foto: <b id="vf">${fmtT(E.clipDur(c))}</b></label><input type="range" data-r="dur" min="0.5" max="10" step="0.5" value="${E.clipDur(c)}">`}</div>`;
  }
  root.addEventListener("input", e => {
    const r = e.target.dataset.r; if (!r) return; const c = St.byId(p.clips, sel); if (!c) return; const v = Number(e.target.value);
    if (r === "ini") { c.ini = Math.min(v, c.fim - 0.3); $("#vi", root).textContent = fmtT(c.ini); pause(); show(starts()[p.clips.indexOf(c)]); }
    if (r === "fim") { c.fim = Math.max(v, c.ini + 0.3); $("#vf", root).textContent = fmtT(c.fim); pause(); show(starts()[p.clips.indexOf(c)] + E.clipDur(c) - 0.1); }
    if (r === "dur") { c.fim = c.ini + v; $("#vf", root).textContent = fmtT(v); }
    save();
  });
  root.addEventListener("change", e => { if (e.target.dataset.r) { timeline(); ui(); panel(); } });

  async function addFiles(files) { for (const f of files) { const m = await guardarArquivo(f); const c = await clipDe(m, f); if (c) { p.clips.push(c); sel = c.id; } } save(); curClip = null; await refreshAll(); }
  async function addGuardado(m) { const c = await clipDe(m); if (c) { p.clips.push(c); sel = c.id; save(); curClip = null; refreshAll(); } }
  const fi = $("#fi", root); fi.onchange = () => { addFiles([...fi.files]); fi.value = ""; };
  const fm = $("#fm", root); fm.onchange = async () => { const f = fm.files[0]; fm.value = ""; if (!f) return; const id = St.uid("a"); await blobSet(id, f); p.musica = { blobId: id, nome: f.name, vol: p.musicaVolModelo ?? 0.25 }; audio.src = await urlOf(id); save(); panel(); toast("Música colocada"); };

  // ---- painéis ----
  function panel() {
    $$("[data-aba]", root).forEach(b => b.classList.toggle("on", b.dataset.aba === aba));
    const el = $("#pn", root), T = E.totalDur(p);
    if (aba === "textos") el.innerHTML = `<div class="grid2"><button class="btn sm" data-p="addtxt">＋ Texto aqui (${fmtT(t)})</button>${p.postId ? `<button class="btn sec sm" data-p="roteiro">Usar texto do roteiro</button>` : ""}</div>
      <div class="list">${p.textos.slice().sort((a, b) => a.ini - b.ini).map(x => `<button class="it" data-tx="${x.id}" style="grid-template-columns:auto 1fr auto"><span class="pill o">${fmtT(x.ini)}–${fmtT(x.fim)}</span><span class="t"><b>${esc(x.txt)}</b><small>${{ top: "em cima", mid: "no meio", bottom: "embaixo" }[x.pos]}</small></span><span>›</span></button>`).join("") || `<p class="muted small">Textos aparecem por cima do vídeo. O primeiro deve ser o gancho, nos 3 primeiros segundos.</p>`}</div>`;
    if (aba === "legendas") el.innerHTML = `<div class="grid2"><button class="btn sm" data-p="ia">${ic("brilho")} Legendas automáticas</button>${p.postId ? `<button class="btn sec sm" data-p="legrot">Usar a fala do roteiro</button>` : ""}</div>
      ${select("posLegenda", "Posição das legendas", p.posLegenda || "bottom", [["bottom", "Embaixo"], ["mid", "No meio"], ["top", "Em cima"]])}
      <div class="list">${(p.legendas || []).map((x, i) => `<div class="row" style="margin:6px 0"><button class="pill o" data-lt="${i}" title="Ir para esse ponto">${fmtT(x.ini)}</button><input data-lg="${i}" value="${esc(x.txt)}" style="flex:1"><button class="btn sec sm" data-ld="${i}" aria-label="Apagar legenda">${ic("fechar")}</button></div>`).join("") || `<p class="muted small">85% das pessoas assistem sem som: legenda faz muita diferença.</p>`}</div>
      ${(p.legendas || []).length ? `<button class="btn sec sm" data-p="limparleg" style="color:var(--red)">Apagar todas</button>` : ""}`;
    if (aba === "musica") el.innerHTML = p.musica ? `<div class="card line"><b>${ic("musica")} ${esc(p.musica.nome || "Música")}</b>
        <label>Volume da música: <b id="vm">${Math.round((p.musica.vol ?? 0.25) * 100)}%</b></label><input type="range" data-m="vol" min="0" max="1" step="0.05" value="${p.musica.vol ?? 0.25}">
        <div class="row"><button class="btn sec sm" data-p="trocam">Trocar</button><button class="btn sec sm" data-p="tiram" style="color:var(--red)">Tirar música</button></div></div>` :
      `<button class="btn block" data-p="addm">＋ Escolher música do celular</button>
       <div class="hint small"><b>Onde achar música grátis e liberada:</b> <a href="https://pixabay.com/music/" target="_blank" rel="noopener">Pixabay Music</a> (baixe o MP3 e escolha aqui). Outra opção: poste sem música e coloque uma música do próprio Instagram na hora de publicar, isso também ajuda o vídeo a aparecer.</div>`;
    if (aba === "estilo") el.innerHTML = `${select("filtro", "Filtro de cor", p.filtro, [["nenhum", "Natural"], ["quente", "Quente (tons dourados)"], ["claro", "Claro e vivo"], ["pb", "Preto e branco"]])}
      <label>Volume da sua voz: <b id="vv">${Math.round((p.volVoz ?? 1) * 100)}%</b></label><input type="range" data-m="voz" min="0" max="2" step="0.05" value="${p.volVoz ?? 1}">
      ${select("modelo", "Aplicar um modelo", "", [["", "Escolha…"], ...modelos().map(m => [m.id, m.nome])])}
      <div class="row wrapr" style="margin-top:10px"><button class="btn sec sm" data-p="salvarmod">Salvar como modelo</button><button class="btn sec sm" data-p="renomear">Renomear</button></div>`;
    if (aba === "dicas") { const d = dicas(p); el.innerHTML = d.length ? `<div class="list">${d.map(x => `<div class="hint small" style="margin:6px 0">${x}</div>`).join("")}</div>` : `<div class="hint">Está ótimo! Pode exportar</div>`; }
  }
  root.addEventListener("input", e => {
    const m = e.target.dataset.m, lg = e.target.dataset.lg;
    if (m === "vol") { p.musica.vol = Number(e.target.value); audio.volume = Math.min(1, p.musica.vol); $("#vm", root).textContent = Math.round(p.musica.vol * 100) + "%"; save(); }
    if (m === "voz") { p.volVoz = Number(e.target.value); pv.volume = Math.min(1, p.volVoz); $("#vv", root).textContent = Math.round(p.volVoz * 100) + "%"; save(); }
    if (lg !== undefined) { p.legendas[lg].txt = e.target.value; save(); overlays(); }
  });
  root.addEventListener("change", e => {
    const n = e.target.name;
    if (n === "filtro") { p.filtro = e.target.value; $("#pv", root).style.filter = cssF[p.filtro] || ""; save(); }
    if (n === "posLegenda") { p.posLegenda = e.target.value; save(); overlays(); }
    if (n === "modelo" && e.target.value) { aplicarModelo(p, modelos().find(m => m.id === e.target.value)); save(); curClip = null; toast("Modelo aplicado"); refreshAll(); }
  });

  function editTexto(x, isNew) {
    sheet({ title: isNew ? "Novo texto" : "Editar texto", body: `${field("txt", "Texto", x.txt, { type: "textarea", attrs: 'rows="3"' })}
      <div class="grid2">${field("ini", "Aparece em (s)", x.ini.toFixed(1), { attrs: 'inputmode="decimal"' })}${field("fim", "Some em (s)", x.fim.toFixed(1), { attrs: 'inputmode="decimal"' })}</div>
      <div class="grid2">${select("pos", "Posição", x.pos, [["top", "Em cima"], ["mid", "No meio"], ["bottom", "Embaixo"]])}${select("tam", "Tamanho", x.tam || 64, [[48, "Pequeno"], [64, "Médio"], [84, "Grande"]])}</div>`,
      foot: `${isNew ? "" : `<button class="btn sec" id="del" style="color:var(--red)">Apagar</button>`}<button class="btn" id="ok">Salvar</button>`,
      onMount: el => {
        $("#ok", el).onclick = () => { const f = formData(el); if (!f.txt) return toast("Escreva o texto"); const n = s => Math.max(0, parseFloat(String(s).replace(",", ".")) || 0);
          Object.assign(x, { txt: f.txt, ini: n(f.ini), fim: Math.max(n(f.fim), n(f.ini) + 0.5), pos: f.pos, tam: Number(f.tam) }); if (isNew) p.textos.push(x); save(); closeSheet(); panel(); overlays(); };
        const d = $("#del", el); if (d) d.onclick = () => { St.removeById(p.textos, x.id); save(); closeSheet(); panel(); overlays(); };
      } });
  }

  root.onclick = async e => {
    const cl = e.target.closest("[data-c]"); if (cl) { sel = cl.dataset.c; const st = starts()[p.clips.findIndex(c => c.id === sel)]; pause(); await show(st); timeline(); tools(); return; }
    if (e.target.closest("#addc")) { return sheet({ title: "Adicionar", body: `<div class="list" style="margin-top:8px"><button class="it" data-ad="gal" style="grid-template-columns:1fr"><span class="t"><b>${ic("celular")} Da galeria</b></span></button><button class="it" data-ad="guard" style="grid-template-columns:1fr"><span class="t"><b>${ic("camera")} Guardados no app (gravações e bancos de imagens)</b></span></button><a class="it" href="#/bancos" style="grid-template-columns:1fr"><span class="t"><b>${ic("buscar")} Buscar nos bancos de imagens</b><small>O que você escolher lá aparece em "Guardados"</small></span></a></div>`,
      onMount: el => { el.onclick = ev => { const o = ev.target.closest("[data-ad]"); if (!o) return; if (o.dataset.ad === "gal") { closeSheet(); fi.click(); } else escolherVideo("Guardados", addGuardado, true, true); }; } }); }
    const tb = e.target.closest("[data-t]"); if (tb) {
      const c = St.byId(p.clips, sel), i = p.clips.indexOf(c); if (!c) return;
      const a = tb.dataset.t;
      if (a === "esq" && i > 0) [p.clips[i - 1], p.clips[i]] = [p.clips[i], p.clips[i - 1]];
      if (a === "dir" && i < p.clips.length - 1) [p.clips[i + 1], p.clips[i]] = [p.clips[i], p.clips[i + 1]];
      if (a === "dup") { const n = { ...c, id: St.uid("c") }; p.clips.splice(i + 1, 0, n); sel = n.id; }
      if (a === "som") c.muted = !c.muted;
      if (a === "del") { if (!(await ask("Tirar este trecho do vídeo?", { ok: "Tirar" }))) return; p.clips.splice(i, 1); sel = p.clips[Math.min(i, p.clips.length - 1)]?.id || null; }
      if (a === "div") {
        const st = starts()[i], local = t - st;
        if (local < 0.3 || local > E.clipDur(c) - 0.3) return toast("Arraste a barra de tempo até o ponto dentro deste trecho onde quer cortar");
        const cut = c.ini + local, n = { ...c, id: St.uid("c"), ini: +cut.toFixed(2) }; c.fim = +cut.toFixed(2); p.clips.splice(i + 1, 0, n); sel = n.id; toast("Dividido");
      }
      save(); curClip = null; pause(); await show(Math.min(t, E.totalDur(p))); timeline(); tools(); return;
    }
    const ab = e.target.closest("[data-aba]"); if (ab) { aba = ab.dataset.aba; return panel(); }
    const tx = e.target.closest("[data-tx]"); if (tx) return editTexto(St.byId(p.textos, tx.dataset.tx), false);
    const lt = e.target.closest("[data-lt]"); if (lt) { pause(); return show(p.legendas[lt.dataset.lt].ini + 0.01); }
    const ld = e.target.closest("[data-ld]"); if (ld) { p.legendas.splice(Number(ld.dataset.ld), 1); save(); panel(); overlays(); return; }
    const pb = e.target.closest("[data-p]"); if (!pb) return;
    const a = pb.dataset.p;
    if (a === "addtxt") editTexto({ id: St.uid("t"), txt: "", ini: t, fim: Math.min(E.totalDur(p), t + 3), pos: ED().estilo?.posTexto || "top", tam: 64 }, true);
    if (a === "roteiro") { textosRoteiro(p); save(); panel(); overlays(); }
    if (a === "legrot") { legendasRoteiro(p); save(); panel(); overlays(); }
    if (a === "limparleg") { if (await ask("Apagar todas as legendas?", { danger: true, ok: "Apagar" })) { p.legendas = []; save(); panel(); overlays(); } }
    if (a === "ia") {
      const ai = await import("../ai.js");
      if (!ai.hasKey()) return sheet({ title: "Legendas automáticas", body: `<p style="margin-top:10px">Para a IA escrever as legendas ouvindo sua voz, conecte a chave grátis do Google Gemini (leva 3 minutos).</p>`, foot: `<a class="btn block" href="#/ia">Conectar a IA</a>` });
      const s = sheet({ title: "Legendas automáticas", body: `<p style="margin-top:10px" id="ls">Carregando o editor…</p><div class="bar"><i style="width:40%"></i></div><p class="small muted">Pode levar 1 a 2 minutos. O áudio vai para o Google só para transcrever.</p>` });
      try { const L = await legendasIA(p, m => { const x = $("#ls"); if (x) x.textContent = m; }); if (!L.length) throw new Error("Não encontrei fala no vídeo."); p.legendas = L; save(); closeSheet(); toast(`${L.length} legendas criadas. Confira os textos!`, 3500); panel(); overlays(); }
      catch (err) { s.update(`<div class="warnbox" style="margin-top:10px">${esc(err.message === "SEMCHAVE" ? "Conecte a IA primeiro." : err.message)}</div>`); }
    }
    if (a === "addm" || a === "trocam") fm.click();
    if (a === "tiram") { p.musica = null; audio.pause(); audio.removeAttribute("src"); save(); panel(); }
    if (a === "salvarmod") salvarModelo(p);
    if (a === "renomear") renomear();
  };
  function renomear() { sheet({ title: "Nome do vídeo", body: field("nome", "Nome", p.nome), foot: `<button class="btn block" id="ok">Salvar</button>`, onMount: el => { $("#ok", el).onclick = () => { p.nome = formData(el).nome || p.nome; save(); closeSheet(); $("#nome", root).innerHTML = esc(p.nome) + " " + ic("lapis"); }; } }); }
  $("#nome", root).onclick = renomear;
  $("#exp", root).onclick = () => { pause(); exportar(p); };

  async function refreshAll() { await timeline(); tools(); panel(); await show(Math.min(t, E.totalDur(p))); }
  refreshAll();
}

// ---------- dicas ----------
function dicas(p) {
  const out = [], T = E.totalDur(p);
  if (!p.textos.some(x => x.ini < 1 && x.fim >= 2)) out.push("Coloque o <b>gancho escrito na tela</b> nos 3 primeiros segundos: muita gente decide em 1 segundo se continua assistindo.");
  if (T > 90) out.push(`${ic("editar_video")} O vídeo tem ${fmtT(T)}. Reels de <b>até 60–90 segundos</b> costumam ser assistidos até o fim. Tente cortar as partes repetidas.`);
  if (T < 5 && T > 0) out.push("Vídeo muito curto. Entre 15 e 45 segundos costuma funcionar bem para dicas.");
  if (!(p.legendas || []).length && p.clips.some(c => c.tipo === "video" && !c.muted)) out.push("Sem legendas ainda. A maioria assiste <b>sem som</b>: use \"Legendas automáticas\".");
  const longos = p.clips.filter(c => c.tipo === "video" && E.clipDur(c) > 6).length;
  if (longos && p.clips.length < 3) out.push("Trechos longos sem corte cansam. Use <b>Dividir aqui</b> e coloque imagens de apoio (feira, comida, mãos cozinhando) dos <a href=\"#/bancos\">bancos de imagens</a> entre as falas.");
  if (p.musica && (p.musica.vol ?? 0.25) > 0.45 && (p.volVoz ?? 1) > 0.3) out.push("A música está alta. Deixe em <b>15–30%</b> para sua voz ficar clara.");
  if (p.textos.some(x => x.txt.length > 90)) out.push("Tem texto muito longo na tela. Prefira frases curtas (até 8 palavras).");
  if (p.textos.some(x => x.fim > T + 0.2)) out.push("Algum texto termina depois do fim do vídeo. Ajuste o tempo dele.");
  return out;
}

// ---------- exportar ----------
async function exportar(p) {
  const tam = (await Promise.all([...new Set(p.clips.map(c => c.blobId))].map(async id => (await blobGet(id))?.size || 0))).reduce((a, b) => a + b, 0);
  const T = E.totalDur(p);
  const s = sheet({ title: "Exportar vídeo", body: `<p style="margin-top:10px">O vídeo sai em <b>1080×1920 (Full HD vertical)</b>, no formato que o Instagram pede.</p>
    <div class="hint"><b>Pode levar alguns minutos</b> (mais ou menos ${Math.max(1, Math.round(T / 10))} min para ${fmtT(T)} de vídeo). Deixe a tela ligada e o app aberto até terminar.</div>
    ${tam > 300 * 1048576 ? `<div class="warnbox">Os vídeos somam ${fmtMB(tam)}. Celulares mais simples podem não dar conta: se der erro, divida em vídeos menores.</div>` : ""}
    <div id="xp" hidden><p id="xs">Começando…</p><div class="bar"><i id="xb" style="width:2%"></i></div><p class="small muted" id="xpct">0%</p></div>`,
    foot: `<button class="btn block" id="go">Começar a exportar</button>` });
  const go = $("#go"); if (!go) return;
  go.onclick = async () => {
    go.disabled = true; go.textContent = "Exportando…"; $("#xp").hidden = false;
    let lock = null; try { lock = await navigator.wakeLock?.request("screen"); } catch (e) {}
    const step = (txt, f) => { const a = $("#xs"), b = $("#xb"), c = $("#xpct"); if (a) a.textContent = txt; if (b) b.style.width = Math.round(f * 100) + "%"; if (c) c.textContent = Math.round(f * 100) + "%"; };
    St.busy(1);
    try {
      step("Carregando o editor (na primeira vez baixa uns 30 MB)…", 0.01);
      await E.load();
      const blob = await E.exportProject(p, { onStep: step });
      const id = St.uid("v"); await blobSet(id, blob);
      ED().videos.push({ id, nome: p.nome + " (final)", criado: St.nowISO(), postId: p.postId || null, tipo: "video/mp4", tam: blob.size, final: true });
      const post = p.postId ? St.byId(St.S.posts, p.postId) : null;
      if (post) { post.videoId = id; if (!["postado", "agendado"].includes(post.status)) post.status = "editado"; }
      if (!p.auto) ED().exportsManuais = (ED().exportsManuais || 0) + 1;
      aprenderEstilo(p); p.exportado = St.nowISO(); St.save();
      const u = url(blob, id); const n = ED().exportsManuais;
      s.update(`<div class="prev" style="margin-top:8px"><video src="${u}" controls playsinline></video></div>
        <p style="text-align:center"><b>Vídeo pronto!</b> ${fmtMB(blob.size)}</p>
        ${!p.auto && n <= 5 ? `<p class="small muted" style="text-align:center">${n >= 5 ? "Você liberou a edição automática!" : `${n} de 5 edições para liberar a edição automática.`}</p>` : ""}`,
        `<button class="btn sec" id="sv">Salvar no celular</button><button class="btn" id="ig">Postar no Instagram</button>${post ? `<button class="btn sec" id="vp">Voltar ao post</button>` : ""}`);
      const bind = () => {
        const sv = $("#sv"), ig = $("#ig"), vp = $("#vp");
        if (sv) sv.onclick = () => salvarCelular(blob, p.nome);
        if (ig) ig.onclick = async () => { if (post) await copy(`${post.leg || ""}\n\n${post.tags || ""}`.trim(), "Legenda copiada: cole no Instagram"); await shareFile(blob, "video.mp4", ""); };
        if (vp) vp.onclick = () => { location.hash = "#/conteudo"; import("../content.js").then(m => setTimeout(() => m.openPost(post.id), 400)); };
      };
      bind(); setTimeout(bind, 50);
    } catch (e) {
      s.update(`<div class="warnbox" style="margin-top:10px"><b>Não deu para exportar.</b><br>${esc(e.message || String(e))}</div><p class="small">Seu rascunho continua salvo. Dicas: feche outros apps, tente com o celular carregando, ou divida em vídeos menores.</p>`, `<button class="btn block" data-close>Fechar</button>`);
    } finally { St.busy(-1); try { lock && lock.release(); } catch (e) {} }
  };
}
