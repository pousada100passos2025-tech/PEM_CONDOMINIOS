# Grill-me — consulta mínima de ocorrências (23/12/2026)

## Contexto e escopo
- O frontend atual usa a coleção `chamados` e cria ocorrências com `empresa_id`, `condominio_id`, `unidade_id` opcional, título, descrição, categoria, prioridade e status inicial `aberto`. Isso comprova apenas o contrato do cliente atual, não o schema, RLS ou estados efetivos do Supabase.
- Nesta etapa, somente consulta de metadados de ocorrências. Nenhuma criação, edição, mensagem, decisão automática, financeiro, acesso físico ou leitura de título/descrição/categoria.
- O projeto dedicado continua INACTIVE; toda prova de banco é sintética e local.

## Permissões e isolamento
- Piloto somente síndico e administradora com sessão normal ativa, vínculo explícito, empresa e condomínio ativos e permissão de consulta.
- Se a ocorrência tiver unidade, também exige autorização efetiva e ativa para aquela unidade. Vínculo ao condomínio não concede automaticamente acesso a todas as unidades.
- `condominio_id` é seletor de recurso, nunca autorização. Ator, empresa, papel, unidade e permissões não vêm do modelo.
- Funcionário, morador, subsíndico, conselheiro, prestador e matriz permanecem recusados até confirmação do domínio real.

## Estados, privacidade e critérios
- Entrada: POST JSON exato `{acao:"listar_ocorrencias",condominio_id:uuid,limite?:1..20}`; sem busca livre, empresa, unidade ou filtros de papel/status.
- Saída: somente UUID da ocorrência, status como token técnico estrito, prioridade enumerada já observada no formulário e `unidade_id` autorizado ou nulo.
- Título, descrição, categoria, nomes, contatos, anexos e conteúdo livre jamais entram no DTO. Status inesperado, prova ambígua, campo extra, duplicidade, estados inativos ou escopos divergentes falham fechados.
- Lista vazia não informa se o condomínio ou ocorrências de outro escopo existem. Auditoria privada registra apenas ator, ação, resultado e quantidade.
- Testes: HTTP positivo/negativo, duas empresas/condomínios, ocorrência geral e por unidade, RLS e grants de coluna em PostgreSQL local, revogação, sessão alterada antes da consulta, tentativa sem filtro e perfis negados.

## Fora do escopo
- Schema/migration real, rota pública, UI, texto/voz, MCP/OAuth, conteúdo integral, criação/edição, aprovação humana, notificações, reservas, manutenção, documentos e financeiro.
