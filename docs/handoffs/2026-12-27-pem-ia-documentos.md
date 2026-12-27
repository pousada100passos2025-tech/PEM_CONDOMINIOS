# Handoff — consulta candidata de documentos

## Objetivo e contexto
Consulta de referências mínimas de documentos no condomínio, somente para síndico/administradora com prova de consulta específica por documento. O cadastro existente em src/main.jsx usa empresa/condomínio e campos livres de título/categoria/link/observações, sem seletor de unidade; não comprova ACLs reais. Nenhum documento, nome, URL ou conteúdo de produção foi lido.

## Decisões
O escopo geral do condomínio precisa ser afirmativamente provado pelo adaptador; vínculos de unidade/pessoa ou classificação incerta ficam fora. Mesmo a listagem do UUID exige autorização individual. Empresa e ator derivados do servidor, condomínio é seletor. Saída somente UUID e contagem auditada, sem texto livre ou exposição de links. A escolha restritiva não é uma nova política comercial nem um esquema real. Não inferir permissão do papel apenas.

## Arquivos
- server/ia/consultaCondominios.ts: criarConsultaDocumentos, ação listar_documentos e validação de prova exata.
- tests/domain/pem-ia-documentos.test.ts e pem-ia-documentos-db.test.ts; tests/fixtures/pem-ia-documentos-schema.sql.
- Grill-me/spec/plano de 27/12/2026; Teach e PROGRESSO atualizados.

## Banco e integrações
Supabase dedicado reconfirmado INACTIVE em 27/12. Fixture PGlite usa schema sintético e role de executor não proprietária, RLS, função de prova específica e grants SELECT de colunas; GUC de fixture não é Auth. Nenhuma migration/Edge Function/RPC real/rota/UI, deploy, acesso ao banco Eventos, modificações de registros, pagamentos, e-mail ou serviços externos. A função SECURITY DEFINER sintética não deve ser implantada; revisão do owner/grants e políticas reais obrigatória.

## Verificação
Baseline 47/47. TDD: 3 falhas HTTP por handler ausente; após implementação 3/3; suite DB falhou por fixture ausente; após SQL 4/4. Total 54/54 e build npm run verify em cópia descartável; inventário SQL local aprovado; TypeScript estrito do handler e suíte HTTP passou com skipLibCheck; bundle não contém ação/código/fixture IA. Node 24, Vitest 3.2.7, Vite 8.4.6, PGlite 0.6.3; clone HTTPS recusado por certificado, arquivos necessários recuperados pela API com hashes de blob conferidos e instalação sem alterar manifesto/lockfile. CI Engineering Quality do head anterior verde; novo CI a conferir. Não executar build repetidamente na fonte original: patches legados alteram main.jsx. Avisos de diretivas do lucide-react não bloquearam o build.

## Riscos e pendências
Validar regras reais de classificação e permissão específica, inclusive documentos de unidade/pessoa, em stack dedicada isolada, com sessão/Auth real, RLS, revogações concorrentes, rate limit distribuído, logs e auditoria persistente. Sem prova, não liberar a consulta. Confirmar módulo/modelagem de manutenções antes de criar ferramenta correspondente. Moradores: sem exposição de dados pessoais; nenhuma expansão de papel sem regra de domínio confirmada. Propostas aprováveis, texto/voz, MCP/OAuth, painel de consumo e testes de ponta a ponta continuam pendentes. Sem autorização específica, não mergear, migrar, reativar ou publicar. Preservar fluxos normais, patches legados e separação de bancos.
