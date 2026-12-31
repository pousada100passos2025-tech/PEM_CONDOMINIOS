# Grill-me — pré-homologação do PEM Condomínios

- Ator: mantenedor técnico autorizado, fora de sessões de síndico/morador e fora de qualquer IA. Escopo: somente projeto dedicado do Condomínios, separado dos outros produtos.
- Problema: a interface publicada não prova acesso ao banco, RLS, vínculos ou RPCs. O projeto continua inativo e os dois espaços gratuitos estão ocupados; não reativar, pausar outros projetos, criar contas, pagar, migrar ou alterar produção.
- Ação somente leitura de metadados: inventariar tabelas/RPCs referenciadas pelo frontend (indícios, não esquema afirmado) e sinalizar ausência de RLS/policies. Não ler linhas, pessoas, credenciais, tokens, definição SQL de funções ou valores reais.
- Sem unidade, pagamentos, mensagens, reservas ou gravações. Não há idempotência de negócio. O diagnóstico é repetível, sem armazenamento de dados.
- A origem esperada e observada devem ser fornecidas por mantenedor/conector confiável; não aceitar inventário do modelo/navegador. Diagnóstico não é autorização.
- Aceite: bloquear projeto incorreto/inativo, metadados ausentes, tabelas sem RLS/policies e RPCs ausentes; apontar revisão de grants/SECURITY DEFINER. Mesmo inventário íntegro exige testes de isolamento, Auth, sessão e fluxos sintéticos; nunca declarar produção pronta.
