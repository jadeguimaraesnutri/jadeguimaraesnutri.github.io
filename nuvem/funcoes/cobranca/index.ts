// Jade Nutri · cria uma cobrança Pix no Mercado Pago (o app chama com o login da Jade).
// Segredos: OWNER_ID (ID da conta da Jade) e MP_ACCESS_TOKEN (Mercado Pago → Suas integrações → Credenciais de produção → Access Token).
import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return Response.json({ erro: "Faça login com Google no app primeiro" }, { status: 401, headers: cors });
    if (user.id !== Deno.env.get("OWNER_ID")) return Response.json({ erro: "Conta não autorizada (confira o segredo OWNER_ID)" }, { status: 403, headers: cors });
    const b = await req.json();
    const valor = Math.round(Number(b.valor) * 100) / 100;
    if (!(valor > 0 && valor < 100000)) return Response.json({ erro: "Valor inválido" }, { status: 400, headers: cors });
    const fn = `${Deno.env.get("SUPABASE_URL")}/functions/v1/pagamento-webhook`;
    const r = await fetch("https://api.mercadopago.com/v1/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("MP_ACCESS_TOKEN")}`, "X-Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ transaction_amount: valor, payment_method_id: "pix", description: String(b.descricao ?? "Consulta de nutrição").slice(0, 120),
        external_reference: String(b.ref ?? "").slice(0, 60), notification_url: fn,
        payer: { email: b.email || user.email, first_name: String(b.nome ?? "").slice(0, 40) } })
    });
    const j = await r.json();
    if (!r.ok) return Response.json({ erro: j.message ?? "Mercado Pago recusou" }, { status: 400, headers: cors });
    const t = j.point_of_interaction?.transaction_data ?? {};
    return Response.json({ id: String(j.id), status: j.status, copiaecola: t.qr_code, qr: t.qr_code_base64, link: t.ticket_url }, { headers: cors });
  } catch (e) { return Response.json({ erro: String((e as Error).message) }, { status: 500, headers: cors }); }
});
