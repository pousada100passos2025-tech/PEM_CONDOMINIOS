-- FIXTURE SINTÉTICA, somente PGlite. Não é migração e não implantar.
-- Os roles e GUC simulam contexto server-side confiável; não são autenticação real.
create role condo_proposta_model_fixture nologin;
create role condo_proposta_humano_fixture nologin;
grant usage on schema condo_ocorr_fixture to condo_proposta_model_fixture,condo_proposta_humano_fixture;

create table condo_ocorr_fixture.permissoes_proposta(
 usuario uuid not null,empresa uuid not null,condominio uuid not null,
 pode_propor boolean not null,pode_revisar boolean not null,
 primary key(usuario,empresa,condominio)
);
create table condo_ocorr_fixture.propostas_ocorrencia(
 id uuid primary key default gen_random_uuid(),usuario uuid not null,empresa uuid not null,
 condominio uuid not null,requisicao uuid not null,titulo text not null,descricao text not null,
 expira_em timestamptz not null default clock_timestamp()+interval '10 minutes',
 unique(usuario,requisicao)
);
create table condo_ocorr_fixture.auditoria_proposta(
 proposta uuid references condo_ocorr_fixture.propostas_ocorrencia(id),
 usuario uuid not null,empresa uuid not null,condominio uuid not null,
 acao text not null check(acao in ('proposta_criada','proposta_revisada')),
 registrado_em timestamptz not null default clock_timestamp(),
 primary key(proposta,acao)
);
alter table condo_ocorr_fixture.permissoes_proposta enable row level security;
alter table condo_ocorr_fixture.propostas_ocorrencia enable row level security;
alter table condo_ocorr_fixture.auditoria_proposta enable row level security;
revoke all on condo_ocorr_fixture.permissoes_proposta,condo_ocorr_fixture.propostas_ocorrencia,
 condo_ocorr_fixture.auditoria_proposta from public,condo_proposta_model_fixture,condo_proposta_humano_fixture;

create function condo_ocorr_fixture.empresa_proposta(p_condominio uuid,p_revisar boolean)
returns uuid language sql stable security definer set search_path='' as $$
 select c.empresa from condo_ocorr_fixture.condominios c
 join condo_ocorr_fixture.permissoes_proposta p on p.empresa=c.empresa and p.condominio=c.id
 where c.id=p_condominio and p.usuario=nullif(current_setting('condo_ocorr.usuario',true),'')::uuid
 and p.pode_propor is true and (not p_revisar or p.pode_revisar is true)
 and condo_ocorr_fixture.prova_ocorrencia(c.empresa,c.id,null) is not null
$$;
revoke all on function condo_ocorr_fixture.empresa_proposta(uuid,boolean) from public;

create function condo_ocorr_fixture.propor_ocorrencia(p_condominio uuid,p_requisicao uuid,p_dados jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_usuario uuid:=nullif(current_setting('condo_ocorr.usuario',true),'')::uuid;
 v_empresa uuid;
 v_titulo text;
 v_descricao text;
 v_proposta condo_ocorr_fixture.propostas_ocorrencia%rowtype;
begin
 v_empresa:=condo_ocorr_fixture.empresa_proposta(p_condominio,false);
 if v_empresa is null then return jsonb_build_object('status','nao_autorizada'); end if;
 if p_requisicao is null or jsonb_typeof(p_dados) is distinct from 'object' then
  return jsonb_build_object('status','dados_invalidos');
 end if;
 if (p_dados-'titulo'-'descricao')<>'{}'::jsonb
  or jsonb_typeof(p_dados->'titulo') is distinct from 'string'
  or jsonb_typeof(p_dados->'descricao') is distinct from 'string' then
  return jsonb_build_object('status','dados_invalidos');
 end if;
 v_titulo:=btrim(p_dados->>'titulo');
 v_descricao:=btrim(p_dados->>'descricao');
 if char_length(v_titulo) not between 1 and 120 or char_length(v_descricao) not between 1 and 1000
  or (v_titulo||v_descricao) ~ '[[:cntrl:]<>]'
  or (v_titulo||v_descricao) ~ U&'[\061C\200B-\200F\202A-\202E\2060-\206F\FEFF]'
  or (v_titulo||v_descricao) ~* '(https?://|www\.)' then
  return jsonb_build_object('status','dados_invalidos');
 end if;
 insert into condo_ocorr_fixture.propostas_ocorrencia(usuario,empresa,condominio,requisicao,titulo,descricao)
 values(v_usuario,v_empresa,p_condominio,p_requisicao,v_titulo,v_descricao)
 on conflict(usuario,requisicao) do nothing returning * into v_proposta;
 if found then
  insert into condo_ocorr_fixture.auditoria_proposta(proposta,usuario,empresa,condominio,acao)
  values(v_proposta.id,v_usuario,v_empresa,p_condominio,'proposta_criada');
 else
  select * into v_proposta from condo_ocorr_fixture.propostas_ocorrencia
  where usuario=v_usuario and requisicao=p_requisicao;
  if not found or v_proposta.empresa<>v_empresa or v_proposta.condominio<>p_condominio
   or v_proposta.titulo<>v_titulo or v_proposta.descricao<>v_descricao then
   return jsonb_build_object('status','conflito');
  end if;
 end if;
 if v_proposta.expira_em<=clock_timestamp() then return jsonb_build_object('status','expirada'); end if;
 return jsonb_build_object('status','pendente_revisao','proposta_id',v_proposta.id);
end
$$;
revoke all on function condo_ocorr_fixture.propor_ocorrencia(uuid,uuid,jsonb) from public;
grant execute on function condo_ocorr_fixture.propor_ocorrencia(uuid,uuid,jsonb) to condo_proposta_model_fixture;

create function condo_ocorr_fixture.revisar_ocorrencia(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_usuario uuid:=nullif(current_setting('condo_ocorr.usuario',true),'')::uuid;
 v_proposta condo_ocorr_fixture.propostas_ocorrencia%rowtype;
begin
 select * into v_proposta from condo_ocorr_fixture.propostas_ocorrencia where id=p_id and usuario=v_usuario;
 if not found or condo_ocorr_fixture.empresa_proposta(v_proposta.condominio,true) is distinct from v_proposta.empresa then
  return jsonb_build_object('status','nao_encontrada');
 end if;
 if v_proposta.expira_em<=clock_timestamp() then return jsonb_build_object('status','expirada'); end if;
 insert into condo_ocorr_fixture.auditoria_proposta(proposta,usuario,empresa,condominio,acao)
 values(v_proposta.id,v_usuario,v_proposta.empresa,v_proposta.condominio,'proposta_revisada')
 on conflict(proposta,acao) do nothing;
 return jsonb_build_object('status','pendente_revisao','proposta_id',v_proposta.id,
  'condominio_id',v_proposta.condominio,'titulo',v_proposta.titulo,'descricao',v_proposta.descricao,
  'categoria','geral','prioridade','normal');
end
$$;
revoke all on function condo_ocorr_fixture.revisar_ocorrencia(uuid) from public;
grant execute on function condo_ocorr_fixture.revisar_ocorrencia(uuid) to condo_proposta_humano_fixture;
