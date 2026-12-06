// Câmera com teleprompter: grava no próprio app, com o roteiro rolando na tela.
import * as St from "./store.js";
import { esc, $, toast, setOverlay, ignoreNextPop } from "./ui.js";
import { blobSet } from "./db.js";
import { scriptText } from "./content.js";
import { ic } from "./icons.js";

function pickMime() {
  const opts = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  for (const o of opts) if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(o)) return o;
  return "";
}

export async function record(post, onSaved) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast("Este celular não grava pelo app. Use o botão 'Câmera do celular'.", 4000); return; }
  const U = St.S.ui;
  let vel = U.velTele2 || 3, letra = U.letraTele2 || 26, mostraTexto = true;
  const text = post ? scriptText(post) : "";
  const root = document.createElement("div"); root.className = "rec";
  root.innerHTML = `
    <div class="rbar"><button class="pillb" id="cl">${ic("fechar")} Fechar</button><span class="sp"></span>
      <button class="pillb" id="tx">Texto</button><button class="pillb" id="gr">Grade</button><button class="pillb" id="fl">${ic("virar")} Virar</button></div>
    <div class="stage"><video playsinline muted autoplay></video><div class="grid" hidden></div>
      <div class="prompt" id="pr"><div id="ptx">${esc(text || "Sem roteiro para este post. Fale livremente :)").replace(/\n/g, "<br>")}</div></div>
      <div class="count" id="cnt"></div><div class="timer" id="tm" hidden>00:00</div></div>
    <div class="ctl">
      <div class="adj"><div><small>Velocidade do texto</small><div class="pm"><button id="v-" aria-label="Mais devagar">−</button><b id="vv">${vel}</b><button id="v+" aria-label="Mais rápido">+</button></div></div>
        <div><small>Tamanho da letra</small><div class="pm"><button id="l-" aria-label="Letra menor">−</button><b id="lv">${letra}</b><button id="l+" aria-label="Letra maior">+</button></div></div></div>
      <div class="shootrow"><button class="pillb" id="rt" style="justify-self:start">${ic("topo")} Início</button><button class="shoot" id="sh" aria-label="Gravar"></button><span></span></div>
    </div>`;
  document.body.appendChild(root);
  document.body.style.overflow = "hidden";
  try { history.pushState({ rec: 1 }, ""); } catch (e) {}
  setOverlay(() => close(true));

  const video = $("video", root), ptx = $("#ptx", root);
  const aplica = () => { ptx.style.fontSize = letra + "px"; $("#vv", root).textContent = vel; $("#lv", root).textContent = letra; };
  aplica();
  let contando = false, fechado = false, facing = "user", stream = null, rec = null, chunks = [], t0 = 0, raf = 0, off = 0, tick = 0, last = 0;

  let geracao = 0;
  async function start() {
    const minha = ++geracao;
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    // Não forçamos tamanho vertical: a câmera usa o formato nativo dela (forçar 1080x1920 fazia o celular cortar e "dar zoom").
    const tentativas = [
      { video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }, audio: { echoCancellation: true, noiseSuppression: true } },
      { video: { facingMode: facing }, audio: true }
    ];
    let s = null;
    for (const c of tentativas) { try { s = await navigator.mediaDevices.getUserMedia(c); break; } catch (e) { s = null; } }
    // fechou a câmera ou trocou de lado enquanto o celular pedia permissão: solta esta câmera
    if (s && (fechado || minha !== geracao)) { s.getTracks().forEach(t => t.stop()); return; }
    stream = s;
    if (!stream) { close(); toast("Não consegui abrir a câmera. Permita câmera e microfone para este site nas configurações do navegador.", 5000); return; }
    // se a câmera aceitar zoom, deixa no mínimo (sem ampliação)
    const vt = stream.getVideoTracks()[0];
    try { const cap = vt.getCapabilities ? vt.getCapabilities() : {}; if (cap.zoom) await vt.applyConstraints({ advanced: [{ zoom: cap.zoom.min }] }); } catch (e) {}
    video.srcObject = stream; video.style.transform = facing === "user" ? "scaleX(-1)" : "";
  }
  function close(fromPop) {
    if (fechado) return; fechado = true; setOverlay(null);
    cancelAnimationFrame(raf); clearInterval(tick);
    // fechou no meio da gravação: termina e guarda o que já foi gravado (não perde o take)
    if (rec && rec.state !== "inactive") rec.stop();
    if (stream) stream.getTracks().forEach(t => t.stop());
    root.remove(); document.body.style.overflow = document.querySelector("#sheet:not([hidden])") ? "hidden" : "";
    if (fromPop !== true) { ignoreNextPop(); try { history.back(); } catch (e) {} }
  }
  // rolagem do texto: velocidade 1 a 10, proporcional ao tamanho da letra
  function scroll(ts) {
    if (last) off += (ts - last) / 1000 * vel * letra * 0.35;
    last = ts; ptx.style.transform = `translateY(${-off}px)`; raf = requestAnimationFrame(scroll);
  }
  const para = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };
  const roda = () => { if (!raf) raf = requestAnimationFrame(scroll); };
  async function countdown() { const c = $("#cnt", root); for (const n of [3, 2, 1]) { if (fechado) return; c.textContent = n; await new Promise(r => setTimeout(r, 800)); } c.textContent = ""; }
  async function toggle() {
    const sh = $("#sh", root);
    if (rec && rec.state === "recording") { rec.stop(); return; }
    if (contando || !stream) return; contando = true; sh.disabled = true;
    para(); off = 0; ptx.style.transform = "translateY(0)";
    await countdown(); contando = false; sh.disabled = false; if (fechado) return;
    const mime = pickMime(); chunks = [];
    try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 160_000 } : undefined); }
    catch (e) { rec = new MediaRecorder(stream); }
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      para(); clearInterval(tick); sh.classList.remove("on"); $("#tm", root).hidden = true;
      const type = (rec.mimeType || mime || "video/webm").split(";")[0];
      const blob = new Blob(chunks, { type });
      St.busy(-1);
      if (!blob.size) return toast("A gravação ficou vazia. Tente de novo.");
      const id = St.uid("v");
      try { await blobSet(id, blob); } catch (e) { St.avisarErro(e); return; }
      if (!St.isOpen()) return;
      St.S.editor.videos.push({ id, nome: post ? `Gravação · ${post.t}` : "Gravação", criado: St.nowISO(), postId: post?.id || null, tipo: type, tam: blob.size });
      if (post) { post.videoId = id; if (post.status === "planejado") post.status = "gravado"; }
      St.save(); close(); toast("Vídeo guardado! Toque em 'Editar vídeo' para cortar e legendar.", 3500); onSaved && onSaved(id);
    };
    rec.start(1000); St.busy(1); sh.classList.add("on"); roda();
    t0 = Date.now(); const tm = $("#tm", root); tm.hidden = false;
    tick = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); tm.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; }, 500);
  }
  const salva = () => { U.velTele2 = vel; U.letraTele2 = letra; St.save(); aplica(); };
  root.addEventListener("click", e => {
    const b = e.target.closest("button,#pr"); if (!b) return;
    const id = b.id;
    if (id === "cl") return close();
    if (id === "sh") return toggle();
    if (id === "fl") { if (rec && rec.state === "recording") return toast("Pare a gravação para virar a câmera"); facing = facing === "user" ? "environment" : "user"; return start(); }
    if (id === "gr") { const g = $(".grid", root); g.hidden = !g.hidden; b.classList.toggle("on", !g.hidden); return; }
    if (id === "tx") { mostraTexto = !mostraTexto; $("#pr", root).classList.toggle("off", !mostraTexto); b.classList.toggle("on", !mostraTexto); return; }
    if (id === "rt") { off = 0; ptx.style.transform = "translateY(0)"; return; }
    if (id === "pr") { raf ? para() : roda(); return; } // tocar no texto pausa ou continua
    if (id === "v-") { vel = Math.max(1, vel - 1); return salva(); }
    if (id === "v+") { vel = Math.min(10, vel + 1); return salva(); }
    if (id === "l-") { letra = Math.max(18, letra - 2); return salva(); }
    if (id === "l+") { letra = Math.min(44, letra + 2); return salva(); }
  });
  await start();
}
