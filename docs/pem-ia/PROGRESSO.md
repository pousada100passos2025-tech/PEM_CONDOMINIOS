# PEM IA Condomínios — checkpoint persistente

## Etapa 1 — 21/12/2026
Descoberta main 7e0ebb3 e módulos existentes, Supabase dedicado INACTIVE confirmado. Grill-me, especificação e plano versionados. Protótipo server-only de consulta de condomínios sob escopo e sessão confirmados, sem rota publicada. 17/17 testes no verify (10 novos, incluindo SDK real com Auth/JWKS sintético), build aprovado e TypeScript estrito dos novos arquivos. Teste estático de dashboard corrigido para navegação openFlow existente, patches intactos. Sem alterações em banco/produção, sem dados reais ou serviços pagos.

- Detalhe: docs/handoffs/2026-12-21-pem-ia-consulta.md
- Grill-me: docs/engineering/2026-12-21-pem-ia-grill-me.md
- Spec: docs/superpowers/specs/2026-12-21-pem-ia-consulta-design.md
- Plano: docs/superpowers/plans/2026-12-21-pem-ia-consulta-plan.md
- Teach: docs/architecture/pem-ia-condominios.md

## Retomada
1. Verificar branch feat/pem-ia-condominios-segura, PR draft e CI; não repetir a primeira consulta.
2. Banco inativo: não reativar/migrar nem usar o de eventos. Continuar somente em código/fixtures; revisar questões abertas e preparar consultas operacionais mínimas com autorização explicitamente delimitada. Sem inventar schema real.
3. Homologação precisa de schema efetivo e usuários fictícios, verificação de sessão/Auth, vínculos, RLS, auditoria, rate limit e isolamento. Só depois montar rota/UI; seguir propostas de criação/edição sob aprovação humana, texto/voz, painel e OAuth/MCP. Não publicar antes de autorização específica.

## Etapa 1b — 21/12/2026 — preparação de homologação
Reconfirmado projeto dedicado INACTIVE e organização Free com duas vagas ativas ocupadas. Não houve reativação, pausa de outros projetos, cobrança nem mudança em produção. Preparado inventário somente de metadados (read-only), avaliador offline fail-closed e teste de SQL em PostgreSQL WASM local (PGlite 0.6.3), além de cinco testes unitários novos. Red por módulo ausente; green 5/5; npm run verify 22/22 e build aprovado; TypeScript estrito aprovado. A UI e API candidatas não foram alteradas. Próximo: executar inventário apenas quando projeto próprio estiver ativo e autorizado, mapear RLS e vínculos e homologar Auth/isolamento com fixtures reais isoladas. Ver docs/handoffs/2026-12-21-preflight-homologacao.md.

## Etapa 2 — 22/12/2026 — consulta mínima de unidades candidata
- Retomado cfec3c1 no PR #6 draft, CI Engineering Quality anterior verde. Supabase próprio continua INACTIVE; main intacto, sem deploy, reativação, banco de Eventos ou acesso a dados reais.
- Novo `criarConsultaUnidades` server-only reutiliza fronteira de consulta, sessão, validação, rate limit e auditoria de condomínios. Seletor de condomínio não confere autorização; exige prova ativa de empresa/condomínio/papel e permissão por unidade. Saída só UUID/tipo; sem identificação livre, dados de moradores, pagamento ou escrita. Papéis adicionais permanecem bloqueados neste piloto.
- 6 testes HTTP e 5 integrados em PostgreSQL PGlite 0.6.3 (devDependency); RLS e grants de coluna reais no schema de **fixture**, revogação, duas empresas/condomínios, perfil/unidade negados, isolamento sem filtro, ambiguidades e provas inválidas. Red por handler/fixture ausentes e regressão de empresas divergentes; green 11/11. `npm run verify` 33/33 e build aprovado em fonte limpa após instalação, TypeScript estrito e inventário SQL local aprovado; sem código IA/fixture no bundle. Sem Auth/RLS/concorrência de produção validada.
- Grill-me, spec, plano, handoff e Teach atualizados. Próximo: consultas mínimas independentes de chamados/reservas, preparar autoridade transacional e validar no schema próprio quando autorizado/disponível; propostas, voz/texto, OAuth/MCP e painel ainda pendentes. Ver `docs/handoffs/2026-12-22-pem-ia-unidades.md`.

## Etapa 3 — 23/12/2026 — consulta mínima de ocorrências candidata
- Retomado o PR #6 draft sem duplicar as consultas anteriores. O Supabase dedicado `shqgfbhfwnjgdbzqkdtq` foi reconfirmado `INACTIVE`; não houve reativação, migração, escrita remota, deploy ou uso do banco de Eventos.
- Novo `criarConsultaOcorrencias` server-only para síndico/administradora, com sessão e empresa autoritativas e condomínio obrigatório. Ocorrências vinculadas a unidade exigem prova específica, sem aceitar a unidade como filtro do modelo. Retorna somente UUID, status técnico, prioridade fechada e UUID opcional da unidade; exclui título, descrição, categoria, pessoas, contatos e anexos.
- TDD: falha inicial por handler/fixture ausentes; implementação mínima; 5 testes HTTP e 5 testes PostgreSQL PGlite verdes. O schema é fixture sintética com RLS/grants, duas empresas/condomínios, revogação de vínculo/sessão e isolamento sem filtro fornecido pelo cliente.
- `npm run verify` final em checkout descartável: 43/43 testes e build aprovados; inventário SQL aprovado em PostgreSQL WASM local e checagem confirmou que módulo server/fixture não entrou no bundle cliente. TypeScript estrito dos arquivos novos passou com `skipLibCheck` apenas para declarações de terceiros.
- Verificação final deve permanecer em checkout descartável porque os scripts legados de build modificam `src/main.jsx` e não são idempotentes na segunda execução. Isso é uma limitação preexistente identificada, não uma mudança da IA. Nenhuma rota, UI, voz, MCP ou migração foi montada.
- Próximo: validar regras reais de papéis e schema quando o projeto dedicado estiver disponível/autorizado; só então adaptar a porta e homologar Auth/RLS. Reservas, manutenções, documentos, propostas aprováveis, painel, voz/texto e OAuth/MCP continuam pendentes.

## Etapa 4 — 26/12/2026 — primeira consulta candidata de reservas pendentes

- Retomado PR #6 draft, head anterior 6181386. O Supabase Condomínios continua INACTIVE. A etapa utiliza exclusivamente PostgreSQL local com dados sintéticos, sem alteração de produção ou integração com Eventos.
- Consulta server-only em `server/ia/consultaCondominios.ts`. Permite a síndico/administradora com prova de vínculo ativo obter UUID e intervalo de reservas pendentes, com autorização adicional por unidade quando vinculada. Filtro de condomínio não amplia o acesso e a entrada não aceita empresa, unidade ou texto livre. A porta de produção permanece pendente.
- TDD: três falhas por função ausente, seguidas de 3/3 testes da fronteira. Teste PostgreSQL falhou pela fixture ausente e passou após criação da tabela de teste com RLS e grants de coluna. Cobertura inclui isolamento sem filtro explícito, status, revogação de unidade, proibição de escrita e leitura de observações.
- `npm run verify`: 47/47 e build aprovado em cópia descartável. TypeScript estrito do handler e dos testes HTTP passou com `skipLibCheck`. A checagem avulsa do teste PGlite exigiria declarações Node não instaladas diretamente no projeto. O build manteve os patches existentes e avisou sobre diretivas do lucide-react.
- Decisão reversível: piloto apenas para status pendente e com intervalos UTC, sem identificador de unidade na saída. Para ampliar rotas e papéis, é preciso verificar a visibilidade de reservas sem unidade e de outros estados pelas regras do domínio e o schema efetivo. Ver `docs/handoffs/2026-12-26-pem-ia-reservas.md`.
