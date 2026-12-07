// Artes prontas no estilo da marca: capa de Reels, prévia da grade do Instagram e stories do dia.
// Tudo editável e salvo no próprio post. As imagens saem no tamanho certo do Instagram.
import * as St from "./store.js";
import { esc, $, $$, sheet, toast, download } from "./ui.js";
import { blobGet, blobSet } from "./db.js";
import { ic } from "./icons.js";
import { CORES, SERIF, SANS, limpa, linhas, espacado, desenha, atual, carregaOpcoes } from "./carrossel.js";
import { PIL, sorted } from "./content.js";

const RW = 1080, RH = 1920;           // Reels e stories (9:16)
const GY0 = 240, GY1 = 1680;           // faixa que aparece na grade do perfil (3:4 do centro)
const ESTILOS = { baixo: "Título embaixo", cima: "Título em cima", faixa: "Faixa nude" };
const NCOR = { nude: "Nude", marfim: "Marfim", escuro: "Escuro", salvia: "Sálvia" };

async function fontes() { try { await Promise.all([document.fonts.load(`italic 500 100px "Cormorant Garamond"`), document.fonts.load(`500 40px "Cormorant Garamond"`)]); } catch (e) {} }
async function bitmap(id) { if (!id) return null; const b = await blobGet(id).catch(() => null); return b ? createImageBitmap(b).catch(() => null) : null; }
function cobre(ctx, img, w, h, fy = 0.5) { const r = Math.max(w / img.width, h / img.height), iw = img.width * r, ih = img.height * r; ctx.drawImage(img, (w - iw) / 2, (h - ih) * fy, iw, ih); }
async function compartilhar(files, msg) {
  if (navigator.canShare && navigator.canShare({ files })) { try { await navigator.share({ files }); return toast(msg || "Pronto! Escolha Salvar imagem."); } catch (e) { if (e.name === "AbortError") return; } }
  for (const f of files) { download(f, f.name); await new Promise(r => setTimeout(r, 350)); }
  toast("Imagens salvas");
}
const paraArquivo = (cv, nome) => new Promise(r => cv.toBlob(b => r(new File([b], nome, { type: "image/jpeg" })), "image/jpeg", 0.92));
const slugT = s => String(s || "arte").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);

// ---------- capa do Reels ----------
const cfgCapa = p => (p.capaCfg = p.capaCfg || { titulo: p.t || "", estilo: "baixo", foto: "", fy: 0.5 });
export async function desenhaCapa(cv, p) {
  const c = cfgCapa(p), ctx = cv.getContext("2d"); cv.width = RW; cv.height = RH;
  const img = await bitmap(c.foto);
  if (img) cobre(ctx, img, RW, RH, c.fy ?? 0.5);
  else { const g = ctx.createLinearGradient(0, 0, 0, RH); g.addColorStop(0, "#5a4234"); g.addColorStop(1, "#2a1f19"); ctx.fillStyle = g; ctx.fillRect(0, 0, RW, RH); }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const tema = ((PIL[p.p] || [""])[0] || "").toUpperCase(), titulo = limpa(c.titulo || p.t);
  if (c.estilo === "faixa") {
    ctx.font = `italic 500 96px ${SERIF}`; const ls = linhas(ctx, titulo, 860), alt = 150 + ls.length * 104;
    const y0 = GY1 - 90 - alt; ctx.fillStyle = "rgba(236,223,211,.94)"; ctx.fillRect(70, y0, RW - 140, alt);
    ctx.fillStyle = "#96745c"; ctx.font = `600 24px ${SANS}`; espacado(ctx, tema, RW / 2, y0 + 62, 6);
    ctx.fillStyle = "#2a1f19"; ctx.font = `italic 500 96px ${SERIF}`; let y = y0 + 130; for (const l of ls) { ctx.fillText(l, RW / 2, y); y += 104; }
  } else {
    const cima = c.estilo === "cima";
    const g = cima ? ctx.createLinearGradient(0, 0, 0, RH * 0.55) : ctx.createLinearGradient(0, RH * 0.4, 0, RH);
    g.addColorStop(cima ? 0 : 1, "rgba(25,18,14,.82)"); g.addColorStop(cima ? 1 : 0, "rgba(25,18,14,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, RW, RH);
    ctx.font = `italic 500 112px ${SERIF}`; const ls = linhas(ctx, titulo, 900), alt = ls.length * 118;
    let y = cima ? GY0 + 150 : GY1 - 70 - alt;
    ctx.fillStyle = "#e3cdb6"; ctx.font = `600 24px ${SANS}`; espacado(ctx, tema, RW / 2, y - 76, 6);
    ctx.fillStyle = "#fff"; ctx.font = `italic 500 112px ${SERIF}`; ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 18;
    for (const l of ls) { ctx.fillText(l, RW / 2, y + 59); y += 118; } ctx.shadowBlur = 0;
  }
}
async function quadroDoVideo(p, seg) {
  const b = p.videoId ? await blobGet(p.videoId).catch(() => null) : null; if (!b) return null;
  const u = URL.createObjectURL(b), v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = u;
  try {
    await new Promise((ok, er) => { v.onloadeddata = ok; v.onerror = er; setTimeout(er, 8000); });
    v.currentTime = Math.min(Math.max(0, seg), Math.max(0, (v.duration || 1) - 0.1));
    await new Promise(ok => { v.onseeked = ok; setTimeout(ok, 3000); });
    const cv = document.createElement("canvas"); cv.width = v.videoWidth; cv.height = v.videoHeight; cv.getContext("2d").drawImage(v, 0, 0);
    return { blob: await new Promise(r => cv.toBlob(r, "image/jpeg", 0.92)), dur: v.duration || 0 };
  } catch (e) { return null; } finally { URL.revokeObjectURL(u); }
}
export async function capa(p, onChange) {
  await fontes(); const c = cfgCapa(p);
  let dur = 0, seg = 1;
  const corpo = () => `<p class="small muted" style="margin-top:8px">A capa é o que aparece na grade do seu perfil. A linha pontilhada mostra o pedaço que aparece na grade: o título fica sempre dentro dela.</p>
    <div style="position:relative;max-width:300px;margin:8px auto"><canvas id="cv" style="width:100%;aspect-ratio:9/16;border-radius:14px;display:block;background:#2a1f19"></canvas>
      <i style="position:absolute;left:0;right:0;top:${GY0 / RH * 100}%;bottom:${(RH - GY1) / RH * 100}%;border:2px dashed rgba(255,255,255,.7);border-radius:6px;pointer-events:none"></i></div>
    <div class="grid2">${p.videoId ? `<button class="btn sec" id="quadro">${ic("play")} Usar cena do vídeo</button>` : ""}<button class="btn sec" id="fotob" ${p.videoId ? "" : 'style="grid-column:1/-1"'}>${ic("imagem")} ${c.foto ? "Trocar foto" : "Escolher foto sua"}</button></div>
    <div id="cena" ${dur ? "" : "hidden"}><label class="small">Escolha o momento do vídeo (arraste)</label><input type="range" id="seg" min="0" max="${Math.max(1, Math.floor(dur))}" step="0.5" value="${seg}" style="width:100%"></div>
    ${c.foto ? `<label class="small" style="display:block;margin-top:8px">Posição da foto (subir ou descer)</label><input type="range" id="fy" min="0" max="1" step="0.05" value="${c.fy ?? 0.5}" style="width:100%">` : ""}
    <label class="small" style="display:block;margin-top:10px">Título da capa</label><textarea id="tit" rows="2">${esc(c.titulo)}</textarea>
    <div class="seg wrapseg" style="margin-top:8px">${Object.entries(ESTILOS).map(([k, t]) => `<button type="button" data-est="${k}" class="${c.estilo === k ? "on" : ""}">${t}</button>`).join("")}</div>
    <div class="hint small" style="margin-top:10px"><b>No Instagram:</b> ao postar o Reels, toque em <b>Editar capa</b> → <b>Adicionar da galeria</b> e escolha esta imagem.</div>
    <input type="file" id="fin" accept="image/*" hidden>`;
  const pinta = el => desenhaCapa($("#cv", el), p);
  let tm = 0;
  const s = sheet({ title: "Capa do Reels", body: corpo(), foot: `<button class="btn block" id="salvar">${ic("baixar")} Salvar a capa</button>`, onMount: el => {
    pinta(el);
    el.oninput = async e => {
      if (e.target.id === "tit") { c.titulo = e.target.value; St.save(); clearTimeout(tm); tm = setTimeout(() => pinta(el), 200); }
      if (e.target.id === "fy") { c.fy = Number(e.target.value); St.save(); pinta(el); }
      if (e.target.id === "seg") { seg = Number(e.target.value); clearTimeout(tm); tm = setTimeout(async () => { const q = await quadroDoVideo(p, seg); if (!q) return; const id = c.foto && c.foto.startsWith("capa") ? c.foto : St.uid("capa"); await blobSet(id, q.blob); c.foto = id; St.save(); pinta(el); }, 250); }
    };
    el.onclick = async e => {
      const es = e.target.closest("[data-est]"); if (es) { c.estilo = es.dataset.est; St.save(); return s.update(corpo()); }
      if (e.target.closest("#fotob")) return $("#fin", el).click();
      if (e.target.closest("#quadro")) {
        toast("Pegando uma cena do vídeo…"); const q = await quadroDoVideo(p, seg); if (!q) return toast("Não consegui abrir o vídeo deste post.");
        dur = q.dur; const id = St.uid("capa"); try { await blobSet(id, q.blob); } catch (er) { return St.avisarErro(er); }
        c.foto = id; c.fy = 0.5; St.save(); return s.update(corpo());
      }
      if (e.target.closest("#salvar")) { const cv = document.createElement("canvas"); await desenhaCapa(cv, p); onChange && onChange(); return compartilhar([await paraArquivo(cv, `capa-${slugT(p.t)}.jpg`)], "Capa pronta! Escolha Salvar imagem."); }
    };
    $("#fin", el).onchange = async e => {
      const f = e.target.files[0]; if (!f) return; const id = St.uid("img");
      try { await blobSet(id, f); } catch (er) { return St.avisarErro(er); }
      c.foto = id; c.fy = 0.35; St.save(); e.target.value = ""; s.update(corpo());
    };
  } });
}

// ---------- prévia da grade do perfil ----------
// Os 2 posts que já estão no perfil (o primeiro é o fixado). Ela pode pôr o print de cada um.
const ANTES = [{ t: "Um pouquinho sobre mim", fixado: true }, { t: "Quais alimentos cortar se você quiser...", fixado: false }];
const anteriores = () => { const u = St.S.ui; if (!Array.isArray(u.gradeAnt)) u.gradeAnt = ANTES.map(a => ({ ...a, img: "" })); return u.gradeAnt; };
async function tile(cv, item) {
  const w = 540, h = 720; cv.width = w; cv.height = h; const ctx = cv.getContext("2d");
  const off = document.createElement("canvas");
  if (item.tipo === "antes") {
    const img = await bitmap(item.a.img);
    if (img) cobre(ctx, img, w, h); else { ctx.fillStyle = "#6b5546"; ctx.fillRect(0, 0, w, h); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `600 34px ${SANS}`; let y = h / 2 - 40; for (const l of linhas(ctx, item.a.t, 440)) { ctx.fillText(l, w / 2, y); y += 44; } ctx.font = `500 22px ${SANS}`; ctx.globalAlpha = .8; ctx.fillText("toque para pôr o print", w / 2, y + 30); ctx.globalAlpha = 1; }
    return;
  }
  const p = item.p;
  if (p.f === "C" && (p.slides || []).length) {
    const A = atual(p); await desenha(off, p, A.slides[0], 0, A.slides.length);
    const cw = off.height * 3 / 4; ctx.drawImage(off, (off.width - cw) / 2, 0, cw, off.height, 0, 0, w, h); return;
  }
  if (p.f === "R" && p.capaCfg) { await desenhaCapa(off, p); ctx.drawImage(off, 0, GY0, RW, GY1 - GY0, 0, 0, w, h); return; }
  // ainda sem capa: mostra como vai ficar o título, com aviso
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#5a4234"); g.addColorStop(1, "#2a1f19"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff"; ctx.font = `italic 500 52px ${SERIF}`;
  const ls = linhas(ctx, limpa(p.t), 460); let y = h / 2 - (ls.length - 1) * 28; for (const l of ls) { ctx.fillText(l, w / 2, y); y += 56; }
  ctx.fillStyle = "#e3cdb6"; ctx.font = `600 20px ${SANS}`; espacado(ctx, p.f === "P" ? "FOTO SUA" : "FALTA A CAPA", w / 2, h - 60, 4);
}
export async function grade() {
  await fontes(); await carregaOpcoes();
  let qtd = 12;
  const lista = () => {
    const prox = sorted().filter(p => p.status !== "postado" && p.d >= St.today()).slice(0, qtd).reverse();
    const feitos = sorted().filter(p => p.status === "postado").reverse();
    const ant = anteriores();
    // no Instagram o fixado aparece primeiro; depois do mais novo para o mais antigo
    return [...ant.filter(a => a.fixado).map(a => ({ tipo: "antes", a })), ...prox.map(p => ({ tipo: "post", p, futuro: true })), ...feitos.map(p => ({ tipo: "post", p })), ...ant.filter(a => !a.fixado).map(a => ({ tipo: "antes", a }))];
  };
  const corpo = () => { const L = lista(); return `<p class="small muted" style="margin-top:8px">Assim vai ficar o seu perfil com os próximos posts. Toque num quadrinho para criar ou ajustar a capa.</p>
    <div class="seg" style="margin:6px 0">${[9, 12, 18].map(n => `<button type="button" data-q="${n}" class="${qtd === n ? "on" : ""}">Próximos ${n}</button>`).join("")}</div>
    <div class="ggrid">${L.map((it, i) => `<button type="button" class="gt" data-g="${i}" aria-label="${esc(it.tipo === "antes" ? it.a.t : it.p.t)}"><canvas data-gc="${i}"></canvas>${it.tipo === "antes" ? `<small>${it.a.fixado ? "fixado · " : ""}já no perfil</small>` : it.futuro ? `<small>${esc(it.p.d.slice(8, 10) + "/" + it.p.d.slice(5, 7))}</small>` : ""}</button>`).join("")}</div>
    <div class="card" style="margin-top:12px"><b>Regra da grade bonita</b>
      <p class="small" style="margin-top:6px">Reels: sua foto com o título em branco, como os posts que você já tem. Carrossel: capa clara em nude ou marfim. Assim a grade alterna foto e cor e fica organizada como uma revista.</p>
      <p class="small">Use sempre a mesma fonte e a mesma posição de título. Uma foto sua na capa do carrossel de vez em quando deixa tudo mais pessoal.</p></div>
    <input type="file" id="gin" accept="image/*" hidden>`; };
  let alvo = null;
  const pinta = el => { const L = lista(); $$("[data-gc]", el).forEach(cv => tile(cv, L[Number(cv.dataset.gc)])); };
  const s = sheet({ title: "Minha grade do Instagram", body: corpo(), onMount: el => {
    pinta(el);
    el.onclick = e => {
      const q = e.target.closest("[data-q]"); if (q) { qtd = Number(q.dataset.q); return s.update(corpo()); }
      const g = e.target.closest("[data-g]"); if (!g) return; const it = lista()[Number(g.dataset.g)];
      if (it.tipo === "antes") { alvo = it.a; return $("#gin", el).click(); }
      const p = it.p, volta = () => s.update(corpo());
      if (p.f === "C") return import("./carrossel.js").then(m => m.montar(p));
      if (p.f === "R") return capa(p, volta);
      import("./content.js").then(m => m.openPost(p.id, volta));
    };
    $("#gin", el).onchange = async e => {
      const f = e.target.files[0]; if (!f || !alvo) return; const id = St.uid("img");
      try { await blobSet(id, f); } catch (er) { return St.avisarErro(er); }
      alvo.img = id; St.save(); e.target.value = ""; s.update(corpo());
    };
  } });
}

// ---------- stories do dia ----------
function aspas(st, palavra) {
  const t = String(st || ""); const i = t.toLowerCase().indexOf(palavra); if (i < 0) return "";
  const m = t.slice(i).match(/["“']([^"”']{4,120})["”']/); return m ? m[1] : "";
}
function cfgStories(p) {
  if (p.storiesCfg) return p.storiesCfg;
  const tema = (PIL[p.p] || ["alimentação"])[0].toLowerCase();
  const enq = aspas(p.st, "enquete") || aspas(p.st, "pergunt") || `Você já pensou sobre ${tema}?`;
  const cx = aspas(p.st, "caixinha") || `Qual é a sua maior dúvida sobre ${tema}?`;
  return (p.storiesCfg = { novo: { txt: p.t || "", cor: "nude" }, enquete: { txt: enq, cor: "marfim" }, caixinha: { txt: cx, cor: "escuro" } });
}
const TIPOS = { novo: ["Post novo", "POST NOVO NO PERFIL"], enquete: ["Enquete", "ENQUETE"], caixinha: ["Caixinha", "CAIXINHA DE PERGUNTAS"] };
async function desenhaStory(cv, k, c) {
  const ctx = cv.getContext("2d"); cv.width = RW; cv.height = RH;
  let [bg, tinta, acento] = CORES[c.cor] || CORES.nude;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, RW, RH);
  const img = await bitmap(c.foto);
  if (img) { cobre(ctx, img, RW, RH, 0.4); ctx.fillStyle = "rgba(25,18,14,.55)"; ctx.fillRect(0, 0, RW, RH); tinta = "#f8f3ec"; acento = "#e3cdb6"; }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = acento; ctx.font = `600 26px ${SANS}`; espacado(ctx, TIPOS[k][1], RW / 2, 330, 8);
  ctx.fillStyle = tinta; const tam = k === "novo" ? 120 : 92; ctx.font = `italic 500 ${tam}px ${SERIF}`;
  const ls = linhas(ctx, limpa(c.txt), 900); let y = k === "novo" ? RH / 2 - 120 - (ls.length - 1) * tam * 0.55 : 470;
  for (const l of ls) { ctx.fillText(l, RW / 2, y); y += tam * 1.1; }
  ctx.strokeStyle = acento; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(RW / 2 - 50, y + 20); ctx.lineTo(RW / 2 + 50, y + 20); ctx.stroke();
  ctx.fillStyle = acento; ctx.font = `500 34px ${SANS}`;
  if (k === "novo") ctx.fillText("Vem ver no feed", RW / 2, y + 90);
  ctx.font = `600 24px ${SANS}`; espacado(ctx, "@" + (St.S.perfil.instagram || "").toUpperCase(), RW / 2, RH - 230, 6);
}
export async function stories(p) {
  await fontes(); const C = cfgStories(p); let alvo = "";
  const dica = { novo: "No Instagram: poste esta imagem nos stories e ponha a figurinha de <b>Link</b> ou <b>Menção</b> apontando para o post.", enquete: "No Instagram: poste esta imagem e coloque a figurinha de <b>Enquete</b> no espaço vazio do meio.", caixinha: "No Instagram: poste esta imagem e coloque a figurinha de <b>Perguntas</b> no espaço vazio do meio." };
  const corpo = () => `<p class="small muted" style="margin-top:8px">Três stories prontos para o dia deste post, no estilo da sua marca. Mude o texto, a cor ou ponha uma foto sua de fundo.</p>
    ${p.st ? `<div class="hint small"><b>Ideia do dia:</b> ${esc(p.st)}</div>` : ""}
    ${Object.keys(TIPOS).map(k => `<div class="card" style="padding:10px"><b>${TIPOS[k][0]}</b>
      <canvas data-sc="${k}" style="width:60%;max-width:240px;aspect-ratio:9/16;border-radius:12px;display:block;margin:8px auto;background:#ecdfd3"></canvas>
      <textarea data-st="${k}" rows="2" aria-label="Texto do story ${TIPOS[k][0]}">${esc(C[k].txt)}</textarea>
      <div class="row wrapr" style="gap:6px;margin-top:6px">${Object.keys(CORES).map(c => `<button type="button" class="pill o" data-sco="${c}" data-k="${k}" style="min-height:36px"><i style="width:14px;height:14px;border-radius:50%;background:${CORES[c][0]};border:1px solid #0002;display:inline-block;margin-right:6px"></i>${NCOR[c]}</button>`).join("")}
        <button type="button" class="btn sec sm" data-sf="${k}">${ic("imagem")} ${C[k].foto ? "Trocar foto" : "Foto de fundo"}</button>${C[k].foto ? `<button type="button" class="btn sec sm" data-ssf="${k}">Tirar foto</button>` : ""}</div>
      <p class="small muted" style="margin:6px 0 0">${dica[k]}</p></div>`).join("")}
    <input type="file" id="sin" accept="image/*" hidden>`;
  let tm = 0;
  const s = sheet({ title: "Stories do dia", body: corpo(), foot: `<button class="btn block" id="salvar">${ic("baixar")} Salvar os 3 stories</button>`, onMount: el => {
    $$("[data-sc]", el).forEach(cv => desenhaStory(cv, cv.dataset.sc, C[cv.dataset.sc]));
    el.oninput = e => { const k = e.target.dataset.st; if (!k) return; C[k].txt = e.target.value; St.save(); clearTimeout(tm); tm = setTimeout(() => desenhaStory($(`[data-sc="${k}"]`, el), k, C[k]), 200); };
    el.onclick = async e => {
      const co = e.target.closest("[data-sco]"); if (co) { const k = co.dataset.k; C[k].cor = co.dataset.sco; St.save(); return desenhaStory($(`[data-sc="${k}"]`, el), k, C[k]); }
      const f = e.target.closest("[data-sf]"); if (f) { alvo = f.dataset.sf; return $("#sin", el).click(); }
      const sf = e.target.closest("[data-ssf]"); if (sf) { delete C[sf.dataset.ssf].foto; St.save(); return s.update(corpo()); }
      if (e.target.closest("#salvar")) { const files = []; for (const k of Object.keys(TIPOS)) { const cv = document.createElement("canvas"); await desenhaStory(cv, k, C[k]); files.push(await paraArquivo(cv, `story-${k}-${slugT(p.t)}.jpg`)); } return compartilhar(files, "Stories prontos! Escolha Salvar imagens."); }
    };
    $("#sin", el).onchange = async e => {
      const file = e.target.files[0]; if (!file || !alvo) return; const id = St.uid("img");
      try { await blobSet(id, file); } catch (er) { return St.avisarErro(er); }
      C[alvo].foto = id; St.save(); e.target.value = ""; s.update(corpo());
    };
  } });
}
