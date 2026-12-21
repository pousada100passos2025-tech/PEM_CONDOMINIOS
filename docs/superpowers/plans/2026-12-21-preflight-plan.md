# Plano — diagnóstico pré-homologação

1. Conferir branch e evidência de CI; validar estado do projeto e limite Free sem alterar infraestrutura.
2. TDD: inventários sintéticos de projeto errado, inativo, lacunas, RLS desativada, RPC ausente, metadados malformados e inventário completo.
3. Implementar avaliador mínimo e SQL read-only de catálogo, sem conexão no script local.
4. Executar npm run verify; revisar dados e riscos; registrar handoff/Teach/progresso no PR draft. Nenhum deploy ou migração.
5. Quando houver autorização e projeto ativo, executar exclusivamente metadados no projeto correto e mapear políticas; validar Auth, RLS efetiva e fluxos com usuários e dados sintéticos isolados antes de publicar.
