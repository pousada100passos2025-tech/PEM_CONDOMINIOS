-- FIXTURE EXCLUSIVAMENTE LOCAL e sintética. Não é o schema Supabase/uma migration.
-- GUC simula contexto estabelecido por servidor de teste, NÃO autenticação real.
-- A role de consulta nunca pode ser exposta ao navegador/modelo. Não implantar.
create schema condo_ia_fixture;
create role condo_ia_executor_fixture nologin;
create role condo_ia_browser_fixture nologin;
revoke all on schema condo_ia_fixture from public;
grant usage on schema condo_ia_fixture to condo_ia_executor_fixture;

create table condo_ia_fixture.empresas(id uuid primary key,ativa boolean not null);
create table condo_ia_fixture.condominios(id uuid primary key,empresa uuid not null,ativo boolean not null);
create table condo_ia_fixture.sessoes(usuario uuid,sessao uuid,ativa boolean not null,primary key(usuario,sessao));
-- Duplicatas permitidas deliberadamente na fixture para testar ambiguidade.
create table condo_ia_fixture.vinculos(usuario uuid,empresa uuid,condominio uuid,papel text,ativo boolean,pode_consultar boolean);
create table condo_ia_fixture.autorizacoes_unidade(usuario uuid,empresa uuid,condominio uuid,unidade uuid,ativo boolean,pode_consultar boolean);
create table condo_ia_fixture.unidades(
 id uuid primary key,empresa uuid not null,condominio uuid not null,tipo text not null,ativo boolean not null,
 identificacao_livre text,texto_privado text
);
revoke all on all tables in schema condo_ia_fixture from public,condo_ia_browser_fixture,condo_ia_executor_fixture;

create function condo_ia_fixture.sessao_ativa() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(
   select 1 from condo_ia_fixture.sessoes
   where usuario=nullif(current_setting('condo_fixture.usuario',true),'')::uuid
     and sessao=nullif(current_setting('condo_fixture.sessao',true),'')::uuid
     and ativa is true
 )
$$;
-- Owner sintético lê tabelas privadas para estabelecer prova normalizada; a
-- policy da unidade chama esta função com escopos da própria linha. Não há
-- SQL dinâmico nem claim de empresa/condomínio no contexto da sessão.
create function condo_ia_fixture.prova_unidade(p_empresa uuid,p_condominio uuid,p_unidade uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 with candidatos as (
  select v.usuario,v.empresa,v.condominio,v.papel,v.ativo,v.pode_consultar,
         e.ativa as empresa_ativa,c.ativo as condo_ativo,u.ativo as unidade_ativa,
         a.unidade,a.ativo as acesso_ativo,a.pode_consultar as acesso_permitido
  from condo_ia_fixture.vinculos v
  join condo_ia_fixture.empresas e on e.id=v.empresa
  join condo_ia_fixture.condominios c on c.id=v.condominio and c.empresa=e.id
  join condo_ia_fixture.autorizacoes_unidade a on a.usuario=v.usuario and a.empresa=v.empresa and a.condominio=v.condominio
  join condo_ia_fixture.unidades u on u.id=a.unidade and u.empresa=a.empresa and u.condominio=a.condominio
  where v.usuario=nullif(current_setting('condo_fixture.usuario',true),'')::uuid
    and v.empresa=p_empresa and v.condominio=p_condominio and a.unidade=p_unidade
    and condo_ia_fixture.sessao_ativa()
 )
 select case when count(*)=1 and bool_and(papel in ('sindico','administradora') and ativo is true
  and pode_consultar is true and empresa_ativa is true and condo_ativo is true and unidade_ativa is true
  and acesso_ativo is true and acesso_permitido is true)
 then jsonb_agg(jsonb_build_object(
   'vinculo',jsonb_build_object('usuario',usuario,'empresa',empresa,'condominio',condominio,'papel',papel,
     'ativo',ativo,'podeConsultar',pode_consultar,'empresaAtiva',empresa_ativa),
   'condominioAtivo',condo_ativo,
   'autorizacaoUnidade',jsonb_build_object('usuario',usuario,'empresa',empresa,'condominio',condominio,
     'unidade',unidade,'ativo',acesso_ativo,'podeConsultar',acesso_permitido)
 ))->0 else null end
 from candidatos
$$;
revoke all on function condo_ia_fixture.sessao_ativa() from public,condo_ia_browser_fixture;
revoke all on function condo_ia_fixture.prova_unidade(uuid,uuid,uuid) from public,condo_ia_browser_fixture;
grant execute on function condo_ia_fixture.sessao_ativa() to condo_ia_executor_fixture;
grant execute on function condo_ia_fixture.prova_unidade(uuid,uuid,uuid) to condo_ia_executor_fixture;

alter table condo_ia_fixture.unidades enable row level security;
create policy unidades_escopo_fixture on condo_ia_fixture.unidades
 for select to condo_ia_executor_fixture
 using (ativo is true and condo_ia_fixture.prova_unidade(empresa,condominio,id) is not null);
-- Role executora é não proprietária e só tem SELECT nas colunas da projeção.
grant select(id,empresa,condominio,tipo,ativo) on condo_ia_fixture.unidades to condo_ia_executor_fixture;
