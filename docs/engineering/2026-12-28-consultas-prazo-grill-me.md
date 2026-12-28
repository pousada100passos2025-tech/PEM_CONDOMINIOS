# Grill-me — disponibilidade de consultas candidatas
- Ator: mesmos síndicos/administradoras autorizados das cinco consultas; não ampliar perfil, condomínio, empresa ou unidade. Permissões reais ainda aguardam homologação.
- Problema: portas Auth, limite, consulta, auditoria ou stream lento podem manter requisição aberta sem limite; cancelamento de stream pode também ficar pendente.
- Estados: sucesso somente depois da auditoria positiva; timeout do corpo retorna 408, portas indisponíveis retornam 503 sem dados, erros internos ou tokens. Não repetir automaticamente chamadas, não autorizar por timeout.
- Prazo por etapa, padrão 4 segundos, configuração interna inteira de 1 a 5000 ms; não é SLA nem limite de uso comercial. No timeout, resultado tardio é descartado; portas podem continuar em execução e precisam de cancelamento/timeout real na integração.
- Sem pagamentos, reservas aprovadas, mudanças administrativas ou exposição adicional; sem proposta de escrita enquanto regras não fechadas. Não alterar RLS.
- Aceite: testes de timeout nas quatro portas, corpo que não termina/cancelamento pendente, tamanho excessivo, retorno tardio, configuração inválida e caso normal. Sem chamadas posteriores de consulta quando Auth/limite/corpo falham.
