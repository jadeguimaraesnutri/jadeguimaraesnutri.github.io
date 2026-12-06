// Jade Nutri · recebe o aviso do Mercado Pago quando um Pix é pago e registra na nuvem.
// Desligue "Verify JWT" desta função. Segredos: OWNER_ID, MP_ACCESS_TOKEN e (recomendado) MP_WEBHOOK_SECRET.
import { createClient } from "npm:@supabase/supabase-js@2";

async function assinaturaOk(req: Request, dataId: string) {
  const segredo = Deno.env.get("MP_WEBHOOK_SECRET"); if (!segredo) return true;
  const sig = req.headers.get("x-signature") ?? "", rid = req.headers.get("x-request-id") ?? "";
  const parts = Object.fromEntries(sig.split(",").map((p) => p.trim().split("=")));
  const manifest = `id:${dataId.toLowerCase()};request-id:${rid};ts:${parts.ts};`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(manifest)));
  return [...mac].map((b) => b.toString(16).padStart(2, "0")).join("") === parts.v1;
}

Deno.serve(async (req) => {
  const u = new URL(req.url);
  const userId = Deno.env.get("OWNER_ID"); // nunca confia em dado vindo do aviso
  let body: Record<string, any> = {}; try { body = await req.json(); } catch { /* vazio */ }
  const dataId = String(body?.data?.id ?? u.searchParams.get("data.id") ?? u.searchParams.get("id") ?? "");
  if (!userId || !dataId) return new Response("ok");
  if (!(await assinaturaOk(req, dataId))) return new Response("assinatura inválida", { status: 401 });
  // Nunca confia no aviso: consulta o pagamento direto no Mercado Pago
  const r = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`, { headers: { Authorization: `Bearer ${Deno.env.get("MP_ACCESS_TOKEN")}` } });
  if (!r.ok) return new Response("ok");
  const p = await r.json();
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // O pagamento é consultado na conta Mercado Pago da própria Jade, então um aviso falso não cria pagamento inexistente.
  await sb.from("pagamentos").upsert({ id: String(p.id), user_id: userId, ref: p.external_reference, valor: p.transaction_amount, status: p.status, descricao: p.description, pago_em: p.date_approved });
  return new Response("ok");
});
