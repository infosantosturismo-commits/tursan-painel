-- Tursan · painel das garagens (aplicado no projeto Supabase em 21/12/2026)
create table if not exists public.tursan_perfis (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome text not null, email text not null, garagem text,
  papel text not null check (papel in ('admin','gerente')),
  criado_em timestamptz not null default now(), ultimo_acesso timestamptz,
  conta_criada_aqui boolean not null default true,
  constraint tursan_perfis_garagem check (papel = 'admin' or garagem in ('Paciência','Curicica','Resende'))
);
create table if not exists public.tursan_dados (
  colecao text not null check (colecao in ('lancamentos','multas','frota','programacao','atrasos','ocorrencias')),
  id text not null check (length(id) between 1 and 120),
  garagem text not null check (garagem in ('Paciência','Curicica','Resende')),
  doc jsonb not null, atualizado_em timestamptz not null default now(), atualizado_por uuid default auth.uid(),
  primary key (colecao, id)
);
create index if not exists tursan_dados_colecao_data on public.tursan_dados (colecao, (doc->>'data'));
create table if not exists public.tursan_config (
  chave text primary key check (chave in ('metas','contratos')), valor jsonb not null, atualizado_em timestamptz not null default now()
);
create or replace function public.tursan_papel() returns text language sql stable security definer set search_path = public as $$ select papel from public.tursan_perfis where user_id = auth.uid() $$;
create or replace function public.tursan_garagem() returns text language sql stable security definer set search_path = public as $$ select garagem from public.tursan_perfis where user_id = auth.uid() $$;
create or replace function public.tursan_existe_admin() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.tursan_perfis where papel = 'admin') $$;
create or replace function public.tursan_registrar_acesso() returns void language sql volatile security definer set search_path = public as $$ update public.tursan_perfis set ultimo_acesso = now() where user_id = auth.uid() $$;
create or replace function public.tursan_id_por_email(p_email text) returns uuid language sql stable security definer set search_path = public, auth as $$ select id from auth.users where lower(email) = lower(p_email) limit 1 $$;
revoke all on function public.tursan_papel(), public.tursan_garagem(), public.tursan_registrar_acesso(), public.tursan_existe_admin(), public.tursan_id_por_email(text) from public, anon;
grant execute on function public.tursan_papel(), public.tursan_garagem(), public.tursan_registrar_acesso() to authenticated;
grant execute on function public.tursan_existe_admin() to anon, authenticated;
grant execute on function public.tursan_id_por_email(text) to service_role;
create or replace function public.tursan_carimbo() returns trigger language plpgsql set search_path = public as $$ begin new.atualizado_em := now(); new.atualizado_por := auth.uid(); return new; end $$;
create trigger tursan_dados_carimbo before insert or update on public.tursan_dados for each row execute function public.tursan_carimbo();
alter table public.tursan_perfis enable row level security;
alter table public.tursan_dados enable row level security;
alter table public.tursan_config enable row level security;
create policy tursan_perfis_ler on public.tursan_perfis for select to authenticated using (user_id = auth.uid() or public.tursan_papel() = 'admin');
create policy tursan_dados_ler on public.tursan_dados for select to authenticated using (public.tursan_papel() is not null);
create policy tursan_dados_criar on public.tursan_dados for insert to authenticated with check (public.tursan_papel() = 'admin' or (public.tursan_papel() = 'gerente' and garagem = public.tursan_garagem()));
create policy tursan_dados_alterar on public.tursan_dados for update to authenticated using (public.tursan_papel() = 'admin' or (public.tursan_papel() = 'gerente' and garagem = public.tursan_garagem())) with check (public.tursan_papel() = 'admin' or (public.tursan_papel() = 'gerente' and garagem = public.tursan_garagem()));
create policy tursan_dados_apagar on public.tursan_dados for delete to authenticated using (public.tursan_papel() = 'admin' or (public.tursan_papel() = 'gerente' and garagem = public.tursan_garagem()));
create policy tursan_config_ler on public.tursan_config for select to authenticated using (public.tursan_papel() is not null);
create policy tursan_config_gravar on public.tursan_config for all to authenticated using (public.tursan_papel() = 'admin') with check (public.tursan_papel() = 'admin');
grant select on public.tursan_perfis to authenticated;
grant select, insert, update, delete on public.tursan_dados, public.tursan_config to authenticated;
revoke all on public.tursan_perfis, public.tursan_dados, public.tursan_config from anon;
insert into public.tursan_config (chave, valor) values
  ('metas', '{"pontualidade":97,"contratos_sla":100,"multas_mes":2500,"he_mes":2400,"revisoes_vencidas":0,"custo_km":0.45,"nao_realizadas":0,"faltas_pct":3,"km_l":2.5}'),
  ('contratos', '[]') on conflict (chave) do nothing;
alter publication supabase_realtime add table public.tursan_dados;
alter publication supabase_realtime add table public.tursan_config;
