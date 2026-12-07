import * as St from "../store.js";
import { esc, nl2br, $, $$, sheet, swapSheet, closeSheet, toast, ask, copy, field, select, formData, fmtD, addDays, pd, iso, term } from "../ui.js";
import * as AI from "../ai.js";
import { PIL, postRow, openPost } from "../content.js";
import { ic } from "../icons.js";

let chat = [];
export function render(root) {
  const S = St.S, ok = AI.hasKey();
  root.innerHTML = `<div class="top"><div class="wrap"><h1>Inteligência Artificial</h1><p>Sua assistente de conteúdo. Ela cria com você, mas quem decide é você.</p></div></div>
  <div class="wrap">
    ${ok ? `<div class="hint small">Conectada: <b>${esc(AI.PROV[S.ia.provedor]?.nome || S.ia.provedor)}</b>. <button class="btn sec sm" id="cfg">Trocar</button></div>` :
      `<div class="card"><h3>Conectar a IA (grátis)</h3><p>Você precisa de uma ${term("chave de API")} do Google. É grátis e leva 2 minutos.</p><button class="btn block" id="cfg">Conectar agora</button></div>`}
    <div class="grid2">
      <button class="tile hl" data-a="voz" style="grid-column:1/-1"><span class="ic">${ic("microfone")}</span><b>Falar com a assistente</b><span>Converse por voz: ideias, legendas, dúvidas do app</span></button>
      <button class="tile" data-a="mes"><span class="ic">${ic("agenda")}</span><b>Posts do próximo mês</b><span>Roteiros completos no seu estilo, direto no calendário</span></button>
      <button class="tile" data-a="analise"><span class="ic">${ic("grafico")}</span><b>Analisar o mês</b><span>Mande prints do Instagram e veja o que funcionou</span></button>
      <button class="tile" data-a="ideia"><span class="ic">${ic("ideia")}</span><b>Ideia → post</b><span>Transforma uma ideia num roteiro pronto</span></button>
      <button class="tile" data-a="material"><span class="ic">${ic("documento")}</span><b>Material educativo</b><span>Guia ou texto para mandar às pacientes</span></button>
      <button class="tile" data-a="chat"><span class="ic">${ic("mensagem")}</span><b>Conversar</b><span>Tirar dúvidas, pedir legendas, ideias de stories</span></button>
      <button class="tile" data-a="hist"><span class="ic">${ic("pasta")}</span><b>Análises salvas</b><span>${(S.carreira.analises || []).length} análise(s)</span></button>
    </div>
    <div class="card line" style="margin-top:14px"><h3>Combinados com a IA</h3>
      <p class="small">${ic("ok")} Ela cria conteúdo e explica informações públicas e gerais sobre nutrição.</p>
      <p class="small">${ic("fechar")} Ela não atende paciente e não faz dieta nem recomendação individual: isso é com você.</p>
      <p class="small">${ic("fechar")} Nunca coloque nome, foto ou dados de pacientes na IA.</p>
      <p class="small">${ic("ok")} Revise tudo antes de postar. Posts feitos com apoio de IA ganham uma etiqueta no app, para você saber.</p></div>
  </div>`;
  const need = fn => () => AI.hasKey() ? fn() : setup(() => render(root));
  $("#cfg", root).onclick = () => setup(() => render(root));
  root.onclick = e => {
    const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
    ({ voz: () => import("../voz.js").then(m => m.abrir()), mes: need(gerarMes), analise: need(analisar), ideia: need(ideia), material: need(material), chat: need(conversar), hist: historico })[a]();
  };
}

export function setup(after) {
  const I = St.S.ia;
  sheet({ title: "Conectar a IA", body: `
    ${select("prov", "Qual IA?", I.provedor, Object.entries(AI.PROV).map(([k, v]) => [k, v.nome]))}
    <div id="passos"></div>
    ${field("chave", "Cole sua chave aqui", I.chave, { type: "password", attrs: 'autocomplete="off"' })}
    <details><summary class="small">Avançado: modelo</summary>${field("modelo", "Nome do modelo (deixe vazio para o padrão)", I.modelo)}</details>
    <div class="hint small">${ic("cadeado")} A chave fica guardada criptografada só no seu celular. O app conversa direto com o Google, sem passar por ninguém.</div>`,
    foot: `<button class="btn sec" id="ts">Testar</button><button class="btn" id="ok">Salvar</button>`,
    onMount: el => {
      const passos = () => { const p = $("[name=prov]", el).value; $("#passos", el).innerHTML = p === "gemini" ? `
        <div class="step"><span>1</span><div><b>Abra o Google AI Studio</b><p><a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener">aistudio.google.com/app/apikey</a> e entre com sua conta Google (a mesma que você já criou).</p></div></div>
        <div class="step"><span>2</span><div><b>Toque em "Create API key" (Criar chave de API)</b><p>Se pedir um projeto, escolha o que aparecer ou "Create project". Aceite os termos.</p></div></div>
        <div class="step"><span>3</span><div><b>Copie a chave</b><p>É um texto longo (começa com <b>AIza…</b> ou <b>AQ.…</b>). Toque no ícone de copiar ao lado.</p></div></div>
        <div class="step"><span>4</span><div><b>Cole abaixo e toque em Testar</b><p>No plano grátis do Google existe um limite de uso por minuto e por dia; para o seu uso, dá e sobra.</p></div></div>` :
        `<div class="step"><span>1</span><div><b>Crie a chave</b><p><a href="${AI.PROV[p].link}" target="_blank" rel="noopener">${AI.PROV[p].link.replace("https://", "")}</a></p></div></div><div class="step"><span>2</span><div><b>Atenção: é pago por uso</b><p>Precisa cadastrar cartão no site. Veja os preços em Mais → Aprender.</p></div></div>`; };
      $("[name=prov]", el).onchange = passos; passos();
      const sv = () => { const f = formData(el); Object.assign(I, { provedor: f.prov, chave: f.chave.trim(), modelo: f.modelo.trim() }); St.save(); };
      $("#ts", el).onclick = async () => { sv(); const b = $("#ts", el); b.disabled = true; b.textContent = "Testando…"; try { await AI.test(); St.S.integ.ia = "ok"; St.save(); toast("Funcionou!"); } catch (e) { St.S.integ.ia = "erro"; toast(e.message, 5000); } b.disabled = false; b.textContent = "Testar"; };
      $("#ok", el).onclick = () => { sv(); closeSheet(); after && after(); };
    } });
}

// --------- gerar posts do mês ---------
function proxSegunda() { const d = pd(St.today()); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return iso(d); }
function gerarMes(swap = false) {
  const ult = [...St.S.posts].sort((a, b) => b.d.localeCompare(a.d))[0];
  const ini = ult && ult.d >= St.today() ? addDays(ult.d, 1) : proxSegunda();
  (swap === true ? swapSheet : sheet)({ title: "Posts do próximo mês", body: `
    <div class="grid2">${field("ini", "Começar em", ini, { type: "date" })}${select("sem", "Quantas semanas", 4, [[1, "1 semana"], [2, "2 semanas"], [4, "4 semanas"]])}</div>
    ${field("foco", "Algum tema ou data especial?", "", { type: "textarea", ph: "ex.: Dia das Mães, TPM, lancheiras de volta às aulas, lançamento do meu atendimento online", attrs: 'rows="2"' })}
    <label class="ck"><input type="checkbox" name="usaAnalise" checked> Usar a última análise do mês (se tiver)</label>
    <p class="small muted">Ritmo: segunda a quinta e sábado. Leva cerca de 1 minuto por semana.</p><div id="st"></div>`,
    foot: `<button class="btn block" id="go">Criar posts</button>`,
    onMount: el => { $("#go", el).onclick = async () => {
      const f = formData(el), b = $("#go", el); b.disabled = true;
      const dias = []; for (let i = 0; dias.length < Number(f.sem) * 5 && i < 60; i++) { const k = addDays(f.ini, i), w = pd(k).getDay(); if (w !== 0 && w !== 5) dias.push(k); }
      const an = f.usaAnalise ? (St.S.carreira.analises || [])[0] : null;
      const recentes = [...St.S.posts].sort((a, b) => b.d.localeCompare(a.d)).slice(0, 40).map(p => p.t).join("; ");
      const novos = [];
      try {
        for (let w = 0; w < dias.length; w += 5) {
          const lote = dias.slice(w, w + 5);
          $("#st", el).innerHTML = `<div class="hint">Escrevendo semana ${w / 5 + 1} de ${Math.ceil(dias.length / 5)}…</div>`;
          const prompt = `Crie ${lote.length} posts de Instagram para a Jade, um para cada data: ${lote.join(", ")}.
${AI.POST_SCHEMA}
Distribuição: ~60% Reels (R), ~35% carrossel (C), no máximo 1 P. Horários: Reels 19:00 (sábado 18:00), carrossel 12:00.
Varie os temas entre os 5 pilares. Não repita estes títulos já usados: ${recentes}.
${f.foco ? "Foco pedido pela Jade: " + f.foco : ""}
${an ? "Aprendizados da última análise do Instagram dela: " + an.resumo.slice(0, 1200) : ""}
Salvador, Bahia: pode usar referências locais (feira de São Joaquim, praia, comidas baianas em versão vegetariana) quando fizer sentido.
Responda SOMENTE com um array JSON de ${lote.length} objetos.`;
          const arr = AI.parseJSON(await AI.ask(prompt, { json: true, maxTokens: 16000 }));
          (Array.isArray(arr) ? arr : arr.posts || []).forEach((p, i) => novos.push(sanitize(p, lote[i] || lote[0])));
        }
      } catch (e) { b.disabled = false; $("#st", el).innerHTML = `<div class="warnbox">${esc(e.message)}${novos.length ? `<br>${novos.length} posts já prontos foram mantidos abaixo.` : ""}</div>`; if (!novos.length) return; }
      revisar(novos, true);
    }; } });
}
function sanitize(p, d) {
  const okF = ["R", "C", "P"].includes(p.f) ? p.f : "R";
  const tags = String(p.tags || "#nutricionistavegetariana #saudedamulher #nutricionistasalvador").split(/\s+/).filter(t => t.startsWith("#")).slice(0, 5).join(" ");
  return { id: St.uid("p"), d: /^\d{4}-\d\d-\d\d$/.test(p.d) ? p.d : d, f: okF, p: PIL[p.p] ? p.p : "rel", h: /^\d\d:\d\d$/.test(p.h) ? p.h : okF === "C" ? "12:00" : "19:00",
    t: String(p.t || "Post").slice(0, 120), g: String(p.g || ""), obj: String(p.obj || ""), cen: p.cen || "casa", roupa: String(p.roupa || ""),
    cenas: okF === "R" ? (p.cenas || []).map(c => ({ tempo: String(c.tempo || ""), fala: String(c.fala || ""), tela: String(c.tela || ""), enq: String(c.enq || ""), banco: String(c.banco || "") })) : [],
    slides: okF !== "R" ? (p.slides || []).map(s => ({ txt: String(s.txt || ""), visual: String(s.visual || "") })) : [],
    leg: String(p.leg || ""), tags, st: String(p.st || ""), ia: String(p.ia || ""), status: "planejado", ia_gerado: true };
}
function revisar(novos, swap) {
  const ocup = new Set(St.S.posts.map(p => p.d));
  (swap ? swapSheet : sheet)({ title: `${novos.length} posts criados`, body: `<p class="small muted" style="margin-top:8px">Desmarque o que não gostou. Os marcados entram no calendário (e você pode editar tudo depois).</p>
    ${novos.map((p, i) => `<label class="ck" style="align-items:flex-start"><input type="checkbox" data-i="${i}" checked><span><b>${esc(fmtD(p.d))} · ${esc(p.t)}</b>${ocup.has(p.d) ? ` <small style="color:var(--red)">(já tem post neste dia)</small>` : ""}<br><small class="muted">${esc(p.g)}</small></span></label>`).join("")}`,
    foot: `<button class="btn block" id="ok">Pôr no calendário</button>`,
    onMount: el => { $("#ok", el).onclick = () => { const sel = $$("[data-i]", el).filter(c => c.checked).map(c => novos[c.dataset.i]); St.S.posts.push(...sel); St.save(); toast(`${sel.length} posts no calendário`); location.hash = "#/conteudo"; }; } });
}

// --------- analisar o mês ---------
function analisar() {
  sheet({ title: "Analisar o mês", body: `
    <div class="step"><span>1</span><div><b>Tire prints do Instagram</b><p>No Instagram: perfil → <b>Painel profissional</b> → Ver insights / "Visão geral". Tire print das telas de <b>contas alcançadas</b>, <b>engajamento</b>, <b>seguidores</b> e de <b>conteúdo com melhor desempenho</b>.</p></div></div>
    <div class="step"><span>2</span><div><b>Escolha os prints aqui (até 6)</b><input type="file" id="fs" accept="image/*" multiple></div></div>
    ${field("obs", "Quer contar algo? (opcional)", "", { type: "textarea", ph: "ex.: esse mês postei menos porque viajei", attrs: 'rows="2"' })}
    <p class="small muted">Os prints vão para a IA. Confira que não aparece nome ou mensagem de paciente neles.</p><div id="st"></div>`,
    foot: `<button class="btn block" id="go">Analisar</button>`,
    onMount: el => { $("#go", el).onclick = async () => {
      const files = [...$("#fs", el).files].slice(0, 6), f = formData(el), b = $("#go", el);
      const mes = St.today().slice(0, 7);
      const posts = St.S.posts.filter(p => p.d >= addDays(St.today(), -35) && p.d <= St.today());
      const resumoPosts = posts.map(p => `${p.d} ${({ R: "Reels", C: "Carrossel", P: "Post" })[p.f]} "${p.t}" (${PIL[p.p]?.[0]}) ${p.status === "postado" ? "postado" : "NÃO postado"}`).join("\n");
      b.disabled = true; $("#st", el).innerHTML = `<div class="hint">Analisando… (até 1 minuto)</div>`;
      try {
        const imgs = await Promise.all(files.map(AI.fileToB64));
        const t = await AI.ask(`Analise o último mês do Instagram profissional da Jade (@${St.S.perfil.instagram}).
Planejamento x execução do último mês:\n${resumoPosts || "(sem posts registrados)"}\n${imgs.length ? "As imagens são prints dos Insights do Instagram." : "Não há prints; analise só o planejamento."}\n${f.obs ? "Observação dela: " + f.obs : ""}
Responda em português, em tópicos curtos, com estes títulos: 1) Resumo em 3 linhas; 2) Pontos fortes; 3) Pontos fracos; 4) O que repetir; 5) O que mudar no próximo mês (5 ações práticas); 6) Uma meta simples para o próximo mês. Seja honesta e gentil. Não invente números que não estão nos prints.`, { images: imgs, maxTokens: 6000 });
        const an = { id: St.uid("an"), mes, data: St.nowISO(), resumo: t };
        St.S.carreira.analises = [an, ...(St.S.carreira.analises || [])].slice(0, 24); St.save();
        verAnalise(an, true);
      } catch (e) { b.disabled = false; $("#st", el).innerHTML = `<div class="warnbox">${esc(e.message)}</div>`; }
    }; } });
}
function verAnalise(an, swap) {
  (swap ? swapSheet : sheet)({ title: "Análise de " + an.mes, body: `<div style="margin-top:8px">${md(an.resumo)}</div>`, foot: `<button class="btn sec" id="ed">Editar</button><button class="btn sec" id="del" style="color:var(--red)">Excluir</button><button class="btn" id="nx">Próximo mês</button>`,
    onMount: el => {
      $("#nx", el).onclick = () => gerarMes(true);
      $("#del", el).onclick = async () => { if (await ask("Excluir esta análise?", { danger: true, ok: "Excluir" })) { St.removeById(St.S.carreira.analises || [], an.id); St.save(); closeSheet(); toast("Análise excluída"); } };
      $("#ed", el).onclick = () => swapSheet({ title: "Editar análise", body: `${field("mes", "Mês", an.mes)}${field("resumo", "Texto", an.resumo, { type: "textarea", attrs: 'rows="16"' })}`, foot: `<button class="btn block" id="ok">Salvar</button>`,
        onMount: z => { $("#ok", z).onclick = () => { const f = formData(z); an.mes = f.mes || an.mes; an.resumo = f.resumo; St.save(); verAnalise(an, true); toast("Salvo"); }; } });
    } });
}
function historico() {
  const A = St.S.carreira.analises || [];
  sheet({ title: "Análises salvas", body: A.length ? `<div class="list">${A.map((a, i) => `<button class="it" data-i="${i}" style="grid-template-columns:1fr auto"><span class="t"><b>${esc(a.mes)}</b><small>${esc(a.resumo.slice(0, 80))}…</small></span><span>›</span></button>`).join("")}</div>` : `<p class="muted" style="margin-top:10px">Nenhuma ainda.</p>`,
    onMount: el => { el.onclick = e => { const b = e.target.closest("[data-i]"); if (b) verAnalise(A[b.dataset.i], true); }; } });
}
const md = t => esc(t).replace(/^#+\s*(.+)$/gm, "<h3>$1</h3>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^\s*[-*•]\s+(.+)$/gm, "• $1").replace(/\n/g, "<br>");

// --------- ideia -> post ---------
function ideia() {
  sheet({ title: "Ideia → post", body: `${field("txt", "Sua ideia", "", { type: "textarea", ph: "ex.: mostrar o que eu como num dia de TPM", attrs: 'rows="3" autofocus' })}
    <div class="grid2">${select("f", "Formato", "R", [["R", "Reels"], ["C", "Carrossel"], ["P", "Post + stories"]])}${field("d", "Para o dia", St.today(), { type: "date" })}</div><div id="st"></div>`,
    foot: `<button class="btn block" id="go">Criar roteiro</button>`,
    onMount: el => { $("#go", el).onclick = async () => {
      const f = formData(el); if (!f.txt) return toast("Escreva a ideia"); const b = $("#go", el); b.disabled = true; $("#st", el).innerHTML = `<div class="hint">Escrevendo…</div>`;
      try { const o = AI.parseJSON(await AI.ask(`Transforme esta ideia da Jade em 1 post completo no formato ${f.f}, para a data ${f.d}.\nIdeia: ${f.txt}\n${AI.POST_SCHEMA}\nResponda SOMENTE com 1 objeto JSON.`, { json: true }));
        const p = sanitize(Array.isArray(o) ? o[0] : o, f.d); p.d = f.d; St.S.posts.push(p); St.save(); toast("Post criado"); openPost(p.id, null, true);
      } catch (e) { b.disabled = false; $("#st", el).innerHTML = `<div class="warnbox">${esc(e.message)}</div>`; }
    }; } });
}
// --------- material educativo ---------
function material() {
  sheet({ title: "Material educativo", body: `${field("tema", "Tema", "", { ph: "ex.: lanches vegetarianos com proteína para levar ao trabalho", attrs: "autofocus" })}${select("tipo", "Tipo", "guia", [["guia", "Guia prático"], ["lista", "Lista de compras"], ["receitas", "3 receitas simples"], ["faq", "Perguntas e respostas"]])}<div id="st"></div>`,
    foot: `<button class="btn block" id="go">Criar</button>`,
    onMount: el => { $("#go", el).onclick = async () => {
      const f = formData(el); if (!f.tema) return toast("Escreva o tema"); const b = $("#go", el); b.disabled = true; $("#st", el).innerHTML = `<div class="hint">Escrevendo…</div>`;
      try { const t = await AI.ask(`Escreva um material educativo GERAL (para qualquer pessoa, não individual) do tipo "${f.tipo}" sobre: ${f.tema}. Linguagem simples, tom acolhedor, foco em comida de verdade, opções vegetarianas. Texto puro, sem markdown, com títulos em linhas próprias. No final, a frase: "Este material é educativo e não substitui o acompanhamento individual."`, { maxTokens: 4000 });
        St.S.materiais.unshift({ id: St.uid("mt"), titulo: f.tema.slice(0, 80), texto: t.replace(/\*\*/g, ""), criado: St.nowISO(), ia_gerado: true }); St.save(); toast("Material salvo em Pacientes → Materiais"); location.hash = "#/materiais";
      } catch (e) { b.disabled = false; $("#st", el).innerHTML = `<div class="warnbox">${esc(e.message)}</div>`; }
    }; } });
}
// --------- conversa ---------
function conversar() {
  const view = () => chat.map(m => `<div class="card ${m.r === "eu" ? "" : "line"}" style="${m.r === "eu" ? "margin-left:15%" : "margin-right:8%"}">${m.r === "eu" ? esc(m.t) : md(m.t)}</div>`).join("") || `<p class="muted" style="margin-top:10px">Pergunte, por exemplo: "me dá 10 ideias de stories para sexta", "reescreve essa legenda mais curta", "o que a ciência diz sobre magnésio e TPM?"</p>`;
  const s = sheet({ title: "Conversar com a IA", body: `<div id="cv">${view()}</div>`, foot: `<textarea id="m" rows="2" placeholder="Escreva aqui" style="min-height:48px;flex:3"></textarea><button class="btn" id="go" style="flex:1">Enviar</button>`,
    onMount: el => {
      const sb = el.querySelector(".sb"); sb.scrollTop = sb.scrollHeight;
      $("#go", el).onclick = async () => {
        const m = $("#m", el).value.trim(); if (!m) return; chat.push({ r: "eu", t: m }); s.update(`<div id="cv">${view()}<p class="muted">Pensando…</p></div>`);
        try { const hist = chat.slice(-10).map(x => (x.r === "eu" ? "Jade: " : "Assistente: ") + x.t).join("\n\n"); const t = await AI.ask(hist + "\n\nAssistente:", { maxTokens: 3000 }); chat.push({ r: "ia", t }); }
        catch (e) { chat.push({ r: "ia", t: "Ops: " + e.message }); }
        s.update(`<div id="cv">${view()}</div>`);
      };
    } });
}
