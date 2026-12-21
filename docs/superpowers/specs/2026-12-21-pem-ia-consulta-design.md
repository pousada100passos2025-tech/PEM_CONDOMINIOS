# PEM IA Condomínios — especificação incremental

## Descoberta
Main contém Vite/React e Supabase Auth (login, cadastro e recuperação); módulos condomínios, unidades/moradores, reservas, financeiro/cobranças, comunicados, chamados, documentos e central do morador. Patches de dashboard executam no build. Manutenção aparece no dashboard, mas não se confirmou tabela própria no main. O select('*') e cadastro com empresa_id da tela dependem das políticas existentes, não demonstram isolamento real. src/security/condominiumContext.ts verifica condomínio ativo e divergência de ID, mas não autentica nem autoriza relações. Não o usar como autoridade da IA. Portal de morador recebe token e RPCs próprios: esse token não serve como sessão IA.
Não há funções server-side de IA/OAuth, migrations, catálogo de roles ou schema real no main observado. Supabase de Condomínios INACTIVE; não usar outro projeto.

## Primeiro comportamento candidato (sem rota publicada)
Handler server-only recebe POST JSON {acao:"listar_condominios",limite?: inteiro 1..20} e bearer da sessão normal. SDK Auth dedicado valida getUser/getClaims para token explícito; conferir emissor, UUID de usuário/sessão, audience, papel, is_anonymous, exp/iat e ausência de delegação. Estado autoritativo de sessão é dependência obrigatória; token não basta após logout. Nenhuma credencial administrativa no cliente.

Executor usa porta autoritativa com contrato normalizado, não representação de schema. Implementação real deve, na mesma consulta/transação com RLS e sessão ativa, filtrar por ator verificado, vínculo explícito empresa/condomínio e permissão de leitura ativa. Prova normalizada carrega identificadores de vínculo/recurso e indicadores de autorização. Handler revalida correspondência de ator/escopos, papéis, estados, limites, duplicidade e nome. Falha fechada por resposta malformada; sem busca por empresa/condomínio do cliente. Projeta apenas id e nome. A fixture simula regras, não autoriza produção.

Rate limit por ator server-side obrigatório antes da consulta. Auditoria obrigatória de decisão e contagem sem nomes, tokens, payloads ou dados de outras empresas; ID do ator apenas no armazenamento privado autorizado. Retorno no-store, erros genéricos; sem fallback para query genérica ou service_role. Não colocar dados em prompt nem executar instruções embutidas; dados futuros não confiáveis devem ficar estruturados e separados do controle.

## Evolução
1. Descoberta, guarda e primeira consulta/testes.
2. Homologação no schema próprio: Auth/RLS, autorização diferenciada por empresa/condomínio/unidade; consulta de unidades e ocorrências com dados mínimos; depois manutenção, reservas e documentos; dados de moradores somente estritamente autorizados, minimizados e necessários.
3. Propostas imutáveis de edição/criação de registros operacionais, validação, versão, idempotência, transação auditada e aprovação explícita na UI fora da ferramenta do modelo. Financeiro só leitura autorizada; nada de pagamentos, acesso físico, envio ou ações sensíveis.
4. Assistente texto/voz: consentimento de microfone, transcrição editável sem execução automática; comunicados/atas/relatórios em rascunho. Painel de consumo e quotas.
5. OAuth/MCP isolado: vinculação por ator, escopos, consentimento, revogação, audiência/emissor, token rotacionável e rate limit; sem autorização de aprovação. Verificar documentação oficial atual antes da integração.

Gate produção: código/teste/CI, schema e regras reais, RLS, testes negativos com usuários e empresas fictícios no ambiente isolado próprio, auditoria, limites, revisão e rollback; aprovação específica segundo AGENTS.md. Sem serviço pago ou deploy.
