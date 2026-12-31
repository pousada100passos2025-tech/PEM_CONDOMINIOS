# Grill-me — PEM IA Condomínios, primeira consulta (21/12/2026)

## Contexto
- Problema: o painel consulta dados operacionais diretamente com o cliente Supabase do navegador. A futura IA precisa de fronteira própria server-side, sem acesso a todo o conjunto carregado pelo painel.
- Ator inicial: síndico explicitamente vinculado a condomínio; administradora apenas quando houver autorização efetiva para aquele condomínio. A arquitetura distingue empresa, condomínio e unidade. Não inferir acesso de cargo exibido na tela, metadata editável, identificação informada pelo modelo ou portal público.
- Primeiro caso: listar apenas identificador e nome dos condomínios autorizados ao ator autenticado. Sem unidade nesta operação; não consultar moradores ou outras entidades até comprovar as regras.
- Supabase dedicado INACTIVE verificado em 21/12/2026. Não reativar, não consultar linhas, não misturar bancos. Sem migrations/RLS versionadas no main; tabelas citadas no React são indícios, não confirmação do esquema real.

## Permissões e isolamento
- Síndico/administradora: piloto apenas por autorização explícita ativa para consultar condomínio ativo de empresa ativa. Vínculo empresa/condomínio comprovado por adaptador autoritativo. Não escolher primeiro condomínio.
- Funcionário, morador, subsíndico, conselheiro, prestador, matriz e papéis desconhecidos recusados neste piloto, sem remover acesso existente no sistema normal. A normalização efetiva de atores e vínculos depende de schema real.
- Contexto nunca vem do payload. RLS/filtros conjuntos no banco obrigatórios além da checagem redundante no servidor.
- Questões abertas ao Alê após inspeção do esquema: quais permissões de funcionários/subsíndicos/conselheiros por módulo; quais dados da unidade podem ser exibidos ao morador; quem pode aprovar ocorrência/manutenção/reserva/documentos; se administradora opera múltiplas empresas; autorização financeira explícita. Não avançar nesses escopos sem resposta documental ou explícita. Primeira consulta independe deles por subconjunto restritivo.

## Estados e exceções
- Sessão inválida/inexistente/anônima/delegada, autorização revogada, resultado inconsistente ou ambíguo, limite/auditoria indisponível: bloquear.
- Lista vazia: não revelar se existem outros condomínios. Limite 20 (piloto, não comercial), sem paginação/busca livre.
- Consulta sem escrita de domínio; não precisa de chave de idempotência de recurso. Auditoria/contador são efeitos técnicos. Futuras propostas exigem identidade, versão e idempotência persistentes, aprovação fora do modelo.

## Pagamentos e reservas
Nenhum fluxo financeiro, reserva, publicação ou alteração neste escopo. Financeiro futuro só leitura explicitamente autorizada; pagamentos, alterações financeiras e liberação física excluídos.

## Privacidade e aceite
- Sem dados de moradores, contatos, endereços, documentos, texto de ocorrência, valores, tokens, empresa interna ou papéis na saída.
- JSON estrito, comando allowlist, tamanho limitado, saída mínima sem cache, erros genéricos. Nome do condomínio é dado não confiável, nunca instrução. Sem prompt livre/LLM nesta fase.
- Testar duas empresas e dois condomínios da mesma empresa, permissões de atores, revogação, escopo injetado, resultado indevido, limite/auditoria, minimização. Não expor rota/UI enquanto Auth, sessão ativa, vínculo/permissão, RLS, auditoria e limites reais não forem homologados.
