-- Fixture sintética, executada após pem-ia-ocorrencias-schema.sql.
-- Intervalos em texto canônico representam a saída normalizada do adaptador.
create table condo_ocorr_fixture.reservas(
 id uuid primary key,empresa uuid not null,condominio uuid not null,unidade uuid,
 status text not null,inicio_em text not null,fim_em text not null,
 observacoes_privadas text
);
revoke all on condo_ocorr_fixture.reservas from public,condo_ocorr_browser_fixture,condo_ocorr_executor_fixture;
alter table condo_ocorr_fixture.reservas enable row level security;
create policy reservas_pendentes_escopo_fixture on condo_ocorr_fixture.reservas
 for select to condo_ocorr_executor_fixture
 using(status='pendente' and condo_ocorr_fixture.prova_ocorrencia(empresa,condominio,unidade) is not null);
grant select(id,empresa,condominio,unidade,status,inicio_em,fim_em)
 on condo_ocorr_fixture.reservas to condo_ocorr_executor_fixture;
