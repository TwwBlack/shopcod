# Variáveis de ambiente — Vendra

Nenhuma chave secreta fica no código. Tudo abaixo é lido apenas no servidor,
dentro dos handlers, e nunca é enviado ao navegador.

## Banco de dados e autenticação (já configurados pela plataforma)

| Variável | Onde é usada |
| --- | --- |
| `SUPABASE_URL` | servidor |
| `SUPABASE_PUBLISHABLE_KEY` | servidor |
| `SUPABASE_SERVICE_ROLE_KEY` | servidor (operações administrativas) |
| `VITE_SUPABASE_URL` | navegador |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | navegador |

## Provedor de IA

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `LOVABLE_API_KEY` | sim (padrão) | Provedor de IA incluído na plataforma. |
| `AI_MODEL` | não | Modelo usado no provedor padrão. |
| `OPENAI_API_KEY` | não | Usa sua própria conta OpenAI no lugar do padrão. |
| `OPENAI_MODEL` | não | Modelo da OpenAI. |

A troca de provedor acontece só em `src/lib/ai/provider.server.ts`.

## WhatsApp Business API (oficial)

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `WHATSAPP_ACCESS_TOKEN` | sim | Token permanente da conta. |
| `WHATSAPP_PHONE_NUMBER_ID` | sim | Número emissor. |
| `WHATSAPP_VERIFY_TOKEN` | sim | Validação do webhook. |
| `WHATSAPP_APP_SECRET` | sim | Conferência da assinatura das mensagens. |

Webhook: `POST /api/public/webhooks/whatsapp` (verificação por `GET`).
Sem essas variáveis a conexão fica em "Aguardando credenciais" — nunca em "Conectado".

## Cakto (pagamentos)

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `CAKTO_CLIENT_ID` | sim | Aplicativo OAuth2 da Cakto. |
| `CAKTO_CLIENT_SECRET` | sim | Segredo OAuth2, usado só no servidor. |
| `CAKTO_WEBHOOK_SECRET` | sim | Assinatura HMAC do webhook. |
| `CAKTO_API_BASE_URL` | não | Endereço base alternativo da API. |
| `CAKTO_OAUTH_TOKEN_URL` | não | Endpoint de token alternativo. |
| `CAKTO_OAUTH_SCOPE` | não | Escopos solicitados no token. |

Webhook: `POST /api/public/webhooks/cakto`.
Sem as credenciais, o checkout responde "não configurado" e nenhuma cobrança é simulada.

## Como cadastrar

As variáveis são gravadas no cofre de segredos do projeto (Configurações → Segredos)
e ficam disponíveis como variáveis de ambiente no servidor. Não existe arquivo `.env`
com segredos no repositório.
