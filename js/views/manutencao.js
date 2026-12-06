import * as St from "../store.js";
import { esc, $, sheet, toast, ask, shareFile, term } from "../ui.js";
import { usage, blobDel, wipeAll } from "../db.js";
import { ic } from "../icons.js";

const CHECK = [
  ["backup", "Fazer a cópia de segurança e guardar no Google Drive", "Toda semana"],
  ["videos", "Apagar vídeos antigos já postados (libera espaço)", "Todo mês"],
  ["chaves", "Abrir Integrações e conferir se está tudo verde", "Todo mês"],
  ["atualiza", "Conferir no fim desta tela se o app está na versão mais nova", "Todo mês"],
  ["ig", "Se usa Instagram automático: o token renova sozinho, mas confira se não deu erro", "Todo mês"],
  ["senha", "Conferir se o código de recuperação continua guardado", "A cada 3 meses"]
];
const MES = () => St.today().slice(0, 7);

export async function render(root) {
  const S = St.S, M = S.manut;
  const u = await usage().catch(() => null);
  const dias = M.ultimoBackup ? Math.floor((Date.now() - new Date(M.ultimoBackup).getTime()) / 864e5) : null;
  const ck = M.checklist[MES()] || {};
  root.innerHTML = `<div class="top"><div class="wrap"><h1>Manutenção</h1><p>Como cuidar do app sozinha, sem depender de ninguém.</p></div></div>
  <div class="wrap">
    <div class="${dias === null || dias > 7 ? "warnbox" : "hint"}"><b>${dias === null ? "Você ainda não fez nenhuma cópia de segurança." : dias === 0 ? "Cópia de segurança feita hoje" : `Última cópia de segurança: há ${dias} dia${dias > 1 ? "s" : ""}.`}</b><br>
      Seus dados moram só neste celular. Se ele quebrar, for roubado ou trocado, a ${term("backup")} é o que traz tudo de volta.</div>
    <div class="grid2"><button class="btn" id="bk">${ic("baixar")} Fazer cópia agora</button><button class="btn sec" id="rs">${ic("subir")} Restaurar cópia</button></div>
    ${S.nuvem.ativo ? `<div class="grid2" style="margin-top:8px"><button class="btn sec" id="bkn">${ic("nuvem")} Cópia na nuvem</button><button class="btn sec" id="rsn">${ic("nuvem")} Trazer da nuvem</button></div><p class="small muted">${S.manut.ultimoBackupNuvem ? "Última cópia na nuvem: " + new Date(S.manut.ultimoBackupNuvem).toLocaleString("pt-BR") : ""}</p>` : ""}
    <div class="card"><h3>Checklist de ${new Date().toLocaleDateString("pt-BR", { month: "long" })}</h3>
      ${CHECK.map(([k, t, q]) => `<label class="ck"><input type="checkbox" data-ck="${k}" ${ck[k] ? "checked" : ""}><span>${t}<br><small class="muted">${q}</small></span></label>`).join("")}</div>
    <div class="card"><h3>Situação do app</h3><dl class="kv">
      <dt>Versão</dt><dd>${St.VERSION}</dd>
      <dt>Espaço usado</dt><dd>${u ? (u.usage / 1048576).toFixed(0) + " MB" + (u.quota ? " de " + (u.quota / 1073741824).toFixed(1) + " GB disponíveis" : "") : "—"}</dd>
      <dt>Posts</dt><dd>${S.posts.length}</dd><dt>Pacientes</dt><dd>${S.pacientes.length}</dd><dt>Vídeos guardados</dt><dd>${S.editor.videos.length}</dd>
      <dt>Funciona sem internet</dt><dd>${navigator.serviceWorker?.controller ? "Sim" : "Ainda não (feche e abra o app)"}</dd></dl>
      <div class="grid2" style="margin-top:10px"><button class="btn sec sm" id="vid">Limpar vídeos antigos</button><button class="btn sec sm" id="upd">Procurar atualização</button></div></div>
    <div class="card"><h3>Aprenda a cuidar do app</h3>
      <details><summary><b>Como fazer a cópia ir para o Google Drive</b></summary><p>Toque em "Fazer cópia agora". No Android, escolha <b>Drive</b> na lista. No iPhone, escolha <b>Salvar em Arquivos</b> → Google Drive (ou iCloud). Pronto. O arquivo é criptografado: só abre com o seu código de recuperação de 16 letras.</p></details>
      <details><summary><b>Troquei de celular, e agora?</b></summary><p>No celular novo, abra o link do app, toque em "Restaurar uma cópia", escolha o arquivo de backup (no Drive) e digite seu código de recuperação. Posts, pacientes, agenda, financeiro e textos voltam como estavam. Os arquivos de vídeo ficam guardados só no celular: salve os vídeos prontos na galeria (botão "Salvar no celular" no editor).</p></details>
      <details><summary><b>Esqueci a senha</b></summary><p>Na tela de senha, toque em "Esqueci minha senha" e digite o código de recuperação (aquele de 16 letras que você guardou). Você cria uma senha nova.</p></details>
      <details><summary><b>O app ficou estranho ou travou</b></summary><p>1) Feche o app de verdade (arraste para cima na lista de apps abertos) e abra de novo. 2) Se continuar, desligue e ligue o celular. 3) Se ainda assim não resolver, faça uma cópia de segurança, apague o app da tela inicial, abra o link de novo e restaure a cópia.</p></details>
      <details><summary><b>Uma integração parou (ficou vermelha)</b></summary><p>Quase sempre é uma ${term("chave de API")} ou ${term("token")} que venceu. Abra Mais → Integrações, toque na integração e siga o passo a passo de novo: o app explica onde gerar uma chave nova.</p></details>
      <details><summary><b>Como o app recebe melhorias</b></summary><p>O app vive no endereço de internet (link). Quando uma versão nova é publicada nesse endereço, o app baixa sozinho e se atualiza na próxima vez que você estiver numa tela tranquila (a tela recarrega uma vez). Seus dados não mudam nem saem do celular.</p></details>
      <details><summary><b>Quero mexer no app eu mesma</b></summary><p>O app é feito com HTML, CSS e JavaScript simples, sem nada pago. O código fica no GitHub. Em Mais → Aprender tem o caminho para aprender a mexer com ajuda de IA (Claude ou ChatGPT explicam linha por linha).</p></details></div>
    <div class="card"><h3>Prefere não se preocupar com isso?</h3><p>Você pode cuidar do app sozinha seguindo esta tela, ou combinar com o Gabriel (XGV CORE) para ele cuidar da manutenção, das melhorias e das integrações por você. É só chamar ele no WhatsApp.</p></div>
    <details class="card line"><summary style="color:var(--red)"><b>Zona de perigo</b></summary><p class="small">Apaga todos os dados deste celular (posts, pacientes, financeiro, vídeos). Faça uma cópia antes.</p><button class="btn warn block" id="wipe">Apagar tudo deste celular</button></details>
  </div>`;
  root.onchange = e => { const k = e.target.dataset.ck; if (!k) return; M.checklist[MES()] = { ...(M.checklist[MES()] || {}), [k]: e.target.checked }; St.save(); St.exportBackup().then(b => { pronto = b; }).catch(() => {}); };
  let pronto = null; St.exportBackup().then(b => { pronto = b; }).catch(() => {}); // prepara antes do toque (iPhone exige)
  $("#bk", root).onclick = () => fazerBackup(() => render(root), pronto);
  $("#rs", root).onclick = () => restoreFlow(false);
  const bkn = $("#bkn", root); if (bkn) bkn.onclick = async () => { try { const c = await import("../cloud.js"); await c.backupUp(); toast("Cópia enviada para a nuvem"); render(root); } catch (e) { toast(e.message, 4000); } };
  const rsn = $("#rsn", root); if (rsn) rsn.onclick = async () => { try { const c = await import("../cloud.js"); const b = await c.backupDown(); if (!b) return toast("Nenhuma cópia na nuvem ainda"); askSecret(b.dados, `Cópia da nuvem de ${new Date(b.atualizado).toLocaleString("pt-BR")}`); } catch (e) { toast(e.message, 4000); } };
  $("#vid", root).onclick = () => limparVideos(() => render(root));
  $("#upd", root).onclick = async () => { const r = await navigator.serviceWorker?.getRegistration(); if (!r) return toast("Instale o app primeiro"); await r.update(); toast(r.installing || r.waiting ? "Atualização encontrada! Feche e abra o app." : "Você já está na versão mais nova", 3500); };
  $("#wipe", root).onclick = async () => {
    if (!(await ask("Apagar TODOS os dados deste celular?", { ok: "Apagar tudo", danger: true, detail: "Não tem volta, a não ser com uma cópia de segurança." }))) return;
    if (!(await ask("Tem certeza mesmo? Última confirmação.", { ok: "Sim, apagar", danger: true }))) return;
    await wipeAll(); try { localStorage.clear(); } catch (e) {} location.replace(location.pathname);
  };
}

export async function fazerBackup(after, pronto) {
  const b = pronto || await St.exportBackup();
  const blob = new Blob([JSON.stringify(b)], { type: "application/json" });
  const nome = `jg-nutri-copia-${St.today()}.json`;
  const ok = await shareFile(blob, nome, "Cópia de segurança do JG NUTRI");
  if (!ok) return toast("Cópia cancelada");
  St.S.manut.ultimoBackup = St.nowISO(); St.save();
  toast("Cópia criada. Guarde no Google Drive", 3500); after && after();
}

export function restoreFlow(firstTime) {
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    let obj; try { obj = JSON.parse(await f.text()); } catch (e) { return toast("Esse arquivo não é uma cópia do app"); }
    if (obj.app !== "jade-nutri") return toast("Esse arquivo não é uma cópia do app");
    askSecret(obj, `Cópia de ${new Date(obj.data).toLocaleString("pt-BR")}`, firstTime);
  };
  if (firstTime) { inp.click(); return; }
  ask("Restaurar uma cópia substitui TODOS os dados atuais deste celular pelos da cópia. Continuar?", { ok: "Escolher arquivo", danger: true }).then(ok => ok && inp.click());
}
function askSecret(obj, desc) {
  sheet({ title: "Abrir cópia", body: `<p style="margin-top:8px">${esc(desc)}</p>
    <label>Código de recuperação (16 letras e números)</label><input id="sec" autocomplete="off" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX-XXXX">
    <p class="small muted">É o código que apareceu quando você criou o app. Por segurança, a cópia não abre com a senha de 6 números.</p>
    <label>Crie uma senha de 6 números para este celular</label><input id="np" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password">`,
    foot: `<button class="btn block" id="ok">Restaurar</button>`,
    onMount: el => { $("#ok", el).onclick = async () => {
      const b = $("#ok", el); b.disabled = true; b.textContent = "Abrindo…";
      try { await St.importBackup(obj, $("#sec", el).value.trim(), $("#np", el).value.trim()); try { localStorage.setItem("jn-last", "0"); } catch (e) {} toast("Cópia restaurada! Abrindo…"); setTimeout(() => { location.hash = "#/inicio"; location.reload(); }, 800); }
      catch (e) { b.disabled = false; b.textContent = "Restaurar"; toast(e.message, 4000); }
    }; } });
}
async function limparVideos(after) {
  const usados = new Set(St.S.posts.filter(p => p.status !== "postado").map(p => p.videoId).filter(Boolean));
  for (const pr of St.S.editor.projetos || []) for (const c of pr.clips || []) usados.add(c.blobId);
  const velhos = St.S.editor.videos.filter(v => !usados.has(v.id));
  const mb = velhos.reduce((a, v) => a + (v.tam || 0), 0) / 1048576;
  if (!velhos.length) return toast("Nada para limpar: todos os vídeos estão em uso");
  if (!(await ask(`Apagar ${velhos.length} vídeo(s) que não estão em posts pendentes nem em rascunhos (≈ ${mb.toFixed(0)} MB)?`, { ok: "Apagar", danger: true, detail: "Se quiser guardar algum, salve no celular antes pelo Editor." }))) return;
  for (const v of velhos) { await blobDel(v.id).catch(() => {}); St.removeById(St.S.editor.videos, v.id); }
  St.S.posts.forEach(p => { if (p.videoId && !St.S.editor.videos.some(v => v.id === p.videoId)) delete p.videoId; });
  St.save(); toast("Espaço liberado"); after && after();
}
