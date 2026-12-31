# Handoff — disponibilidade da leitura IA candidata

## Objetivo e contexto
Proteger as cinco consultas candidatas existentes (condomínios, unidades, ocorrências, reservas pendentes, documentos) de portas pendentes e stream incompleto. A regra condominial e as permissões não mudam. O Supabase dedicado continua INACTIVE; CI do head 6163bdb estava verde, branch 21 commits à frente e 0 atrás de main antes desta etapa.

## Decisões
Prazo por etapa configurável exclusivamente no servidor, padrão 4000 ms e faixa 1..5000 ms. Auth/verificação, rate limit, leitura total do corpo, consulta/projeção e auditoria têm espera limitada; não é um SLA global. Falha de dependência retorna 503 sem informação interna; corpo incompleto retorna 408 se a auditoria confirma, oversize mantém 413. Cancelamento do stream é melhor esforço, sem aguardar confirmação da fonte. Não há retry automático. Auth sem confirmação não fornece usuário para auditar. Resultado de leitura não sai antes de auditoria positiva. Um timeout local **não cancela** a operação real das portas Auth/SQL/RPC, que podem finalizar tarde; não reutilizar para mutações. Exigir limites de conexão, corpo e cancelamento efetivo no proxy/driver real, limite distribuído e persistência de auditoria com idempotência própria.

## Arquivos
- server/ia/consultaCondominios.ts (5ae297e3): função compartilhada e prazo, sem abrir novas ações.
- tests/domain/pem-ia-prazos.test.ts (6ddd0028): sete cenários HTTP com portas e dados sintéticos.
- Grill-me/spec/plano em docs; Teach e PROGRESSO atualizados.

## Banco e integrações
Nenhuma migration, alteração RLS, criação de rota/UI, operação em banco real, associação ao PEM Eventos, reativação, pagamentos, comunicados, dados pessoais, serviço pago ou deploy. Verificar regras de manutenção e de moradores no próprio schema, não inferir autorização do papel. Referência de cancelamento: https://developer.mozilla.org/en-US/docs/Web/API/ReadableStreamDefaultReader/cancel .

## Verificação
Red: sete falhas corretas (seis testes não concluíram em 500 ms, configuração inválida não recusava). Green: 7/7. Baseline 49/49 num subconjunto recuperado antes da mudança; depois recuperados 5 testes legados e executada a versão exata anterior em cópia separada: 54/54. npm run verify: 61/61 e build aprovado após completar os arquivos de CSS no checkout descartável; primeira tentativa falhou por CSS ausente na reconstrução (não por mudança do código). TypeScript estrito do handler e teste novo aprovado com skipLibCheck. Inventário SQL validado localmente em PostgreSQL WASM; bundle sem marcadores de código/fixtures IA. Recuperação via conector com hashes de blob conferidos após clone recusado por TLS; não desabilitei verificação. Dependências instaladas sem modificar manifesto/lockfile. Avisos de lucide-react não bloquearam.

## Riscos e pendências
Ainda não é produto funcional em produção. Confirmar schema, sessão/Auth real, RLS, autorizações específicas, concorrência, timeout e cancelamento do driver, limites/auditoria persistentes. Pedidos de proposta humana só quando a regra de domínio estiver determinada, sem inventar estados de manutenção, acesso de moradores, escrita de reservas ou financeiro. Preparar transporte e consentimento OAuth/MCP sem ampliar privilégios. Não montar rota, mergear nem implantar sem homologação e autorização específica.
