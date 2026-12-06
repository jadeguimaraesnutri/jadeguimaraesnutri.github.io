import * as St from "../store.js";
import { esc, $, sheet, closeSheet, toast, copy, field, formData, term } from "../ui.js";
import { ic } from "../icons.js";

const OK = k => St.S.integ[k] === "ok";
const step = (n, t, d) => `<div class="step"><span>${n}</span><div><b>${t}</b><p>${d}</p></div></div>`;
const lnk = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t || u.replace(/^https:\/\//, "")}</a>`;
const appURL = () => location.origin + location.pathname;

const LIST = [
  ["ia", ic("brilho"), "Inteligência Artificial (Google Gemini)", "Cria posts, analisa o mês, conversa", "Grátis", () => OK("ia") || !!St.S.ia.chave],
  ["pexels", ic("imagem"), "Pexels", "Busca vídeos e fotos grátis dentro do app", "Grátis", () => !!St.S.chaves.pexels],
  ["pixabay", ic("imagem"), "Pixabay", "Mais vídeos, fotos e músicas grátis", "Grátis", () => !!St.S.chaves.pixabay],
  ["nuvem", ic("nuvem"), "Nuvem (Supabase)", "Liga o Google, a página de agendamento, o Instagram automático e o Pix automático", "Grátis", () => OK("nuvem")],
  ["google", ic("google"), "Entrar com Google", "Seu login Google na nuvem e cópia de segurança online", "Grátis", () => OK("google")],
  ["agenda", ic("agenda"), "Página de agendamento online", "Link para pacientes escolherem um horário livre sozinhas", "Grátis", () => !!St.S.nuvem.agendaPublica],
  ["instagram", ic("instagram"), "Instagram automático", "Publica no horário agendado mesmo com o celular desligado", "Grátis", () => OK("instagram")],
  ["mercadopago", ic("pix"), "Pix com confirmação automática", "Mercado Pago avisa o app quando a paciente paga", "Taxa por Pix", () => OK("mercadopago")],
  ["gagenda", ic("agenda"), "Google Agenda", "Leve consultas e posts para a agenda do celular", "Grátis", () => true],
  ["whatsapp", ic("mensagem"), "WhatsApp Business", "Mensagens prontas, etiquetas e catálogo", "Grátis", () => true],
  ["meta", ic("infinito"), "Meta Business Suite", "Agendador oficial do Instagram (manual)", "Grátis", () => true],
  ["canva", ic("paleta"), "Canva", "Modelos de carrossel e stories", "Grátis (Pro opcional)", () => true],
  ["capcut", ic("editar_video"), "CapCut", "Editor de vídeo com efeitos em alta", "Grátis (Pro opcional)", () => true]
];

export function render(root, params = []) {
  root.innerHTML = `<div class="top"><div class="wrap"><h1>Integrações</h1><p>Conecte o app a outros serviços. Cada uma tem um passo a passo.</p></div></div>
  <div class="wrap"><div class="hint small">Uma ${term("API")} é a "porta" que um serviço deixa aberta para o app conversar com ele. Você só precisa seguir os passos e colar uma ${term("chave de API")}.</div>
  <div class="list">${LIST.map(([k, icone, n, d, g, st]) => `<button class="it" data-k="${k}" style="grid-template-columns:44px 1fr auto"><span class="mono" style="width:40px;height:40px;font-size:17px">${icone}</span><span class="t"><b>${n}</b><small>${d} · ${g}</small></span><span class="st ${st() ? "done" : ""}">${st() ? ic("ok") : ""}</span></button>`).join("")}</div>
  <p class="small muted" style="margin-top:14px">${ic("ok")} verde = conectado ou pronto para usar.</p></div>`;
  root.onclick = e => { const b = e.target.closest("[data-k]"); if (b) W[b.dataset.k](() => render(root, [])); };
  if (params[0] && W[params[0]]) setTimeout(() => W[params[0]](() => render(root, [])), 50);
}

const keyWizard = (k, nome, site, passos, test) => after => sheet({ title: nome, body: `${passos}${field("key", "Cole a chave", St.S.chaves[k], { type: "password", attrs: 'autocomplete="off"' })}<div class="hint small">A chave fica criptografada só no seu celular.</div>`,
  foot: `<button class="btn block" id="ok">Testar e salvar</button>`,
  onMount: el => { $("#ok", el).onclick = async () => { const v = formData(el).key.trim(); if (!v) return toast("Cole a chave");
    try { await test(v); St.S.chaves[k] = v; St.S.integ[k] = "ok"; St.save(); toast("Conectado"); closeSheet(); after(); } catch (e) { toast("A chave não funcionou. Confira se copiou inteira.", 4000); } }; } });

const W = {
  ia: after => import("./ia.js").then(m => m.setup(after)),
  pexels: keyWizard("pexels", "Pexels", "", step(1, "Abra o site do Pexels", `${lnk("https://www.pexels.com/api/new/", "pexels.com/api/new")} e entre na sua conta (a que você criou).`) + step(2, "Preencha o formulário curto", `Em "Nome do projeto" escreva <b>JG NUTRI</b>; em "Descrição", <b>app pessoal para buscar vídeos para meus posts</b>. Aceite os termos e envie.`) + step(3, "Copie a chave", `Aparece a <b>Your API Key</b>. Toque para copiar.`),
    async k => { const r = await fetch("https://api.pexels.com/v1/search?query=salad&per_page=1", { headers: { Authorization: k } }); if (!r.ok) throw new Error(); }),
  pixabay: keyWizard("pixabay", "Pixabay", "", step(1, "Abra a página da API do Pixabay", `${lnk("https://pixabay.com/api/docs/", "pixabay.com/api/docs")} já logada na sua conta.`) + step(2, "Ache a sua chave", `Desça até a parte <b>Parameters</b>: no item <b>key</b> aparece sua chave em verde. Copie.`),
    async k => { const r = await fetch(`https://pixabay.com/api/?key=${encodeURIComponent(k)}&q=salad&per_page=3`); if (!r.ok) throw new Error(); }),
  nuvem: nuvem,
  google: google,
  agenda: agendaPublica,
  instagram: instagram,
  mercadopago: mercadopago,
  gagenda: () => info("Google Agenda", `<p style="margin-top:8px">Você pode levar consultas e posts para a agenda do celular com lembrete 30 minutos antes.</p>${step(1, "Abra a Agenda do app", "Toque em <b> Levar para o Google Agenda</b>.")}${step(2, "Baixe o arquivo", "Escolha se quer incluir os posts e se quer esconder os nomes das pacientes.")}${step(3, "Toque no arquivo baixado", "Android: abre no Google Agenda. iPhone: \"Adicionar tudo\".")}<div class="hint small">Faça isso uma vez por semana, ou sempre que marcar consultas novas.</div>`, `<a class="btn block" href="#/agenda">Ir para a Agenda</a>`),
  whatsapp: () => info("WhatsApp Business", `<p style="margin-top:8px">Use o <b>WhatsApp Business</b> (app grátis, verde com um "B") só para o consultório.</p>
    ${step(1, "Perfil comercial", "Configurações → Ferramentas comerciais → Perfil comercial: foto, endereço do Alexander Fleming, horário, e-mail e link do Instagram.")}
    ${step(2, "Mensagem de saudação", "Ferramentas comerciais → Mensagem de saudação. Sugestão: \"Oi! Aqui é a Jade, nutricionista. Que bom te ver por aqui. Me conta: quer agendar uma consulta ou tirar uma dúvida?\"")}
    ${step(3, "Mensagem de ausência", "Ferramentas comerciais → Mensagem de ausência, fora do horário: \"Oi! Agora estou fora do horário de atendimento, mas te respondo assim que puder. \"")}
    ${step(4, "Respostas rápidas", "Ferramentas comerciais → Respostas rápidas. Crie /valores, /endereco e /horarios. Os horários livres você gera em Agenda → Enviar horários livres.")}
    ${step(5, "Etiquetas", "Use etiquetas: Novo contato, Agendada, Paciente, Retorno, Pagamento pendente.")}`),
  meta: () => info("Meta Business Suite", `<p style="margin-top:8px">É o agendador <b>oficial e grátis</b> da Meta. Funciona sem nuvem: você sobe o vídeo, cola a legenda e escolhe dia e hora.</p>
    ${step(1, "Instale o app Meta Business Suite", "Na loja de apps do celular. Entre com o Instagram profissional.")}${step(2, "Criar → Reel ou Post", "Escolha o vídeo exportado pelo editor do app.")}${step(3, "Cole a legenda", "No post do app, toque em \"Copiar legenda\" antes.")}${step(4, "Agendar", "Em \"Opções de agendamento\", escolha dia e hora. Pronto.")}`, `<a class="btn block" href="https://business.facebook.com/latest/composer" target="_blank" rel="noopener">Abrir Meta Business Suite</a>`),
  canva: () => info("Canva", `<p style="margin-top:8px">Para carrosséis e capas. No post do tipo carrossel, o botão "Montar no Canva" já copia o texto de todos os slides.</p>${step(1, "Crie um modelo com sua cara", "Busque \"carrossel instagram nutrição\", escolha um, troque cores para mostarda, marrom e verde e salve como seu modelo.")}${step(2, "Reaproveite", "Para cada post: duplique o modelo e cole os textos.")}<div class="hint small">O Canva grátis já basta. O Pro vale se você quiser o kit de marca e remover fundo de fotos (veja os preços em Aprender).</div>`, `<a class="btn block" href="https://www.canva.com/" target="_blank" rel="noopener">Abrir Canva</a>`),
  capcut: () => info("CapCut", `<p style="margin-top:8px">O editor do app resolve o básico (cortes, textos, legendas, música). Use o CapCut quando quiser efeitos e transições da moda.</p>${step(1, "Exporte do app ou grave direto", "Use o vídeo gravado no app (Editor → Salvar no celular).")}${step(2, "No CapCut: Novo projeto", "Escolha o vídeo, use \"Legendas automáticas\" e os modelos em alta.")}${step(3, "Exporte em 1080p", "Depois poste pelo Instagram ou Meta Business Suite.")}`, `<a class="btn block" href="https://www.capcut.com/" target="_blank" rel="noopener">Abrir CapCut</a>`)
};
function info(t, body, foot = "") { sheet({ title: t, body, foot }); }

// ---------------- Nuvem ----------------
async function nuvem(after) {
  const cl = await import("../cloud.js"); const N = St.S.nuvem;
  sheet({ title: "Nuvem (Supabase)", body: `
    <p style="margin-top:8px">A ${term("nuvem")} é opcional. Sem ela o app funciona 100%. Com ela você ganha: login com Google, cópia de segurança online, página de agendamento, Instagram automático e Pix que confirma sozinho. O plano grátis do ${term("Supabase")} basta.</p>
    ${step(1, "Crie o projeto", `Abra ${lnk("https://supabase.com/dashboard/projects", "supabase.com/dashboard")} → <b>New project</b>. Nome: <b>jade-nutri</b>. Em "Database password" toque em <b>Generate a password</b> (guarde num lugar seguro). Região: <b>South America (São Paulo)</b>. Toque em <b>Create new project</b> e espere uns 2 minutos.`)}
    ${step(2, "Copie o endereço e a chave pública", `No projeto, toque em <b>Connect</b> (no topo) ou vá em <b>Project Settings → API Keys</b>. Copie a <b>Project URL</b> (algo como https://abcd.supabase.co) e a chave <b>anon</b> ou <b>publishable</b>. Nunca use a chave "service_role" ou "secret" aqui.`)}
    ${field("url", "Project URL", N.url, { ph: "https://xxxx.supabase.co" })}${field("anon", "Chave anon / publishable", N.anon, { type: "password" })}
    <button class="btn sec block" id="sv">Salvar endereço e chave</button>
    ${step(3, "Crie as tabelas (copiar e colar)", `No menu da esquerda: <b>SQL Editor</b> → <b>New query</b>. Toque no botão abaixo para copiar o código, cole lá e toque em <b>Run</b>. Deve aparecer "Success".`)}
    <button class="btn sec block" id="sql">Copiar código SQL</button>
    ${step(4, "Guarde o segredo do relógio", `Menu <b>Edge Functions → Secrets</b> (ou Project Settings → Edge Functions). Adicione: nome <b>CRON_SECRET</b>, valor: toque no botão abaixo para copiar.`)}
    <button class="btn sec block" id="sec">Copiar valor do CRON_SECRET</button>
    ${step(5, "Libere o endereço do app", `Menu <b>Authentication → URL Configuration</b>. Em <b>Site URL</b> cole o endereço do app e em <b>Redirect URLs</b> adicione o mesmo endereço com <b>**</b> no final: <code>${esc(appURL())}**</code>`)}
    <button class="btn sec block" id="url">Copiar endereço do app</button><button class="btn sec block" id="url2" style="margin-top:6px">Copiar endereço com **</button>
    <div id="st"></div>`,
    foot: `<button class="btn block" id="ts">Testar conexão</button>`,
    onMount: el => {
      const sv = () => { const f = formData(el); N.url = f.url.trim().replace(/\/+$/, ""); N.anon = f.anon.trim(); St.save(); };
      $("#sv", el).onclick = () => { sv(); toast("Salvo"); };
      $("#sql", el).onclick = async () => { sv(); if (!N.url) return toast("Preencha a Project URL primeiro (passo 2)"); copy(await cl.setupSQL(), "SQL copiado. Cole no SQL Editor e toque em Run."); };
      $("#sec", el).onclick = () => copy(cl.segredo(), "Segredo copiado");
      $("#url", el).onclick = () => copy(appURL(), "Endereço copiado");
      $("#url2", el).onclick = () => copy(appURL() + "**", "Endereço copiado");
      $("#ts", el).onclick = async () => { sv(); if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(N.url)) return toast("A Project URL deve ser parecida com https://xxxx.supabase.co", 4000);
        try { await cl.ping(); N.ativo = true; St.S.integ.nuvem = "ok"; St.save(); $("#st", el).innerHTML = `<div class="hint">${ic("ok")} Nuvem conectada! Próximo passo: <b>Entrar com Google</b>.</div>`; after(); }
        catch (e) { St.S.integ.nuvem = "erro"; St.save(); $("#st", el).innerHTML = `<div class="warnbox">${esc(e.message)}</div>`; } };
    } });
}
function precisa(oque) { return `<div class="warnbox">Antes, conecte ${oque}.</div>`; }

// ---------------- Google ----------------
async function google(after) {
  const cl = await import("../cloud.js"); const N = St.S.nuvem, s = cl.session();
  if (!N.ativo) return sheet({ title: "Entrar com Google", body: precisa("a <b>Nuvem</b>") + `<button class="btn block" id="n">Configurar a nuvem</button>`, onMount: el => { $("#n", el).onclick = () => nuvem(after); } });
  const cb = `${N.url}/auth/v1/callback`;
  sheet({ title: "Entrar com Google", body: s ? `<div class="hint" style="margin-top:8px">${ic("ok")} Conectada como <b>${esc(s.email)}</b>.</div><p>Com isso você pode fazer cópia de segurança na nuvem (Manutenção) e usar a página de agendamento e o Instagram automático.</p>
    <h3>2 passos de segurança (faça agora, uma vez)</h3>
    ${step(1, "Feche a porta para outras contas", "Supabase → <b>Authentication → Sign In / Providers</b> → desligue <b>Allow new users to sign up</b> e salve. Assim só a sua conta Google entra na sua nuvem.")}
    ${step(2, "Diga à nuvem quem é a dona", "Supabase → <b>Edge Functions → Secrets</b> → adicione <b>OWNER_ID</b> com o valor do botão abaixo (é o número da sua conta).")}
    <button class="btn sec block" id="oid">Copiar meu OWNER_ID</button>` : `
    <p style="margin-top:8px">Uma configuração única, no Google e no Supabase. Depois é só tocar em "Entrar com Google".</p>
    ${step(1, "Crie a credencial no Google", `Abra ${lnk("https://console.cloud.google.com/auth/clients", "console.cloud.google.com → Clients")}. Se pedir, crie um projeto "JG NUTRI" e configure a tela de consentimento (Branding): nome do app <b>JG NUTRI</b>, seu e-mail, público <b>Externo</b>.`)}
    ${step(2, "Create client", `Tipo: <b>Aplicativo da Web</b>. Em <b>URIs de redirecionamento autorizados</b> cole o endereço abaixo e toque em Criar.`)}
    <button class="btn sec block" id="cb">Copiar endereço de redirecionamento</button>
    ${step(3, "Copie o Client ID e o Client Secret", "Aparecem logo depois de criar.")}
    ${step(4, "Cole no Supabase", `Supabase → <b>Authentication → Sign In / Providers → Google</b>: ligue "Enable", cole Client ID e Client Secret e salve.`)}
    ${step(5, "Publique o app no Google", `De volta ao Google: <b>Audience</b> → "Publish app" (ou adicione seu e-mail em "Test users").`)}`,
    foot: s ? `<button class="btn sec" id="out">Sair</button><button class="btn" id="bk">Fazer cópia na nuvem</button>` : `<button class="btn block" id="in">Entrar com Google</button>`,
    onMount: el => {
      const c = $("#cb", el); if (c) c.onclick = () => copy(cb, "Endereço copiado");
      const oid = $("#oid", el); if (oid) oid.onclick = () => copy(s.id, "OWNER_ID copiado");
      const i = $("#in", el); if (i) i.onclick = async () => { await St.saveNow(); try { localStorage.setItem("jn-last", String(Date.now())); } catch (e) {} cl.loginGoogle(); };
      const o = $("#out", el); if (o) o.onclick = async () => { await cl.logout(); St.S.integ.google = ""; St.save(); closeSheet(); after(); toast("Saiu da conta"); };
      const b = $("#bk", el); if (b) b.onclick = async () => { try { await cl.backupUp(); toast("Cópia enviada para a nuvem"); } catch (e) { toast(e.message, 4000); } };
    } });
}

// ---------------- Página de agendamento ----------------
async function agendaPublica(after) {
  const cl = await import("../cloud.js"); const N = St.S.nuvem;
  if (!N.ativo || !cl.logged()) return sheet({ title: "Página de agendamento", body: precisa("a <b>Nuvem</b> e <b>Entrar com Google</b>") + `<button class="btn block" id="n">Configurar</button>`, onMount: el => { $("#n", el).onclick = () => (N.ativo ? google : nuvem)(after); } });
  if (!St.S.consultorio.configurado) return sheet({ title: "Página de agendamento", body: precisa("suas <b>consultas</b> (valores e horários) em Pacientes"), foot: `<a class="btn block" href="#/pacientes">Ir para Pacientes</a>` });
  const slugBase = (St.S.perfil.instagram || "jade").toLowerCase().replace(/[^a-z0-9]/g, "");
  sheet({ title: "Página de agendamento", body: N.agendaPublica ? `<div class="hint" style="margin-top:8px">${ic("ok")} Sua página está no ar. Os horários livres são atualizados sozinhos quando você abre a Agenda.</div>
      <pre class="code">${esc(cl.bookingLink(N.agendaPublica))}</pre><p class="small">Coloque esse link na bio do Instagram (use o Linktree ou o campo "Links" do perfil) e nas respostas rápidas do WhatsApp.</p>
      <p class="small muted">Os pedidos chegam na Agenda, em "Pedidos pela página". Só viram consulta quando você aceita.</p>` :
    `<p style="margin-top:8px">Cria uma página simples onde a paciente vê seus horários livres e pede um horário. Você aceita pelo app e a confirmação vai pelo WhatsApp.</p>${field("slug", "Nome da página (sem espaço)", slugBase)}`,
    foot: N.agendaPublica ? `<button class="btn sec" id="off">Tirar do ar</button><button class="btn" id="cp">Copiar link</button>` : `<button class="btn block" id="on">Publicar página</button>`,
    onMount: el => {
      const on = $("#on", el); if (on) on.onclick = async () => {
        const slug = formData(el).slug.toLowerCase().replace(/[^a-z0-9-]/g, "") || slugBase;
        try { const C = await import("../clinic.js"); await cl.publishAgenda({ slug, horarios: C.freeSlots(21).map(k => new Date(k + ":00").toISOString()) }); N.agendaPublica = slug; N.agendaSync = Date.now(); St.save(); toast("Página publicada"); closeSheet(); after(); }
        catch (e) { toast(/duplicate|unique/i.test(e.message) ? "Esse nome já está em uso. Escolha outro." : e.message, 4000); }
      };
      const cp = $("#cp", el); if (cp) cp.onclick = () => copy(cl.bookingLink(N.agendaPublica), "Link copiado");
      const off = $("#off", el); if (off) off.onclick = async () => { try { await cl.unpublishAgenda(); N.agendaPublica = ""; St.save(); toast("Página fora do ar"); closeSheet(); after(); } catch (e) { toast(e.message); } };
    } });
}

// ---------------- Instagram automático ----------------
async function instagram(after) {
  const cl = await import("../cloud.js"); const N = St.S.nuvem;
  if (!N.ativo || !cl.logged()) return sheet({ title: "Instagram automático", body: precisa("a <b>Nuvem</b> e <b>Entrar com Google</b>") + `<button class="btn block" id="n">Configurar</button>`, onMount: el => { $("#n", el).onclick = () => (N.ativo ? google : nuvem)(after); } });
  sheet({ title: "Instagram automático", body: `
    <p style="margin-top:8px">Depois de configurado, o botão <b>Agendar</b> do post envia o vídeo para a nuvem, e ela publica no Instagram na hora marcada, mesmo com seu celular desligado. Requer conta <b>profissional</b> (Criador de conteúdo ou Empresa) no Instagram.</p>
    ${step(1, "Publique a função na nuvem", `Supabase → <b>Edge Functions</b> → <b>Deploy a new function</b> → <b>Via Editor</b>. Nome: <b>publicar-instagram</b>. Apague o código de exemplo, cole o código (botão abaixo) e toque em <b>Deploy</b>. Depois, em <b>Settings/Details</b> da função, <b>desligue "Verify JWT"</b>. Confira se os segredos <b>CRON_SECRET</b> e <b>OWNER_ID</b> estão em Edge Functions → Secrets.`)}
    <button class="btn sec block" id="fn">Copiar código da função</button>
    ${step(2, "Crie o app na Meta", `Abra ${lnk("https://developers.facebook.com/apps/creation/", "developers.facebook.com → Criar app")}. Caso de uso: <b>Gerenciar mensagens e conteúdo no Instagram</b>. Siga até criar.`)}
    ${step(3, "Gere o token", `No app criado: <b>Instagram → Configuração da API com login do Instagram</b>. Em "Gerar tokens de acesso", toque em <b>Adicionar conta</b>, entre com o Instagram profissional e depois em <b>Gerar token</b>. Copie o token e o <b>ID do Instagram</b> que aparece ao lado do nome.`)}
    ${field("igid", "ID do Instagram (só números)", "", { attrs: 'inputmode="numeric"' })}${field("tok", "Token", "", { type: "password", attrs: 'autocomplete="off"' })}
    <div class="hint small">O ${term("token")} vale 60 dias, mas a nuvem renova sozinha a cada 50. Ele fica guardado na sua nuvem, protegido pela sua conta Google.</div>
    <div id="st"></div><div id="ag"></div>`,
    foot: `<button class="btn block" id="ok">Testar e conectar</button>`,
    onMount: async el => {
      $("#fn", el).onclick = async () => copy(await cl.functionCode("publicar-instagram"), "Código copiado");
      $("#ok", el).onclick = async () => { const f = formData(el); if (!f.igid || !f.tok) return toast("Preencha ID e token");
        try { const u = await cl.igTest(f.igid, f.tok); await cl.igConnect(f.igid, f.tok); St.S.integ.instagram = "ok"; St.save(); $("#st", el).innerHTML = `<div class="hint">${ic("ok")} Conectado ao @${esc(u)}. Agora o botão Agendar publica sozinho.</div>`; after(); }
        catch (e) { St.S.integ.instagram = "erro"; St.save(); $("#st", el).innerHTML = `<div class="warnbox">${esc(e.message)}</div>`; } };
      if (OK("instagram")) try { const a = await cl.agendamentos(); $("#ag", el).innerHTML = a.length ? `<h3>Agendados na nuvem</h3>${a.map(x => `<p class="small">${new Date(x.quando).toLocaleString("pt-BR")} · <b>${esc(x.status)}</b>${x.erro ? " · " + esc(x.erro) : ""}</p>`).join("")}` : ""; } catch (e) {}
    } });
}

// ---------------- Mercado Pago ----------------
async function mercadopago(after) {
  const cl = await import("../cloud.js"); const N = St.S.nuvem;
  if (!N.ativo || !cl.logged()) return sheet({ title: "Pix com confirmação automática", body: `<p style="margin-top:8px">O Pix normal do app (QR Code com sua chave) <b>não tem taxa nenhuma</b> e já funciona: você só confere no banco e toca em "Recebi". Esta integração é para quem quer que o app saiba sozinho que a paciente pagou.</p>` + precisa("a <b>Nuvem</b> e <b>Entrar com Google</b>") + `<button class="btn block" id="n">Configurar</button>`, onMount: el => { $("#n", el).onclick = () => (N.ativo ? google : nuvem)(after); } });
  sheet({ title: "Pix com confirmação automática", body: `
    <p style="margin-top:8px">Usa o Mercado Pago (cobra uma taxa por Pix recebido: confira o valor atual no site deles antes de ativar).</p>
    ${step(1, "Pegue o Access Token", `Abra ${lnk("https://www.mercadopago.com.br/developers/panel/app", "mercadopago.com.br/developers")} → <b>Criar aplicação</b> (nome: JG NUTRI, pagamentos online, Checkout API). Depois: <b>Credenciais de produção</b> → copie o <b>Access Token</b>.`)}
    ${step(2, "Guarde no Supabase", `Supabase → <b>Edge Functions → Secrets</b> → adicione <b>MP_ACCESS_TOKEN</b> com o token copiado. O token nunca fica no celular. Confira também se o <b>OWNER_ID</b> já está lá (passo de segurança do "Entrar com Google").`)}
    ${step(3, "Publique 2 funções", `Edge Functions → Deploy a new function → Via Editor: <b>cobranca</b> (deixe "Verify JWT" ligado) e <b>pagamento-webhook</b> (<b>desligue</b> "Verify JWT"). Copie os códigos abaixo.`)}
    <div class="grid2"><button class="btn sec" id="f1">Código: cobranca</button><button class="btn sec" id="f2">Código: pagamento-webhook</button></div>
    <div id="st"></div>`,
    foot: `<button class="btn block" id="ts">Testar (gera um Pix de R$ 1, não precisa pagar)</button>`,
    onMount: el => {
      $("#f1", el).onclick = async () => copy(await cl.functionCode("cobranca"), "Código copiado");
      $("#f2", el).onclick = async () => copy(await cl.functionCode("pagamento-webhook"), "Código copiado");
      $("#ts", el).onclick = async () => { try { const j = await cl.cobrarPix({ valor: 1, descricao: "Teste JG NUTRI" }); if (!j.copiaecola) throw new Error("Resposta sem Pix"); St.S.integ.mercadopago = "ok"; St.save(); $("#st", el).innerHTML = `<div class="hint">${ic("ok")} Funcionou! No botão "Cobrar no Pix" vai aparecer a opção com confirmação automática.</div>`; after(); }
        catch (e) { St.S.integ.mercadopago = "erro"; St.save(); $("#st", el).innerHTML = `<div class="warnbox">${esc(e.message)}</div>`; } };
    } });
}
