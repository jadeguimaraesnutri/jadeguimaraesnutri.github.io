// Efeitos: ondinha ao tocar, vibração leve, entrada em cascata nas listas, números que contam e confete.
const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;

document.addEventListener("pointerdown", e => {
  const el = e.target.closest(".btn,.tile,.it,.seg button,.cal .c,.pillb");
  if (!el || reduz) return;
  const r = el.getBoundingClientRect(), s = Math.max(r.width, r.height);
  const d = document.createElement("span"); d.className = "rp";
  d.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  el.appendChild(d); setTimeout(() => d.remove(), 600);
  try { if (navigator.vibrate && el.matches(".btn,.tile")) navigator.vibrate(6); } catch (err) {}
}, { passive: true });

// numera os itens das listas para a entrada em cascata
const marca = root => root.querySelectorAll(".list").forEach(l => [...l.children].forEach((c, i) => c.style.setProperty("--i", Math.min(i, 12))));
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { marca(n.parentElement || n); contar(n); } })
  .observe(document.body, { childList: true, subtree: true });

// valores em R$ e contadores sobem do zero até o número
function contar(root) {
  if (reduz || !root.querySelectorAll) return;
  root.querySelectorAll(".card h2, .fin3 h3").forEach(el => {
    if (el.dataset.ct) return; el.dataset.ct = 1;
    const txt = el.textContent, m = txt.match(/(\d[\d.]*)(,\d+)?/); if (!m) return;
    const alvo = Number(m[1].replace(/\./g, "") + (m[2] ? "." + m[2].slice(1) : "")); if (!alvo) return;
    const dec = m[2] ? m[2].length - 1 : 0, t0 = performance.now(), dur = 700;
    const fmt = v => v.toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const passo = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = txt.replace(m[0], fmt(alvo * e)); if (p < 1) requestAnimationFrame(passo); else el.textContent = txt; };
    requestAnimationFrame(passo);
  });
}

// confete (posts postados, pagamentos recebidos, passos concluídos)
export function confete(x = innerWidth / 2, y = innerHeight / 3) {
  if (reduz) return;
  let c = document.getElementById("fx");
  if (!c) { c = document.createElement("canvas"); c.id = "fx"; document.body.appendChild(c); }
  const dpr = Math.min(2, devicePixelRatio || 1); c.width = innerWidth * dpr; c.height = innerHeight * dpr; c.style.width = innerWidth + "px"; c.style.height = innerHeight + "px";
  const g = c.getContext("2d"); g.scale(dpr, dpr);
  const cores = ["#e3a92b", "#c2456b", "#3f7a2e", "#b5651d", "#f3d27a", "#ffffff"];
  const ps = Array.from({ length: 90 }, () => ({ x, y, vx: (Math.random() - .5) * 11, vy: -Math.random() * 11 - 3, r: Math.random() * 6 + 3, a: Math.random() * 6, va: (Math.random() - .5) * .4, cor: cores[Math.random() * cores.length | 0], f: Math.random() < .5 }));
  const t0 = performance.now();
  const loop = t => {
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) { p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.cor; if (p.f) g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); else { g.beginPath(); g.arc(0, 0, p.r / 2.5, 0, 7); g.fill(); } g.restore(); }
    if (t - t0 < 2200) requestAnimationFrame(loop); else g.clearRect(0, 0, innerWidth, innerHeight);
  };
  requestAnimationFrame(loop);
  try { navigator.vibrate && navigator.vibrate([10, 40, 10]); } catch (e) {}
}
window.confete = confete;

// confete automático quando um item é marcado como feito
document.addEventListener("change", e => {
  const t = e.target; if (t.type !== "checkbox" || !t.checked) return;
  if (t.dataset.a === "feito" || t.dataset.c !== undefined || t.dataset.tr !== undefined) { const r = t.getBoundingClientRect(); confete(r.left + r.width / 2, r.top); }
});
