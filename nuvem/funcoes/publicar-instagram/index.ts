// JG NUTRI · publica no Instagram na hora agendada (chamada pelo relógio da nuvem a cada 5 min).
// Segredos necessários (Edge Functions → Secrets): CRON_SECRET e OWNER_ID (ID da conta da Jade). SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem.
import { createClient } from "npm:@supabase/supabase-js@2";
const G = "https://graph.instagram.com/v21.0";

Deno.serve(async (req) => {
  if (req.headers.get("x-cron-secret") !== Deno.env.get("CRON_SECRET")) return new Response("proibido", { status: 401 });
  const dono = Deno.env.get("OWNER_ID");
  if (!dono) return new Response("configure o segredo OWNER_ID", { status: 500 });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const log: string[] = [];

  // 1) Renova o token do Instagram a cada ~50 dias (ele vence em 60)
  const { data: contas } = await sb.from("instagram_conta").select("*").eq("user_id", dono);
  for (const c of contas ?? []) {
    if (Date.now() - new Date(c.renovado).getTime() > 50 * 864e5) {
      const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${c.token}`);
      const j = await r.json();
      if (j.access_token) await sb.from("instagram_conta").update({ token: j.access_token, renovado: new Date().toISOString() }).eq("user_id", c.user_id);
    }
  }
  const conta = new Map((contas ?? []).map((c) => [c.user_id, c]));

  // 2) Posts que já passaram da hora
  const { data: fila } = await sb.from("agendamentos").select("*").in("status", ["agendado", "processando"]).lte("quando", new Date().toISOString()).limit(5);
  for (const a of fila ?? []) {
    const c = conta.get(a.user_id);
    if (!c) { await sb.from("agendamentos").update({ status: "erro", erro: "Instagram não conectado" }).eq("id", a.id); continue; }
    if (a.user_id !== dono || !String(a.arquivo).startsWith(a.user_id + "/")) { await sb.from("agendamentos").update({ status: "erro", erro: "não autorizado" }).eq("id", a.id); continue; }
    try {
      if (a.status === "agendado") {
        const { data: s } = await sb.storage.from("videos").createSignedUrl(a.arquivo, 3600);
        if (!s?.signedUrl) throw new Error("vídeo não encontrado na nuvem");
        const isImg = a.tipo === "IMAGE";
        const p = new URLSearchParams({ caption: a.legenda ?? "", access_token: c.token });
        if (isImg) p.set("image_url", s.signedUrl); else { p.set("media_type", "REELS"); p.set("video_url", s.signedUrl); p.set("share_to_feed", "true"); }
        const r = await fetch(`${G}/${c.ig_user_id}/media`, { method: "POST", body: p });
        const j = await r.json();
        if (!j.id) throw new Error(j.error?.message ?? "Instagram recusou o envio");
        await sb.from("agendamentos").update({ status: "processando", container: j.id, tentativas: 0 }).eq("id", a.id);
        a.container = j.id; a.status = "processando";
        if (!isImg) { log.push(`${a.id}: enviado, aguardando Instagram processar`); continue; }
      }
      const st = await (await fetch(`${G}/${a.container}?fields=status_code,status&access_token=${c.token}`)).json();
      if (st.status_code === "ERROR" || st.status_code === "EXPIRED") throw new Error(st.status ?? "Instagram não processou o vídeo");
      if (st.status_code && st.status_code !== "FINISHED") {
        await sb.from("agendamentos").update({ tentativas: (a.tentativas ?? 0) + 1 }).eq("id", a.id);
        if ((a.tentativas ?? 0) > 12) throw new Error("Instagram demorou demais para processar");
        continue;
      }
      const pub = await (await fetch(`${G}/${c.ig_user_id}/media_publish`, { method: "POST", body: new URLSearchParams({ creation_id: a.container, access_token: c.token }) })).json();
      if (!pub.id) throw new Error(pub.error?.message ?? "falha ao publicar");
      await sb.from("agendamentos").update({ status: "publicado", media_id: pub.id, erro: null }).eq("id", a.id);
      await sb.storage.from("videos").remove([a.arquivo]);
      log.push(`${a.id}: publicado`);
    } catch (e) {
      await sb.from("agendamentos").update({ status: "erro", erro: String((e as Error).message).slice(0, 300) }).eq("id", a.id);
      log.push(`${a.id}: erro`);
    }
  }
  return Response.json({ ok: true, log });
});
