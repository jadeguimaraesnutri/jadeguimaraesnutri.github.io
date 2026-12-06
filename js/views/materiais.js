import * as St from "../store.js";
import { esc, nl2br, $, sheet, swapSheet, closeSheet, toast, ask, copy, field, formData, printHTML, waShare } from "../ui.js";
import { ic } from "../icons.js";

const BASE = [
  ["Ferro na alimentação vegetariana", "Fontes de ferro: feijões, lentilha, grão-de-bico, tofu, folhas verde-escuras, sementes de abóbora.\n\nPara absorver melhor: junte com vitamina C na mesma refeição (laranja, acerola, limão, pimentão, tomate).\n\nEvite café, chá preto e mate logo depois das refeições principais: espere cerca de 1 hora.\n\nDeixar o feijão de molho e descartar a água ajuda na absorção."],
  ["Alimentação nas fases do ciclo", "Menstruação: priorize fontes de ferro e boa hidratação.\nFase folicular: ótima para variar vegetais e proteínas.\nOvulação: fibras e alimentos frescos.\nFase lútea (TPM): fontes de magnésio (cacau, sementes, folhas, banana), refeições regulares para evitar picos de fome, menos sal se houver inchaço.\n\nCada corpo é único: observe o seu e anote os sintomas."],
  ["Lista de compras da feira", "Frutas da estação (veja o que está mais barato e bonito)\nFolhas: couve, alface, rúcula\nLegumes: abóbora, cenoura, quiabo, maxixe, chuchu\nRaízes: aipim, inhame, batata-doce\nTemperos frescos: coentro, cebolinha, hortelã\nLeguminosas: feijão, feijão-fradinho, grão-de-bico\nOvos e castanhas\n\nDica: lave e organize tudo no dia da feira para facilitar a semana."]
];

export function render(root) {
  const M = St.S.materiais;
  if (!St.S.lidos.materiaisBase) { for (const [t, x] of BASE) M.push({ id: St.uid("mt"), titulo: t, texto: x, criado: St.nowISO() }); St.S.lidos.materiaisBase = true; St.save(); }
  root.innerHTML = `<div class="top"><div class="wrap"><a href="#/pacientes" style="color:var(--cocoa)">‹ Pacientes</a><h1 style="margin-top:6px">Materiais</h1><p>Seus textos e guias para mandar às pacientes.</p></div></div>
  <div class="wrap"><div class="grid2"><button class="btn" id="nm">＋ Novo material</button><a class="btn sec" href="#/ia">${ic("brilho")} Criar com IA</a></div>
  <div class="list">${M.map(m => `<button class="it" data-m="${m.id}" style="grid-template-columns:1fr auto"><span class="t"><b>${esc(m.titulo)}</b><small>${esc(m.texto.slice(0, 70))}…</small></span><span>›</span></button>`).join("") || `<p class="muted">Nenhum material.</p>`}</div></div>`;
  $("#nm", root).onclick = () => edit({ titulo: "", texto: "" }, () => render(root), true);
  root.onclick = e => { const b = e.target.closest("[data-m]"); if (b) open(St.byId(M, b.dataset.m), () => render(root)); };
}
function open(m, refresh) {
  sheet({ title: "Material", body: `<h2 style="margin-top:10px">${esc(m.titulo)}</h2><p>${nl2br(m.texto)}</p>`,
    foot: `<button class="btn sec" id="ed">Editar</button><button class="btn sec" id="pr">PDF</button><a class="btn" href="${waShare(`*${m.titulo}*\n\n${m.texto}\n\n${St.S.perfil.nome} · ${St.S.perfil.crn}`)}" target="_blank" rel="noopener">WhatsApp</a>`,
    onMount: el => {
      $("#ed", el).onclick = () => edit(m, refresh, false, true);
      $("#pr", el).onclick = () => { const P = St.S.perfil; printHTML(`<div style="border-bottom:1px solid #b8955a;padding-bottom:8px;margin-bottom:14px"><b style="font-size:16pt">${esc(P.nome)}</b> · Nutricionista ${esc(P.crn)}</div><h1 style="font-size:18pt">${esc(m.titulo)}</h1><p style="font-size:12pt;line-height:1.6">${nl2br(m.texto)}</p><p style="margin-top:30px;font-size:10pt">@${esc(P.instagram)} · ${esc(P.whatsapp)}</p>`); };
    } });
}
function edit(m, refresh, isNew = false, swap = false) {
  (swap ? swapSheet : sheet)({ title: isNew ? "Novo material" : "Editar material", body: `${field("titulo", "Título", m.titulo)}${field("texto", "Texto", m.texto, { type: "textarea", attrs: 'rows="12"' })}`,
    foot: `${isNew ? "" : `<button class="btn sec" id="del" style="color:var(--red)">Excluir</button>`}<button class="btn" id="ok">Salvar</button>`,
    onMount: el => {
      $("#ok", el).onclick = () => { const f = formData(el); if (!f.titulo) return toast("Dê um título"); m.titulo = f.titulo; m.texto = f.texto; if (isNew) { m.id = St.uid("mt"); m.criado = St.nowISO(); St.S.materiais.unshift(m); } St.save(); closeSheet(); refresh(); };
      const d = $("#del", el); if (d) d.onclick = async () => { if (await ask("Excluir este material?", { danger: true, ok: "Excluir" })) { St.removeById(St.S.materiais, m.id); St.save(); closeSheet(); refresh(); } };
    } });
}
