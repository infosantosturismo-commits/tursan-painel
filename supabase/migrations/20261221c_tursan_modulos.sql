-- Tursan · atendimento, ações, reuniões, transcrição e importações
alter table public.tursan_dados drop constraint if exists tursan_dados_colecao_check;
alter table public.tursan_dados add constraint tursan_dados_colecao_check check (colecao in ('lancamentos','multas','frota','programacao','atrasos','ocorrencias','chamados','acoes','reunioes','transcricoes','importacoes'));
-- 'Geral' = assunto da empresa inteira (só a diretoria grava, porque nenhum gerente tem essa garagem)
alter table public.tursan_dados drop constraint if exists tursan_dados_garagem_check;
alter table public.tursan_dados add constraint tursan_dados_garagem_check check (garagem in ('Paciência','Curicica','Resende','Geral'));
alter table public.tursan_config drop constraint if exists tursan_config_chave_check;
alter table public.tursan_config add constraint tursan_config_chave_check check (chave in ('metas','contratos','metas_hist','prazos'));

-- quem lê: diretoria lê tudo; gerente não lê transcrição nem importação, e só lê reunião liberada para os gerentes
drop policy if exists tursan_dados_ler on public.tursan_dados;
create policy tursan_dados_ler on public.tursan_dados for select to authenticated using (
  public.tursan_papel() = 'admin'
  or (public.tursan_papel() = 'gerente' and colecao not in ('transcricoes','importacoes')
      and (colecao <> 'reunioes' or coalesce(doc->>'gerentes','') = 'true'))
);

-- gerente não cria reunião, transcrição nem importação
drop policy if exists tursan_dados_criar on public.tursan_dados;
create policy tursan_dados_criar on public.tursan_dados for insert to authenticated with check (
  public.tursan_papel() = 'admin'
  or (public.tursan_papel() = 'gerente' and garagem = public.tursan_garagem() and colecao not in ('reunioes','transcricoes','importacoes')));
drop policy if exists tursan_dados_alterar on public.tursan_dados;
create policy tursan_dados_alterar on public.tursan_dados for update to authenticated using (
  public.tursan_papel() = 'admin'
  or (public.tursan_papel() = 'gerente' and garagem = public.tursan_garagem() and colecao not in ('reunioes','transcricoes','importacoes')))
 with check (
  public.tursan_papel() = 'admin'
  or (public.tursan_papel() = 'gerente' and garagem = public.tursan_garagem() and colecao not in ('reunioes','transcricoes','importacoes')));
drop policy if exists tursan_dados_apagar on public.tursan_dados;
create policy tursan_dados_apagar on public.tursan_dados for delete to authenticated using (
  public.tursan_papel() = 'admin'
  or (public.tursan_papel() = 'gerente' and garagem = public.tursan_garagem() and colecao not in ('reunioes','transcricoes','importacoes')));
