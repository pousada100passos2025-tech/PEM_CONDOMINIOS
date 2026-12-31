# Plano — consulta de unidades IA

1. Ler AGENTS, templates, checkpoint, consultas e fluxo de unidade em main; verificar Supabase próprio, PR e CI.
2. Registrar grill-me e spec com escopo read-only e restrições de unidade/papel.
3. Escrever testes HTTP e política sintética, observar falha por handler ausente.
4. Reusar as guardas de sessão, HTTP, limite, auditoria e regras de vínculo; implementar ação mínima, projeção exata e fixture relacional com RLS. Executar testes focados, revisar negativos e falha fechada.
5. Integrar devDependency de teste e executar npm run verify em fonte limpa e TypeScript estrito; verificar bundle e diffs sem frontend/schema real.
6. Handoff/Teach/progresso, commit pequeno e PR draft. Não alterar produção; próxima consulta depende de regras reais ou escopo conservador de fixture.
