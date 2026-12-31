-- Somente no projeto dedicado, ativo, confirmado pelo mantenedor autorizado.
-- Não executar no PEM Eventos. Não lê linhas de negócio nem altera esquema.
-- O projeto observado/status são obtidos separadamente do plano de controle.
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '10s';
WITH tabelas(nome) AS (VALUES
 ('condominios'),('blocos'),('unidades'),('pessoas'),('unidade_pessoas'),
 ('condominio_responsaveis'),('veiculos'),('pets'),('areas_comuns'),('reservas'),
 ('movimentacoes_financeiras'),('cobrancas'),('comunicados'),('chamados'),('documentos')
), rpcs(nome) AS (VALUES ('bootstrap_empresa'),('portal_condominio_dados'),('portal_criar_reserva')),
rel AS (
 SELECT t.nome, c.relrowsecurity AS rls,
   (SELECT count(*) FROM pg_catalog.pg_policy p WHERE p.polrelid=c.oid) AS politicas,
   pg_catalog.has_table_privilege('anon',c.oid,'SELECT, INSERT, UPDATE, DELETE') AS "anonDireto"
 FROM tabelas t JOIN pg_catalog.pg_namespace n ON n.nspname='public'
 JOIN pg_catalog.pg_class c ON c.relnamespace=n.oid AND c.relname=t.nome AND c.relkind IN ('r','p')
), funcs AS (
 SELECT r.nome,count(*) AS quantidade,bool_or(p.prosecdef) AS definer,
   bool_or(pg_catalog.has_function_privilege('anon',p.oid,'EXECUTE')) AS "anonExecuta"
 FROM rpcs r JOIN pg_catalog.pg_namespace n ON n.nspname='public'
 JOIN pg_catalog.pg_proc p ON p.pronamespace=n.oid AND p.proname=r.nome AND p.prokind='f'
 GROUP BY r.nome
)
SELECT jsonb_build_object(
 'tabelas', COALESCE((SELECT jsonb_agg(to_jsonb(rel) ORDER BY nome) FROM rel),'[]'::jsonb),
 'rpcs', COALESCE((SELECT jsonb_agg(to_jsonb(funcs) ORDER BY nome) FROM funcs),'[]'::jsonb)
) AS inventario;
ROLLBACK;
