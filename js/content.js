// Tudo sobre os posts: rótulos, pop-up do dia (roteiro em tópicos), gravação, postar, agendar.
import * as St from "./store.js";
import { esc, nl2br, $, $$, sheet, swapSheet, closeSheet, toast, copy, ask, fmtDL, fmtD, wd, field, select, formData, shareFile, download, waShare, term, pd } from "./ui.js";
import { blobGet, blobSet } from "./db.js";
import { ic } from "./icons.js";

export const PIL = { rel: ["Relação com a comida", "#b5651d"], ciclo: ["Ciclo e hormônios", "#c2456b"], nutri: ["Nutrientes", "#3f7a2e"], comida: ["Comida de verdade", "#b8860b"], vida: ["Bastidores e consulta", "#3d6f8c"] };
export const FMT = { R: "Reels", C: "Carrossel", P: "Post + stories" };
export const STATUS = { planejado: ["Planejado", ""], gravado: ["Gravado", "half"], editado: ["Editado", "half"], agendado: ["Agendado", "half"], postado: ["Postado", "done"] };
export const CEN = {
  casa: ["Canto falado em casa", "Parede clara ou armário de madeira ao fundo. Luz da janela DE FRENTE para você (nunca de costas). Celular no tripé na altura dos olhos, do peito para cima, microfone de lapela."],
  cozinha: ["Bancada da cozinha", "Ingredientes já em potinhos, tábua de madeira, bancada limpa. Câmera de cima para o passo a passo e de frente para a fala. Luz natural de lado."],
  mesa: ["Mesa posta", "Plantas, flores, louça simples e luz de janela, como na sua foto fixada. Ótima para capas de carrossel e começos de vídeo."],
  feira: ["Feira e rua", "Feira de São Joaquim ou do bairro, de manhã cedo. Câmera na mão, planos curtos de 2–3 s. Peça licença antes de filmar pessoas. Grave a narração depois, em casa."],
  praia: ["Praia e natureza", "Porto da Barra ou Rio Vermelho no fim da tarde, ou suas imagens da Chapada. O vento estraga o áudio: filme só imagens e grave a voz depois."],
  consultorio: ["Consultório", "Centro Médico Alexander Fleming. Mesa de atendimento, plantas, materiais. Nenhum paciente identificável em cena."],
  rua: ["Festa e rua", "Bonfim, Rio Vermelho, Carnaval. Câmera na mão, planos curtos, muita cor. Narração gravada depois."]
};
export const pil = p => PIL[p] || ["Conteúdo", "#b8860b"];
export const sorted = () => [...St.S.posts].sort((a, b) => (a.d + (a.h || "")).localeCompare(b.d + (b.h || "")));
// ---------- carrossel: o que fazer e onde buscar cada coisa ----------
function guiaCarrossel() {
  return `<div class="hint small guia" style="margin:8px 0"><b>Como montar em 10 minutos</b><br>
    <b>Jeito mais rápido:</b> toque em <b>Montar carrossel no app</b>. São 5 opções prontas no estilo da sua marca, para inspirar: escolha uma, ajuste com as suas palavras, ponha suas fotos e salve.<br><br><b>Ou no Canva:</b><br>1. Toque em <b>Montar no Canva</b>: os textos dos slides já vão copiados e o Canva abre.<br>
    2. No Canva, escolha um modelo de <b>carrossel do Instagram (4:5)</b>. Use sempre o mesmo modelo: vira a sua identidade.<br>
    3. Em cada slide, toque em <b>Copiar texto</b> aqui e cole lá.<br>
    4. Para as imagens, use os botões de cada slide: <b>foto sua</b> ou <b>buscar foto grátis</b> já com a busca pronta.<br>
    5. Baixe como PNG, poste e toque em <b>Copiar legenda</b>.</div>`;
}
function ondeBuscar(s, i) {
  const v = String(s.visual || ""), bts = [`<button type="button" class="btn sec sm" data-cps="${i}">${ic("copiar")} Copiar texto</button>`];
  const qs = [...v.matchAll(/'([^']{3,60})'/g)].map(m => m[1]);
  if (/banco/i.test(v) && qs.length) {
    const q = encodeURIComponent(qs[0]);
    bts.push(`<a class="btn sec sm" href="https://www.pexels.com/pt-br/procurar/${q}/" target="_blank" rel="noopener">${ic("imagem")} Foto grátis (Pexels)</a>`, `<a class="btn sec sm" href="https://unsplash.com/s/fotos/${q}" target="_blank" rel="noopener">${ic("buscar")} Unsplash</a>`);
  }
  const dica = /foto dela|foto sua/i.test(v) ? "Use uma foto sua: tire no cenário e com a roupa indicados acima, com luz de janela." : /fundo liso|cor da marca/i.test(v) ? "Fundo liso na cor da sua marca, só com a frase no centro." : /ilustra/i.test(v) ? "No Canva, busque em Elementos por um desenho simples desse tema." : "";
  return `<div class="row wrapr" style="gap:6px;margin-top:6px">${bts.join("")}</div>${dica ? `<p class="small muted" style="margin:6px 0 0">${dica}</p>` : ""}`;
}
export const scriptText = p => (p.cenas || []).map(c => c.fala).filter(Boolean).join("\n\n") || (p.slides || []).map(s => s.txt).join("\n\n");

export function postRow(p) {
  const [pn, pc] = pil(p.p); const [sl, cls] = STATUS[p.status] || STATUS.planejado; const d = pd(p.d);
  return `<button class="it" data-post="${esc(p.id)}" style="--pc:${pc}"><span class="d"><b>${d.getDate()}</b>${wd(p.d)}</span><span class="t"><b>${esc(p.t)}</b><small>${FMT[p.f] || ""} · ${esc(p.h || "")} · ${esc(pn)}</small></span><span class="st ${cls}" title="${sl}">${cls === "done" ? ic("ok") : cls ? "•" : ""}</span></button>`;
}

// ---------- pop-up do post ----------
export function openPost(id, onChange, swap = false) {
  const p = St.byId(St.S.posts, id); if (!p) return;
  const [pn, pc] = pil(p.p); const cen = CEN[p.cen] || [p.cen || "—", ""];
  const scenes = (p.cenas || []).map((c, i) => `<div class="scene"><div class="tt">Cena ${i + 1} · ${esc(c.tempo || "")}</div><dl class="kv">
      ${c.fala ? `<dt>Fala</dt><dd>${nl2br(c.fala)}</dd>` : ""}${c.tela ? `<dt>Texto na tela</dt><dd>${nl2br(c.tela)}</dd>` : ""}
      ${c.enq ? `<dt>Câmera</dt><dd>${nl2br(c.enq)}</dd>` : ""}${c.banco ? `<dt>Banco de imagens</dt><dd>${nl2br(c.banco)}</dd>` : ""}</dl></div>`).join("");
  const slides = (p.f === "C" && (p.slides || []).length ? guiaCarrossel() : "") + (p.slides || []).map((s, i) => `<div class="scene"><div class="tt">${p.f === "P" ? "Item" : "Slide"} ${i + 1}</div><dl class="kv"><dt>Texto</dt><dd>${nl2br(s.txt)}</dd>${s.visual ? `<dt>Visual</dt><dd>${nl2br(s.visual)}</dd>` : ""}</dl>${ondeBuscar(s, i)}</div>`).join("");
  const body = `<div style="--pc:${pc}">
    <div class="chips" style="margin-top:8px"><span class="pill">${esc(pn)}</span><span class="pill o">${FMT[p.f] || ""}</span><span class="pill o">${esc(fmtDL(p.d))} · ${esc(p.h || "")}</span><span class="pill o">${(STATUS[p.status] || STATUS.planejado)[0]}</span>${p.ia_gerado ? `<span class="pill o">Feito com apoio de IA</span>` : ""}</div>
    <h2 style="margin:12px 0 6px">${esc(p.t)}</h2>
    <p style="font-size:18px;border-left:4px solid ${pc};padding-left:12px">“${esc(p.g)}”</p>
    ${p.obj ? `<p class="muted"><b>Objetivo:</b> ${esc(p.obj)}</p>` : ""}
    <div class="grid2" style="margin:12px 0">
      ${p.f === "R" ? `<button class="btn" data-a="gravar">${ic("camera")} Gravar com teleprompter</button><button class="btn sec" data-a="camera">${ic("celular")} Câmera do celular</button><button class="btn sec" data-a="capa">${ic("imagem")} Capa do Reels</button>` : `${p.f === "C" && (p.slides || []).length ? `<button class="btn" data-a="montar" style="grid-column:1/-1">${ic("grade")} Montar carrossel no app (5 opções prontas)</button>` : ""}<button class="btn${p.f === "C" ? " sec" : ""}" data-a="canva">${ic("paleta")} Montar no Canva</button><button class="btn sec" data-a="bancos">${ic("imagem")} Bancos de imagens</button>`}
      <button class="btn sec" data-a="editar-video">${ic("editar_video")} Editar vídeo</button>
      <button class="btn sec" data-a="postar">${ic("enviar")} Postar agora</button>
      <button class="btn sec" data-a="agendar">${ic("relogio")} Agendar no Instagram</button>
      <button class="btn sec" data-a="copiar">${ic("copiar")} Copiar legenda</button>
      <button class="btn sec" data-a="stories">${ic("celular")} Stories do dia</button>
      ${p.status === "postado" ? `<button class="btn sec" data-a="res">${ic("grafico")} ${p.res ? "Ver/editar resultados" : "Anotar resultados"}</button>` : ""}
    </div>
    <div class="step"><span>1</span><div><b>Cenário: ${esc(cen[0])}</b><p class="muted">${esc(cen[1])}</p>${p.roupa ? `<p><b>Roupa:</b> ${esc(p.roupa)}</p>` : ""}</div></div>
    <div class="step"><span>2</span><div><b>${p.f === "R" ? "Roteiro do vídeo" : p.f === "C" ? "Slides do carrossel" : "Post e stories"}</b>${scenes}${slides}</div></div>
    <div class="step"><span>3</span><div><b>Legenda pronta</b><div class="card" style="margin:6px 0"><p>${nl2br(p.leg)}</p><p style="color:var(--leaf);font-weight:600;overflow-wrap:anywhere">${esc(p.tags || "")}</p></div></div></div>
    <div class="step"><span>4</span><div><b>Stories do dia</b><p>${nl2br(p.st || "")}</p></div></div>
    ${p.ia ? `<div class="hint"><b>Atalho:</b> ${esc(p.ia)}</div>` : ""}
    <div id="pvid"></div>
    <label class="ck" style="margin-top:10px"><input type="checkbox" data-a="feito" ${p.status === "postado" ? "checked" : ""}> Já postei</label>
    <div class="row wrapr" style="margin-top:10px"><button class="btn sec sm" data-a="edit">${ic("lapis")} Editar texto</button><button class="btn sec sm" data-a="dup">Duplicar</button><button class="btn sec sm" data-a="mover">Mudar data</button><button class="btn sec sm" data-a="del" style="color:var(--red)">Excluir</button></div>
  </div>`;
  const s = (swap ? swapSheet : sheet)({ title: `${fmtD(p.d)} · ${FMT[p.f] || ""}`, body, onMount: el => {
    showVideoOf(p, $("#pvid", el));
    el.addEventListener("click", e => {
      const c = e.target.closest("[data-cps]"); if (c) { const sl = (p.slides || [])[Number(c.dataset.cps)]; if (sl) copy(sl.txt, `Texto do slide ${Number(c.dataset.cps) + 1} copiado`); return; }
      const a = e.target.closest("[data-a]"); if (!a || a.tagName === "INPUT") return; act(a.dataset.a, p, onChange);
    });
    el.addEventListener("change", e => { if (e.target.dataset.a === "feito") { p.status = e.target.checked ? "postado" : "planejado"; if (e.target.checked) p.postadoEm = St.nowISO(); St.save(); onChange && onChange(); toast(e.target.checked ? "Boa! Post marcado" : "Desmarcado"); } });
  } });
  return s;
}
async function showVideoOf(p, box) {
  if (!box || !p.videoId) return;
  const b = await blobGet(p.videoId); if (!b) return;
  const u = URL.createObjectURL(b);
  // libera a memória do vídeo quando a janela fechar
  const solta = new MutationObserver(() => { if (!box.isConnected) { URL.revokeObjectURL(u); solta.disconnect(); } });
  solta.observe(document.body, { childList: true, subtree: true });
  box.innerHTML = `<div class="card"><b>Vídeo deste post</b><video src="${u}" controls playsinline style="width:100%;max-height:50vh;border-radius:12px;margin-top:8px;background:#000"></video></div>`;
}
async function act(a, p, onChange) {
  const cap = `${p.leg || ""}\n\n${p.tags || ""}`.trim();
  if (a === "copiar") return copy(cap, "Legenda copiada! É só colar no Instagram");
  if (a === "gravar") return import("./recorder.js").then(m => m.record(p, () => { onChange && onChange(); openPost(p.id, onChange, true); }));
  if (a === "camera") return nativeCamera(p, onChange);
  if (a === "editar-video") { location.hash = "#/editor/novo/" + encodeURIComponent(p.id); return; }
  if (a === "montar") { import("./carrossel.js").then(m => m.montar(p)); return; }
  if (a === "capa") { import("./artes.js").then(m => m.capa(p, onChange)); return; }
  if (a === "stories") { import("./artes.js").then(m => m.stories(p)); return; }
  if (a === "res") { import("./resultados.js").then(m => m.anotar(p, () => { onChange && onChange(); openPost(p.id, onChange, true); })); return; }
  if (a === "canva") { copy((p.slides || []).map((s, i) => `Slide ${i + 1}: ${s.txt}`).join("\n\n"), "Textos dos slides copiados"); window.open("https://www.canva.com/create/instagram-posts/", "_blank", "noopener"); return; }
  if (a === "bancos") { location.hash = "#/bancos"; return; }
  if (a === "postar") return postNow(p, onChange);
  if (a === "agendar") return schedule(p, onChange);
  if (a === "edit") return editPost(p, () => { onChange && onChange(); openPost(p.id, onChange, true); });
  if (a === "dup") { const c = JSON.parse(JSON.stringify(p)); c.id = St.uid("p"); c.status = "planejado"; delete c.videoId; St.S.posts.push(c); St.save(); toast("Post duplicado"); onChange && onChange(); return; }
  if (a === "mover") return moveDate(p, onChange);
  if (a === "del") { if (await ask("Excluir este post?", { ok: "Excluir", danger: true, detail: "Você pode desfazer criando um post novo, mas o texto será perdido." })) { St.removeById(St.S.posts, p.id); St.save(); closeSheet(); onChange && onChange(); toast("Post excluído"); } }
}
function nativeCamera(p, onChange) {
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = "video/*"; inp.setAttribute("capture", "user");
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    const id = St.uid("v");
    try { await blobSet(id, f); } catch (e) { St.avisarErro(e); return; }
    p.videoId = id; if (p.status === "planejado") p.status = "gravado";
    St.S.editor.videos.push({ id, nome: `Gravação · ${p.t}`, criado: St.nowISO(), postId: p.id, tipo: f.type, tam: f.size });
    St.save(); toast("Vídeo guardado no app"); onChange && onChange(); closeSheet(); openPost(p.id, onChange, true);
  };
  sheet({ title: "Gravar com a câmera do celular", body: `<p style="margin-top:8px">A câmera do próprio celular grava com a <b>melhor qualidade possível</b>. Antes, confira uma vez:</p>
    <div class="card"><b>iPhone</b><p>Ajustes → Câmera → Gravar Vídeo → <b>1080p a 30 qps</b> (ou 4K a 30 qps). Ligue "Grade" em Ajustes → Câmera.</p><b>Android</b><p>Na câmera, toque na engrenagem → Tamanho do vídeo → <b>FHD 1080p 30fps</b> (ou UHD). Ligue as linhas de grade.</p></div>
    <div class="hint">Grave na <b>vertical</b>, com a câmera de trás se alguém puder segurar (tem mais qualidade). Fique 2 segundos parada antes e depois de falar.</div>`,
    foot: `<button class="btn block" id="go">Abrir a câmera</button>`, onMount: el => { $("#go", el).onclick = () => { inp.click(); }; } });
}
async function postNow(p, onChange) {
  const cap = `${p.leg || ""}\n\n${p.tags || ""}`.trim();
  await copy(cap, "Legenda copiada");
  const b = p.videoId ? await blobGet(p.videoId) : null;
  sheet({ title: "Postar no Instagram", body: `<div class="step"><span>1</span><div><b>A legenda já foi copiada</b><p>Quando o Instagram abrir, é só segurar no campo da legenda e tocar em <b>Colar</b>.</p></div></div>
    <div class="step"><span>2</span><div><b>${b ? "Toque em \"Enviar vídeo ao Instagram\"" : "Abra o Instagram e escolha o vídeo ou as imagens"}</b><p>${b ? "Vai aparecer a lista de apps do celular. Escolha <b>Instagram</b> → Reels." : "Seu post ainda não tem vídeo salvo no app, então escolha da galeria."}</p></div></div>
    <div class="step"><span>3</span><div><b>Depois de publicar</b><p>Volte aqui e marque "Já postei". Responda os comentários na primeira hora ${ic("mensagem")}</p></div></div>`,
    foot: `${b ? `<button class="btn" id="sh">Enviar vídeo ao Instagram</button>` : ""}<a class="btn ${b ? "sec" : ""}" href="https://www.instagram.com/" target="_blank" rel="noopener">Abrir Instagram</a>`,
    onMount: el => { const sh = $("#sh", el); if (sh) sh.onclick = async () => { await shareFile(b, `${p.d}-${slug(p.t)}.mp4`, cap); }; } });
}
export const slug = s => String(s || "video").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
function schedule(p, onChange) {
  const nuvem = St.S.nuvem.ativo && St.S.integ.instagram === "ok";
  sheet({ title: "Agendar no Instagram", body: `${field("dia", "Dia", p.d, { type: "date" })}${field("hora", "Horário", p.h || "19:00", { type: "time" })}
    ${nuvem ? `<div class="hint">A nuvem está ligada: na hora marcada o app publica sozinho, mesmo com o celular desligado.</div>` :
      `<div class="hint"><b>Como funciona agora:</b> o app avisa você no horário com o vídeo e a legenda prontos (um toque para postar). Para o Instagram publicar <b>sozinho</b>, use o agendador oficial da Meta abaixo, ou ative a publicação automática em Mais → Integrações → Instagram automático.</div>`}`,
    foot: `<button class="btn sec" id="meta">Agendador da Meta</button><button class="btn" id="ok">Agendar</button>`,
    onMount: el => {
      $("#ok", el).onclick = async () => {
        const f = formData(el); if (!f.dia || !f.hora) return toast("Escolha dia e horário");
        p.d = f.dia; p.h = f.hora; p.status = "agendado"; p.agendado = { quando: `${f.dia}T${f.hora}`, modo: nuvem ? "nuvem" : "lembrete" };
        St.save(); onChange && onChange();
        if (!nuvem && "Notification" in window && Notification.permission === "default") { try { if (await Notification.requestPermission() === "granted") { St.S.notif.ativo = true; St.save(); } } catch (e) {} }
        if (nuvem) { try { const m = await import("./cloud.js"); await m.scheduleInstagram(p); toast("Agendado! O Instagram vai publicar sozinho"); } catch (e) { toast("Não deu para agendar na nuvem: " + e.message, 4000); } }
        else toast("Agendado! Com o app aberto eu te aviso. Para garantir, use Agenda → Levar para o Google Agenda.", 5000);
        closeSheet(); openPost(p.id, onChange, true);
      };
      $("#meta", el).onclick = () => { copy(`${p.leg || ""}\n\n${p.tags || ""}`.trim(), "Legenda copiada"); window.open("https://business.facebook.com/latest/composer", "_blank", "noopener"); };
    } });
}
function moveDate(p, onChange) {
  sheet({ title: "Mudar data", body: `${field("dia", "Novo dia", p.d, { type: "date" })}${field("hora", "Horário", p.h || "19:00", { type: "time" })}`,
    foot: `<button class="btn block" id="ok">Salvar</button>`, onMount: el => { $("#ok", el).onclick = () => { const f = formData(el); if (f.dia) p.d = f.dia; if (f.hora) p.h = f.hora; St.save(); onChange && onChange(); closeSheet(); openPost(p.id, onChange, true); toast("Data alterada"); }; } });
}
const cenaHTML = (c = {}) => `<div class="card line" data-cena><div class="row"><b class="sp">Cena</b><button type="button" class="btn sec sm" data-rm aria-label="Tirar cena">${ic("fechar")}</button></div>
  ${field("tempo", "Tempo", c.tempo || "", { ph: "0–3 s" })}${field("fala", "Fala", c.fala || "", { type: "textarea", attrs: 'rows="3"' })}
  ${field("tela", "Texto na tela", c.tela || "")}${field("enq", "Câmera", c.enq || "")}${field("banco", "Banco de imagens", c.banco || "")}</div>`;
const slideHTML = (s = {}) => `<div class="card line" data-slide><div class="row"><b class="sp">Slide / item</b><button type="button" class="btn sec sm" data-rm aria-label="Tirar slide">${ic("fechar")}</button></div>
  ${field("txt", "Texto", s.txt || "", { type: "textarea", attrs: 'rows="3"' })}${field("visual", "Visual", s.visual || "")}</div>`;
const val = (box, n) => (box.querySelector(`[name="${n}"]`)?.value || "").trim();
export function editPost(p, onChange, isNew = false, swap = false) {
  (swap ? swapSheet : sheet)({ title: isNew ? "Novo post" : "Editar post", body: `<div id="pf">
    ${field("t", "Título", p.t)}${field("g", "Gancho (primeira frase)", p.g)}
    <div class="grid2">${field("d", "Dia", p.d, { type: "date" })}${field("h", "Horário", p.h || "19:00", { type: "time" })}</div>
    <div class="grid2">${select("f", "Formato", p.f || "R", [["R", "Reels"], ["C", "Carrossel"], ["P", "Post + stories"]])}${select("p", "Tema", p.p || "rel", Object.entries(PIL).map(([k, v]) => [k, v[0]]))}</div>
    ${select("cen", "Cenário", p.cen || "casa", Object.entries(CEN).map(([k, v]) => [k, v[0]]))}
    ${field("roupa", "Roupa", p.roupa || "")}${field("obj", "Objetivo", p.obj || "")}
    ${field("leg", "Legenda", p.leg || "", { type: "textarea", attrs: 'rows="5"' })}${field("tags", "Hashtags", p.tags || "", { help: "até 5" })}
    ${field("st", "Stories do dia", p.st || "", { type: "textarea" })}</div>
    <h3 style="margin-top:16px">Cenas do vídeo</h3><div id="cenas">${(p.cenas || []).map(cenaHTML).join("")}</div><button type="button" class="btn sec block" id="addc">＋ Cena</button>
    <h3 style="margin-top:16px">Slides / itens</h3><div id="slides">${(p.slides || []).map(slideHTML).join("")}</div><button type="button" class="btn sec block" id="adds">＋ Slide</button>`,
    foot: `<button class="btn block" id="ok">Salvar</button>`,
    onMount: el => {
      $("#addc", el).onclick = () => $("#cenas", el).insertAdjacentHTML("beforeend", cenaHTML());
      $("#adds", el).onclick = () => $("#slides", el).insertAdjacentHTML("beforeend", slideHTML());
      el.addEventListener("click", e => { const r = e.target.closest("[data-rm]"); if (r) r.closest("[data-cena],[data-slide]").remove(); });
      $("#ok", el).onclick = () => {
        const f = formData($("#pf", el));
        Object.assign(p, { t: f.t || "Sem título", g: f.g, d: f.d || St.today(), h: f.h, f: f.f, p: f.p, cen: f.cen, roupa: f.roupa, obj: f.obj, leg: f.leg, tags: f.tags, st: f.st });
        p.cenas = $$("[data-cena]", el).map(b => ({ tempo: val(b, "tempo"), fala: val(b, "fala"), tela: val(b, "tela"), enq: val(b, "enq"), banco: val(b, "banco") })).filter(c => c.fala || c.tela || c.enq || c.banco);
        p.slides = $$("[data-slide]", el).map(b => ({ txt: val(b, "txt"), visual: val(b, "visual") })).filter(x => x.txt || x.visual);
        if (isNew) { p.id = p.id || St.uid("p"); p.status = "planejado"; St.S.posts.push(p); }
        St.save(); closeSheet(); onChange && onChange(); toast("Salvo");
      };
    } });
}
