// Motor de vídeo do editor: ffmpeg.wasm (roda dentro do celular, sem enviar o vídeo para lugar nenhum).
import { blobGet } from "./db.js";

const W = 1080, H = 1920, FPS = 30;
const abs = p => new URL(p, location.href).href;
let ff = null, loading = null;
const logSubs = new Set(), progSubs = new Set();

export async function load() {
  if (ff) return ff;
  if (!loading) loading = (async () => {
    const { FFmpeg } = await import("../vendor/ffmpeg/ffmpeg/index.js");
    const f = new FFmpeg();
    f.on("log", ({ message }) => logSubs.forEach(fn => fn(message)));
    f.on("progress", p => progSubs.forEach(fn => fn(p)));
    await f.load({ coreURL: abs("vendor/ffmpeg/core/ffmpeg-core.js"), wasmURL: abs("vendor/ffmpeg/core/ffmpeg-core.wasm") });
    ff = f; return f;
  })().catch(e => { loading = null; throw new Error("Não consegui carregar o editor de vídeo (" + (e.message || e) + "). Confira a internet na primeira vez e tente de novo."); });
  return loading;
}
export function reset() { try { ff && ff.terminate(); } catch (e) {} ff = null; loading = null; }

async function run(args, onLog) {
  const f = await load();
  const lines = [];
  const fn = m => { lines.push(m); onLog && onLog(m); if (lines.length > 400) lines.shift(); };
  logSubs.add(fn);
  try { const code = await f.exec(args); return { code, log: lines }; }
  finally { logSubs.delete(fn); }
}
async function rm(...names) { for (const n of names) try { await ff.deleteFile(n); } catch (e) {} }
const extOf = t => (t || "").includes("mp4") ? "mp4" : (t || "").includes("quicktime") ? "mov" : (t || "").includes("webm") ? "webm" : (t || "").includes("png") ? "png" : (t || "").includes("jpeg") || (t || "").includes("jpg") ? "jpg" : (t || "").includes("mpeg") ? "mp3" : (t || "").includes("ogg") ? "ogg" : (t || "").includes("wav") ? "wav" : (t || "").startsWith("image/") ? "png" : (t || "").startsWith("audio/") ? "m4a" : "mp4";

const probeCache = new Map();
// Duração e se tem som. Também serve para descobrir a duração de vídeos que o navegador não informa.
export async function probe(blobId, blob) {
  if (probeCache.has(blobId)) return probeCache.get(blobId);
  const f = await load(); blob = blob || await blobGet(blobId);
  const name = "p_" + blobId.replace(/\W/g, "") + "." + extOf(blob.type);
  await f.writeFile(name, new Uint8Array(await blob.arrayBuffer()));
  const { log } = await run(["-hide_banner", "-i", name]);
  await rm(name);
  const t = log.join("\n");
  const m = t.match(/Duration:\s*(\d+):(\d+):([\d.]+)/);
  const r = { dur: m ? (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]) : 0, audio: /Stream #\d+:\d+.*Audio:/.test(t) };
  probeCache.set(blobId, r); return r;
}

export const FILTROS = { nenhum: "", quente: "colorchannelmixer=rr=1.07:gg=1.0:bb=0.9", claro: "eq=brightness=0.04:contrast=1.06:saturation=1.12", pb: "hue=s=0" };
export const clipDur = c => Math.max(0.1, (Number(c.fim) || 0) - (Number(c.ini) || 0));
export const totalDur = p => p.clips.reduce((a, c) => a + clipDur(c), 0);

// Texto -> PNG transparente (só a faixa ocupada), para colar no vídeo
const POS_Y = { top: 0.12, mid: 0.45, bottom: 0.74 };
export async function textPNG(txt, { pos = "bottom", tam = 64, caixa = true } = {}) {
  const cv = document.createElement("canvas"); cv.width = W; const ctx = cv.getContext("2d");
  const font = `800 ${tam}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.font = font;
  const maxW = W * 0.84, lines = [];
  for (const para of String(txt).split("\n")) {
    let cur = "";
    for (const w of para.split(/\s+/)) { const t = cur ? cur + " " + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    lines.push(cur);
  }
  const lh = Math.round(tam * 1.22), padY = Math.round(tam * 0.35);
  const h = lines.length * lh + padY * 2; cv.height = h;
  ctx.font = font; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (caixa) {
    const wmax = Math.max(...lines.map(l => ctx.measureText(l).width)) + tam;
    ctx.fillStyle = "rgba(0,0,0,0.45)"; const x = (W - wmax) / 2, r = tam * 0.35;
    ctx.beginPath(); ctx.moveTo(x + r, 0); ctx.arcTo(x + wmax, 0, x + wmax, h, r); ctx.arcTo(x + wmax, h, x, h, r); ctx.arcTo(x, h, x, 0, r); ctx.arcTo(x, 0, x + wmax, 0, r); ctx.fill();
  }
  lines.forEach((l, i) => {
    const y = padY + lh * i + lh / 2;
    ctx.lineWidth = Math.max(4, tam / 9); ctx.strokeStyle = "rgba(0,0,0,0.85)"; ctx.lineJoin = "round"; ctx.strokeText(l, W / 2, y);
    ctx.fillStyle = "#fff"; ctx.fillText(l, W / 2, y);
  });
  const y = Math.max(0, Math.min(H - h, Math.round(H * (POS_Y[pos] ?? 0.74) - (pos === "mid" ? h / 2 : 0))));
  const blob = await new Promise(r => cv.toBlob(r, "image/png"));
  return { blob, y };
}

// ---------- exportar ----------
// onStep(texto, fração 0..1)
export async function exportProject(p, { onStep = () => {} } = {}) {
  const f = await load();
  const total = totalDur(p); if (!p.clips.length || total < 0.3) throw new Error("O vídeo está vazio.");
  const nClips = p.clips.length; const parts = [];
  let base = 0; const weight = { clips: 0.55, final: 0.45 };
  const prog = fn => { progSubs.add(fn); return () => progSubs.delete(fn); };
  try {
    // 1) padroniza cada trecho em 1080x1920, 30 fps, som estéreo
    for (let i = 0; i < nClips; i++) {
      const c = p.clips[i], d = clipDur(c);
      onStep(`Preparando trecho ${i + 1} de ${nClips}…`, base);
      const blob = await blobGet(c.blobId); if (!blob) throw new Error(`O arquivo do trecho ${i + 1} sumiu do celular. Tire esse trecho e tente de novo.`);
      const inName = `in${i}.${extOf(blob.type)}`, out = `n${i}.mp4`;
      await f.writeFile(inName, new Uint8Array(await blob.arrayBuffer()));
      const vf = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${FPS},format=yuv420p`;
      let args;
      if (c.tipo === "image") {
        args = ["-loop", "1", "-framerate", String(FPS), "-t", d.toFixed(3), "-i", inName, "-f", "lavfi", "-t", d.toFixed(3), "-i", "anullsrc=r=44100:cl=stereo",
          "-filter_complex", `[0:v]${vf}[v]`, "-map", "[v]", "-map", "1:a"];
      } else {
        const pr = await probe(c.blobId, blob);
        const useA = pr.audio && !c.muted;
        args = ["-ss", (Number(c.ini) || 0).toFixed(3), "-t", d.toFixed(3), "-i", inName];
        if (useA) args.push("-filter_complex", `[0:v]${vf}[v];[0:a]aresample=44100,aformat=channel_layouts=stereo,apad[a]`, "-map", "[v]", "-map", "[a]");
        else args.push("-f", "lavfi", "-t", d.toFixed(3), "-i", "anullsrc=r=44100:cl=stereo", "-filter_complex", `[0:v]${vf}[v]`, "-map", "[v]", "-map", "1:a");
      }
      args.push("-t", d.toFixed(3), "-c:v", "libx264", "-preset", "ultrafast", "-crf", "16", "-g", String(FPS), "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2", out);
      const off = prog(({ time }) => { const t = (time || 0) / 1e6; if (t > 0) onStep(`Preparando trecho ${i + 1} de ${nClips}…`, base + weight.clips * (Math.min(t, d) / total)); });
      const r = await run(args); off();
      await rm(inName);
      if (r.code !== 0) throw explain(r.log, `trecho ${i + 1}`);
      parts.push(out); base += weight.clips * (d / total);
    }
    // 2) junta tudo
    onStep("Juntando os trechos…", weight.clips);
    await f.writeFile("lista.txt", new TextEncoder().encode(parts.map(n => `file '${n}'`).join("\n")));
    let r = await run(["-f", "concat", "-safe", "0", "-i", "lista.txt", "-c", "copy", "junto.mp4"]);
    await rm("lista.txt", ...parts);
    if (r.code !== 0) throw explain(r.log, "junção");
    // 3) textos, legendas, filtro e música
    const ovs = [];
    for (const t of p.textos || []) if (t.txt && t.fim > t.ini) ovs.push({ ...t, tam: t.tam || 64, caixa: true });
    for (const l of p.legendas || []) if (l.txt && l.fim > l.ini) ovs.push({ txt: l.txt, ini: l.ini, fim: l.fim, pos: p.posLegenda || "bottom", tam: 54, caixa: true });
    const args = ["-i", "junto.mp4"]; let idx = 1; const pngs = [];
    for (let i = 0; i < ovs.length; i++) {
      const { blob, y } = await textPNG(ovs[i].txt, ovs[i]);
      const n = `t${i}.png`; await f.writeFile(n, new Uint8Array(await blob.arrayBuffer())); pngs.push(n);
      ovs[i].y = y; ovs[i].idx = idx++; args.push("-i", n);
    }
    let mIdx = -1, mName = "";
    if (p.musica && p.musica.blobId) {
      const mb = await blobGet(p.musica.blobId);
      if (mb) { mName = "musica." + extOf(mb.type); await f.writeFile(mName, new Uint8Array(await mb.arrayBuffer())); args.push("-stream_loop", "-1", "-i", mName); mIdx = idx++; }
    }
    const fc = []; let v = "0:v";
    const fl = FILTROS[p.filtro] || "";
    if (fl) { fc.push(`[${v}]${fl}[vf]`); v = "vf"; }
    ovs.forEach((o, i) => { fc.push(`[${v}][${o.idx}:v]overlay=0:${o.y}:enable='between(t,${o.ini.toFixed(2)},${o.fim.toFixed(2)})'[vo${i}]`); v = `vo${i}`; });
    if (v === "0:v") { fc.push(`[0:v]null[vo]`); v = "vo"; }
    const vv = Math.max(0, Number(p.volVoz ?? 1));
    if (mIdx > 0) fc.push(`[0:a]volume=${vv.toFixed(2)}[va];[${mIdx}:a]aresample=44100,aformat=channel_layouts=stereo,volume=${Math.max(0, Number(p.musica.vol ?? 0.25)).toFixed(2)}[vm];[va][vm]amix=inputs=2:duration=first:dropout_transition=0,volume=2[a]`);
    else fc.push(`[0:a]volume=${vv.toFixed(2)}[a]`);
    args.push("-filter_complex", fc.join(";"), "-map", `[${v}]`, "-map", "[a]", "-t", total.toFixed(3),
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FPS), "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "final.mp4");
    onStep("Finalizando com qualidade alta (é a parte mais demorada)…", weight.clips);
    const off = prog(({ time }) => { const t = (time || 0) / 1e6; if (t > 0) onStep("Finalizando com qualidade alta (é a parte mais demorada)…", weight.clips + weight.final * Math.min(1, t / total)); });
    r = await run(args); off();
    await rm("junto.mp4", mName, ...pngs);
    if (r.code !== 0) throw explain(r.log, "finalização");
    const data = await f.readFile("final.mp4"); await rm("final.mp4");
    onStep("Pronto!", 1);
    return new Blob([data.buffer], { type: "video/mp4" });
  } catch (e) {
    // qualquer erro: reinicia o editor para não sobrar arquivo pela metade ocupando memória
    reset();
    if (/memory|OOM|abort|RuntimeError/i.test(String(e && e.message || e))) { throw new Error("O celular ficou sem memória para esse vídeo. Tente um vídeo mais curto (até 60 s) ou com menos trechos."); }
    throw e;
  }
}
function explain(log, onde) {
  const t = log.slice(-12).join(" ");
  if (/memory|Cannot allocate|OOM/i.test(t)) return new Error("O celular ficou sem memória. Tente um vídeo mais curto (até 60 s).");
  if (/Invalid data|could not find codec|moov atom/i.test(t)) return new Error(`Não consegui ler o arquivo do ${onde}. Tente gravar ou enviar de novo.`);
  console.warn("ffmpeg", onde, log.slice(-20).join("\n"));
  return new Error(`Deu um erro no ${onde}. Tente de novo; se continuar, tire esse trecho.`);
}

// Áudio da linha do tempo (mono, leve) para a IA fazer as legendas
export async function timelineAudio(p) {
  const f = await load(); const args = []; const fc = []; let n = 0; const names = [];
  for (const c of p.clips) {
    const d = clipDur(c);
    if (c.tipo === "image" || c.muted) { args.push("-f", "lavfi", "-t", d.toFixed(3), "-i", "anullsrc=r=16000:cl=mono"); fc.push(`[${n}:a]anull[a${n}]`); n++; continue; }
    const blob = await blobGet(c.blobId); const pr = await probe(c.blobId, blob);
    if (!pr.audio) { args.push("-f", "lavfi", "-t", d.toFixed(3), "-i", "anullsrc=r=16000:cl=mono"); fc.push(`[${n}:a]anull[a${n}]`); n++; continue; }
    const nm = `au${n}.${extOf(blob.type)}`; names.push(nm);
    await f.writeFile(nm, new Uint8Array(await blob.arrayBuffer()));
    args.push("-ss", (Number(c.ini) || 0).toFixed(3), "-t", d.toFixed(3), "-i", nm);
    fc.push(`[${n}:a]aresample=16000,aformat=channel_layouts=mono,apad=whole_dur=${d.toFixed(3)},atrim=0:${d.toFixed(3)}[a${n}]`); n++;
  }
  fc.push(`${[...Array(n)].map((_, i) => `[a${i}]`).join("")}concat=n=${n}:v=0:a=1[a]`);
  const r = await run([...args, "-filter_complex", fc.join(";"), "-map", "[a]", "-c:a", "libmp3lame", "-b:a", "32k", "fala.mp3"]);
  await rm(...names);
  if (r.code !== 0) throw explain(r.log, "áudio");
  const d = await f.readFile("fala.mp3"); await rm("fala.mp3");
  return new Blob([d.buffer], { type: "audio/mp3" });
}

// Silêncios do vídeo (para a edição automática cortar)
export async function silences(blobId, { db = -35, min = 0.6 } = {}) {
  const f = await load(); const blob = await blobGet(blobId);
  const nm = "s." + extOf(blob.type); await f.writeFile(nm, new Uint8Array(await blob.arrayBuffer()));
  const out = []; let cur = null;
  const { log } = await run(["-i", nm, "-vn", "-af", `silencedetect=noise=${db}dB:d=${min}`, "-f", "null", "-"]);
  await rm(nm);
  for (const l of log) {
    const s = l.match(/silence_start:\s*(-?[\d.]+)/); if (s) cur = Math.max(0, parseFloat(s[1]));
    const e = l.match(/silence_end:\s*([\d.]+)/); if (e && cur !== null) { out.push([cur, parseFloat(e[1])]); cur = null; }
  }
  const dur = (await probe(blobId, blob)).dur;
  if (cur !== null) out.push([cur, dur]);
  return { silencios: out, dur };
}
// Trechos com fala, a partir dos silêncios (com uma folguinha para não cortar palavras)
export function keepRanges(sil, dur, pad = 0.15) {
  const keep = []; let t = 0;
  for (const [s, e] of sil) { if (s - t > 0.3) keep.push([Math.max(0, t - (t ? pad : 0)), Math.min(dur, s + pad)]); t = e; }
  if (dur - t > 0.3) keep.push([Math.max(0, t - pad), dur]);
  return keep.length ? keep : [[0, dur]];
}

// Primeiro quadro de um vídeo (miniatura), sem ffmpeg
export function thumb(url) {
  return new Promise(res => {
    const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "metadata"; v.src = url;
    const done = x => { v.removeAttribute("src"); v.load(); res(x); };
    v.onloadeddata = () => { try { v.currentTime = Math.min(0.5, (v.duration || 1) / 2); } catch (e) { done(""); } };
    v.onseeked = () => { try { const c = document.createElement("canvas"); c.width = 180; c.height = 320; const g = c.getContext("2d"); const s = Math.max(180 / v.videoWidth, 320 / v.videoHeight); g.drawImage(v, (180 - v.videoWidth * s) / 2, (320 - v.videoHeight * s) / 2, v.videoWidth * s, v.videoHeight * s); done(c.toDataURL("image/jpeg", 0.7)); } catch (e) { done(""); } };
    v.onerror = () => done(""); setTimeout(() => done(""), 6000);
  });
}
// Duração pelo navegador (rápido); se não der, usa o ffmpeg
export function mediaDur(url) {
  return new Promise(res => {
    const v = document.createElement("video"); v.preload = "metadata"; v.muted = true; v.src = url;
    v.onloadedmetadata = () => { const d = v.duration; if (isFinite(d) && d > 0) res(d); else { v.currentTime = 1e7; v.ontimeupdate = () => { v.ontimeupdate = null; res(isFinite(v.duration) ? v.duration : 0); }; } };
    v.onerror = () => res(0); setTimeout(() => res(0), 8000);
  });
}
