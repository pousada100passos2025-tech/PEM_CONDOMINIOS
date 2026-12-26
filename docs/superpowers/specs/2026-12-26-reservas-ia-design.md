# Especificação — reservas pendentes

`listar_reservas_pendentes` recebe somente ação, UUID do condomínio obrigatório e limite opcional de 1–20. Reutiliza a autenticação, limite e auditoria server-only. A porta confiável revalida a sessão e consulta as reservas pendentes com prova de vínculo e de unidade, quando aplicável, na mesma operação sob RLS. Projeção por reserva: `id`, `inicio_em`, `fim_em`. Horários canônicos ISO UTC com milissegundos e fim posterior ao início.

Escopo ou prova incoerente, horário inválido, campo excedente e identificador duplicado falham fechados. Ausência de linhas visíveis devolve lista vazia. A fixture representa um contrato de teste, não o esquema real. Referência: https://supabase.com/docs/guides/database/postgres/row-level-security
