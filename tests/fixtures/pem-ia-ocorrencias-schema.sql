-- FIXTURE LOCAL sintética. Não é migration/schema Supabase. Não implantar.
-- GUC simula contexto já autenticado pelo servidor de teste; NÃO é Auth.
create schema condo_ocorr_fixture;
create role condo_ocorr_executor_fixture nologin;
create role condo_ocorr_browser_fixture nologin;
revoke all on schema condo_ocorr_fixture from public;
grant usage on schema condo_ocorr_fixture to condo_ocorr_executor_fixture;

create table condo_ocorr_fixture.empresas(id uuid primary key,ativa boolean not null);
create table condo_ocorr_fixture.condominios(id uuid primary key,empresa uuid not null,ativo boolean not null);
create table condo_ocorr_fixture.sessoes(usuario uuid,sessao uuid,ativa boolean not null,primary key(usuario,sessao));
create table condo_ocorr_fixture.vinculos(usuario uuid,empresa uuid,condominio uuid,papel text,ativo boolean,pode_consultar boolean);
create table condo_ocorr_fixture.unidades(id uuid primary key,empresa uuid,condominio uuid,ativo boolean,texto_privado text);
create table condo_ocorr_fixture.autorizacoes_unidade(usuario uuid,empresa uuid,condominio uuid,unidade uuid,ativo boolean,pode_consultar boolean);
create table condo_ocorr_fixture.ocorrencias(
 id uuid primary key,empresa uuid not null,condominio uuid not null,unidade uuid,
 status text not null,prioridade text not null,ativo boolean not null,
 titulo_privado text,descricao_privada text,categoria_privada text
);
revoke all on all tables in schema condo_ocorr_fixture from public,condo_ocorr_browser_fixture,condo_ocorr_executor_fixture;

create function condo_ocorr_fixture.sessao_ativa() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from condo_ocorr_fixture.sessoes
  where usuario=nullif(current_setting('condo_ocorr.usuario',true),'')::uuid
   and sessao=nullif(current_setting('condo_ocorr.sessao',true),'')::uuid and ativa is true)
$$;
create function condo_ocorr_fixture.prova_ocorrencia(p_empresa uuid,p_condominio uuid,p_unidade uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 with candidatos as (
  select v.usuario,v.empresa,v.condominio,v.papel,v.ativo,v.pode_consultar,
   e.ativa as empresa_ativa,c.ativo as condo_ativo,
   u.id as unidade,u.ativo as unidade_ativa,
   a.ativo as acesso_ativo,a.pode_consultar as acesso_permitido
  from condo_ocorr_fixture.vinculos v
  join condo_ocorr_fixture.empresas e on e.id=v.empresa
  join condo_ocorr_fixture.condominios c on c.id=v.condominio and c.empresa=e.id
  left join condo_ocorr_fixture.unidades u on p_unidade is not null and u.id=p_unidade and u.empresa=v.empresa and u.condominio=v.condominio
  left join condo_ocorr_fixture.autorizacoes_unidade a on p_unidade is not null and a.usuario=v.usuario
   and a.empresa=v.empresa and a.condominio=v.condominio and a.unidade=p_unidade
  where v.usuario=nullif(current_setting('condo_ocorr.usuario',true),'')::uuid
   and v.empresa=p_empresa and v.condominio=p_condominio and condo_ocorr_fixture.sessao_ativa()
 ), valida as (
  select *, p_unidade is null or (
   unidade=p_unidade and unidade_ativa is true and acesso_ativo is true and acesso_permitido is true
  ) as unidade_permitida from candidatos
 )
 select case when count(*)=1 and bool_and(
  papel in ('sindico','administradora') and ativo is true and pode_consultar is true
  and empresa_ativa is true and condo_ativo is true and unidade_permitida
 ) then jsonb_agg(jsonb_build_object(
  'vinculo',jsonb_build_object('usuario',usuario,'empresa',empresa,'condominio',condominio,
   'papel',papel,'ativo',ativo,'podeConsultar',pode_consultar,'empresaAtiva',empresa_ativa),
  'condominioAtivo',condo_ativo,
  'autorizacaoUnidade',case when p_unidade is null then 'null'::jsonb else jsonb_build_object(
   'usuario',usuario,'empresa',empresa,'condominio',condominio,'unidade',unidade,
   'ativo',acesso_ativo,'podeConsultar',acesso_permitido) end
 ))->0 else null end from valida
$$;
revoke all on function condo_ocorr_fixture.sessao_ativa() from public,condo_ocorr_browser_fixture;
revoke all on function condo_ocorr_fixture.prova_ocorrencia(uuid,uuid,uuid) from public,condo_ocorr_browser_fixture;
grant execute on function condo_ocorr_fixture.sessao_ativa() to condo_ocorr_executor_fixture;
grant execute on function condo_ocorr_fixture.prova_ocorrencia(uuid,uuid,uuid) to condo_ocorr_executor_fixture;

alter table condo_ocorr_fixture.ocorrencias enable row level security;
create policy ocorrencias_escopo_fixture on condo_ocorr_fixture.ocorrencias
 for select to condo_ocorr_executor_fixture
 using(ativo is true and condo_ocorr_fixture.prova_ocorrencia(empresa,condominio,unidade) is not null);
grant select(id,empresa,condominio,unidade,status,prioridade,ativo)
 on condo_ocorr_fixture.ocorrencias to condo_ocorr_executor_fixture;
