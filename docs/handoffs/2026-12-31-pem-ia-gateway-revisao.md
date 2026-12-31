# Handoff — 31/12/2026 — gateway candidato de revisão humana

## Escopo e resultado
Retomado PR #6 draft em b9e1c948, 40 commits à frente e 0 atrás de main; Engineering Quality anterior aprovado. Supabase dedicado shqgfbhfwnjgdbzqkdtq INACTIVE reconfirmado. Sem reativação, migração, produção, custo ou dados reais. Nenhuma conexão com PEM Eventos.

Grill-me, especificação e plano publicados nesta etapa. Gateway HTTP server-only separado da IA: POST, origem HTTPS exata, Fetch Metadata, bearer verificado por porta de Auth, rate limit por ator, JSON limitado a 1 KiB/4 s, apenas UUIDs da proposta e condomínio selecionado. Reusa parser existente; nenhuma rota publicada. A porta transacional, não o modelo, concede autorização e audita. DTO estrito, sem cache/CORS, erro sanitizado. Nenhuma aprovação, execução de ocorrência, edição, envio ou acesso físico.

## Evidência
- RED: teste unitário falhou por módulo ausente. GREEN: 5/5; integração SQL PGlite adicional confirma acesso do titular, isolamento entre empresas, revogação, repetição idempotente da auditoria e zero ocorrências inseridas.
- npm run verify: 81/81 em 17 arquivos e build aprovado. Checkout descartável reconstruído de blobs exatos (clone recusou TLS, sem desabilitar verificação); aviso npm http-proxy e lucide-react não bloqueantes.
- TypeScript estrito com skipLibCheck (gateway/teste), inventário SQL sintético e inspeção do bundle aprovados. Sem alteração de dependências/lockfile, UI ou SQL de produção.

## Revisão de riscos e limitações
Cabeçalhos não são prova de humanidade; autenticação real, host confiável e role restrita são requisitos. A revisão não implica confirmação. A comparação do condomínio selecionado ocorre após a porta; revisão autorizada pode ser auditada mesmo se o seletor divergir ou o navegador desconectar; expiração é sinal do registro autorizado. Não há rollback automático por aborto, retry ou deadline de driver garantido. O texto livre só deve aparecer como texto inerte para o humano autorizado; pode conter dados pessoais residuais e nunca deve ser repassado ao modelo. Limites distribuídos, retenção, auditoria de tentativas e concorrência multiconexão reais ainda não validados. 

## Próxima decisão e validação
Definir se o titular original pode aprovar ou se outro humano com permissão específica deve confirmar; a revisão nesta fixture é apenas pelo titular síndico/administradora. Confirmar regra com Alê antes de projetar executor. Homologar projeto separado ativo e autorizado, Auth/RLS, schema efetivo, transações e UI de confirmação independente; nunca implantar as fixtures. Assistente texto/voz, OAuth/MCP, painel de consumo/limites e demais escritas continuam pendentes.
Referências oficiais: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Site e https://supabase.com/docs/reference/javascript/auth-getuser .
