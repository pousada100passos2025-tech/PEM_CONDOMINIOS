# Grill-me — consulta mínima de unidades (22/12/2026)

## Contexto e escopo
O módulo existente MoradoresPage cadastra unidades com empresa_id, condominio_id, bloco_id, identificacao e tipo (apartamento/casa/loja/sala); vincula pessoas em fluxo separado. Esses são nomes de chamadas React, não confirmação de schema/RLS. A arquitetura restringe síndico a condomínios explicitamente vinculados, administradora aos contratados e morador à unidade autorizada. Projeto dedicado continua INACTIVE.

## Permissões e isolamento
- Piloto somente síndico/administradora, sessão normal ativa, empresa e condomínio ativos, autorização explícita de consulta no condomínio E autorização efetiva individual da unidade comprovada no servidor. Não inferir acesso pela empresa, papel ou mesmo vínculo ao condomínio. Não presumir que exista tabela de grants por unidade; a prova é normalizada e deverá ser construída da política real.
- ID de condomínio é seletor de recurso, jamais autoridade; deve ser UUID e deve coincidir com a prova da consulta. Sem empresa/ator/unidade/papel enviados pelo modelo. Nenhum condomínio padrão. Condomínio ausente/sem acesso ou sem unidades autorizadas: lista vazia indistinguível.
- Funcionário, morador, subsíndico, conselheiro, matriz e demais perfis continuam recusados neste piloto. A questão de quais permissões efetivas por unidade/perfil aprovar permanece em aberto conforme grill-me anterior. Não ampliar sem confirmar na homologação.

## Estados, idempotência e privacidade
- Somente leitura. Consulta e autorização/sessão rechecadas no mesmo comando/transação; rate gate por ator e auditoria privada da ação/resultado/contagem. Falha de prova, limite, auditoria ou sessão impede retorno de dados.
- Retornar apenas UUID da unidade e tipo de domínio enumerado observado no formulário. Não retornar identificacao/bloco (campos livres, podem conter dados pessoais/instruções), moradores, pessoas, contatos, veículos, pets, ocupação, documentos, financeiro ou acesso. Limite piloto 20. Sem paginação ou busca livre. Não há proposta, cobrança, reserva, envio ou alteração.
- Critérios: positivos por dois condomínios da mesma empresa e duas empresas, permissão explícita por unidade; negativos para cruzamento, revogação, associação inconsistente/duplicada, escopo injetado, perfil/estado/dados indevidos, token delegado/portal e falha de auditoria. Teste real PostgreSQL local com schema sintético e RLS/roles, sem RLS real ou dados de produção. Não montar rota.
