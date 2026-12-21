# Handoff — PEM IA Condomínios: consulta candidata

## Objetivo e contexto
- Primeira fronteira server-side para IA de Condomínios, distinta do PEM Eventos. Comando único de leitura de condomínio, sem rota publicada, sem UI, sem OAuth, sem alteração de dados.
- Base main 7e0ebb30713e85d1bc6c07e1bc9e704859c3f665. Não havia branch/PR de IA no inventário inicial. Leitura de AGENTS, templates e arquitetura própria.
- Supabase próprio INACTIVE confirmado em 21/12/2026. Nenhum dado lido ou alterado, nenhum projeto reativado, nenhuma migração ou serviço contratado.

## Decisões
- Subconjunto seguro (síndico/administradora com vínculo explícito, ativo, empresa e condomínio ativos e permissão; os nomes normalizados da fixture não são roles SQL reais). Sem seleção automática de condomínio. Limite piloto 20 por resposta, sem regra comercial.
- Auth usa getUser e getClaims com bearer explícito, checagem de sessão autoritativa injetada (revalidação também obrigatória na consulta/transação). Sem confiança em metadata/cargo de interface, token do portal ou tenant informado no payload. OAuth delegado ainda negado.
- Optou-se por contrato de porta normalizado, sem assumir esquema inacessível. Saída id/nome; rate gate por ator e auditoria de toda tentativa autenticada obrigatórios; auditoria com identificador de ator apenas no armazenamento privado confiável, ação/resultado/contagem; sem registrar token, conteúdo, nomes ou PII de moradores. A janela/limite de consumo real ainda deve ser decidida e implementada.
- Não reutilizar query ampla do dashboard; não tratar o helper de contexto local como autoridade. Sem fallback ou service_role no cliente.

## Arquivos alterados
- Código: server/ia/consultaCondominios.ts (handler e verificador candidatos, sem montagem).
- Testes: tests/domain/pem-ia-consulta.test.ts, tests/domain/pem-ia-auth-sdk.test.ts, tests/fixtures/pem-ia-condominios.ts. A baseline do dashboard falhava no teste que exigia select('condominios') etc.; corrigido somente o teste para verificar openFlow, estado e initialOpen reais, sem modificar produção ou remover patches.
- Documentação: grill-me, spec, plano, este handoff e teach em docs/architecture/pem-ia-condominios.md; checkpoint em docs/pem-ia/PROGRESSO.md.

## Banco e segurança
- Nenhuma migration, alteração de RLS, função registrada ou consulta de tabelas reais. A fixture normalizada em memória não reproduz o banco Supabase ou suas políticas. A função consulta deve resolver e revalidar vínculos e sessão no banco, em uma única operação autorizada, jamais aceitar prova fornecida pelo navegador/modelo.
- A camada revalida formato, escopo, estados, duplicidade e limites da resposta; resposta fora de escopo ou ambígua falha fechada. Sem dados de moradores, financeiro, pagamentos, acessos, comunicados, devolução de detalhes internos ou credenciais.
- RLS real e privilégio mínimo ainda não verificados. Não expor endpoint, montá-lo na interface, ativar conectores ou realizar deploy antes de autenticação, autorização, RLS e limites reais testados com usuários sintéticos.

## Verificação
- TDD: teste novo falhou inicialmente por módulo ausente. 9 testes de consulta/isolamento passaram; o SDK real Supabase com RSA/JWKS e Auth HTTP sintéticos passou 1 teste adicional (assinatura válida, adulteração rejeitada, revogação da sessão). Nenhuma conexão Auth real.
- Teste integrado de fixture revoga sessão após pré-checagem e antes do executor; resposta não revela dados. Não prova concorrência multi-conexão nem políticas reais.
- npm run verify executado sobre fonte original limpo: 17/17 testes (7 legados incluindo correção de expectativa, 10 novos), build Vite passou com os patches preservados. Avisos do lucide-react sobre use client não bloqueantes. TypeScript estrito dos novos arquivos passou. Busca no bundle confirma ausência do handler/código de IA.
- Clone HTTPS direto recusado por cadeia de certificado; arquivos exatos de main recuperados via conector GitHub, inclusive logo. npm install sem lock (repo não contém lock), SDK 2.121.0, Vitest 3.2.7, Vite 8.4.5 nesta execução; sem acrescentar dependências ou versionar artefatos do build. CI própria do PR será consultada. Não confundir teste/preview com deploy.

## Riscos e pendências
1. Descobrir catálogo real de entidades/vínculos, papéis e permissões em ambiente isolado do Condomínios quando autorizado/acessível. Conferir Auth, sessão ativa/revogação (incluindo políticas de sessão), issuer exclusivamente projeto próprio, RLS, grants e estado de empresa/condomínio/unidade. Não ler registros reais nem usar base Eventos.
2. Implementar adaptador restrito com consulta mínima em transação, contador distribuído por ator, auditoria persistente em escopo apropriado, timeout, concorrência e testes de acesso real com usuários fictícios. A API candidata só poderá ser montada depois.
3. Ver perguntas abertas no grill-me sobre funcionários, moradores, administradora, aprovação e financeiro; sem ampliar esses perfis até resolução. As consultas independentes podem avançar em fixtures.
4. Consulta de unidades/ocorrências/manutenção/reservas/documentos com minimização; propostas imutáveis sob confirmação humana; depois texto/voz, comunicados/atas/relatórios em rascunho, consumo/limites e OAuth/MCP. Sem publicação ou envio, financeiro só leitura autorizada.
5. Não alterar fluxo existente, patch de build, permissões, projeto de eventos, assinatura, financeiro ou portal sem análise específica. O PR permanece draft; produção não modificada.
