// Assistente por voz: a Jade fala, a IA (Gemini) ouve o áudio e responde falando.
// Nada de pacientes vai para a IA: só a data de hoje e os títulos dos posts.
import * as St from "./store.js";
import { esc, $, sheet, toast } from "./ui.js";
import * as AI from "./ai.js";
import { ic } from "./icons.js";
import { bella } from "./bella.js";

const ROTAS = { inicio: "Início", conteudo: "Conteúdo (calendário de posts)", agenda: "Agenda", pacientes: "Pacientes", financeiro: "Financeiro", ia: "Inteligência Artificial", editor: "Editor de vídeo", bancos: "Bancos de imagens", materiais: "Materiais", carreira: "Plano de carreira", aprender: "Aprender", integracoes: "Integrações", manutencao: "Manutenção e cópia de segurança", ajustes: "Ajustes" };
let conversa = [];

// ---------- fala ----------
function vozBR() {
  const vs = speechSynthesis.getVoices().filter(v => /^pt(-|_)BR/i.test(v.lang));
  return vs.find(v => /Google|Luciana|Francisca|Thalita|Natural/i.test(v.name)) || vs.find(v => /female|mulher/i.test(v.name)) || vs[0] || null;
}
// iPhone só deixa o app falar depois de um toque da pessoa: chamar isto dentro de um toque
let acordada = false;
export function acordarVoz() { if (acordada || !("speechSynthesis" in window)) return; try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); acordada = true; } catch (e) {} }
document.addEventListener("pointerdown", () => acordarVoz(), { capture: true, once: true });
document.addEventListener("touchend", () => acordarVoz(), { capture: true, once: true });
// Voz da Bella: voz natural do Google (Gemini) tocada num player liberado pelo toque; se não der, usa a voz do celular
const player = new Audio(); player.preload = "auto";
let playerLiberado = false;
function liberarPlayer() { if (playerLiberado) return; try { player.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA="; const p = player.play(); if (p && p.catch) p.catch(() => {}); playerLiberado = true; } catch (e) {} }
document.addEventListener("pointerdown", liberarPlayer, { capture: true, once: true });
const TTS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts", "gemini-2.5-flash-preview-tts"];
// ---------- limite diário da voz natural (Google grátis) ----------
export const LIMITE_VOZ = 20; // plano grátis do Google: cerca de 10 por dia em cada um dos 2 modelos de voz (e no máximo 3 por minuto)
const diaGoogle = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }); // o Google renova às 5h de Salvador
export function usoVoz() { const u = St.S.ia.vozUso || {}; return u.dia === diaGoogle() ? { n: u.n || 0, esgotado: !!u.esgotado, fora: u.fora || [] } : { n: 0, esgotado: false, fora: [] }; }
function marcaVoz(esgotado, modeloFora) { const u = usoVoz(); const fora = modeloFora ? [...new Set([...u.fora, modeloFora])] : u.fora; St.S.ia.vozUso = { dia: diaGoogle(), n: u.n + (esgotado || modeloFora ? 0 : 1), esgotado: esgotado || u.esgotado || fora.length >= 2, fora }; St.save(); document.querySelectorAll("[data-usovoz]").forEach(e => { e.outerHTML = barraVoz(); }); }
export function barraVoz() {
  const u = usoVoz(), pct = u.esgotado ? 100 : Math.min(100, Math.round(u.n / LIMITE_VOZ * 100));
  return `<div class="usovoz" data-usovoz><div class="row small" style="justify-content:space-between"><span>Voz natural hoje</span><b>${u.esgotado ? "esgotada · volta às 5h" : `${u.n} de ~${LIMITE_VOZ}`}</b></div><div class="bar"><i style="width:${pct}%;${pct >= 80 ? "background:var(--red)" : ""}"></i></div><p class="small muted" style="margin:4px 0 0">Quando acabar, a Bella continua respondendo por escrito. A voz volta todo dia às 5h.</p></div>`;
}
async function vozGoogle(texto) {
  if (usoVoz().esgotado) throw new Error("limite do dia");
  const key = (St.S.ia.chave || "").trim(); if (!key || (St.S.ia.provedor || "gemini") !== "gemini") throw new Error("sem chave");
  if (ttsFalhou >= 2) throw new Error("voz do Google indisponível");
  const fora = usoVoz().fora; const lista = [...new Set([St.S.ia.ttsOk, ...TTS.slice(0, 2)])].filter(m => m && !fora.includes(m));
  for (const m of lista) {
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 7000);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: "POST", signal: ac.signal, headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ parts: [{ text: texto }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Despina" } } } } }) });
      clearTimeout(tm);
      if (!r.ok) {
        if (r.status === 429) {
          const msg = await r.text().catch(() => "");
          if (/day|diári|PerDay/i.test(msg)) { marcaVoz(false, m); if (St.S.ia.ttsOk === m) St.S.ia.ttsOk = ""; continue; } // acabou o do dia neste modelo: tenta o outro
          throw new Error("limite do minuto"); // muitas seguidas: esta resposta sai com a voz do celular
        }
        continue;
      }
      const j = await r.json(); const part = (j.candidates?.[0]?.content?.parts || []).find(x => x.inlineData || x.inline_data);
      const d = part && (part.inlineData || part.inline_data); if (!d) continue;
      if (St.S.ia.ttsOk !== m) { St.S.ia.ttsOk = m; St.save(); }
      marcaVoz(false);
      const pcm = Uint8Array.from(atob(d.data), c => c.charCodeAt(0)); const rate = Number((d.mimeType || d.mime_type || "").match(/rate=(\d+)/)?.[1]) || 24000;
      if (/wav|mpeg|mp3/i.test(d.mimeType || d.mime_type || "")) return new Blob([pcm], { type: d.mimeType || d.mime_type });
      const h = new DataView(new ArrayBuffer(44)); const w = (o, s) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)));
      w(0, "RIFF"); h.setUint32(4, 36 + pcm.length, true); w(8, "WAVE"); w(12, "fmt "); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
      h.setUint32(24, rate, true); h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, "data"); h.setUint32(40, pcm.length, true);
      return new Blob([h.buffer, pcm], { type: "audio/wav" });
    } catch (e) { clearTimeout(tm); if (/limite/.test(e.message)) throw e; }
  if (usoVoz().esgotado) throw new Error("limite do dia");
  }
  ttsFalhou++; if (St.S.ia.ttsOk) { St.S.ia.ttsOk = ""; St.save(); }
  throw new Error("voz do Google indisponível");
}
let ttsFalhou = 0, srFalhou = false;
function vozCelular(texto, fim) {
  if (!("speechSynthesis" in window)) { fim && fim(); return; }
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = "pt-BR"; u.rate = St.S.ui.vozVel || 1.05; u.pitch = 1.05; const v = vozBR(); if (v) u.voice = v;
    let acabou = false; const ok = () => { if (!acabou) { acabou = true; fim && fim(); } };
    u.onend = ok; u.onerror = ok; speechSynthesis.speak(u);
    // segurança: se o celular não falar, não fica preso em "Falando"
    setTimeout(() => { if (!speechSynthesis.speaking) ok(); }, 2500);
    setTimeout(ok, Math.min(60000, 4000 + texto.length * 90));
  } catch (e) { fim && fim(); }
}
let urlFala = "";
export function pararFala() { try { player.pause(); } catch (e) {} try { speechSynthesis.cancel(); } catch (e) {} }
export async function falar(texto, fim, { natural = true } = {}) {
  texto = String(texto).replace(/[*_#>`]/g, "").replace(/\p{Extended_Pictographic}/gu, "");
  if (St.S.ui.vozMudo) { fim && fim(); return; }
  let acabou = false; const ok = () => { if (!acabou) { acabou = true; fim && fim(); } };
  try {
    const blob = await vozGoogle(texto);
    if (urlFala) URL.revokeObjectURL(urlFala); urlFala = URL.createObjectURL(blob);
    player.onended = ok; player.onerror = ok;
    player.src = urlFala; await player.play();
    setTimeout(ok, 90000);
  } catch (e) {
    // sem a voz natural (limite do dia/minuto ou sem internet): a Bella responde só por escrito, sem a voz robótica do celular
    avisoSemVoz(e); ok();
  }
}
let avisado = "";
function avisoSemVoz(e) {
  const dia = /limite do dia/.test(e && e.message), k = dia ? "dia" : "outro";
  if (avisado === k) return; avisado = k;
  import("./ui.js").then(m => m.toast(dia ? "A voz da Bella acabou por hoje. Ela continua respondendo por escrito e a voz volta às 5h." : "A voz da Bella está descansando um minutinho. Esta resposta veio por escrito.", 5000));
}
if ("speechSynthesis" in window) { try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => {}; } catch (e) {} }

// ---------- gravação → WAV 16 kHz (formato que o Gemini entende em qualquer celular) ----------
async function paraWav(blob) {
  const buf = await blob.arrayBuffer();
  const Ctx = window.AudioContext || window.webkitAudioContext; const ctx = new Ctx();
  const audio = await new Promise((ok, err) => { const p = ctx.decodeAudioData(buf, ok, err); if (p && p.then) p.then(ok, err); });
  const rate = 16000, len = Math.ceil(audio.duration * rate);
  const off = new OfflineAudioContext(1, len, rate); const src = off.createBufferSource(); src.buffer = audio; src.connect(off.destination); src.start();
  const r = await off.startRendering(); try { ctx.close(); } catch (e) {}
  const pcm = r.getChannelData(0), out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); out.setUint32(4, 36 + pcm.length * 2, true); w(8, "WAVE"); w(12, "fmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, "data"); out.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) { const s = Math.max(-1, Math.min(1, pcm[i])); out.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  const bytes = new Uint8Array(out.buffer); let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return { mime: "audio/wav", b64: btoa(bin), dur: audio.duration };
}

function contexto() {
  const h = St.today(), S = St.S;
  const prox = [...S.posts].filter(p => p.d >= h && p.status !== "postado").sort((a, b) => a.d.localeCompare(b.d)).slice(0, 5).map(p => `${p.d} ${p.h || ""} "${p.t}"`).join("; ");
  const cons = S.eventos.filter(e => e.tipo === "consulta" && (e.inicio || "").startsWith(h) && e.status !== "cancelada").length;
  return `Hoje é ${new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}, ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}. Próximos posts: ${prox || "nenhum"}. Consultas hoje: ${cons} (sem nomes, por privacidade).`;
}
const INSTR = `Você é a Bella, secretária virtual da nutricionista Jade, dentro do app JG NUTRI. Fale como uma secretária atenciosa, elegante e prática. Responda em português do Brasil, de forma calorosa, curta (no máximo 3 frases, pois será lida em voz alta) e natural, sem listas nem emojis.
Você ajuda com: organizar o dia e a agenda, lembrar compromissos, ideias de conteúdo, legendas, explicar como usar o app, informações públicas e gerais de nutrição, organização do dia. Não atende pacientes nem faz recomendação individual.
Telas do app que você pode abrir: ${Object.entries(ROTAS).map(([k, v]) => `${k} (${v})`).join(", ")}.
Responda SOMENTE em JSON: {"ouvi": "o que a Jade disse, transcrito", "resposta": "sua fala", "abrir": "nome-da-tela ou vazio"}`;

async function perguntar({ audio, texto }, progresso) {
  const hist = conversa.slice(-6).map(m => `${m.q ? "Jade" : "Assistente"}: ${m.t}`).join("\n");
  const prompt = `${contexto()}\n${hist ? "Conversa até agora:\n" + hist + "\n" : ""}${audio ? "A Jade falou no áudio anexo." : "A Jade escreveu: " + texto}`;
  const raw = await AI.ask(prompt, { system: AI.REGRAS + "\n\n" + INSTR, images: audio ? [audio] : [], json: true, maxTokens: 1500, limite: audio ? 30000 : 15000, rapido: true, progresso });
  let j; try { j = AI.parseJSON(raw); } catch (e) { j = { resposta: String(raw).slice(0, 400) }; }
  return { ouvi: texto ? "" : (j.ouvi || ""), resposta: j.resposta || "Desculpa, não entendi. Pode repetir?", abrir: ROTAS[j.abrir] ? j.abrir : "" };
}

// ---------- tela da assistente ----------
export function abrir({ saudacao = false } = {}) {
  if (!AI.hasKey()) { import("./views/ia.js").then(m => m.setup(() => abrir({ saudacao }))); return; }
  // a primeira vez que a assistente abre (com a chave ligada), ela se apresenta falando
  if (!St.S.ia.saudou) { saudacao = true; St.S.ia.saudou = true; St.save(); }
  if ((St.S.ia.provedor || "gemini") !== "gemini") { toast("A conversa por voz usa o Google Gemini. Troque em Mais → Inteligência Artificial.", 4500); }
  let rec = null, stream = null, chunks = [], estado = "pronto", detalhe = "", sr = null, parcial = "";
  // iPhone (Safari) e Chrome têm reconhecimento de fala próprio: transcreve no celular e manda só o texto (mais rápido e confiável)
  // No iPhone o reconhecimento do Safari falha a partir da 2ª vez: lá gravamos o áudio e a IA do Google entende direto.
  const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const SR = (window.__semSR || iOS || srFalhou) ? null : (window.SpeechRecognition || window.webkitSpeechRecognition);
  const bolhas = () => conversa.map(m => `<div class="card ${m.q ? "" : "line"}" style="${m.q ? "margin-left:14%;background:color-mix(in srgb,var(--must) 30%,var(--glass))" : "margin-right:10%"}">${esc(m.t)}</div>`).join("");
  const corpo = () => `<div style="text-align:center;margin-top:10px">
      <div class="bella-topo ${estado}">${bella(92)}</div>
      ${St.S.ui.vozMudo ? "" : barraVoz()}
      <button class="mic ${estado}" id="mic" aria-label="Falar">${estado === "gravando" ? ic("parar") : ic("microfone")}</button>
      <p class="muted" id="est">${estado === "gravando" ? (parcial ? "“" + esc(parcial) + "” · toque para enviar" : "Ouvindo… toque para enviar") : estado === "pensando" ? "Pensando…" + (detalhe ? " " + esc(detalhe) : "") : estado === "falando" ? "Falando… (toque no microfone para interromper)" : "Toque no microfone e fale"}</p></div>
    <div id="cv">${bolhas()}</div>
    <div class="row" style="margin-top:8px"><input id="tx" placeholder="Ou escreva aqui" style="flex:1"><button class="btn sm" id="env">Enviar</button></div>
    <label class="ck small"><input type="checkbox" id="mudo" ${St.S.ui.vozMudo ? "checked" : ""}> Responder só por escrito (sem voz)</label>
    <p class="small muted">${ic("cadeado")} Não fale nomes ou dados de pacientes aqui. A Bella usa o Google Gemini.</p>`;
  const s = sheet({ title: "Bella · sua secretária", body: corpo(), onClose: () => { pararFala(); if (sr) try { sr.onend = null; sr.abort(); } catch (e) {} if (stream) stream.getTracks().forEach(t => t.stop()); },
    onMount: el => {
      const atualizar = () => { s.update(corpo()); const cv = $("#cv", s.el); cv && cv.lastElementChild && cv.lastElementChild.scrollIntoView({ block: "end" }); };
      const responder = async entrada => {
        estado = "pensando"; detalhe = ""; atualizar();
        try {
          let n = 0; const r = await perguntar(entrada, () => { if (n++) { detalhe = "(tentando de novo)"; const e = $("#est", s.el); if (e) e.textContent = "Pensando… " + detalhe; } });
          if (r.ouvi) conversa.push({ q: true, t: r.ouvi }); conversa.push({ q: false, t: r.resposta });
          estado = "falando"; atualizar();
          falar(r.resposta, () => { if (estado === "falando") { estado = "pronto"; atualizar(); } });
          if (r.abrir) setTimeout(() => { location.hash = "#/" + r.abrir; }, 900);
        } catch (e) { estado = "pronto"; conversa.push({ q: false, t: "Ops: " + e.message }); atualizar(); }
      };
      $("#mic", el).onclick = async () => {
        acordarVoz(); liberarPlayer();
        if (estado === "falando") { pararFala(); estado = "pronto"; atualizar(); return; }
        if (estado === "pensando") return;
        if (estado === "gravando") {
          if (sr) { const este = sr; try { este.stop(); } catch (e) {} setTimeout(() => { if (sr === este && este.onend) este.onend(); }, 2500); } else rec.stop();
          return;
        }
        if (SR) {
          parcial = ""; let final = "";
          try { sr = new SR(); } catch (e) { sr = null; }
          if (sr) {
            sr.lang = "pt-BR"; sr.interimResults = true; sr.continuous = false; sr.maxAlternatives = 1;
            sr.onresult = ev => { let t = ""; for (const r of ev.results) t += r[0].transcript; parcial = t; if (ev.results[ev.results.length - 1].isFinal) final = t; const e = $("#est", s.el); if (e) e.textContent = "“" + t + "” · toque para enviar"; };
            sr.onerror = ev => { if (ev.error === "not-allowed" || ev.error === "service-not-allowed") toast("Permita o microfone e o reconhecimento de fala para este site (Ajustes do iPhone → Safari).", 5000); };
            sr.onend = () => { if (!sr) return; const t = (final || parcial).trim(); sr = null; if (!t) { srFalhou = true; estado = "pronto"; atualizar(); return toast("Não consegui ouvir. Toque no microfone e fale de novo."); } conversa.push({ q: true, t }); responder({ texto: t }); };
            try { sr.start(); estado = "gravando"; atualizar(); return; } catch (e) { sr = null; }
          }
        }
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
        catch (e) { toast("Permita o uso do microfone para falar com a assistente.", 4000); return; }
        chunks = []; rec = new MediaRecorder(stream);
        rec.ondataavailable = ev => ev.data.size && chunks.push(ev.data);
        rec.onstop = async () => {
          stream.getTracks().forEach(t => t.stop()); stream = null;
          const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
          if (blob.size < 1500) { estado = "pronto"; atualizar(); return toast("Não deu para ouvir. Fale um pouco mais antes de tocar de novo."); }
          let a = null;
          try { a = await Promise.race([paraWav(blob), new Promise((_, n) => setTimeout(() => n(new Error("demorou")), 8000))]); } catch (e) { a = null; }
          if (a && a.dur < 0.4) { estado = "pronto"; atualizar(); return toast("Não deu para ouvir. Fale um pouco mais antes de tocar de novo."); }
          if (!a) { // não deu para converter: manda o áudio como foi gravado
            const b64 = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(",")[1] || ""); fr.readAsDataURL(blob); });
            a = { mime: (blob.type || "audio/mp4").split(";")[0], b64 };
          }
          responder({ audio: a });
        };
        rec.start(); estado = "gravando"; atualizar();
        setTimeout(() => { if (rec && rec.state === "recording") rec.stop(); }, 30000);
      };
      // a resposta escrita da pessoa já aparece antes de mandar
      $("#env", el).onclick = () => { const t = $("#tx", el).value.trim(); if (!t) return; conversa.push({ q: true, t }); responder({ texto: t }); };
      $("#tx", el).onkeydown = e => { if (e.key === "Enter") $("#env", el).click(); };
      $("#mudo", el).onchange = e => { St.S.ui.vozMudo = e.target.checked; St.save(); if (e.target.checked) pararFala(); };
    } });
  if (saudacao) {
    const nome = (St.S.perfil.nome || "Jade").split(" ")[0];
    const t = `Oi, ${nome}! Que alegria te ver por aqui. Eu sou a Bella, a sua secretária. Posso organizar o seu dia, te dar ideias de posts, escrever legendas, explicar o app e abrir qualquer tela pra você. É só tocar no microfone e falar comigo.`;
    conversa.push({ q: false, t }); s.update(corpo()); estado = "falando"; s.update(corpo());
    falar(t, () => { estado = "pronto"; s.update(corpo()); });
  }
}

// botão flutuante sempre à mão
export function fab() {
  let b = document.getElementById("fabvoz");
  const mostra = St.isOpen() && AI.hasKey() && St.S.ui.modulos.ia !== false;
  if (!mostra) { if (b) b.remove(); return; }
  if (b) return;
  b = document.createElement("button"); b.id = "fabvoz"; b.className = "fab"; b.setAttribute("aria-label", "Falar com a Bella"); b.innerHTML = bella(56) + `<span class="fab-mic">${ic("microfone")}</span>`;
  b.onclick = () => { acordarVoz(); liberarPlayer(); abrir(); }; document.body.appendChild(b);
}

// chave vinda do link pessoal (#ia=...): guardada só até o cofre ser aberto/criado
export function pegarChaveDoLink() {
  const h = location.hash || ""; const m = h.match(/^#ia=([A-Za-z0-9_.\-]{20,})/);
  if (!m) return;
  try { sessionStorage.setItem("jn-ia", m[1]); } catch (e) {}
  const instalado = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (!instalado) {
    // ao "Adicionar à Tela de Início", o ícone abre já com a chave (o app instalado tem armazenamento separado do navegador)
    try {
      const man = { name: "JG NUTRI", short_name: "JG NUTRI", start_url: location.origin + location.pathname + "#ia=" + m[1], scope: location.origin + location.pathname, display: "standalone", background_color: "#f6f1e9", theme_color: "#c9ad95",
        icons: [{ src: location.origin + location.pathname + "icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: location.origin + location.pathname + "icons/icon-512.png", sizes: "512x512", type: "image/png" }] };
      const l = document.querySelector('link[rel="manifest"]'); if (l) l.href = "data:application/manifest+json," + encodeURIComponent(JSON.stringify(man));
    } catch (e) {}
    return;
  }
  history.replaceState(null, "", location.pathname);
}
export function chavePendente() { let k = null; try { k = sessionStorage.getItem("jn-ia"); sessionStorage.removeItem("jn-ia"); } catch (e) {} return k; }
export function usarChave(S, k) { S.ia.provedor = "gemini"; S.ia.chave = k; S.ia.modelo = ""; S.integ.ia = "ok"; }
// Na criação do app a chave do link entra direto. Depois disso, nunca troca sozinha (veja app.js).
export function aplicarChave(S) {
  const k = chavePendente();
  if (k && S) { usarChave(S, k); return true; }
  return false;
}
