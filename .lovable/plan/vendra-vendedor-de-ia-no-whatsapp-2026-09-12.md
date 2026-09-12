# Vendra — vendedor de IA no WhatsApp

Plano para construir a base real de um SaaS brasileiro (não uma maquete): site público que converte + aplicação com conta, negócio, produtos, vendedor de IA, testes, conversas, assinatura e painel administrativo.

## Marca

Candidatos avaliados: Vendra, Zaply, Atendi, Vendex, Falaí.
Escolha: **Vendra** — curto, fácil de falar em português, remete a venda, funciona como logo e não prende o produto ao WhatsApp. O domínio shopcod.com.br segue como infraestrutura da empresa; a disponibilidade de qualquer domínio novo não será afirmada sem verificação.

## Regra de honestidade

Nada de integração fingida. WhatsApp, pagamento (Cakto) e provedor de IA aparecem sempre com estado explícito: **Não configurado / Aguardando credenciais / Conectado / Erro**. Enquanto faltarem chaves, a tela explica o que falta e quem precisa fornecer. O ambiente de teste do vendedor é marcado como "Simulação" em todas as mensagens.

## Etapas de entrega

### Etapa 1 — Fundação (esta etapa)
- Design system em tokens (claro/escuro/sistema, preferência salva), tipografia e componentes base.
- Site público em pt-BR: início, recursos, como funciona, preços, FAQ, termos, privacidade, cookies, LGPD.
- Hero com demonstração real da interface (conversa + resultado), sem foto de banco de imagens, sem prova social inventada.
- Preços START R$49,90 / PRO R$99,90 (Mais escolhido) / SCALE R$199,90, com opção anual — valores vindos de uma configuração central, não espalhados no código.
- SEO por página, acessibilidade e responsividade móvel primeiro.

### Etapa 2 — Contas e dados
- Ativação do Lovable Cloud: banco, login por e-mail/senha, recuperação de senha, sessão e rotas protegidas.
- Modelo multiempresa com isolamento rígido por organização (nenhum dado cruza entre contas), verificado no servidor.
- Tabelas: organizações e membros, planos, assinaturas, uso, eventos de cobrança, perfil do negócio, vendedor de IA, base de conhecimento, produtos, clientes/leads, conversas e mensagens, automações, conexões de WhatsApp, notificações, registros de auditoria e integração.
- Teste de sessão inicial gratuito de 7 dias, com duração configurável.

### Etapa 3 — Produto principal
- Onboarding progressivo em 6 passos (negócio → primeiro produto → tom de voz → objetivo → WhatsApp → teste do vendedor).
- Painel com métricas de negócio e próxima melhor ação dinâmica, mais checklist de ativação ("Seu vendedor está 60% pronto").
- Catálogo de produtos completo (criar, editar, duplicar, arquivar, buscar, filtrar).
- Área "Seu Vendedor IA": nome, papel, personalidade, objetivo, conhecimento do negócio e regras de venda (nunca inventar preço, estoque, prazo ou desconto; transferir para humano na dúvida).
- Simulador de conversa usando IA real pelo servidor, com as informações cadastradas do negócio.
- Leads com status e etiquetas, caixa de conversas com pausa da IA e transferência para atendimento humano.

### Etapa 4 — Cobrança, WhatsApp e administração
- Camada de cobrança independente do fornecedor, com endpoint de webhook, registro de eventos e estados (teste, ativa, atrasada, cancelada, suspensa). Acesso liberado só após confirmação no servidor.
- Arquitetura de conexão do WhatsApp pronta para a API oficial, com estados visíveis e instruções.
- Limites de uso por plano aplicados no servidor, avisos em 80% e tela de upgrade sem armadilhas.
- Gestão da assinatura pelo cliente, incluindo cancelamento direto.
- Painel administrativo protegido: usuários, organizações, assinaturas, planos e limites, uso, eventos e registros.
- Eventos de analytics do funil (visita → cadastro → onboarding → produto → vendedor → teste → WhatsApp → assinatura).

## Detalhes técnicos

- TanStack Start com rotas por arquivo; rotas públicas em `/`, `/recursos`, `/como-funciona`, `/precos`, `/faq`, legais; aplicação sob `_authenticated` em `/app/*`; administração em `/admin/*` com verificação de papel no servidor.
- Papéis em tabela separada (`user_roles`) com função de verificação no banco — nunca no perfil do usuário.
- Toda leitura/escrita de dados de negócio passa por funções de servidor com o usuário autenticado; políticas de segurança por linha escopadas à organização.
- Camada de IA no servidor com provedor trocável (padrão: gateway de IA da Lovable), instruções do sistema montadas a partir do cadastro do cliente, com registro de uso e tratamento de erro.
- Segredos apenas como variáveis de ambiente do servidor, documentados em um arquivo de configuração; nenhuma chave no código do navegador.
- Estados de carregamento, vazio, sucesso e erro em português claro, com ação de "Tentar novamente".

## Fora do escopo agora

Instagram, Messenger, equipes avançadas, campanhas, agendamento, integrações de e-commerce e coaching de vendas — a arquitetura fica preparada, a implementação fica para depois.

## Como começamos

Aprovado o plano, executo a Etapa 1 inteira e sigo direto para as etapas seguintes, mostrando o progresso a cada bloco.
