import * as St from "../store.js";
import { esc, $, sheet, swapSheet, closeSheet, toast, field, select, formData, idade, onlyDigits, waLink, fmtD, copy } from "../ui.js";
import { ensureSetup, setupConsultorio, newPatient } from "../clinic.js";
import { ic } from "../icons.js";

let busca = "";
export function render(root) {
  if (!St.S.consultorio.configurado) {
    root.innerHTML = `<div class="top"><div class="wrap"><h1>Pacientes</h1><p>Fichas, medidas, planos alimentares e consultas.</p></div></div>
    <div class="wrap"><div class="card"><h3>Vamos configurar suas consultas?</h3><p>Antes da primeira paciente, conte para o app como você atende: presencial e/ou online, valores, horários e sua chave Pix. É rapidinho.</p>
    <button class="btn block" id="cfg">Configurar agora</button></div></div>`;
    $("#cfg", root).onclick = () => setupConsultorio(() => render(root));
    return;
  }
  const P = St.S.pacientes, hoje = St.today();
  const ult = id => St.S.eventos.filter(e => e.pacienteId === id && e.tipo === "consulta" && e.status === "realizada").sort((a, b) => b.inicio.localeCompare(a.inicio))[0];
  const prox = id => St.S.eventos.filter(e => e.pacienteId === id && e.tipo === "consulta" && e.inicio >= hoje && !["cancelada", "realizada", "faltou"].includes(e.status)).sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
  const retorno = P.filter(p => { const u = ult(p.id); if (!u || prox(p.id) || p.arquivada) return false; const dias = (Date.now() - new Date(u.inicio).getTime()) / 864e5; return dias > (p.retornoDias || 30); });
  const lista = () => {
    const q = busca.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    return P.filter(p => !q || p.nome.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(q) || (p.whatsapp || "").includes(q))
      .sort((a, b) => (a.arquivada ? 1 : 0) - (b.arquivada ? 1 : 0) || a.nome.localeCompare(b.nome))
      .map(p => { const pr = prox(p.id), u = ult(p.id);
        return `<a class="it" href="#/paciente/${encodeURIComponent(p.id)}" style="grid-template-columns:44px 1fr auto;${p.arquivada ? "opacity:.55" : ""}"><span class="mono" style="width:40px;height:40px;font-size:15px">${esc(p.nome.split(" ").map(x => x[0]).slice(0, 2).join("").toUpperCase())}</span>
        <span class="t"><b>${esc(p.nome)}</b><small>${p.nasc ? idade(p.nasc) + " anos · " : ""}${pr ? "próxima: " + fmtD(pr.inicio.slice(0, 10)) : u ? "última: " + fmtD(u.inicio.slice(0, 10)) : "sem consulta ainda"}${p.arquivada ? " · arquivada" : ""}</small></span><span>›</span></a>`; }).join("") || `<p class="muted">${P.length ? "Ninguém com esse nome." : "Nenhuma paciente ainda. Toque em ＋ Nova paciente."}</p>`;
  };
  root.innerHTML = `<div class="top"><div class="wrap"><div class="row"><h1 class="sp">Pacientes</h1><button class="btn sec sm" id="cfg" style="background:rgba(255,255,255,.35);border:0">${ic("ajustes")} Consultas</button></div><p>${P.filter(p => !p.arquivada).length} paciente${P.length === 1 ? "" : "s"} ativa${P.length === 1 ? "" : "s"}</p></div></div>
  <div class="wrap">
    <div class="grid2"><button class="btn" id="np">＋ Nova paciente</button><a class="btn sec" href="#/materiais">${ic("documento")} Materiais</a></div>
    ${retorno.length ? `<div class="hint" style="margin-top:12px"><b>${retorno.length} paciente${retorno.length > 1 ? "s" : ""} sem retorno marcado há mais de um mês.</b><div class="list">${retorno.map(p => `<div class="row" style="margin-top:6px"><span class="sp">${esc(p.nome)}</span>${p.whatsapp ? `<a class="btn sec sm" target="_blank" rel="noopener" href="${waLink(p.whatsapp, St.S.consultorio.msgRetorno.replaceAll("{nome}", p.nome.split(" ")[0]))}">Chamar</a>` : ""}</div>`).join("")}</div></div>` : ""}
    <input id="q" type="search" placeholder="Buscar paciente" value="${esc(busca)}" style="margin-top:12px">
    <div class="list" id="ls">${lista()}</div>
    <div class="card line" style="margin-top:16px"><h3>Questionário antes da consulta</h3><p class="small">Mande para a paciente responder pelo WhatsApp antes da primeira consulta. Você ganha tempo e ela chega mais preparada.</p>
      <div class="grid2"><button class="btn sec" id="quest">Copiar</button><button class="btn sec" id="eq">${ic("lapis")} Editar</button></div></div>
    <div class="hint small">${ic("cadeado")} As fichas ficam só neste celular, criptografadas. Nunca cole dados de pacientes em IA ou em grupos.</div>
  </div>`;
  $("#q", root).oninput = e => { busca = e.target.value; $("#ls", root).innerHTML = lista(); };
  $("#np", root).onclick = () => novaPaciente();
  $("#cfg", root).onclick = () => setupConsultorio(() => render(root));
  $("#quest", root).onclick = () => copy(St.S.consultorio.questionario || QUEST, "Questionário copiado. Cole no WhatsApp da paciente.");
  $("#eq", root).onclick = () => sheet({ title: "Editar questionário", body: `<textarea id="qt" rows="18" style="margin-top:8px">${esc(St.S.consultorio.questionario || QUEST)}</textarea>`,
    foot: `<button class="btn sec" id="rs">Voltar ao original</button><button class="btn" id="ok">Salvar</button>`,
    onMount: el => { $("#ok", el).onclick = () => { St.S.consultorio.questionario = $("#qt", el).value; St.save(); closeSheet(); toast("Questionário salvo"); };
      $("#rs", el).onclick = () => { $("#qt", el).value = QUEST; }; } });
}

export function novaPaciente() {
  ensureSetup(sw => {
    (sw ? swapSheet : sheet)({ title: "Nova paciente", body: `${field("nome", "Nome completo", "")}${field("whats", "WhatsApp com DDD", "", { type: "tel", ph: "71 99999-9999" })}
      <div class="grid2">${field("nasc", "Nascimento", "", { type: "date" })}${select("sexo", "Sexo biológico", "F", [["F", "Feminino"], ["M", "Masculino"]])}</div>
      ${field("email", "E-mail (opcional)", "", { type: "email" })}${field("obj", "Objetivo / queixa principal", "", { type: "textarea", attrs: 'rows="2"' })}`,
      foot: `<button class="btn block" id="ok">Salvar e abrir ficha</button>`,
      onMount: el => { $("#ok", el).onclick = () => {
        const f = formData(el); if (!f.nome) return toast("Escreva o nome");
        const p = newPatient({ nome: f.nome, whatsapp: onlyDigits(f.whats), email: f.email }); p.nasc = f.nasc; p.sexo = f.sexo; p.objetivo = f.obj; St.save();
        location.hash = "#/paciente/" + encodeURIComponent(p.id);
      }; } });
  });
}

export const QUEST = `Oi! Para a nossa consulta render mais, responde com calma por aqui (pode ser por áudio também):

1. Qual seu principal objetivo com o acompanhamento?
2. Tem algum problema de saúde ou diagnóstico? Usa remédio ou suplemento?
3. Como é seu ciclo menstrual (regular? sente cólica, inchaço, TPM forte? usa anticoncepcional?)
4. Está grávida, amamentando ou tentando engravidar?
5. Como funciona seu intestino?
6. Como está seu sono (horas por noite, acorda cansada)?
7. Quanta água bebe por dia, mais ou menos?
8. Pratica atividade física? Qual e quantas vezes por semana?
9. Me conta um dia normal de alimentação: o que come do café ao jantar.
10. Tem alergia ou intolerância a algum alimento?
11. Alimentos que ama e que não suporta?
12. Segue alguma alimentação específica (vegetariana, vegana, sem glúten…)?
13. Como está sua relação com a comida? Come por ansiedade, culpa, compulsão?
14. Se tiver exames de sangue dos últimos 6 meses, pode me mandar foto

Obrigada! Te espero`;
