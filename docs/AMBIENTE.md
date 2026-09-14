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

## WhatsApp via Evolution API (não oficial)

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `EVOLUTION_API_URL` | sim | URL da instalação separada da Evolution API. |
| `EVOLUTION_API_KEY` | sim | Chave global usada somente pelo servidor. |
| `EVOLUTION_WEBHOOK_SECRET` | sim | Segredo enviado no header da webhook. |
| `EVOLUTION_WEBHOOK_URL` | não | URL pública alternativa; o padrão usa o domínio oficial. |

Webhook: `POST https://shopcod.lovable.app/api/public/webhooks/evolution`.
As instâncias são criadas por organização e o QR Code é fornecido pela Evolution API.
Esta integração usa WhatsApp Web/Baileys e não é a API oficial da Meta.

## Cakto (pagamentos)

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `CAKTO_CLIENT_ID` | sim | Aplicativo OAuth2 da Cakto. |
| `CAKTO_CLIENT_SECRET` | sim | Segredo OAuth2, usado só no servidor. |
| `CAKTO_WEBHOOK_SECRET` | sim | Assinatura HMAC do webhook. |
| `CAKTO_API_BASE_URL` | não | Endereço base alternativo da API. |
| `CAKTO_OAUTH_TOKEN_URL` | não | Endpoint de token alternativo. |

Webhook: `POST https://shopcod.lovable.app/api/public/webhooks/cakto`.
O handler valida `X-Cakto-Timestamp` e `X-Cakto-Signature` sobre o corpo cru da requisição.
Sem as credenciais, o checkout responde "não configurado" e nenhuma cobrança é simulada.

## Como cadastrar

As variáveis são gravadas no cofre de segredos do projeto (Configurações → Segredos)
e ficam disponíveis como variáveis de ambiente no servidor. Não existe arquivo `.env`
com segredos no repositório.
