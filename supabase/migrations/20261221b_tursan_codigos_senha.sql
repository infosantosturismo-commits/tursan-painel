-- códigos de uso único para a pessoa criar a própria senha (só o servidor lê/escreve)
create table if not exists public.tursan_codigos_senha (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  hash text not null,
  expira_em timestamptz not null,
  usado_em timestamptz,
  tentativas int not null default 0,
  criado_por uuid references auth.users(id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists tursan_codigos_senha_user on public.tursan_codigos_senha(user_id, criado_em desc);
alter table public.tursan_codigos_senha enable row level security;
revoke all on public.tursan_codigos_senha from anon, authenticated;
