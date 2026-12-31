# Grill-me — documentos IA, 27/12/2026

## Contexto e atores
O módulo Documentos em src/main.jsx cria documentos associados a empresa e condomínio; a tela informa título, categoria, URL e observações, sem seletor de unidade. Isso comprova o fluxo visível, não o schema, sensibilidade ou permissão efetiva de todos os documentos. Manutenção não aparece como módulo próprio no cadastro inspecionado; não presumir uma tabela.
- Candidato local: síndico e administradora com vínculo ativo, autorização de leitura condominial e prova **explícita por documento**. Funcionário/morador não liberados. Piloto só documentos confirmados pelo servidor como de escopo geral do condomínio, sem vínculo de unidade/pessoa. Ausência de prova é recusa, não permissão implícita.
- Empresa/ator provêm da sessão verificada e relações do servidor. Condomínio UUID é seletor, não autoridade. O papel real e classificação/visibilidade dos documentos precisam ser confirmados na base dedicada antes de ligar a porta.
- Sem escrita, aprovação, envio, pagamentos, recibos ou alteração de reserva/acesso. A leitura não gera registro de domínio; auditoria e rate limit reutilizados.

## Privacidade e aceite
A lista retorna exclusivamente UUID dos documentos explicitamente autorizados; nenhum título, categoria livre, link (inclusive assinado), conteúdo, nome, anexo ou observação. Mesmo o identificador não sai sem prova. Entrada fechada com comando, condomínio e limite 1..20. Erro, prova faltante/contraditória, duplicidade ou resultado excessivo falham fechados; ausência de autorização no banco resulta em lista vazia sem revelar existência. Testar permissões de linha e coluna por dois tenants, dois condomínios da mesma empresa, papéis, revogação e campos extras.
Perguntas abertas para homologação: quais classificações e tipos podem ter metadados exibidos ao modelo, se unidade/pessoa pode estar vinculada em schema real e como comprovar a autorização específica; sem decisão, manter bloqueio. Nenhuma rota ativada.
