# Handoff — PEM IA Condomínios: consulta mínima de unidades

## Objetivo e contexto
- Retomada do PR draft #6, head cfec3c1; Engineering Quality anterior verde, main 7e0ebb3 intacto. Read-only: projeto dedicado shqgfbhfwnjgdbzqkdtq continua INACTIVE em 22/12/2026. Nenhuma consulta a linhas reais ou reativação. Não misturar bancos.
- Novo candidato exclusivamente leitura de unidades, sem rota publicada, sem alterar portal/dashboard ou regras de cadastro. Ver grill-me, spec e plano 22/12.

## Decisões
- Selecionar condomínio por UUID do recurso, nunca como prova de acesso. Somente sessão normal verificada, síndico/administradora com vínculo ativo, empresa e condomínio ativos, permissão de consulta efetiva na unidade, unidade ativa. Não deduzir permissão individual do papel. A prova normalizada não presume tabela real; o mapeamento depende da política confirmada na homologação.
- Expor somente UUID e tipo enumerado da unidade (apartamento/casa/loja/sala observados no formulário existente); identificação, bloco e outros textos livres não são repassados, pois podem conter dados pessoais/instruções. Não consultar moradores. Piloto mais conservador que fluxo normal da empresa. Não decidir permissões de outros perfis.
- Mesma fronteira HTTP, Auth, rate gate por ator, validação exata, auditoria por ação e falha fechada da consulta de condomínios. Provas com empresa/papel divergente entre linhas do mesmo condomínio, campos extras ou estados incoerentes são recusadas; lista vazia não identifica a existência de condomínio não autorizado. Não há alterações de domínio.

## Arquivos
- `server/ia/consultaCondominios.ts`: extração interna da fronteira compartilhada; `criarConsultaUnidades` e projeção mínima; preservada API de listar_condominios. UUID exige comprimento exato e bearer sem espaços.
- `tests/domain/pem-ia-unidades.test.ts` (6 testes HTTP); `tests/domain/pem-ia-unidades-db.test.ts` (5 testes integrados); `tests/fixtures/pem-ia-unidades-schema.sql`. PGlite 0.6.3 pinado somente em devDependencies para teste PostgreSQL também no gate de CI. Sem deps de produção.
- Grill-me/spec/plano, este handoff, Teach e PROGRESSO. Nenhum arquivo do frontend, patch ou workflow alterado.

## Banco e segurança
- Schema/funções/políticas e dados da fixture são **sintéticos**, não migrations e não refletem o schema real. PostgreSQL WASM executa RLS em role não proprietária, grant SELECT exclusivamente para colunas mínimas, funções de prova e sessão em schema privado, SECURITY DEFINER/search_path vazio com grants restritos. A role de teste usa GUC definido pelo servidor de teste e não comprova identidade Auth real. A query tem parâmetros SQL e resolve sessão e provas no mesmo comando/snapshot; alteração de sessão antes do comando impede retorno. Não prova concorrência de conexões independentes, autoridade real de grants ou RLS do Supabase. Não expor role nem função a cliente/modelo.
- Não foram acrescentadas migrations, alteradas policies reais ou montadas rotas/RPC/Edge Functions, nem usado service_role. Rate limit e auditoria continuam portas de teste (persistência real pendente). Consulta não tem efeito em pagamentos, cobranças, comunicados, documentos, liberação física, reservas ou cadastros.

## Verificação e revisão
- TDD: testes HTTP 6/6 inicialmente falharam por handler inexistente; suite SQL falhou por fixture ausente; depois 11/11 passaram. Regressão adicional de duas empresas em prova para mesmo condomínio falhou (200 onde devia 503) e foi corrigida; também valida papel único e UUID canônico. PostgreSQL real local: dois condomínios mesma empresa e outra empresa, perfis, autorização individual, tentativa de SELECT sem filtro, grants de coluna, role browser recusada, revogação, sessão revogada após pré-checagem, vínculo/permissão duplicados. SDK Auth anterior também continua na suíte.
- `npm run verify` final: 33/33 testes (22 anteriores + 11 novos), Vite build aprovado e verificadores/patches existentes preservados. TypeScript estrito de server/ia e testes IA/preflight aprovado com tipos Node instalados temporariamente. Coletor SQL de preflight novamente aprovado localmente por `node scripts/test-inventario-homologacao.mjs`. Bundle não contém handler, fixture ou PGlite. Node 24, SDK Supabase 2.121.0, Vitest 3.2.7, Vite 8.4.5, PGlite 0.6.3.
- Recuperação dos blobs exatos verificada por SHA. Primeira execução verify em instalação concorrente passou testes mas não encontrou vite; após instalação completa foi restaurada a fonte original (patches legados mutam src/main.jsx) e verify completo passou; repetido após correção da regressão. Avisos use client do lucide-react não bloqueantes. Nenhum artefato gerado versionado. CI do novo head a conferir.
- Referências oficiais consultadas em 22/12/2026: https://supabase.com/docs/guides/database/postgres/row-level-security (grants e RLS são camadas complementares, testar ambos). Schema real e políticas reais ainda não verificados.

## Handoff / próximos passos
1. Manter PR draft. Validar pré-homologação no ambiente próprio autorizado apenas quando disponível: projeto/status, catálogo e efetivas relações de Auth/empresa/condomínio/unidade, papéis e permissões, sessão/revogação, RLS e grants. Fixtures reais isoladas com dois atores/empresas/condomínios e unidade própria; teste de concorrência e limites/auditoria reais.
2. Consultas operacionais mínimas independentes (ocorrências/chamados, reservas, manutenção e documentos somente metadados autorizados; domínio pendente de revisão, não deduzir acesso por semelhança). Não hospedar IA enquanto homologação bloqueada. Propostas imutáveis e confirmação humana depois das consultas. Assistente texto/voz e OAuth/MCP isolados continuam não montados.
3. Questões abertas anteriores permanecem (funcionário/morador/perfis, autorização financeira e aprovação de ações). Subconjunto restritivo desta etapa não depende dessas decisões. Nenhum dado de morador ou financeiro exposto, nenhum serviço pago, deploy ou alteração real.
