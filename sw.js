// Service worker: deixa o app abrir sem internet e mostra notificações.
const V = "jade-v1.3.0";
const SHELL = ["./", "index.html", "css/app.css", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
  "js/app.js", "js/ui.js", "js/store.js", "js/db.js", "js/crypto.js", "js/content.js", "js/recorder.js", "js/pix.js", "js/ai.js", "js/cloud.js", "js/editor-core.js",
  "js/views/inicio.js", "js/views/conteudo.js", "js/views/agenda.js", "js/views/pacientes.js", "js/views/paciente.js", "js/views/mais.js", "js/views/editor.js",
  "js/views/financeiro.js", "js/views/ia.js", "js/views/integracoes.js", "js/views/aprender.js", "js/views/carreira.js", "js/views/manutencao.js",
  "js/views/ajustes.js", "js/views/bancos.js", "js/views/materiais.js", "vendor/qrcode.js", "js/clinic.js", "js/taco.js", "js/fx.js", "js/voz.js", "agendar.html", "js/agendar.js", "icons/icon-maskable.png", "icons/apple-touch-icon.png",
  "vendor/ffmpeg/ffmpeg/index.js", "vendor/ffmpeg/ffmpeg/classes.js", "vendor/ffmpeg/ffmpeg/const.js", "vendor/ffmpeg/ffmpeg/errors.js", "vendor/ffmpeg/ffmpeg/utils.js", "vendor/ffmpeg/ffmpeg/worker.js", "vendor/ffmpeg/util/index.js", "vendor/ffmpeg/util/const.js", "vendor/ffmpeg/util/errors.js", "data/posts.json", "data/taco.json"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})))).then(() => self.skipWaiting()));
});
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
  // demais arquivos: rede primeiro (pega atualização), cache se estiver sem internet
  // internet lenta: espera no máximo 4 s pela rede e usa a cópia guardada
  const rede = fetch(e.request).then(r => { if (r.ok) { const cl = r.clone(); caches.open(V).then(c => c.put(e.request, cl)); } return r; });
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
