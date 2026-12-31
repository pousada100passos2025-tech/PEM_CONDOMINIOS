# Grill-me — consulta candidata de reservas

- Ator piloto: síndico ou administradora com vínculo ativo e permissão explícita de consulta. Respeitar empresa e condomínio do vínculo, incluindo autorização específica se houver unidade. Funcionário, morador e prestador ficam fora do piloto.
- O fluxo existente em `src/main.jsx` cadastra reservas com condomínio, área comum, intervalo, unidade opcional e status inicial `pendente`. A taxonomia completa e as permissões reais dependem do inventário do banco dedicado. O candidato abrange apenas reservas pendentes.
- Consulta sem escrita, confirmação, cancelamento, cobrança ou liberação de acesso. Idempotência de escrita não se aplica. Limite de linhas e auditoria seguem a fronteira existente.
- Projeção: UUID e início/fim em UTC, sem unidade na saída, pessoa, área comum, observações ou informações financeiras. Habilitação real depende de validar vínculos, permissões e privacidade do intervalo com o domínio.
- Aceite: seleção externa não autoriza acesso, RLS em fixture separa empresas e condomínios, unidade revogada se torna invisível e o papel de consulta não consegue acessar campos privados nem executar escrita.
