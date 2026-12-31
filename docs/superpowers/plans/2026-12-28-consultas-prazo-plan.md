# Plano — disponibilidade da fronteira de leitura
1. Confirmar PR, código comum, banco dedicado e testes anteriores.
2. Escrever testes de timeout/stream/retorno tardio antes do código; observar a falha correta.
3. Implementar helper de prazo por etapa e cancelamento sem espera, preservando as assinaturas das portas.
4. Rodar testes de regressão, npm run verify em cópia descartável, TypeScript estrito, revisar diffs e registrar handoff/Teach.
5. Somente branch draft; não publicar, alterar banco ou misturar com Eventos.
