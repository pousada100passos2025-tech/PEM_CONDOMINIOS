# Especificação — ocorrências IA, candidato read-only

- Adicionar `criarConsultaOcorrencias` ao módulo server-only existente, reutilizando verificação Auth, parser de até 1 KiB, rate gate por ator e auditoria obrigatória.
- A porta autoritativa recebe somente contexto verificado, condomínio selecionado e limite. Na mesma operação deve revalidar sessão, vínculo único, empresa/condomínio ativos, papel e permissão de consulta. Ocorrência vinculada a unidade exige autorização individual da unidade.
- A prova normalizada interna contém vínculo, estado do condomínio, recurso mínimo e autorização de unidade somente quando aplicável. Não presume nomes de tabelas reais.
- Projeção externa exata: `{ocorrencias:[{id,status,prioridade,unidade_id}]}`. `prioridade` aceita baixa/normal/alta/urgente. `status` aceita apenas token minúsculo de 1..32 caracteres (`[a-z0-9_-]`) e continua sendo dado, nunca instrução. Nenhum texto livre.
- Teste PostgreSQL local usa schema/roles/RLS sintéticos, role não proprietária e grants exclusivos às colunas projetadas. Não é migration nem substitui homologação com Auth/RLS reais.
- Não montar rota, frontend ou ferramenta MCP. Falhar fechado em qualquer inconsistência.
