# Handoff — consulta de reservas pendentes

## Objetivo e decisões

Usar o status inicial encontrado no cadastro de reservas para validar um resumo operacional mínimo. Síndico e administradora são os papéis do candidato. Quando houver unidade, a prova precisa incluir acesso ativo a ela. A saída contém identificador e intervalo UTC. Ações de escrita, confirmação, cancelamento, pagamentos e acesso físico seguem fora da etapa.

## Arquivos, banco e integrações

- Handler em `server/ia/consultaCondominios.ts`; teste HTTP em `tests/domain/pem-ia-reservas.test.ts`.
- Caso integrado em `tests/domain/pem-ia-ocorrencias-db.test.ts`, que reutiliza os vínculos sintéticos. `tests/fixtures/pem-ia-reservas-schema.sql` usa tabela e grants locais.
- Sem migration, RPC, rota, efeito externo ou ajuste no Supabase. O projeto dedicado está INACTIVE.

## Evidência e pendências

`npm run verify` executou 47 testes e build em cópia descartável. O teste PGlite confirma RLS e grants sintéticos. A porta real precisa ser validada com Auth, vínculo e transação reais, rate limit e auditoria persistentes, com registros fictícios. Antes de ampliar o catálogo, confirmar os critérios reais para reservas sem unidade, os demais estados do fluxo e quais atores podem consultar cada caso. UI, voz, propostas e OAuth/MCP permanecem em aberto.
