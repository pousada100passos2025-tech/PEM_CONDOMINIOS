# Handoff — preparação da homologação

## Objetivo e contexto
Interface existente publicada, banco dedicado ainda INACTIVE. Organização Free com dois projetos ativos; sem capacidade gratuita para terceiro ativo. Nenhum projeto pausado, reativado, criado ou alterado; sem cobrança. Referências: [Billing FAQ](https://supabase.com/docs/guides/platform/billing-faq), [Project Pausing](https://supabase.com/docs/guides/platform/free-project-pausing).
 
## Decisões e arquivos
Separar inventário de catálogo, proveniência confiável e avaliação; metadados não comprovam RLS efetiva. Ver grill-me/spec/plano de pré-homologação; coletor SQL em scripts/inventario-homologacao-condominios.sql; avaliador em server/ia/preflightHomologacao.ts, testes em tests/domain/preflight-condominios.test.ts e script opcional scripts/test-inventario-homologacao.mjs. A lista corresponde às chamadas do frontend, não a schema conhecido. Sem mudanças no frontend, em pagamentos ou no handler IA existente.

## Banco e segurança
Coleta somente em banco dedicado autorizado: transação READ ONLY, timeout, leitura de catálogo público, RLS, contagem de policies, grants anon, RPCs/SECURITY DEFINER; sem definições de funções ou linhas. Não interpretar configuração como prova de segurança; grant anon ou SECURITY DEFINER exige revisão de quais privilégios/policies efetivamente permitem acesso. O classificador recebe projeto/status por fonte de controle confiável (não pelo modelo), bloqueia inconsistências, não autoriza produção. Fora do bundle.

## Verificação
TDD: teste falhou por módulo ausente; cinco testes passaram após implementação. npm run verify passou com 22/22 testes, build Vite e patches existentes; TypeScript estrito passou. SQL executado separadamente com PostgreSQL WASM PGlite 0.6.3 em memória; fixture mínima, flags e bloqueios confirmados. Dependência opcional não versionada; não foi validada nenhuma tabela ou política real. Avisos de build lucide-react não bloqueantes. Checkout recuperado via GitHub, blobs conferidos; nenhuma mudança em produção alegada.

## Retomada
- Aguardar autorização e capacidade do Supabase, sem interromper os outros projetos.
- Verificar projeto e status antes de qualquer acesso. Executar coletor read-only e revisar metadados sem persistir informações internas no repositório público. Conferir nomes e esquema, grants, políticas concretas, Auth e sessão. Homologar isolamento em fixtures isoladas com dois condomínios/empresas e perfis distintos. Não executar operações reais ou deploy sem autorização específica.
- Continuar IA por consultas mínimas e propostas só conforme os requisitos anteriores. Nunca usar banco Eventos.

Nota de build repetido: o pipeline legado altera src/main.jsx em disco. Uma segunda execução no checkout já remendado falhou em patch-condo-save.mjs; a fonte original foi restaurada pelo blob e npm run verify passou novamente. Nenhum patch legado ou arquivo frontend alterado neste commit. A idempotência do build merece tarefa separada, não confundir falha de checkout remendado com falha da publicação atual.
