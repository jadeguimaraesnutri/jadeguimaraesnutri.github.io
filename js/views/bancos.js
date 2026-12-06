import * as St from "../store.js";
import { esc, $, sheet, closeSheet, toast, download, term } from "../ui.js";
import { blobSet } from "../db.js";
import { ic } from "../icons.js";

const LINKS = [
  ["Pexels", "https://www.pexels.com/pt-br/", "Fotos e vídeos lindos, grátis, sem precisar dar crédito."],
  ["Pixabay", "https://pixabay.com/pt/", "Fotos, vídeos e músicas grátis."],
  ["Unsplash", "https://unsplash.com/pt-br", "Fotos artísticas grátis (ótimo para capas)."],
  ["Mixkit", "https://mixkit.co/free-stock-video/", "Vídeos e músicas grátis para Reels."],
  ["Canva", "https://www.canva.com/", "Modelos de carrossel e stories (plano grátis já basta)."],
  ["Biblioteca de áudio do Instagram", "https://www.instagram.com/", "Músicas em alta: escolha a música direto no Instagram na hora de postar."]
];
const SUG = ["salada colorida", "feira frutas", "mulher cozinhando", "grão de bico", "chá", "mulher yoga", "café da manhã saudável", "legumes", "tofu", "praia pôr do sol", "mãos cortando legumes", "lentilha"];
let q = "", tipo = "videos", fonte = "pexels", res = [];

export function render(root) {
  const K = St.S.chaves, has = !!(K.pexels || K.pixabay);
  if (fonte === "pexels" && !K.pexels && K.pixabay) fonte = "pixabay";
  root.innerHTML = `<div class="top"><div class="wrap"><a href="#/conteudo" style="color:var(--cocoa)">‹ Conteúdo</a><h1 style="margin-top:6px">Bancos de imagens</h1><p>Imagens de apoio (${term("B-roll")}) grátis para seus vídeos e posts.</p></div></div>
  <div class="wrap">
    ${has ? `<div class="seg">${[["videos", "Vídeos"], ["fotos", "Fotos"]].map(([k, t]) => `<button data-t="${k}" class="${tipo === k ? "on" : ""}">${t}</button>`).join("")}</div>
      ${K.pexels && K.pixabay ? `<div class="seg" style="margin-top:6px">${[["pexels", "Pexels"], ["pixabay", "Pixabay"]].map(([k, t]) => `<button data-f="${k}" class="${fonte === k ? "on" : ""}">${t}</button>`).join("")}</div>` : ""}
      <form id="fq" class="row" style="margin-top:10px"><input id="q" type="search" value="${esc(q)}" placeholder="O que você procura? ex.: feira" style="flex:1"><button class="btn sm">Buscar</button></form>
      <div class="chips" style="margin:8px 0">${SUG.map(s => `<button class="pill o" data-s="${esc(s)}">${esc(s)}</button>`).join("")}</div>
      <div id="rs" class="imgs"></div><p class="small muted" id="cr"></p>`
    : `<div class="card"><h3>Buscar sem sair do app</h3><p>Com uma chave grátis do Pexels ou Pixabay, você busca e guarda vídeos direto aqui, prontos para o editor.</p><a class="btn block" href="#/integracoes/pexels">Configurar em 2 minutos</a></div>`}
    <h2>Sites grátis</h2>
    <div class="list">${LINKS.map(([n, u, d]) => `<a class="it" href="${u}" target="_blank" rel="noopener" style="grid-template-columns:1fr auto"><span class="t"><b>${n}</b><small>${d}</small></span><span>${ic("externo")}</span></a>`).join("")}</div>
    <div class="hint small"><b>Regra de ouro:</b> use imagens de banco para ilustrar (comida, feira, mãos, natureza), mas mostre o seu rosto pelo menos em parte do vídeo. É você que gera confiança.</div>
  </div>`;
  if (!has) return;
  const go = () => search($("#rs", root), $("#cr", root));
  $("#fq", root).onsubmit = e => { e.preventDefault(); q = $("#q", root).value.trim(); go(); };
  root.onclick = e => {
    const t = e.target.closest("[data-t]"); if (t) { tipo = t.dataset.t; return render(root); }
    const f = e.target.closest("[data-f]"); if (f) { fonte = f.dataset.f; return render(root); }
    const s = e.target.closest("[data-s]"); if (s) { q = s.dataset.s; $("#q", root).value = q; return go(); }
    const r = e.target.closest("[data-r]"); if (r) return preview(res[r.dataset.r]);
  };
  if (q) go();
}

async function search(el, cr) {
  if (!q) return;
  el.innerHTML = `<p class="muted">Buscando…</p>`;
  const K = St.S.chaves;
  try {
    if (fonte === "pexels") {
      const url = tipo === "videos" ? `https://api.pexels.com/videos/search?query=${encodeURIComponent(q)}&orientation=portrait&per_page=30&locale=pt-BR` : `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&orientation=portrait&per_page=30&locale=pt-BR`;
      const r = await fetch(url, { headers: { Authorization: K.pexels } }); if (r.status === 401 || r.status === 403) throw new Error("A chave do Pexels não foi aceita. Confira em Integrações."); const j = await r.json();
      res = tipo === "videos" ? (j.videos || []).map(v => { const f = (v.video_files || []).filter(x => x.file_type === "video/mp4").sort((a, b) => Math.abs((a.height || 0) - 1920) - Math.abs((b.height || 0) - 1920))[0]; return f && { thumb: v.image, url: f.link, dur: v.duration, autor: v.user?.name, pagina: v.url, video: true }; }).filter(Boolean)
        : (j.photos || []).map(p => ({ thumb: p.src.medium, url: p.src.large2x, autor: p.photographer, pagina: p.url }));
      cr.innerHTML = `Imagens do <a href="https://www.pexels.com" target="_blank" rel="noopener">Pexels</a>`;
    } else {
      const url = tipo === "videos" ? `https://pixabay.com/api/videos/?key=${encodeURIComponent(K.pixabay)}&q=${encodeURIComponent(q)}&lang=pt&per_page=30&safesearch=true` : `https://pixabay.com/api/?key=${encodeURIComponent(K.pixabay)}&q=${encodeURIComponent(q)}&lang=pt&orientation=vertical&per_page=30&safesearch=true`;
      const r = await fetch(url); if (r.status === 400 || r.status === 401) throw new Error("A chave do Pixabay não foi aceita. Confira em Integrações."); const j = await r.json();
      res = tipo === "videos" ? (j.hits || []).map(v => { const f = v.videos.large?.url ? v.videos.large : v.videos.medium; return { thumb: v.videos.tiny?.thumbnail || f.thumbnail, url: f.url, dur: v.duration, autor: v.user, pagina: v.pageURL, video: true }; })
        : (j.hits || []).map(p => ({ thumb: p.webformatURL, url: p.largeImageURL, autor: p.user, pagina: p.pageURL }));
      cr.innerHTML = `Imagens do <a href="https://pixabay.com" target="_blank" rel="noopener">Pixabay</a>`;
    }
    el.innerHTML = res.map((x, i) => `<button data-r="${i}" aria-label="Ver ${x.video ? "vídeo" : "foto"}"><img loading="lazy" src="${esc(x.thumb)}" alt="">${x.video ? `<span class="v">${ic("play")} ${x.dur}s</span>` : ""}</button>`).join("") || `<p class="muted">Nada encontrado. Tente outra palavra (às vezes em inglês funciona melhor: "salad", "market").</p>`;
  } catch (e) { el.innerHTML = `<div class="warnbox">${esc(e.message || "Não consegui buscar agora. Confira a internet.")}</div>`; }
}

function preview(x) {
  sheet({ title: x.video ? "Vídeo" : "Foto", body: `<div class="prev" style="margin-top:8px">${x.video ? `<video src="${esc(x.url)}" poster="${esc(x.thumb)}" controls playsinline loop></video>` : `<img src="${esc(x.url)}" alt="">`}</div>
    <p class="small muted" style="margin-top:8px">Por ${esc(x.autor || "autor")} · uso grátis</p>`,
    foot: `<a class="btn sec" href="${esc(x.pagina)}" target="_blank" rel="noopener">Site</a><button class="btn sec" id="dl">Baixar</button><button class="btn" id="sv">Usar no editor</button>`,
    onMount: el => {
      const get = async () => { const r = await fetch(x.url); if (!r.ok) throw new Error(); return r.blob(); };
      $("#sv", el).onclick = async () => {
        const b = $("#sv", el); b.disabled = true; b.textContent = "Guardando…";
        try { const blob = await get(); const id = St.uid("v"); await blobSet(id, blob);
          St.S.editor.videos.push({ id, nome: `${x.video ? "Vídeo" : "Foto"} de banco: ${q}`, criado: St.nowISO(), postId: null, tipo: blob.type || (x.video ? "video/mp4" : "image/jpeg"), tam: blob.size, banco: true, autor: x.autor });
          St.save(); toast("Guardado! Ele aparece no editor em 'Meus vídeos'"); closeSheet();
        } catch (e) { b.disabled = false; b.textContent = "Usar no editor"; toast("Não consegui baixar. Tente de novo ou use o botão Site."); }
      };
      $("#dl", el).onclick = async () => { try { const blob = await get(); download(blob, `${q.replace(/\W+/g, "-")}-${Date.now()}.${x.video ? "mp4" : "jpg"}`); } catch (e) { window.open(x.url, "_blank", "noopener"); } };
    } });
}
