// Armazenamento local (IndexedDB): "kv" guarda o estado criptografado e chaves; "blobs" guarda vídeos, áudios e imagens.
const NAME = "jade-nutri", VER = 1;
let dbp = null;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(NAME, VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv");
      if (!d.objectStoreNames.contains("blobs")) d.createObjectStore("blobs");
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(store, mode, fn) {
  const d = await open();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const s = t.objectStore(store);
    let out;
    Promise.resolve(fn(s)).then(v => { out = v; });
    t.oncomplete = () => res(out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error("abortado"));
  });
}
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
export const kvGet = k => tx("kv", "readonly", s => req(s.get(k)));
export const kvSet = (k, v) => tx("kv", "readwrite", s => { s.put(v, k); });
export const kvDel = k => tx("kv", "readwrite", s => { s.delete(k); });
export const blobGet = k => tx("blobs", "readonly", s => req(s.get(k)));
export const blobSet = (k, v) => tx("blobs", "readwrite", s => { s.put(v, k); });
export const blobDel = k => tx("blobs", "readwrite", s => { s.delete(k); });
export const blobKeys = () => tx("blobs", "readonly", s => req(s.getAllKeys()));
export async function wipeAll() {
  const d = await open(); d.close(); dbp = null;
  await new Promise((res, rej) => { const r = indexedDB.deleteDatabase(NAME); r.onsuccess = res; r.onerror = () => rej(r.error); r.onblocked = res; });
}
export async function persist() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) {}
  return false;
}
export async function usage() {
  try { if (navigator.storage && navigator.storage.estimate) return await navigator.storage.estimate(); } catch (e) {}
  return null;
}
