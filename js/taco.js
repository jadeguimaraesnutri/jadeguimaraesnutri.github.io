// Tabela TACO (4ª ed., NEPA/UNICAMP) — busca e cálculo de nutrientes (valores por 100 g)
let T = null;
export const NUT = [["kcal", "Energia", "kcal"], ["prot", "Proteína", "g"], ["carb", "Carboidrato", "g"], ["lip", "Gordura", "g"], ["fibra", "Fibra", "g"], ["calcio", "Cálcio", "mg"], ["ferro", "Ferro", "mg"], ["magnesio", "Magnésio", "mg"], ["zinco", "Zinco", "mg"], ["vitC", "Vitamina C", "mg"], ["sodio", "Sódio", "mg"], ["potassio", "Potássio", "mg"]];
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export async function load() {
  if (T) return T;
  const j = await (await fetch("data/taco.json")).json();
  const F = j.campos;
  T = { cats: j.cats, fonte: j.fonte, itens: j.itens.map(r => { const o = {}; F.forEach((f, i) => o[f] = r[i]); o._n = norm(o.nome); return o; }) };
  T.byId = new Map(T.itens.map(i => [i.id, i]));
  return T;
}
export function search(q, lim = 30) {
  if (!T) return [];
  const words = norm(q).split(/\s+/).filter(Boolean); if (!words.length) return [];
  return T.itens.filter(i => words.every(w => i._n.includes(w)))
    .sort((a, b) => (a._n.startsWith(words[0]) ? 0 : 1) - (b._n.startsWith(words[0]) ? 0 : 1) || a.nome.length - b.nome.length).slice(0, lim);
}
export const get = id => T && T.byId.get(Number(id));
// itens: [{tacoId, g}] -> totais
export function totals(itens) {
  const t = Object.fromEntries(NUT.map(([k]) => [k, 0]));
  for (const it of itens || []) {
    const a = it.tacoId && get(it.tacoId); if (!a) continue; const f = (Number(it.g) || 0) / 100;
    for (const [k] of NUT) t[k] += (Number(a[k]) || 0) * f;
  }
  return t;
}
export const r1 = n => (Math.round(n * 10) / 10).toLocaleString("pt-BR");
export const r0 = n => Math.round(n).toLocaleString("pt-BR");
