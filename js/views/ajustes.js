import * as St from "../store.js";
import { esc, $, sheet, closeSheet, toast, ask, field, select, formData } from "../ui.js";
import { applyUI, setLembrar, lockNow } from "../app.js";
import { setupConsultorio } from "../clinic.js";

const CORES = [["#e3a92b", "Mostarda"], ["#c2456b", "Rosa"], ["#3f7a2e", "Folha"], ["#b5651d", "Terracota"], ["#3d6f8c", "Azul mar"], ["#7a5ea8", "Lavanda"]];
const MODS = [["conteudo", "Conteúdo e Instagram"], ["editor", "Editor de vídeo"], ["agenda", "Agenda"], ["pacientes", "Pacientes"], ["financeiro", "Financeiro"], ["ia", "Inteligência Artificial"], ["carreira", "Plano de carreira"], ["aprender", "Aprender"]];

export function render(root) {
  const S = St.S, P = S.perfil, U = S.ui;
  const lembrar = (() => { try { return localStorage.getItem("jn-lembrar") === "1"; } catch (e) { return false; } })();
  root.innerHTML = `<div class="top"><div class="wrap"><h1>Ajustes</h1><p>Deixe o app do seu jeito.</p></div></div>
  <div class="wrap">
    <div class="card"><h3>Aparência</h3>
      <label>Tamanho da letra: <span id="tv">${U.tamanho}</span></label><input type="range" id="fs" min="15" max="24" value="${U.tamanho}">
      <label>Cor de destaque</label><div class="chips">${CORES.map(([c, n]) => `<button class="pill o" data-cor="${c}" style="min-height:44px;${U.cor === c ? "outline:3px solid " + c : ""}"><i style="width:16px;height:16px;border-radius:50%;background:${c};display:inline-block;margin-right:6px"></i>${n}</button>`).join("")}</div>
      ${select("tema", "Tema", U.tema, [["auto", "Automático (segue o celular)"], ["light", "Sempre claro"], ["dark", "Sempre escuro"]])}</div>
    <div class="card"><h3>Seu perfil</h3><p class="small muted">Aparece nos documentos, recibos, planos e na página de agendamento.</p>
      ${field("nome", "Nome", P.nome)}${field("crn", "CRN", P.crn)}${field("especialidade", "Especialidade", P.especialidade)}${field("email", "E-mail profissional", P.email, { type: "email" })}
      ${field("whatsapp", "WhatsApp", P.whatsapp, { type: "tel" })}${field("instagram", "Instagram (sem @)", P.instagram)}${field("endereco", "Endereço do consultório", P.endereco)}${field("cidade", "Cidade", P.cidade)}
      <button class="btn block" id="sp">Salvar perfil</button></div>
    <div class="card"><h3>O que aparece no app</h3><p class="small muted">Desligue o que não usa. Nada é apagado: é só ligar de novo.</p>
      ${MODS.map(([k, n]) => `<label class="ck"><input type="checkbox" data-mod="${k}" ${U.modulos[k] !== false ? "checked" : ""}> ${n}</label>`).join("")}</div>
    <div class="card"><h3>Lembretes</h3>
      <label class="ck"><input type="checkbox" id="nt" ${S.notif.ativo ? "checked" : ""}> Me avisar antes dos posts e consultas</label>
      ${select("antes", "Avisar com antecedência de", S.notif.antes, [[10, "10 minutos"], [30, "30 minutos"], [60, "1 hora"], [120, "2 horas"]])}
      <button class="btn sec sm" id="tn">Testar aviso</button>
      <p class="small muted" style="margin-top:8px">Os avisos funcionam enquanto o app estiver aberto ou em segundo plano. Para nunca perder: use também "Levar para o Google Agenda" na Agenda, que avisa mesmo com o app fechado.</p></div>
    <div class="card"><h3>Mensagens automáticas</h3><p class="small muted">Use {nome}, {quando}, {modalidade} e {local}: o app troca pelos dados da consulta.</p>
      ${field("msgConfirmacao", "Confirmação de consulta", S.consultorio.msgConfirmacao, { type: "textarea", attrs: 'rows="4"' })}${field("msgRetorno", "Convite de retorno", S.consultorio.msgRetorno, { type: "textarea", attrs: 'rows="3"' })}
      <button class="btn sec block" id="sm">Salvar mensagens</button></div>
    <div class="card"><h3>Consultas</h3><button class="btn sec block" id="cc">Valores, horários e Pix</button></div>
    <div class="card"><h3>Segurança</h3>
      <label class="ck"><input type="checkbox" id="lb" ${lembrar ? "checked" : ""}> Não pedir senha toda vez neste celular</label>
      <p class="small muted">Ligado: pede a senha só se ficar mais de 30 minutos fora do app. Desligado: pede depois de 5 minutos fora (mais seguro).</p>
      <div class="grid2"><button class="btn sec" id="pin">Trocar senha</button><button class="btn sec" id="lk">Bloquear agora</button></div></div>
  </div>`;
  const fs = $("#fs", root);
  fs.oninput = () => { U.tamanho = Number(fs.value); $("#tv", root).textContent = fs.value; applyUI(); St.save(); };
  $("[name=tema]", root).onchange = e => { U.tema = e.target.value; applyUI(); St.save(); };
  root.onclick = async e => {
    const c = e.target.closest("[data-cor]"); if (c) { U.cor = c.dataset.cor; applyUI(); St.save(); return render(root); }
  };
  root.onchange = e => {
    const m = e.target.dataset.mod; if (m) { U.modulos[m] = e.target.checked; St.save(); toast(e.target.checked ? "Ligado" : "Escondido"); }
    if (e.target.name === "antes") { S.notif.antes = Number(e.target.value); St.save(); }
  };
  $("#sp", root).onclick = () => { const f = formData(root); for (const k of ["nome", "crn", "especialidade", "email", "whatsapp", "instagram", "endereco", "cidade"]) P[k] = k === "instagram" ? f[k].replace(/^@/, "") : f[k]; St.save(); toast("Perfil salvo"); };
  $("#sm", root).onclick = () => { const f = formData(root); S.consultorio.msgConfirmacao = f.msgConfirmacao; S.consultorio.msgRetorno = f.msgRetorno; St.save(); toast("Mensagens salvas"); };
  $("#cc", root).onclick = () => setupConsultorio();
  $("#nt", root).onchange = async e => {
    if (e.target.checked) {
      if (!("Notification" in window)) { e.target.checked = false; return toast("Este navegador não mostra avisos. Instale o app na tela inicial primeiro.", 4000); }
      const p = await Notification.requestPermission();
      if (p !== "granted") { e.target.checked = false; return toast("Você precisa permitir as notificações. Veja em Ajustes do celular → Notificações.", 5000); }
    }
    S.notif.ativo = e.target.checked; St.save(); toast(S.notif.ativo ? "Lembretes ligados" : "Lembretes desligados");
  };
  $("#tn", root).onclick = async () => {
    if (!("Notification" in window) || Notification.permission !== "granted") return toast("Ligue os lembretes primeiro");
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) reg.showNotification("Jade Nutri", { body: "Assim vão chegar seus lembretes 🤎", icon: "icons/icon-192.png" }); else new Notification("Jade Nutri", { body: "Assim vão chegar seus lembretes 🤎" });
  };
  $("#lb", root).onchange = async e => { await setLembrar(e.target.checked); S.ui.lembrar = e.target.checked; St.save(); toast("Pronto"); };
  $("#lk", root).onclick = () => lockNow();
  $("#pin", root).onclick = () => trocarSenha();
}
function trocarSenha() {
  sheet({ title: "Trocar senha", body: `${field("a", "Senha atual", "", { type: "password", attrs: 'inputmode="numeric" maxlength="6" autocomplete="current-password"' })}${field("n", "Nova senha (6 números)", "", { type: "password", attrs: 'inputmode="numeric" maxlength="6" autocomplete="new-password"' })}${field("c", "Repita a nova senha", "", { type: "password", attrs: 'inputmode="numeric" maxlength="6" autocomplete="new-password"' })}`,
    foot: `<button class="btn block" id="ok">Trocar</button>`,
    onMount: el => { $("#ok", el).onclick = async () => {
      const f = formData(el);
      if (!/^\d{6}$/.test(f.n)) return toast("A nova senha precisa ter 6 números");
      if (f.n !== f.c) return toast("As senhas novas não são iguais");
      const ok = await St.changePin(f.a, f.n); if (!ok) return toast("Senha atual incorreta");
      closeSheet(); toast("Senha trocada ✅");
    }; } });
}
