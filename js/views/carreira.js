import * as St from "../store.js";
import { esc, $, sheet, closeSheet, toast, ask, field, formData, fmtMoney, parseMoney } from "../ui.js";
import { ic } from "../icons.js";

const PLANO = [
  ["Mês 1 · Começar", ["Instalar o app e configurar consultas e Pix", "Arrumar a bio do Instagram: quem você ajuda + link de agendamento", "Postar 5x por semana seguindo o calendário", "Responder todos os comentários na primeira hora"]],
  ["Mês 2 · Constância", ["Gravar os Reels da semana no domingo", "Criar 3 destaques: Sobre mim, Consultas, Receitas", "Primeira análise do mês com a IA", "Contar para 20 amigas e conhecidas que você está atendendo"]],
  ["Mês 3 · Primeiras pacientes", ["Meta: 4 consultas no mês", "Pedir depoimento (só em texto, com autorização)", "Fazer uma live ou caixinha de perguntas por semana", "Usar o questionário pré-consulta"]],
  ["Mês 4 · Parcerias", ["Conversar com 3 lugares: estúdio de yoga, loja de produtos naturais, academia", "Propor uma roda de conversa gratuita sobre TPM e alimentação", "Fazer um Reels em parceria (collab) com outro perfil de saúde da mulher"]],
  ["Mês 5 · Autoridade", ["Escrever 1 material educativo por semana (Materiais)", "Participar de um evento ou congresso de nutrição", "Começar uma especialização ou curso de aprofundamento em saúde da mulher"]],
  ["Mês 6 · Revisão", ["Comparar os 6 meses no Financeiro", "Rever preço da consulta", "Ver quais temas mais deram resultado e dobrar neles"]],
  ["Mês 7 · Online", ["Divulgar o atendimento online para o Brasil todo", "Ativar a página de agendamento", "Criar um pacote de acompanhamento (consulta + retorno + suporte por mensagem)"]],
  ["Mês 8 · Produto", ["Criar um e-book simples (ex.: cardápio vegetariano para a TPM)", "Lançar para a sua lista do WhatsApp e do Instagram"]],
  ["Mês 9 · Grupo", ["Testar um grupo de acompanhamento de mulheres (online, 4 semanas)", "Usar as perguntas do grupo como ideias de posts"]],
  ["Mês 10 · Palestras", ["Oferecer palestra em empresas no mês da mulher (março) e no Outubro Rosa", "Montar uma apresentação padrão de 30 minutos"]],
  ["Mês 11 · Rede", ["Fazer parceria com ginecologistas e endocrinologistas para indicação mútua", "Conhecer outras nutricionistas de Salvador e trocar indicações"]],
  ["Mês 12 · Próximo nível", ["Revisar o ano inteiro com a IA", "Definir metas do ano 2", "Decidir se é hora de investir em ferramentas pagas ou em uma sala própria"]]
];

function plano(C) {
  if (!Array.isArray(C.plano)) {
    const ck = C.checks || {};
    C.plano = PLANO.map(([t, l], i) => ({ id: St.uid("pm"), titulo: t, itens: l.map((x, j) => ({ txt: x, feito: !!ck[i + "." + j] })) }));
    St.save();
  }
  return C.plano;
}
export function render(root) {
  const C = St.S.carreira; C.metas = C.metas || { seguidores: "", pacientesMes: "", faturamento: "", atuaisSeguidores: "" };
  const P = plano(C);
  const mes = St.today().slice(0, 7);
  const consMes = St.S.eventos.filter(e => e.tipo === "consulta" && e.status === "realizada" && e.inicio.startsWith(mes)).length;
  const fatMes = St.S.fin.filter(f => f.tipo === "entrada" && f.pago && (f.data || "").startsWith(mes)).reduce((a, f) => a + Number(f.valor || 0), 0);
  const M = C.metas, pct = (a, b) => b ? Math.min(100, Math.round(a / b * 100)) : 0;
  const tot = P.reduce((a, m) => a + m.itens.length, 0), feitos = P.reduce((a, m) => a + m.itens.filter(x => x.feito).length, 0);
  const atual = P.findIndex(m => m.itens.some(x => !x.feito));
  root.innerHTML = `<div class="top"><div class="wrap"><h1>Plano de carreira</h1><p>Um passo de cada vez para virar referência em saúde da mulher.</p></div></div>
  <div class="wrap">
    <div class="card"><div class="row"><h3 class="sp">Metas</h3><button class="btn sec sm" id="em">${ic("lapis")} Editar</button></div>
      <p class="small">Consultas este mês: <b>${consMes}</b>${M.pacientesMes ? ` de ${esc(M.pacientesMes)}` : ""}</p><div class="bar"><i style="width:${pct(consMes, Number(M.pacientesMes))}%"></i></div>
      <p class="small" style="margin-top:8px">Faturamento este mês: <b>${fmtMoney(fatMes)}</b>${M.faturamento ? ` de ${fmtMoney(parseMoney(M.faturamento))}` : ""}</p><div class="bar"><i style="width:${pct(fatMes, parseMoney(M.faturamento))}%"></i></div>
      <p class="small" style="margin-top:8px">Seguidores: <b>${esc(M.atuaisSeguidores || "—")}</b>${M.seguidores ? ` de ${esc(M.seguidores)}` : ""}</p><div class="bar"><i style="width:${pct(Number(M.atuaisSeguidores), Number(M.seguidores))}%"></i></div></div>
    <p class="small muted">${feitos} de ${tot} passos feitos. O plano é seu: edite, apague ou crie etapas como quiser.</p>
    ${P.map((m, i) => `<details class="card line" ${i === atual ? "open" : ""}><summary><b>${esc(m.titulo)}</b> <small class="muted">${m.itens.filter(x => x.feito).length}/${m.itens.length}</small></summary>
      ${m.itens.map((x, j) => `<label class="ck"><input type="checkbox" data-c="${i}.${j}" ${x.feito ? "checked" : ""}> ${esc(x.txt)}</label>`).join("")}
      <div class="row wrapr" style="margin-top:6px"><button class="btn sec sm" data-ed="${i}">${ic("lapis")} Editar etapa</button><button class="btn sec sm" data-rm="${i}" style="color:var(--red)">Excluir etapa</button></div></details>`).join("")}
    <div class="grid2" style="margin-top:12px"><button class="btn sec" id="nova">＋ Nova etapa</button><button class="btn sec" id="orig">Voltar ao plano original</button></div>
  </div>`;
  root.onchange = e => { const c = e.target.dataset.c; if (c) { const [i, j] = c.split(".").map(Number); P[i].itens[j].feito = e.target.checked; St.save(); if (e.target.checked) toast("Mais um passo"); } };
  const editar = (m, isNew) => sheet({ title: isNew ? "Nova etapa" : "Editar etapa", body: `${field("titulo", "Nome da etapa", m.titulo)}${field("itens", "Passos (um por linha)", m.itens.map(x => x.txt).join("\n"), { type: "textarea", attrs: 'rows="8"' })}`,
    foot: `<button class="btn block" id="ok">Salvar</button>`,
    onMount: el => { $("#ok", el).onclick = () => { const f = formData(el); if (!f.titulo) return toast("Dê um nome à etapa");
      const antes = new Map(m.itens.map(x => [x.txt, x.feito]));
      m.titulo = f.titulo; m.itens = f.itens.split("\n").map(t => t.trim()).filter(Boolean).map(t => ({ txt: t, feito: !!antes.get(t) }));
      if (isNew) P.push(m); St.save(); closeSheet(); render(root); }; } });
  root.onclick = async e => {
    const ed = e.target.closest("[data-ed]"); if (ed) return editar(P[ed.dataset.ed], false);
    const rm = e.target.closest("[data-rm]"); if (rm) { if (await ask(`Excluir a etapa "${P[rm.dataset.rm].titulo}"?`, { danger: true, ok: "Excluir" })) { P.splice(Number(rm.dataset.rm), 1); St.save(); render(root); } return; }
    if (e.target.closest("#nova")) return editar({ id: St.uid("pm"), titulo: "", itens: [] }, true);
    if (e.target.closest("#orig")) { if (await ask("Trocar seu plano pelo plano original? O que você editou será perdido.", { danger: true, ok: "Trocar" })) { C.plano = null; C.checks = {}; St.save(); render(root); } return; }
  };
  $("#em", root).onclick = () => sheet({ title: "Metas", body: `${field("pacientesMes", "Consultas por mês", M.pacientesMes, { attrs: 'inputmode="numeric"' })}${field("faturamento", "Faturamento por mês (R$)", M.faturamento, { attrs: 'inputmode="decimal"' })}${field("atuaisSeguidores", "Seguidores hoje", M.atuaisSeguidores, { attrs: 'inputmode="numeric"' })}${field("seguidores", "Meta de seguidores", M.seguidores, { attrs: 'inputmode="numeric"' })}`,
    foot: `<button class="btn block" id="ok">Salvar</button>`, onMount: el => { $("#ok", el).onclick = () => { Object.assign(M, formData(el)); St.save(); closeSheet(); render(root); }; } });
}
