# Teach — fronteira PEM IA Condomínios

A IA não deve receber todo o conteúdo do painel. Condomínio pertence a empresa administradora; síndico deve ter vínculo explícito ao condomínio; unidade é um escopo adicional em módulos que a envolvem. Papel e acesso devem vir da sessão e de relações autorizadas pelo servidor, não de inputs do modelo. O portal público de morador é outro fluxo e seu token não autoriza IA.

## Fluxo candidato de leitura
1. Uma futura rota interna receberá bearer de sessão normal e ação estruturada. A ação do piloto é unicamente listar_condominios.
2. server/ia/consultaCondominios.ts verifica o token pelo SDK Auth (getUser/getClaims), emissor dedicado, identidade, claims e estado autoritativo de sessão. A injeção de portas é interna, jamais controlada pelo cliente.
3. Rate limit por ator autoritativo; parser lê no máximo 1 KiB UTF-8 e admite apenas o comando e limite inteiro 1..20. Sem texto livre, SQL ou identificador de empresa/condomínio/unidade.
4. Porta consultar deve repetir autorização e sessão ativa na mesma operação do banco, filtrar por ator, empresa, condomínio, papel e permissão efetiva, com RLS e acesso restrito. Retorna prova normalizada e campos mínimos; o DTO não é uma tabela real.
5. Handler rejeita prova inconsistente, resultado em excesso ou duplicado, campos inesperados e texto impróprio. Só retorna id/nome, tratados como dados não confiáveis. Sem acesso aos moradores, contatos, documentos, valores, status restritos ou conteúdo integral.
6. Auditoria privada da decisão/contagem (sem token, nomes ou dados do payload), resposta JSON sem cache; falha da auditoria, limitador ou consulta impede resposta com dados.

## Limites atuais
Código não importado por src, sem rota pública ou Edge Function; não se pode ligar o assistente nem o MCP ainda. Schema relacional, mapeamento de papéis, sessão ativa, RLS, limite e auditoria reais indisponíveis enquanto Supabase próprio estiver INACTIVE. O modo fixture não é fallback de produção. A prova de autorização é um contrato exclusivamente do servidor; uma resposta do modelo nunca é prova.

OAuth/MCP terá autorização delegada distinta, escopo mínimo revogável e sem aprovação humana; nenhuma credencial GitHub, Supabase admin ou service_role ao usuário. Propostas devem ser imutáveis, ligadas ao ator/empresa/condomínio/unidade quando aplicável, idempotentes e aprovadas fora do modelo, com verificação atômica. Financeiro apenas consulta explicitamente autorizada; sem pagamento, alterações financeiras ou acesso físico. Consulte o grill-me antes de ampliar papéis.

## Testes e manutenção

A consulta candidata `listar_reservas_pendentes` reaproveita a fronteira HTTP de leitura. O cadastro atual usa `pendente` como estado inicial. A porta autoritativa valida sessão, empresa, condomínio e permissão de unidade quando houver vínculo. O servidor exige intervalo ISO UTC válido e retorna somente ID, início e fim. A fixture usa as permissões sintéticas de ocorrências e aplica RLS à tabela de reservas com grants de coluna. O adaptador real deve normalizar timestamps e testar as políticas efetivas antes de conectar a ação ao assistente.
- npm run verify roda Vitest e build existente.
- tests/domain/pem-ia-consulta.test.ts: escopo, sessão, erros, payload, rate/auditoria. tests/fixtures/pem-ia-condominios.ts é apenas modelo normalizado em memória.
- tests/domain/pem-ia-auth-sdk.test.ts: SDK instalado verifica JWT RSA local com JWKS/HTTP Auth sintéticos, nenhum segredo fixo nem rede. Isso não valida Auth real.
- Referências oficiais revistas em 21/12/2026: https://supabase.com/changelog.md ; https://supabase.com/docs/reference/javascript/auth-getuser ; https://supabase.com/docs/reference/javascript/auth-getclaims ; https://supabase.com/docs/guides/auth/jwts ; https://supabase.com/docs/guides/database/postgres/row-level-security .
- Na homologação, usar apenas projeto/stack isolado do Condomínios. Nenhuma migração ou deploy sem autorização específica do Alê e gates do AGENTS.

## Pré-homologação — metadados não equivalem a autorização

O coletor `scripts/inventario-homologacao-condominios.sql` é uma consulta read-only de catálogo. O operador primeiro confirma no plano de controle que o projeto observado é o dedicado dos condomínios e está ACTIVE_HEALTHY; então executa somente o inventário. Sem linhas de domínio ou definições de funções. Separadamente, `avaliarPreflight(projetoEsperado, {...inventario, projetoObservado, status})` bloqueia projeto errado/inativo, inventário inválido, ausência de tabela referenciada, RLS/policies ausentes e RPC ausente. Sinaliza revisão de grants anon, sobrecargas e SECURITY DEFINER. Nunca retorna “produção pronta”: mesmo sem bloqueios, permanece revisão obrigatória. A prova de isolamento real exige testes de sessão, papéis e RLS com dados sintéticos autorizados.

Testes: `npm run verify`. Validação opcional do SQL em PostgreSQL WASM local, sem banco remoto, em checkout Node 24: `npm install --no-save --package-lock=false @electric-sql/pglite@0.6.3` e `node scripts/test-inventario-homologacao.mjs`. Não incorporar PGlite ao bundle; fixture não é o schema real.

## Consulta candidata de unidades — 22/12/2026

Uma unidade pertence a um condomínio e à empresa correspondente; consultar o condomínio não significa ter direito a todas as unidades. O novo `criarConsultaUnidades` (mesmo módulo server-only `server/ia/consultaCondominios.ts`) aceita apenas ação `listar_unidades`, seletor `condominio_id` UUID e limite opcional. O seletor nunca seleciona empresa ou estabelece autorização. Reutiliza a mesma fronteira de HTTP/sessão, limite por ator e auditoria obrigatória, sem abrir rota ou permitir chamada pelo portal/MCP. A porta autoritativa deverá validar sessão e escopo na mesma consulta/transação: vínculo ativo e permissão de síndico/administradora, empresa/condomínio ativos e autorização efetiva para cada unidade. O handler rejeita prova inconsistente, incompleta, duplicada, resultado excedente ou empresa/papel conflitante no mesmo condomínio. A saída é apenas UUID da unidade e tipo do formulário (apartamento/casa/loja/sala), sem identificação livre, bloco, pessoas, contatos, ocupação ou dados financeiros. A falta de vínculo ou de unidade autorizada é lista vazia sem informar se outro condomínio existe.

A prova `{vinculo,condominioAtivo,autorizacaoUnidade,recurso}` é DTO normalizado interno, não tabelas/policies conhecidas da base. Em `tests/fixtures/pem-ia-unidades-schema.sql` há schema exclusivamente sintético de PostgreSQL local, com função de prova e RLS/grants de coluna para role não proprietária. O GUC de teste **não é Auth** e jamais deve ser instanciado em produção; é apenas forma de simular contexto já verificado no teste. O adaptador real precisa de vínculo efetivo, RLS e sessão autoritativa, auditoria e contador distribuído. `npm run verify` inclui os 11 novos testes, PGlite pinado como dependência apenas de desenvolvimento. O inventário opcional anterior pode agora ser executado após instalação normal com `node scripts/test-inventario-homologacao.mjs`. Nenhuma migração ou montagem de rota/UI; ver handoff de unidades e preflight.

## Consulta candidata de ocorrências — 23/12/2026

Ocorrência é informação condominial potencialmente sensível. O piloto `criarConsultaOcorrencias`, ainda server-only, aceita apenas `listar_ocorrencias`, `condominio_id` UUID e limite 1..20; não aceita unidade, empresa, ator, papel, status ou texto como filtro do modelo. O seletor de condomínio não concede acesso: a porta autoritativa deve derivar empresa e ator da sessão e devolver prova individual de vínculo ativo, condomínio ativo e autorização para cada ocorrência. Quando a ocorrência pertence a uma unidade, exige também autorização explícita daquela unidade. Somente `sindico` e `administradora` são aceitos neste candidato; funcionário e morador permanecem bloqueados até existir regra confirmada do domínio.

A projeção pública é deliberadamente mínima: UUID da ocorrência, token técnico de status, prioridade fechada (`baixa`, `normal`, `alta`, `urgente`) e UUID opcional da unidade. Título, descrição, categoria, nomes, contatos, anexos e qualquer texto livre não atravessam a fronteira da IA. O handler rejeita provas contraditórias, duplicadas, campos inesperados, escopo divergente, prioridade/status inválidos e resultados acima do limite. Auditoria e rate limit continuam fail-closed.

`tests/fixtures/pem-ia-ocorrencias-schema.sql` é um schema sintético local, não uma migração nem descrição da produção. Os testes PGlite exercitam RLS sem filtro de cliente, grants de coluna, revogação, sessão revogada, duas empresas/condomínios e ocorrência de unidade. Antes de ligar rota, UI, voz ou MCP será necessário mapear o schema e as policies reais no Supabase dedicado, comprovar Auth/sessão e isolamento com usuários fictícios autorizados e obter autorização específica para deploy. Não existe fallback da fixture para produção.
