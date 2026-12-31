# Handoff — etapa 8: gateway candidato de proposta
## Contexto e decisões
Retomado PR #6 draft, head 5b68be8a, CI anterior verde. Candidato conservador da etapa 7: somente proposta geral, sem revisão, aprovação ou execução por IA. UUID estável do host e identidade da sessão, não do modelo. A regra de mesmo titular vs segundo aprovador ainda depende de decisão de domínio. Não inventar papéis ou schema de produção.
## Arquivos
- Grill-me, especificação e plano de 30/12.
- server/ia/gatewayPropostaOcorrencia.ts
- tests/domain/pem-ia-gateway-proposta.test.ts e tests/domain/pem-ia-propostas-ocorrencia-db.test.ts
- Teach, PROGRESSO e este handoff.
## Banco e segurança
Projeto shqgfbhfwnjgdbzqkdtq INACTIVE em 30/12, sem banco de Eventos, dados reais, deploy, migração, envio ou cobrança. A porta de proposta deve revalidar identidade, sessão, empresa, condomínio, papel, permissão explícita e auditoria no mesmo caminho transacional. Teste usa PGlite e GUC de fixture, não Auth real. Erros sanitizados, retorno mínimo, validação sem campos adicionais. Nenhum caminho de aprovação ou alteração de ocorrência. Não interpretar descrição como instrução; não enviar conteúdo ao modelo, logs ou recibo. A validação não detecta toda PII.
## Verificação e revisão
RED módulo ausente; GREEN 5/5. 1 teste PGlite adicional: replay, conflito, outro condomínio, sessão revogada, zero ocorrências efetivadas. npm run verify: 75/75 em 16 arquivos; build passou, aviso de lucide-react não bloqueou. TypeScript estrito gateway e suíte unitária (skipLibCheck de terceiros), inventário SQL sintético e ausência de símbolos no bundle aprovados. Reconstrução descartável por arquivos do conector, clone recusado por TLS (não desativado); sem lockfile no ref; npm install local sem modificar dependências remotas. Patches de build legados intactos. Revisados argumentos, respostas, autoridade transacional, exceções e ausência de escrita em chamados.
## Pendências
Host real deve gerar chave e manter mesma intenção no replay, nunca aceitar identidade/chave do modelo. Limite de transporte, deadlines no driver/ingress, concorrência multiconexão, retenção e auditoria de tentativas pendentes; timeouts não provam cancelamento de escrita. Confirmar papéis e aprovação no domínio real. Gateway de revisão humana e confirmação explícita fora do modelo, homologação Auth/RLS, UI/voz, consumo e OAuth/MCP não concluídos. Não publicar fixture nem fazer merge/deploy sem autorização específica.
