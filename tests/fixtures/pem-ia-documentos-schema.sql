-- FIXTURE exclusivamente sintética, executada depois do schema de ocorrências.
-- Não é migração, schema real, ACL de produção ou autorização para publicar.
-- As etiquetas de escopo/ativo representam prova normalizada do adaptador.
create table condo_ocorr_fixture.documentos(
 id uuid primary key,empresa uuid not null,condominio uuid not null,
 escopo text not null,ativo boolean not null,
 titulo_privado text,arquivo_privado text,conteudo_privado text
);
create table condo_ocorr_fixture.autorizacoes_documento(
 usuario uuid,empresa uuid,condominio uuid,documento uuid,
 ativo boolean not null,pode_consultar boolean not null
);
revoke all on condo_ocorr_fixture.documentos,condo_ocorr_fixture.autorizacoes_documento
 from public,condo_ocorr_browser_fixture,condo_ocorr_executor_fixture;
alter table condo_ocorr_fixture.autorizacoes_documento enable row level security;

-- Nenhuma leitura de conteúdo: a função somente compõe prova de vínculo
-- geral e concessão individual, com recusa de ambiguidades.
create function condo_ocorr_fixture.prova_documento(p_empresa uuid,p_condominio uuid,p_documento uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 with vinculo as (
  select condo_ocorr_fixture.prova_ocorrencia(p_empresa,p_condominio,null) as prova
 ), acesso as (
  select a.usuario,a.empresa,a.condominio,a.documento,a.ativo,a.pode_consultar
  from condo_ocorr_fixture.autorizacoes_documento a
  where a.usuario=nullif(current_setting('condo_ocorr.usuario',true),'')::uuid
   and a.empresa=p_empresa and a.condominio=p_condominio and a.documento=p_documento
 )
 select case when count(*)=1 and bool_and(a.ativo is true and a.pode_consultar is true)
  then (select prova-'autorizacaoUnidade' from vinculo) ||
   jsonb_build_object('autorizacaoDocumento',jsonb_agg(jsonb_build_object(
    'usuario',a.usuario,'empresa',a.empresa,'condominio',a.condominio,
    'documento',a.documento,'ativo',a.ativo,'podeConsultar',a.pode_consultar))->0)
  else null end from acesso a
$$;
revoke all on function condo_ocorr_fixture.prova_documento(uuid,uuid,uuid)
 from public,condo_ocorr_browser_fixture;
grant execute on function condo_ocorr_fixture.prova_documento(uuid,uuid,uuid) to condo_ocorr_executor_fixture;

alter table condo_ocorr_fixture.documentos enable row level security;
create policy documentos_escopo_fixture on condo_ocorr_fixture.documentos
 for select to condo_ocorr_executor_fixture
 using(ativo is true and escopo='condominio' and
  condo_ocorr_fixture.prova_documento(empresa,condominio,id) is not null);
grant select(id,empresa,condominio,escopo,ativo) on condo_ocorr_fixture.documentos to condo_ocorr_executor_fixture;
