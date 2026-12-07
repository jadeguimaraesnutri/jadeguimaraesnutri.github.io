// Movimento do app: transição entre telas, indicador deslizante nas abas, gráficos que se desenham,
// cartões que aparecem ao rolar e toque com "mola". Tudo leve (só transform/opacity) e desligado se o celular pedir menos movimento.
const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- transição entre telas (Safari 18+ e Chrome); nos outros, a entrada suave do CSS já resolve ----
export function trocarTela(fn) {
  if (reduz || !document.startViewTransition || document.hidden) return fn();
  try { const t = document.startViewTransition(fn); t.ready.catch(() => {}); t.finished.catch(() => {}); return t.updateCallbackDone.catch(() => {}); } catch (e) { return fn(); }
}

// ---- indicador que desliza até a aba ativa ----
function indicador() {
  const tabs = document.getElementById("tabs"); if (!tabs || tabs.hidden) return;
  let ind = tabs.querySelector(".ind"); if (!ind) { ind = document.createElement("span"); ind.className = "ind"; tabs.prepend(ind); }
  const on = tabs.querySelector("a.on"); if (!on) { ind.style.opacity = 0; return; }
  const r = on.getBoundingClientRect(), p = tabs.getBoundingClientRect();
  ind.style.opacity = 1; ind.style.width = r.width + "px"; ind.style.transform = `translateX(${r.left - p.left}px)`;
}
new MutationObserver(() => requestAnimationFrame(indicador)).observe(document.getElementById("tabs") || document.body, { attributes: true, subtree: true, attributeFilter: ["class", "hidden"] });
addEventListener("resize", () => requestAnimationFrame(indicador));
requestAnimationFrame(indicador);

// ---- gráficos: linhas se desenham, barras crescem ----
function graficos(root) {
  if (reduz || !root.querySelectorAll) return;
  root.querySelectorAll("figure svg polyline, figure svg path[stroke]:not([fill])").forEach(l => { if (l.dataset.mv) return; l.dataset.mv = 1; l.setAttribute("pathLength", "1"); l.classList.add("mv-draw"); });
  root.querySelectorAll("figure svg rect").forEach((b, i) => { if (b.dataset.mv) return; b.dataset.mv = 1; b.classList.add("mv-grow"); b.style.animationDelay = Math.min(i, 14) * 40 + "ms"; });
  root.querySelectorAll("figure svg circle").forEach((c, i) => { if (c.dataset.mv) return; c.dataset.mv = 1; c.classList.add("mv-dot"); c.style.animationDelay = 500 + Math.min(i, 14) * 50 + "ms"; });
}
// ---- cartões abaixo da dobra aparecem ao rolar ----
const io = !reduz && "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("vis"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }) : null;
function revelar(root) {
  if (!io || !root.querySelectorAll) return;
  root.querySelectorAll("#app .card, #app .tile").forEach(c => { if (c.dataset.rv) return; c.dataset.rv = 1; if (c.getBoundingClientRect().top > innerHeight) { c.classList.add("rv"); io.observe(c); } });
}
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { graficos(n); revelar(n); } }).observe(document.body, { childList: true, subtree: true });
