// Criptografia dos dados (WebCrypto).
// Envelope: uma "chave dos dados" aleatória (AES-GCM 256) cifra tudo. Ela é guardada embrulhada
// duas vezes: pela senha (PIN) e pelo código de recuperação. Sem um dos dois, ninguém lê os dados.
const enc = new TextEncoder(), dec = new TextDecoder();
const ITER = 310000;
export const b64 = buf => { const b = new Uint8Array(buf); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
export const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const rand = n => crypto.getRandomValues(new Uint8Array(n));

async function kekFrom(secret, salt) {
  const base = await crypto.subtle.importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER }, base, { name: "AES-GCM", length: 256 }, false, ["wrapKey", "unwrapKey"]);
}
export async function newDataKey() {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}
export async function wrap(dataKey, secret) {
  const salt = rand(16), iv = rand(12);
  const kek = await kekFrom(secret, salt);
  const w = await crypto.subtle.wrapKey("raw", dataKey, kek, { name: "AES-GCM", iv });
  return { salt: b64(salt), iv: b64(iv), key: b64(w), it: ITER };
}
export async function unwrap(box, secret, extractable = false) {
  const kek = await kekFrom(secret, unb64(box.salt));
  return crypto.subtle.unwrapKey("raw", unb64(box.key), kek, { name: "AES-GCM", iv: unb64(box.iv) }, { name: "AES-GCM", length: 256 }, extractable, ["encrypt", "decrypt"]);
}
export async function encryptJSON(key, obj) {
  const iv = rand(12);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj)));
  return { iv: b64(iv), ct: b64(ct) };
}
export async function decryptJSON(key, box) {
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, key, unb64(box.ct));
  return JSON.parse(dec.decode(pt));
}
// Código de recuperação legível: 4 blocos de 4 (sem letras confusas)
export function recoveryCode() {
  const al = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", r = rand(16);
  let s = ""; for (let i = 0; i < 16; i++) { s += al[r[i] % al.length]; if (i % 4 === 3 && i < 15) s += "-"; }
  return s;
}
export const normCode = s => (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/(.{4})(?=.)/g, "$1-");
