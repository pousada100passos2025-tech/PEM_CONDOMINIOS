# Grill-me — leitura humana de proposta de ocorrência
- Problema: a etapa 8 só entrega recibo ao modelo; a interface humana precisa de fronteira distinta para revisar proposta privada.
- Ator candidato: titular original, síndico/administradora com sessão e vínculo ativos e permissões explícitas de propor e revisar conforme fixture da etapa 7. Não define quem aprova (a decisão de segundo responsável permanece aberta).
- Empresa/condomínio derivados e revalidados pela porta transacional; UUID do condomínio selecionado apenas verifica consistência da tela, não concede acesso. Sem unidade, morador, financeiro, reserva ou acesso físico.
- A revisão não cria ocorrência, não aprova ou envia comunicação. Proposta ausente/alheia indistinguíveis; expiração só após autorização. Auditoria deduplicada da fixture (revisão registrável uma vez), sem texto.
- Privacidade: título e descrição da própria proposta só para tela humana autorizada, como texto inerte. Não retornar ao modelo, logs, ou ferramentas MCP. PII residual/retention exigem política antes da produção.
- Aceite: negar origem cruzada/ausente, query, token ou corpo inválidos, campos extras, aborto antes da porta, limite e resposta ambígua. Testar isolamento e revogação com SQL sintético e ausência de ocorrências. Sem criação de rota, sem aprovação/executor ou mudança de schema real.
