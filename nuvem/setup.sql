-- JG NUTRI · Nuvem (Supabase). Cole tudo no SQL Editor e clique em RUN. Pode rodar mais de uma vez sem problema.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 0) Dona da nuvem: a primeira conta Google que entrar pelo app vira a dona. Nenhuma outra conta consegue ler,
--    gravar ou enviar nada, mesmo que consiga criar login (todas as regras abaixo exigem public.e_dona()).
create table if not exists public.dona (
  id int primary key default 1 check (id = 1),
  user_id uuid unique not null references auth.users on delete cascade, desde timestamptz not null default now());
alter table public.dona enable row level security;
revoke all on public.dona from anon, authenticated;
create or replace function public.e_dona() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.dona where user_id = (select auth.uid())) $$;
create or replace function public.reivindicar() returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then return false; end if;
  insert into public.dona (id, user_id) values (1, (select auth.uid())) on conflict (id) do nothing;
  return exists (select 1 from public.dona where user_id = (select auth.uid()));
end $$;
revoke execute on function public.reivindicar() from anon, public;
grant execute on function public.reivindicar() to authenticated;
grant execute on function public.e_dona() to anon, authenticated;

-- 1) Cópia de segurança (já vai criptografada pelo app: nem a nuvem consegue ler)
create table if not exists public.backups (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  dados jsonb not null, atualizado timestamptz not null default now());
alter table public.backups enable row level security;
drop policy if exists "dono" on public.backups;
create policy "dono" on public.backups for all to authenticated using (user_id = (select auth.uid()) and (select public.e_dona())) with check (user_id = (select auth.uid()) and (select public.e_dona()));

-- 2) Página pública de agendamento
create table if not exists public.agenda_publica (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  slug text unique not null, nome text, crn text, cidade text, endereco text, valor text,
  modalidades jsonb default '[]', horarios jsonb default '[]', ativo boolean default true, atualizado timestamptz default now());
alter table public.agenda_publica enable row level security;
drop policy if exists "ler publico" on public.agenda_publica;
create policy "ler publico" on public.agenda_publica for select to anon, authenticated using (ativo);
drop policy if exists "dono" on public.agenda_publica;
create policy "dono" on public.agenda_publica for all to authenticated using (user_id = (select auth.uid()) and (select public.e_dona())) with check (user_id = (select auth.uid()) and (select public.e_dona()));

create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  nome text not null check (char_length(nome) between 2 and 80),
  whatsapp text not null check (char_length(whatsapp) between 8 and 20),
  email text check (email is null or char_length(email) <= 120),
  horario timestamptz not null, modalidade text check (modalidade in ('presencial','online')),
  obs text check (obs is null or char_length(obs) <= 500),
  status text not null default 'novo', criado timestamptz not null default now());
alter table public.pedidos enable row level security;
drop policy if exists "paciente pede" on public.pedidos;
create policy "paciente pede" on public.pedidos for insert to anon, authenticated
  with check (status = 'novo' and horario > now() and exists (select 1 from public.agenda_publica a where a.user_id = pedidos.user_id and a.ativo));
drop policy if exists "dono" on public.pedidos;
create policy "dono" on public.pedidos for all to authenticated using (user_id = (select auth.uid()) and (select public.e_dona())) with check (user_id = (select auth.uid()) and (select public.e_dona()));
-- trava contra robô: no máximo 20 pedidos por hora por nutricionista
create or replace function public.limita_pedidos() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.id := gen_random_uuid(); new.criado := now(); new.status := 'novo';
  -- só aceita horário que está publicado como livre
  if not exists (select 1 from public.agenda_publica a, jsonb_array_elements_text(a.horarios) h
                 where a.user_id = new.user_id and a.ativo and h::timestamptz = new.horario) then
    raise exception 'Esse horário não está disponível.'; end if;
  -- no máximo 3 pedidos por horário e 20 por hora
  if (select count(*) from public.pedidos where user_id = new.user_id and horario = new.horario) >= 3 then
    raise exception 'Esse horário acabou de ser pedido. Escolha outro.'; end if;
  if (select count(*) from public.pedidos where user_id = new.user_id and criado > now() - interval '1 hour') >= 20 then
    raise exception 'Muitos pedidos agora. Tente mais tarde.'; end if;
  return new; end $$;
drop trigger if exists limita_pedidos on public.pedidos;
create trigger limita_pedidos before insert on public.pedidos for each row execute function public.limita_pedidos();

-- 3) Instagram automático
create table if not exists public.instagram_conta (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  ig_user_id text not null, token text not null, renovado timestamptz default now());
alter table public.instagram_conta enable row level security;
drop policy if exists "dono" on public.instagram_conta;
create policy "dono" on public.instagram_conta for all to authenticated using (user_id = (select auth.uid()) and (select public.e_dona())) with check (user_id = (select auth.uid()) and (select public.e_dona()));
-- o app pode gravar o token, mas não lê-lo de volta (só a nuvem usa)
revoke select on public.instagram_conta from anon, authenticated;
grant select (user_id, ig_user_id, renovado) on public.instagram_conta to authenticated;

create table if not exists public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  post_ref text, quando timestamptz not null, tipo text not null default 'REELS',
  arquivo text not null check (split_part(arquivo, '/', 1) = user_id::text), legenda text, status text not null default 'agendado',
  container text, media_id text, erro text, tentativas int default 0, criado timestamptz default now());
alter table public.agendamentos enable row level security;
drop policy if exists "dono" on public.agendamentos;
create policy "dono" on public.agendamentos for all to authenticated using (user_id = (select auth.uid()) and (select public.e_dona())) with check (user_id = (select auth.uid()) and (select public.e_dona()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('videos', 'videos', false, 300000000, array['video/mp4','video/quicktime','image/jpeg'])
  on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "dono envia video" on storage.objects;
create policy "dono envia video" on storage.objects for insert to authenticated with check (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.e_dona()));
drop policy if exists "dono ve video" on storage.objects;
create policy "dono ve video" on storage.objects for select to authenticated using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.e_dona()));
drop policy if exists "dono apaga video" on storage.objects;
create policy "dono apaga video" on storage.objects for delete to authenticated using (bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.e_dona()));

-- 4) Pagamentos confirmados sozinhos (Mercado Pago)
create table if not exists public.pagamentos (
  id text primary key, user_id uuid not null references auth.users on delete cascade,
  ref text, valor numeric, status text, descricao text, pago_em timestamptz, criado timestamptz default now());
alter table public.pagamentos enable row level security;
drop policy if exists "dono le" on public.pagamentos;
create policy "dono le" on public.pagamentos for select to authenticated using (user_id = (select auth.uid()) and (select public.e_dona()));

-- 5) Relógio da nuvem: a cada 5 minutos verifica se tem post para publicar
select cron.unschedule('jade-publicar') where exists (select 1 from cron.job where jobname = 'jade-publicar');
select cron.schedule('jade-publicar', '*/5 * * * *', $$
  select net.http_post(url := '{{FUNCOES}}/publicar-instagram', headers := '{"Content-Type":"application/json","x-cron-secret":"{{SEGREDO}}"}'::jsonb, body := '{}'::jsonb);
$$);
