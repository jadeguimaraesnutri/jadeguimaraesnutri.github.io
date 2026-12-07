// Resultados dos posts: ela anota 5 números (ou manda o print e a IA lê) e o app mostra o que funciona melhor.
import * as St from "./store.js";
import { esc, $, sheet, closeSheet, toast, fmtD } from "./ui.js";
import { ic } from "./icons.js";
import { PIL, FMT } from "./content.js";

const CAMPOS = [["alcance", "Contas alcançadas", "ou visualizações"], ["curtidas", "Curtidas", ""], ["comentarios", "Comentários", ""], ["salvamentos", "Salvamentos", ""], ["compartilhamentos", "Compartilhamentos", ""]];
const dias = iso => (Date.now() - new Date(iso).getTime()) / 864e5;
const quando = p => p.postadoEm || (p.d + "T" + (p.h || "12:00"));
// nota do post: salvar e compartilhar valem mais (são os sinais de conteúdo útil); dividido pelo alcance quando houver
export const nota = r => { const pts = (r.curtidas || 0) + 2 * (r.comentarios || 0) + 3 * (r.salvamentos || 0) + 3 * (r.compartilhamentos || 0); return r.alcance ? pts / r.alcance * 100 : pts; };

export const pendentes = () => St.S.posts.filter(p => p.status === "postado" && !p.res && !p.resPulado && dias(quando(p)) >= 2 && dias(quando(p)) <= 45).sort((a, b) => quando(b).localeCompare(quando(a)));

export function anotar(p, onDone) {
  const r = { ...(p.res || {}) };
  const corpo = () => `<p style="margin-top:8px"><b>${esc(p.t)}</b><br><span class="small muted">${FMT[p.f] || ""} · postado em ${fmtD(quando(p).slice(0, 10))}</span></p>
    <div class="hint small"><b>Jeito mais fácil:</b> no Instagram, abra o post → <b>Ver insights</b> → tire um print da tela. Depois toque em <b>Ler do print</b> e eu preencho para você.</div>
    <button class="btn sec block" id="print" style="margin:8px 0">${ic("imagem")} Ler do print</button>
    <div class="grid2">${CAMPOS.map(([k, t, h]) => `<label class="fld"><span>${t}${h ? ` <small class="muted">(${h})</small>` : ""}</span><input inputmode="numeric" data-k="${k}" value="${r[k] ?? ""}" placeholder="0"></label>`).join("")}</div>
    <input type="file" id="pin" accept="image/*" hidden>`;
  const s = sheet({ title: "Como foi este post?", body: corpo(), foot: `<button class="btn sec" id="pular">Pular este</button><button class="btn" id="ok">Salvar</button>`, onMount: el => {
    el.oninput = e => { const k = e.target.dataset.k; if (!k) return; const v = String(e.target.value).replace(/\D/g, ""); r[k] = v === "" ? undefined : Number(v); };
    el.onclick = async e => {
      if (e.target.closest("#print")) return $("#pin", el).click();
      if (e.target.closest("#pular")) { p.resPulado = true; St.save(); closeSheet(); onDone && onDone(); return toast("Tudo bem, pulei este"); }
      if (e.target.closest("#ok")) {
        if (!CAMPOS.some(([k]) => r[k] != null)) return toast("Preencha pelo menos um número");
        p.res = { ...r, em: St.nowISO() }; St.save(); closeSheet(); onDone && onDone(); return toast("Anotado! Veja o que funciona em Conteúdo → Resultados");
      }
    };
    $("#pin", el).onchange = async e => {
      const f = e.target.files[0]; e.target.value = ""; if (!f) return;
      const ai = await import("./ai.js");
      if (!ai.hasKey()) return toast("Para ler o print, conecte a IA grátis em Mais → Inteligência Artificial. Ou digite os números.", 4500);
      const bt = $("#print", el); bt.disabled = true; bt.textContent = "Lendo o print…";
      try {
        const img = await ai.fileToB64(f);
        const t = await ai.ask(`Esta imagem é um print dos insights (estatísticas) de um post do Instagram. Leia os números e responda só um JSON com as chaves alcance (contas alcançadas; se não houver, use visualizações), curtidas, comentarios, salvamentos, compartilhamentos. Use números inteiros (1,2 mil = 1200). Use null para o que não aparecer.`, { images: [img], json: true, rapido: true, system: "Você lê números de prints de estatísticas do Instagram com precisão." });
        const j = ai.parseJSON(t); let n = 0;
        for (const [k] of CAMPOS) { const v = Number(j[k]); if (j[k] != null && Number.isFinite(v)) { r[k] = Math.round(v); n++; } }
        s.update(corpo()); toast(n ? "Pronto! Confira os números e toque em Salvar." : "Não achei números nesse print. Tente o print da tela de insights.", 4000);
      } catch (er) { bt.disabled = false; bt.textContent = "Ler do print"; toast(er.message || "Não consegui ler o print", 4000); }
    };
  } });
}

export function painel() {
  const med = St.S.posts.filter(p => p.res);
  const grupo = chave => { const g = {}; for (const p of med) { const k = chave(p); (g[k] = g[k] || []).push(nota(p.res)); } return Object.entries(g).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length, v.length]).sort((a, b) => b[1] - a[1]); };
  const barras = (lin, nome) => { const mx = Math.max(...lin.map(l => l[1]), 1); return lin.map(([k, v, n]) => `<div style="margin:6px 0"><div class="row small"><span class="sp">${esc(nome(k))} <span class="muted">(${n})</span></span></div><div class="bar"><i style="width:${Math.max(6, v / mx * 100)}%"></i></div></div>`).join(""); };
  const top = [...med].sort((a, b) => nota(b.res) - nota(a.res)).slice(0, 3);
  const pend = pendentes();
  let dica = "";
  if (med.length >= 4) {
    const f = grupo(p => p.f), t = grupo(p => p.p);
    dica = `Até agora, <b>${esc(FMT[f[0][0]] || f[0][0])}</b> é o formato que mais gera salvamentos e conversa, e o tema <b>${esc((PIL[t[0][0]] || [t[0][0]])[0])}</b> é o que mais funciona. Vale planejar mais posts assim.`;
  }
  sheet({ title: "Resultados dos posts", body: `
    ${pend.length ? `<div class="hint" style="margin-top:8px"><b>${pend.length} post${pend.length > 1 ? "s" : ""} esperando os números.</b> Leva 1 minuto com o print.<div class="list">${pend.slice(0, 5).map(p => `<button class="it" data-r="${esc(p.id)}" style="grid-template-columns:1fr auto"><span class="t"><b>${esc(p.t)}</b><small>${FMT[p.f] || ""}</small></span><span>›</span></button>`).join("")}</div></div>` : ""}
    ${med.length < 2 ? `<div class="card line" style="margin-top:8px"><p>Quando você anotar os números de alguns posts, aparece aqui o que funciona melhor para o seu perfil: formato, tema e os campeões.</p><p class="small muted">Depois de postar, marque "Já postei". Dois dias depois o app pede os números.</p></div>` : `
    ${dica ? `<div class="card" style="margin-top:8px"><b>O que os números dizem</b><p class="small" style="margin-top:6px">${dica}</p></div>` : ""}
    <div class="card"><b>Campeões</b>${top.map((p, i) => `<p class="small" style="margin:8px 0 0"><b>${i + 1}. ${esc(p.t)}</b><br><span class="muted">${p.res.salvamentos ?? 0} salvamentos · ${p.res.compartilhamentos ?? 0} compartilhamentos · ${p.res.curtidas ?? 0} curtidas</span></p>`).join("")}</div>
    <div class="card"><b>Por formato</b>${barras(grupo(p => p.f), k => FMT[k] || k)}</div>
    <div class="card"><b>Por tema</b>${barras(grupo(p => p.p), k => (PIL[k] || [k])[0])}</div>
    <p class="small muted">A comparação dá mais peso a salvamentos, compartilhamentos e comentários, que são os sinais de conteúdo útil, e leva em conta o alcance.</p>`}`,
    onMount: el => { el.onclick = e => { const b = e.target.closest("[data-r]"); if (!b) return; const p = St.byId(St.S.posts, b.dataset.r); if (p) anotar(p, () => { closeSheet(); painel(); }); }; } });
}
