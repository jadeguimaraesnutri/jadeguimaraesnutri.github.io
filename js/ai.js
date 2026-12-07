// IA com a chave da própria Jade (Gemini grátis por padrão). Chamadas saem direto do celular para o provedor.
import * as St from "./store.js";

export const PROV = {
  gemini: { nome: "Google Gemini (grátis)", modelos: ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-flash-latest", "gemini-flash-lite-latest", "gemini-2.5-flash"], link: "https://aistudio.google.com/app/apikey" },
  openai: { nome: "ChatGPT (OpenAI, pago)", modelos: ["gpt-4.1-mini", "gpt-4o-mini"], link: "https://platform.openai.com/api-keys" },
  anthropic: { nome: "Claude (Anthropic, pago)", modelos: ["claude-haiku-5-5", "claude-sonnet-5-5"], link: "https://console.anthropic.com/settings/keys" }
};

export const REGRAS = `Você é a assistente de conteúdo da nutricionista Jade Guimarães (CRN5 27340, Salvador-BA), especialista em Nutrição e Saúde da Mulher, vegetariana que admira o veganismo, tom acolhedor, leve, baiano e sem terrorismo nutricional.
Regras fixas:
- Você NÃO atende pacientes e NÃO faz prescrição, dieta individual, diagnóstico ou recomendação para uma pessoa específica. Pode explicar informações públicas, gerais e baseadas em evidência, e criar conteúdo educativo.
- Nunca use nomes, dados ou casos de pacientes.
- Nada de "antes e depois", promessas de resultado, emagrecimento milagroso ou termos que culpem a mulher pelo corpo.
- Português do Brasil, frases curtas, linguagem simples. No máximo 5 hashtags.`;

export const hasKey = () => !!(St.S.ia.chave || "").trim();

function modelOf(p) { return (St.S.ia.modelo || "").trim() || PROV[p].modelos[0]; }

async function jfetch(url, opt, limite = 120000) {
  let r;
  // tempo máximo de espera (sem depender de AbortSignal.timeout, que falta em alguns iPhones)
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), limite);
  try { r = await fetch(url, { ...opt, signal: ac.signal }); }
  catch (e) { clearTimeout(tm); const er = new Error(ac.signal.aborted ? "A IA demorou demais para responder. Tente de novo." : "Sem internet ou o provedor bloqueou a conexão."); if (ac.signal.aborted) er.status = 504; throw er; }
  clearTimeout(tm);
  let j = null; try { j = await r.json(); } catch (e) {}
  if (!r.ok) {
    const m = (j && (j.error?.message || j.error?.type || j.message)) || r.statusText;
    let txt;
    if (/API key not valid|API_KEY_INVALID|invalid api key|incorrect api key/i.test(m) || r.status === 401) txt = "A chave de IA não foi aceita. Confira se copiou a chave inteira em Mais → Inteligência Artificial.";
    else if (r.status === 403) txt = "A chave não tem permissão para esse modelo de IA (" + m + ")";
    else if (r.status === 429) txt = "Limite gratuito da IA atingido por agora. Espere alguns minutos e tente de novo.";
    else if (r.status >= 500) txt = "A IA do Google está ocupada agora. Tente de novo em alguns minutos. (" + m + ")";
    const e = new Error(txt || m || "Erro " + r.status); e.status = r.status; e.raw = m; e.chave = /API key not valid|API_KEY_INVALID|invalid api key|incorrect api key/i.test(m) || r.status === 401; throw e;
  }
  return j;
}

// images: [{mime, b64}]
export async function ask(prompt, { system = REGRAS, images = [], json = false, maxTokens = 8000, limite = 120000, rapido = false, progresso = null } = {}) {
  if (!hasKey()) throw new Error("Cadastre sua chave de IA em Mais → Inteligência Artificial (é grátis com o Google).");
  const p = St.S.ia.provedor || "gemini", key = St.S.ia.chave.trim();
  // tenta primeiro o modelo que já funcionou; se um modelo não existir mais ou não estiver liberado para a chave, passa para o próximo
  // nome de modelo escrito à mão que não existe (ex.: o nome da chave) é ignorado e apagado
  if (p === "gemini" && St.S.ia.modelo && !/^gemini-/i.test(St.S.ia.modelo.trim())) { St.S.ia.modelo = ""; St.save(); }
  const lista = [...new Set([St.S.ia.modelo, St.S.ia.modeloOk, ...PROV[p].modelos].map(x => (x || "").trim()).filter(Boolean))];
  let last;
  let tentativas = 0;
  for (const model of lista) {
    if (rapido && tentativas++ >= 3) break;
    try { progresso && progresso(model); const t = await call(p, key, model, prompt, system, images, json, Math.max(maxTokens, 4096), limite, rapido); if (St.S.ia.modeloOk !== model) { St.S.ia.modeloOk = model; St.save(); } return t; }
    catch (e) {
      last = e; if (e.chave || !e.status) throw e;
      if (St.S.ia.modeloOk === model) St.S.ia.modeloOk = "";
      if (St.S.ia.modelo === model && e.status === 404) { St.S.ia.modelo = ""; St.save(); }
      // modelo ocupado (503) ou instável: espera um instante e tenta o próximo
      if (e.status >= 500) await new Promise(r => setTimeout(r, 700));
    }
  }
  throw last;
}

async function call(p, key, model, prompt, system, images, json, maxTokens, limite = 120000, rapido = false) {
  if (p === "gemini") {
    const parts = [...images.map(i => ({ inline_data: { mime_type: i.mime, data: i.b64 } })), { text: prompt }];
    const body = { system_instruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts }], generationConfig: { temperature: 0.8, maxOutputTokens: maxTokens } };
    if (json) body.generationConfig.responseMimeType = "application/json";
    // conversa por voz: pede para a IA "pensar pouco" e responder rápido
    if (rapido) body.generationConfig.thinkingConfig = /^gemini-2\.5/.test(model) ? { thinkingBudget: 0 } : { thinkingLevel: "low" };
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const opt = b => ({ method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(b) });
    let j;
    try { j = await jfetch(url, opt(body), limite); }
    catch (e) { if (rapido && e.status === 400 && /thinking/i.test(e.raw || e.message)) { delete body.generationConfig.thinkingConfig; j = await jfetch(url, opt(body), limite); } else throw e; }
    const t = (j.candidates?.[0]?.content?.parts || []).filter(x => !x.thought).map(x => x.text || "").join("");
    if (!t) throw new Error("A IA não respondeu (pode ter bloqueado o tema). Reformule o pedido.");
    return t;
  }
  if (p === "openai") {
    const content = [{ type: "text", text: prompt }, ...images.map(i => ({ type: "image_url", image_url: { url: `data:${i.mime};base64,${i.b64}` } }))];
    const body = { model, messages: [{ role: "system", content: system }, { role: "user", content }], max_tokens: maxTokens };
    if (json) body.response_format = { type: "json_object" };
    const j = await jfetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key }, body: JSON.stringify(body) });
    return j.choices?.[0]?.message?.content || "";
  }
  if (p === "anthropic") {
    const content = [...images.map(i => ({ type: "image", source: { type: "base64", media_type: i.mime, data: i.b64 } })), { type: "text", text: prompt + (json ? "\n\nResponda SOMENTE com JSON válido." : "") }];
    const j = await jfetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" }, body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: "user", content }] }) });
    return (j.content || []).map(x => x.text || "").join("");
  }
  throw new Error("Provedor desconhecido");
}

export function parseJSON(t) {
  const s = String(t).replace(/^```(?:json)?/m, "").replace(/```\s*$/m, "").trim();
  try { return JSON.parse(s); } catch (e) {}
  const a = s.indexOf("["), o = s.indexOf("{");
  const i = a >= 0 && (o < 0 || a < o) ? a : o; const end = i === a ? s.lastIndexOf("]") : s.lastIndexOf("}");
  if (i >= 0 && end > i) return JSON.parse(s.slice(i, end + 1));
  throw new Error("A IA respondeu num formato inesperado. Tente de novo.");
}

export async function test() { const t = await ask("Responda apenas: ok"); return t.trim().length > 0; }

export function fileToB64(file) {
  return new Promise((ok, err) => { const r = new FileReader(); r.onload = () => ok({ mime: file.type || "image/jpeg", b64: String(r.result).split(",")[1] }); r.onerror = err; r.readAsDataURL(file); });
}

// Formato de post usado em todo o app
export const POST_SCHEMA = `Cada post é um objeto JSON com: d (data AAAA-MM-DD), f ("R" Reels, "C" carrossel, "P" post+stories), p (tema: "rel" relação com a comida, "ciclo" ciclo e hormônios, "nutri" nutrientes, "comida" comida de verdade/receitas, "vida" bastidores e consulta), h (horário "HH:MM"), t (título curto), g (gancho: primeira frase falada ou da capa), obj (objetivo), cen (cenário: casa, cozinha, mesa, feira, praia, consultorio ou rua), roupa, cenas (só para R: lista de {tempo, fala, tela, enq, banco} com 4 a 7 cenas; "fala" é o que ela diz, "tela" o texto escrito no vídeo, "enq" como posicionar a câmera, "banco" o que buscar no banco de imagens ou vazio), slides (para C e P: lista de {txt, visual}), leg (legenda completa com chamada para ação), tags (exatamente 5 hashtags, começando com #nutricionistavegetariana #saudedamulher #nutricionistasalvador), st (ideia de stories do dia), ia (dica de atalho).`;
