// Pix "copia e cola" estático (padrão BR Code do Banco Central) + QR Code. Sem custo, sem intermediário.
const f = (id, v) => id + String(v.length).padStart(2, "0") + v;
const clean = (s, n) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 .\-]/g, "").toUpperCase().trim().slice(0, n);

function crc16(s) {
  let c = 0xFFFF;
  for (let i = 0; i < s.length; i++) {
    c ^= s.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF;
  }
  return c.toString(16).toUpperCase().padStart(4, "0");
}

// Normaliza a chave conforme o tipo (telefone precisa de +55, CPF/CNPJ só números)
export function normKey(chave, tipo) {
  let k = String(chave || "").trim();
  if (tipo === "telefone") { k = k.replace(/\D/g, ""); if (!(k.length >= 12 && k.startsWith("55"))) k = "55" + k; return "+" + k; }
  if (tipo === "cpf" || tipo === "cnpj") return k.replace(/\D/g, "");
  if (tipo === "email") return k.toLowerCase();
  if (tipo === "aleatoria" || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k)) return k.toLowerCase();
  return k;
}

export function pixPayload({ chave, tipo, nome, cidade, valor, txid = "***", msg = "" }) {
  const key = normKey(chave, tipo);
  if (!key) throw new Error("Cadastre sua chave Pix primeiro");
  let mai = f("00", "br.gov.bcb.pix") + f("01", key);
  const m = clean(msg, 40); if (m && 4 + key.length + 22 + m.length < 99) mai += f("02", m);
  let p = f("00", "01") + f("26", mai) + f("52", "0000") + f("53", "986");
  const v = Number(valor); if (v > 0) p += f("54", v.toFixed(2));
  p += f("58", "BR") + f("59", clean(nome, 25) || "NUTRICIONISTA") + f("60", clean(cidade, 15) || "SALVADOR");
  p += f("62", f("05", clean(txid, 25).replace(/[^A-Z0-9]/g, "") || "***"));
  p += "6304";
  return p + crc16(p);
}

let qrLoad = null;
function loadQR() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  if (!qrLoad) qrLoad = new Promise((ok, err) => { const s = document.createElement("script"); s.src = "vendor/qrcode.js"; s.onload = () => ok(window.qrcode); s.onerror = err; document.head.appendChild(s); });
  return qrLoad;
}
export async function qrSVG(text, cell = 5) {
  const qrcode = await loadQR();
  const q = qrcode(0, "M"); q.addData(text); q.make();
  return q.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
}
export const _crc16 = crc16;
