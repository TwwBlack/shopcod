/**
 * Every external integration this product depends on, with the environment
 * variables required to make it work. Nothing here is ever assumed connected:
 * the server reports which variables exist and the UI shows the real state.
 */
export type IntegrationKey = "ai" | "whatsapp" | "cakto";

export type IntegrationSpec = {
  key: IntegrationKey;
  name: string;
  purpose: string;
  envVars: { name: string; description: string; optional?: boolean }[];
  docs: string;
};

export const integrationSpecs: IntegrationSpec[] = [
  {
    key: "ai",
    name: "Provedor de IA",
    purpose: "Gera as respostas do vendedor. Roda apenas no servidor.",
    envVars: [
      {
        name: "LOVABLE_API_KEY",
        description:
          "Chave do provedor de IA incluído na plataforma (configurada automaticamente).",
      },
      {
        name: "OPENAI_API_KEY",
        description: "Opcional. Use se quiser rodar com sua própria conta OpenAI.",
        optional: true,
      },
    ],
    docs: "O provedor é trocável: a camada de IA fica isolada em um único serviço no servidor.",
  },
  {
    key: "whatsapp",
    name: "WhatsApp Business API",
    purpose: "Recebe e envia mensagens reais dos seus clientes.",
    envVars: [
      {
        name: "WHATSAPP_ACCESS_TOKEN",
        description: "Token permanente da conta do WhatsApp Business.",
      },
      { name: "WHATSAPP_PHONE_NUMBER_ID", description: "Identificador do número emissor." },
      {
        name: "WHATSAPP_VERIFY_TOKEN",
        description: "Token usado para validar o webhook de entrada.",
      },
      {
        name: "WHATSAPP_APP_SECRET",
        description: "Segredo do app, usado para conferir a assinatura das mensagens.",
      },
      {
        name: "WHATSAPP_ORGANIZATION_ID",
        description:
          "Opcional. UUID da organização que receberá eventos quando houver mais de uma conexão.",
        optional: true,
      },
    ],
    docs: "Endpoint de webhook já disponível em /api/public/webhooks/whatsapp.",
  },
  {
    key: "cakto",
    name: "Cakto (pagamentos)",
    purpose: "Processa a assinatura recorrente e envia os eventos de cobrança.",
    envVars: [
      {
        name: "CAKTO_CLIENT_ID",
        description: "Identificador do aplicativo na Cakto (OAuth2).",
      },
      {
        name: "CAKTO_CLIENT_SECRET",
        description: "Segredo do aplicativo na Cakto (OAuth2). Usado apenas no servidor.",
      },
      {
        name: "CAKTO_WEBHOOK_SECRET",
        description: "Segredo usado para validar a assinatura do webhook.",
      },
      {
        name: "CAKTO_API_BASE_URL",
        description: "Endereço base da API da Cakto, quando diferente do padrão.",
        optional: true,
      },
      {
        name: "CAKTO_OAUTH_TOKEN_URL",
        description: "Endereço do endpoint de token, quando diferente do padrão.",
        optional: true,
      },
      {
        name: "CAKTO_OAUTH_SCOPE",
        description: "Escopos solicitados no token, quando exigidos.",
        optional: true,
      },
      {
        name: "CAKTO_CHECKOUT_PATH",
        description: "Caminho da API de checkout, quando diferente do padrão.",
        optional: true,
      },
      {
        name: "CAKTO_WEBHOOK_SIGNATURE_HEADER",
        description: "Nome do header da assinatura, quando diferente de x-cakto-signature.",
        optional: true,
      },
    ],
    docs: "Endpoint de webhook já disponível em /api/public/webhooks/cakto.",
  },
];

export const integrationStatusLabels: Record<string, { label: string; tone: string }> = {
  not_configured: { label: "Não configurado", tone: "muted" },
  awaiting_credentials: { label: "Aguardando credenciais", tone: "warning" },
  connecting: { label: "Conectando", tone: "info" },
  connected: { label: "Conectado", tone: "success" },
  error: { label: "Erro", tone: "destructive" },
  disconnected: { label: "Desconectado", tone: "muted" },
};
