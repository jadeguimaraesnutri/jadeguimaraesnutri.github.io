// Service worker: deixa o app abrir sem internet e mostra notificações.
const V = "jade-v1.5.9";
const SHELL = ["./", "index.html", "css/app.css", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
  "js/app.js", "js/ui.js", "js/store.js", "js/db.js", "js/crypto.js", "js/content.js", "js/recorder.js", "js/pix.js", "js/ai.js", "js/cloud.js", "js/editor-core.js",
  "js/views/inicio.js", "js/views/conteudo.js", "js/views/agenda.js", "js/views/pacientes.js", "js/views/paciente.js", "js/views/mais.js", "js/views/editor.js",
  "js/views/financeiro.js", "js/views/ia.js", "js/views/integracoes.js", "js/views/aprender.js", "js/views/carreira.js", "js/views/manutencao.js",
  "js/views/ajustes.js", "js/views/bancos.js", "js/views/materiais.js", "vendor/qrcode.js", "js/clinic.js", "js/taco.js", "js/fx.js", "js/voz.js", "agendar.html", "js/agendar.js", "icons/icon-maskable.png", "icons/apple-touch-icon.png", "icons/logo.svg", "js/icons.js", "js/logo.js", "js/bella.js", "js/tour.js", "js/motion.js", "js/carrossel.js", "js/artes.js", "js/resultados.js", "icons/bella.jpg", "icons/marca-A.png", "icons/marca-B.png", "icons/marca-C.png", "icons/marca-D.png", "fonts/cormorant-garamond-latin-500-normal.woff2", "fonts/cormorant-garamond-latin-600-normal.woff2", "fonts/cormorant-garamond-latin-500-italic.woff2", "fonts/jost-latin-300-normal.woff2", "fonts/cinzel-latin-500-normal.woff2", "fonts/pinyon-script-latin-400-normal.woff2", "fonts/tenor-sans-latin-400-normal.woff2", 
  "vendor/ffmpeg/ffmpeg/index.js", "vendor/ffmpeg/ffmpeg/classes.js", "vendor/ffmpeg/ffmpeg/const.js", "vendor/ffmpeg/ffmpeg/errors.js", "vendor/ffmpeg/ffmpeg/utils.js", "vendor/ffmpeg/ffmpeg/worker.js", "vendor/ffmpeg/util/index.js", "vendor/ffmpeg/util/const.js", "vendor/ffmpeg/util/errors.js", "data/posts.json", "data/opcoes.json", "data/taco.json"];

self.addEventListener("install", e => {
  // Baixa a versão inteira; se faltar algum arquivo, a instalação falha e a versão antiga continua funcionando.
  // Não troca sozinha: o app pede a troca (mensagem "pular") num momento seguro e recarrega a tela.
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))));
});
self.addEventListener("message", e => { if (e.data === "pular") self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== "jade-ffmpeg").map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // ffmpeg (31 MB): baixa uma vez e guarda para sempre
  if (u.pathname.includes("/vendor/ffmpeg/")) {
    e.respondWith(caches.open("jade-ffmpeg").then(async c => (await c.match(e.request)) || (await caches.match(e.request)) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  // arquivos da versão instalada: sempre da cópia guardada (rápido, funciona sem internet e nunca mistura versões)
  if (e.request.mode !== "navigate") {
    e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
    return;
  }
  // a página em si: rede primeiro (para descobrir versão nova), com no máximo 4 s de espera
  const rede = fetch(e.request);
  const guardada = async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === "navigate" ? caches.match("index.html") : null);
  e.respondWith(new Promise(resolve => {
    let feito = false; const ok = r => { if (!feito && r) { feito = true; resolve(r); } };
    const t = setTimeout(async () => ok(await guardada()), 4000);
    rede.then(r => { clearTimeout(t); ok(r); }).catch(async () => { clearTimeout(t); ok((await guardada()) || Response.error()); });
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => { for (const c of cs) if ("focus" in c) return c.focus(); return self.clients.openWindow("./#/inicio"); }));
});
