# Grill-me — gateway candidato de proposta
- Problema: separar argumentos do modelo de identidade, chave de idempotência e autoridade transacional.
- Ator piloto: mesmo síndico/administradora da etapa 7, com permissão explícita; a porta revalida sessão, empresa, condomínio e papel. Sem unidade nem moradores. Outros papéis bloqueados pela porta.
- Contexto/UUID de requisição são fornecidos pelo orquestrador confiável, não pelo modelo. A chave deve ser preservada em retry da mesma intenção; conflito e expiração não recriam proposta.
- Só proposta geral pendente de revisão; não aprova, não executa, não muda chamados nem envia notificações. Sem pagamentos, reservas ou acesso físico.
- Saída do modelo restringe-se a status e UUID; texto livre é dado inerte, sem links ou controles, com limite. PII residual e política de retenção ainda precisam de decisão.
- Aceite: negar auth, limite, campos extras, prova/resposta inesperada e exceção; preservar idempotência e isolamento da fixture. Revisão humana e decisão de segundo aprovador ficam bloqueadas até regra real ser confirmada.
