# Plano incremental — PEM IA Condomínios

- [x] Ler AGENTS, templates, arquitetura, main e testes; verificação read-only do Supabase dedicado.
- [x] Fechar grill-me de leitura conservadora; registrar perguntas que bloqueiam escopos posteriores.
- [x] Especificar fronteira e integração futura sem inventar esquema.
- [x] TDD: escrever casos positivos/negativos da consulta em fixtures; observar falha correta.
- [x] Implementar no servidor, fora do bundle/rotas; mecanismo Auth e portas confiáveis; minimização, rate/auditoria e fail-closed.
- [x] Verificar regressões e npm run verify partindo de fonte limpo. Baseline falhou no teste estático de dashboard que exige select('condominios'), embora fonte use openFlow; corrigir somente teste obsoleto para testar a ligação atual, sem alterar patch nem dashboard.
- [x] Revisão, handoff e teach; commits pequenos em branch dedicada e PR draft.
- [ ] Próxima etapa: ampliar consulta apenas com escopo comprovado; homologar camada autoritativa quando Supabase dedicado acessível; depois propostas/assistente/consumo/OAuth. Não habilitar rota de IA sem validação e autorização.
