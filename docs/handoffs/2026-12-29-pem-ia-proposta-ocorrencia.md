# Handoff — etapa 7: proposta de ocorrência geral
## Objetivo e decisões
Após as cinco consultas, modelar a persistência de uma proposta (não ocorrência) e sua visualização humana. Derivação de empresa pelo vínculo, sessão ativa, permissões explícitas distintas. Candidato conservador para síndico/administradora; funcionário/morador bloqueados, mesmo com permissão sintética. Título/descrição limitados, categoria geral e prioridade normal como defaults da UI, nenhuma unidade ou pessoa. Expiração piloto 10 minutos; revisão não equivale a confirmação nem execução. Não é decisão de domínio definitiva.
## Arquivos
- Grill-me, design e plano de 2026-12-29 (docs/engineering e docs/superpowers).
- tests/fixtures/pem-ia-propostas-ocorrencia-schema.sql
- tests/domain/pem-ia-propostas-ocorrencia-db.test.ts
- Teach e PROGRESSO.
## Banco, segurança e integrações
Supabase dedicado INACTIVE; nenhuma migração, RLS real, RPC publicada, mudança de produção ou acesso a dados reais. SQL exclusivo de fixture PGlite. Papéis NOLOGIN com grants somente em funções próprias; tabelas privadas com RLS e sem grants diretos. Empresa derivada do condomínio e autorização; idempotência por ator/requisição e auditoria de criação/revisão sem texto. Erro de auditoria reverte proposta. Nenhum DML de ocorrências, pagamento, e-mail, WhatsApp ou controle de acesso. Dados de prova não atravessam o modelo.
## Verificação e revisão
Baseline 61/61. RED: suíte nova falhou por fixture ainda inexistente (8 casos não executados). GREEN: 8/8 após implementação. npm run verify em cópia descartável: 69/69 e build OK; avisos lucide-react não bloquearam. Inventário SQL sintético aprovado; bundle sem símbolos da proposta. Revisados grants, search_path, SQL parametrizado, expiração, autorizações e efeitos laterais. Sem alterações em dependências, patches legados ou frontend. Referência: https://www.postgresql.org/docs/current/sql-insert.html .
## Limitações e próximo passo
GUC representa contexto confiável de teste, não Auth real/credencial; não expor role de execução ao cliente. Textos livres podem conter PII/instruções: validação sintática não detecta tudo; tratar como dados inertes, não enviar ao modelo na revisão, validar política de retenção e privacidade. Auditoria deduplica eventos bem-sucedidos, não registra todas tentativas; limite distribuído, concorrência multiconexão, retenção/purga, revogação concorrente e validação RLS/Auth reais continuam pendentes. Não há gateway, interface de revisão, aprovação nem escrita real. Antes de implementar executor real, confirmar atores/permissões da ocorrência, se o mesmo titular pode aprovar e os estados/campos permitidos. Preservar separação de Eventos, sem deploy/merge até autorização específica.
