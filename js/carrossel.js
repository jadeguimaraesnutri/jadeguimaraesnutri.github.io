// Montar carrossel no próprio app: os slides já vêm prontos com o texto do post, no estilo da marca.
// Tudo é editável: texto, cor de fundo e foto (da galeria dela). No fim, salva as imagens prontas para postar.
import * as St from "./store.js";
import { esc, $, $$, sheet, toast, download, copy, ask } from "./ui.js";
import { blobGet, blobSet } from "./db.js";
import { ic } from "./icons.js";

const W = 1080, H = 1350;
export const CORES = { nude: ["#ecdfd3", "#2a1f19", "#96745c"], marfim: ["#f8f3ec", "#2a1f19", "#96745c"], escuro: ["#2a1f19", "#f8f3ec", "#c9ad95"], salvia: ["#dfe2d3", "#2a1f19", "#6e7a5a"] };
export const SERIF = '"Cormorant Garamond", Georgia, serif', SANS = '-apple-system, system-ui, "Segoe UI", Roboto, sans-serif';
export const limpa = t => String(t || "").replace(/\p{Extended_Pictographic}|️/gu, "").trim();

export function linhas(ctx, txt, max) {
  const out = [];
  for (const par of String(txt).split("\n")) { let l = ""; for (const w of par.split(/\s+/).filter(Boolean)) { const t = l ? l + " " + w : w; if (ctx.measureText(t).width <= max) l = t; else { if (l) out.push(l); l = w; } } if (l) out.push(l); }
  return out;
}
export function espacado(ctx, txt, x, y, tr) { const ws = [...txt].map(c => ctx.measureText(c).width); let cx = x - (ws.reduce((a, b) => a + b, 0) + tr * (ws.length - 1)) / 2; ctx.textAlign = "left"; [...txt].forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + tr; }); ctx.textAlign = "center"; }

// desenha um slide no canvas (tamanho do Instagram 1080x1350)
export async function desenha(cv, p, s, i, n) {
  const ctx = cv.getContext("2d"); cv.width = W; cv.height = H;
  const tipo = i === 0 ? "capa" : i === n - 1 ? "final" : "meio";
  const cor = CORES[s.cor || (tipo === "final" ? "escuro" : i % 2 ? "marfim" : "nude")] || CORES.nude;
  let [bg, tinta, acento] = cor;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  if (s.foto) {
    const b = await blobGet(s.foto).catch(() => null);
    if (b) {
      const img = await createImageBitmap(b).catch(() => null);
      if (img) {
        const r = Math.max(W / img.width, H / img.height), w = img.width * r, h = img.height * r;
        ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
        const g = ctx.createLinearGradient(0, H * 0.25, 0, H); g.addColorStop(0, "rgba(25,18,14,0.05)"); g.addColorStop(1, "rgba(25,18,14,0.78)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); tinta = "#f8f3ec"; acento = "#e3cdb6";
      }
    }
  }
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = tinta;
  const arroba = "@" + (St.S.perfil.instagram || "").toUpperCase();
  const texto = limpa(s.txt);
  if (tipo === "capa") {
    ctx.fillStyle = acento; ctx.font = `600 24px ${SANS}`; espacado(ctx, (St.S.perfil.nome || "").toUpperCase() + " · NUTRIÇÃO", W / 2, 140, 6);
    ctx.fillStyle = tinta; ctx.font = `italic 500 116px ${SERIF}`;
    const ls = linhas(ctx, texto || limpa(p.t), 900); let y = (s.foto ? H * 0.62 : H / 2 - 40) - (ls.length - 1) * 60;
    for (const l of ls) { ctx.fillText(l, W / 2, y); y += 120; }
    ctx.font = `600 24px ${SANS}`; espacado(ctx, "DESLIZE", W / 2, 1180, 8);
  } else if (tipo === "meio") {
    const m = texto.match(/^\s*(\d+)[.)]\s*([\s\S]*)$/), r = !m && texto.match(/^\s*(Mito|Verdade)\s*:\s*([\s\S]*)$/i);
    const num = m ? m[1] : r ? r[1][0].toUpperCase() + r[1].slice(1).toLowerCase() : "", corpo = m ? m[2] : r ? r[2].charAt(0).toUpperCase() + r[2].slice(1) : texto;
    const tam = corpo.length < 70 ? 62 : corpo.length < 140 ? 54 : 46;
    ctx.font = `600 ${tam}px ${SANS}`; const ls = linhas(ctx, corpo, 880), lh = tam * 1.32;
    let y = (s.foto ? H * 0.68 : H / 2) - ((num ? 200 : 0) + ls.length * lh) / 2;
    if (num) { ctx.fillStyle = acento; ctx.font = `italic 500 ${r ? 120 : 190}px ${SERIF}`; ctx.fillText(r ? num : num.padStart(2, "0"), W / 2, y + 80); y += 200; }
    ctx.fillStyle = tinta; ctx.font = `600 ${tam}px ${SANS}`; for (const l of ls) { ctx.fillText(l, W / 2, y + lh / 2); y += lh; }
  } else {
    ctx.font = `italic 500 86px ${SERIF}`; const ls = linhas(ctx, texto, 880); let y = H / 2 - ls.length * 46 - 60;
    for (const l of ls) { ctx.fillText(l, W / 2, y); y += 94; }
    y += 50; ctx.strokeStyle = acento; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W / 2 - 50, y); ctx.lineTo(W / 2 + 50, y); ctx.stroke();
    ctx.fillStyle = acento; ctx.font = `500 36px ${SANS}`; ctx.fillText("Salve para consultar depois", W / 2, y + 70); ctx.fillText("Agende sua consulta pelo link da bio", W / 2, y + 124);
  }
  ctx.fillStyle = acento; ctx.font = `600 22px ${SANS}`; espacado(ctx, arroba, W / 2, 1268, 5);
  for (let k = 0; k < n; k++) { ctx.beginPath(); ctx.arc(W / 2 - (n - 1) * 11 + k * 22, 1302, 5, 0, 7); ctx.fillStyle = k === i ? tinta : acento; ctx.globalAlpha = k === i ? 1 : 0.4; ctx.fill(); ctx.globalAlpha = 1; }
}

// 5 opções por carrossel: a 1 é o texto original do post; as outras 4 vêm de data/opcoes.json.
// Cada opção guarda as próprias edições (texto, cor, foto, legenda) e nada se perde ao trocar de opção.
let OPS = null;
export async function carregaOpcoes() {
  if (OPS) return OPS;
  try { const r = await fetch("data/opcoes.json"); OPS = r.ok ? await r.json() : {}; } catch (e) { OPS = {}; }
  return OPS;
}
const nomeOp = (p, k) => k === 0 ? "Original" : (((OPS || {})[p.opk || p.t] || [])[k - 1] || {}).n || `Opção ${k + 1}`;
function modelo(p, k) { const o = ((OPS || {})[p.opk || p.t] || [])[k - 1]; return o ? { slides: o.s.map(txt => ({ txt })), leg: o.l || "" } : null; }
export function atual(p) {
  const k = Number(p.opSel) || 0;
  if (k === 0) return { k, slides: p.slides, get leg() { return p.leg || ""; }, set leg(v) { p.leg = v; } };
  p.ops = p.ops || {};
  if (!p.ops[k]) { const m = modelo(p, k); if (!m) { p.opSel = 0; return atual(p); } p.ops[k] = m; }
  return { k, slides: p.ops[k].slides, get leg() { return p.ops[k].leg || ""; }, set leg(v) { p.ops[k].leg = v; } };
}

export async function montar(p) {
  if (!p.slides || !p.slides.length) return toast("Este post não tem slides.");
  try { await Promise.all([document.fonts.load(`italic 500 100px "Cormorant Garamond"`), document.fonts.load(`500 40px "Cormorant Garamond"`)]); } catch (e) {}
  await carregaOpcoes();
  const total = 1 + (((OPS || {})[p.opk || p.t]) || []).length;
  const nomeCor = { nude: "Nude", marfim: "Marfim", escuro: "Escuro", salvia: "Sálvia" };
  const corpo = () => {
    const A = atual(p), n = A.slides.length;
    return `${total > 1 ? `<p class="small muted" style="margin:8px 0 6px"><b>${total} opções prontas.</b> São sugestões para inspirar: troque as palavras pelas suas, conte do seu jeito e ponha uma foto sua na capa. Cada opção guarda as suas mudanças.</p>
      <div class="seg wrapseg" style="margin-bottom:6px">${Array.from({ length: total }, (_, k) => `<button type="button" data-op="${k}" class="${k === A.k ? "on" : ""}">${k + 1} · ${esc(nomeOp(p, k))}</button>`).join("")}</div>` : `<p class="small muted" style="margin-top:8px">Os slides já vêm prontos no estilo da sua marca. Toque no texto para mudar, troque a cor ou coloque uma foto sua.</p>`}
    ${A.slides.map((s, i) => `<div class="card" style="padding:10px" data-sl="${i}">
      <div class="row"><div class="small sp" style="font-weight:700">Slide ${i + 1} de ${n}${i === 0 ? " · capa" : i === n - 1 ? " · final" : ""}</div>${n > 2 ? `<button type="button" class="btn sec sm" data-rm="${i}" aria-label="Tirar slide ${i + 1}">${ic("fechar")}</button>` : ""}</div>
      <canvas data-cv="${i}" style="width:100%;aspect-ratio:4/5;border-radius:12px;display:block;background:#ecdfd3;margin-top:6px"></canvas>
      <textarea data-tx="${i}" rows="2" style="margin-top:8px" aria-label="Texto do slide ${i + 1}">${esc(s.txt)}</textarea>
      <div class="row wrapr" style="gap:6px;margin-top:6px">
        ${Object.keys(CORES).map(c => `<button type="button" class="pill o" data-cor="${c}" data-i="${i}" style="min-height:36px"><i style="width:14px;height:14px;border-radius:50%;background:${CORES[c][0]};border:1px solid #0002;display:inline-block;margin-right:6px"></i>${nomeCor[c]}</button>`).join("")}
        <button type="button" class="btn sec sm" data-foto="${i}">${ic("imagem")} ${s.foto ? "Trocar foto" : i === 0 ? "Pôr foto sua" : "Pôr foto"}</button>${s.foto ? `<button type="button" class="btn sec sm" data-semfoto="${i}">Tirar foto</button>` : ""}
      </div></div>`).join("")}
    <button type="button" class="btn sec block" id="addsl">＋ Slide</button>
    <div class="card" style="margin-top:10px"><b>Legenda desta opção</b>
      <textarea id="legop" rows="4" style="margin-top:6px" aria-label="Legenda">${esc(A.leg)}</textarea>
      <div class="row wrapr" style="gap:6px;margin-top:6px"><button type="button" class="btn sec sm" id="cpleg">${ic("copiar")} Copiar legenda</button>${A.k > 0 ? `<button type="button" class="btn sec sm" id="reset">Voltar ao texto sugerido</button>` : ""}</div></div>
    <input type="file" id="fotoin" accept="image/*" hidden>`;
  };
  let alvo = -1, tm = 0;
  const desenhaTodos = el => { const A = atual(p); $$("[data-cv]", el).forEach(cv => { const i = Number(cv.dataset.cv); desenha(cv, p, A.slides[i], i, A.slides.length); }); };
  const rodape = () => `<button class="btn block" id="salvar">${ic("baixar")} Salvar as ${atual(p).slides.length} imagens</button>`;
  const refaz = () => s.update(corpo(), rodape());
  const s = sheet({ title: "Montar carrossel", body: corpo(), foot: rodape(),
    onMount: el => {
      desenhaTodos(el);
      el.oninput = e => {
        if (e.target.id === "legop") { atual(p).leg = e.target.value; St.save(); return; }
        const t = e.target.dataset.tx; if (t === undefined) return;
        const A = atual(p), i = Number(t); A.slides[i].txt = e.target.value; St.save();
        clearTimeout(tm); tm = setTimeout(() => { const cv = $(`[data-cv="${i}"]`, el); if (cv) desenha(cv, p, A.slides[i], i, A.slides.length); }, 250);
      };
      el.onclick = async e => {
        const A = atual(p);
        const op = e.target.closest("[data-op]"); if (op) { p.opSel = Number(op.dataset.op); St.save(); return refaz(); }
        const c = e.target.closest("[data-cor]"); if (c) { const i = Number(c.dataset.i); A.slides[i].cor = c.dataset.cor; St.save(); return desenha($(`[data-cv="${i}"]`, el), p, A.slides[i], i, A.slides.length); }
        const f = e.target.closest("[data-foto]"); if (f) { alvo = Number(f.dataset.foto); return $("#fotoin", el).click(); }
        const sf = e.target.closest("[data-semfoto]"); if (sf) { delete A.slides[Number(sf.dataset.semfoto)].foto; St.save(); return refaz(); }
        const rm = e.target.closest("[data-rm]"); if (rm) { if (A.slides.length <= 2) return; A.slides.splice(Number(rm.dataset.rm), 1); St.save(); return refaz(); }
        if (e.target.closest("#addsl")) { A.slides.splice(Math.max(1, A.slides.length - 1), 0, { txt: "Escreva aqui" }); St.save(); refaz(); return; }
        if (e.target.closest("#cpleg")) return copy(`${A.leg}\n\n${p.tags || ""}`.trim(), "Legenda copiada");
        if (e.target.closest("#reset")) { if (!(await ask("Voltar ao texto sugerido desta opção?", { ok: "Voltar", detail: "As suas mudanças nesta opção serão trocadas pelo texto original da sugestão. As outras opções não mudam." }))) return; delete p.ops[A.k]; St.save(); return refaz(); }
        if (e.target.closest("#salvar")) return salvar(p, A.slides);
      };
      $("#fotoin", el).onchange = async e => {
        const file = e.target.files[0]; if (!file || alvo < 0) return;
        const id = St.uid("img"); try { await blobSet(id, file); } catch (er) { return St.avisarErro(er); }
        const A = atual(p); if (A.slides[alvo]) A.slides[alvo].foto = id; St.save(); e.target.value = ""; refaz();
      };
    } });
}

async function salvar(p, slides) {
  toast("Preparando as imagens…");
  const files = [], n = slides.length;
  for (let i = 0; i < n; i++) {
    const cv = document.createElement("canvas"); await desenha(cv, p, slides[i], i, n);
    const b = await new Promise(r => cv.toBlob(r, "image/jpeg", 0.92));
    files.push(new File([b], `carrossel-${String(i + 1).padStart(2, "0")}.jpg`, { type: "image/jpeg" }));
  }
  if (navigator.canShare && navigator.canShare({ files })) {
    try { await navigator.share({ files }); return toast("Pronto! Escolha Salvar imagens ou abra no Instagram."); } catch (e) { if (e.name === "AbortError") return; }
  }
  for (const f of files) { download(f, f.name); await new Promise(r => setTimeout(r, 350)); }
  toast("Imagens salvas");
}
