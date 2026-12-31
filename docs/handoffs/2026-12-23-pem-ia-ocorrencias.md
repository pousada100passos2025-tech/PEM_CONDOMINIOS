# Handoff — consulta mínima de ocorrências da PEM IA Condomínios

## Objetivo e contexto
- Mudança realizada: candidato server-only de consulta de metadados mínimos de ocorrências.
- Problema original: avançar a IA condominial sem inventar schema ou expor relatos e dados pessoais enquanto o Supabase dedicado está inativo.
- Escopo aprovado: código e fixtures locais/isoladas, sem produção, pagamentos, comunicados ou escrita real.

## Decisões
- Papéis liberados no candidato: somente `sindico` e `administradora`; regras de funcionário e morador não foram inferidas.
- Saída mínima: id, status técnico, prioridade fechada e unidade opcional. Título, descrição, categoria e demais textos livres ficam fora da IA.
- Seletores de condomínio/unidade reduzem a consulta, mas nunca provam acesso; empresa e ator vêm da sessão autoritativa.
- Ocorrência por unidade exige prova adicional de autorização daquela unidade.

## Arquivos alterados
- Código: `server/ia/consultaCondominios.ts`.
- Testes: `tests/domain/pem-ia-ocorrencias.test.ts`, `tests/domain/pem-ia-ocorrencias-db.test.ts`, `tests/fixtures/pem-ia-ocorrencias-schema.sql`.
- Documentação: grill-me, especificação, plano, Teach e progresso de 23/12/2026.

## Banco e segurança
- Migrations: nenhuma.
- RLS/policies: somente fixture PostgreSQL local; não representa o schema real.
- Edge Functions/RPCs: nenhuma alteração remota.
- Isolamento: testes cobrem duas empresas/condomínios, chamada sem filtro do cliente, grants mínimos, vínculo/sessão revogados e unidade não autorizada.

## Integrações
- Supabase: projeto dedicado `shqgfbhfwnjgdbzqkdtq` reconfirmado `INACTIVE`; nenhuma reativação ou escrita.
- Pagamentos/recibos: fora do escopo.
- E-mail/WhatsApp/outros: nenhuma chamada ou envio.

## Verificação
- TDD: red por exports/fixture ausentes; green em 10/10 testes novos.
- Suite final: `npm run verify` com 43/43 testes e build aprovado em checkout descartável; inventário SQL validado em PostgreSQL WASM local e nenhuma assinatura do módulo server/fixture encontrada no bundle cliente.
- TypeScript: arquivos novos validados em modo estrito com `skipLibCheck`; a opção foi necessária somente para declarações de terceiros PGlite/Emscripten e Chai/Vitest.
- Build legado: scripts patch modificam `src/main.jsx` e falham ao repetir no mesmo checkout. A fonte deve ser verificada limpa e o build executado em cópia descartável até essa dívida ser corrigida separadamente.

## Riscos conhecidos
- As provas e tabelas são contratos sintéticos, não o domínio de produção.
- Status reais podem não caber no token técnico atual; adaptar somente após inventário autorizado.
- Não há rota, UI, voz, OAuth/MCP, rate limit distribuído ou auditoria persistente conectados.

## Pendências
- Confirmar schema, papéis e policies reais quando o projeto dedicado estiver ativo e houver autorização.
- Implementar adaptador transacional e testes com usuários fictícios; depois montar rota/UI e ampliar entidades.
- Propostas de criação/edição exigem objeto imutável, idempotência e aprovação explícita fora do modelo.

## Áreas protegidas
- Não reativar/migrar o Supabase, usar o banco do PEM Eventos, montar fixture em produção ou publicar rota sem nova autorização e homologação.
- Não incluir textos livres de ocorrência, dados de moradores, financeiro, acesso físico ou decisões automáticas.
