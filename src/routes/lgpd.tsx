import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/marketing/legal-page";

export const Route = createFileRoute("/lgpd")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "LGPD — Vendra" },
      {
        name: "description",
        content:
          "Como o Vendra é estruturado para apoiar as exigências da Lei Geral de Proteção de Dados.",
      },
      { property: "og:title", content: "LGPD — Vendra" },
      { property: "og:description", content: "Direitos do titular, consentimento e tratamento de dados." },
    ],
  }),
  component: () => (
    <LegalPage
      title="LGPD"
      description="Como o produto é estruturado para apoiar as exigências da Lei Geral de Proteção de Dados."
      sections={[
        {
          title: "Papéis",
          paragraphs: [
            "Na maior parte dos casos, a empresa cliente é a controladora dos dados dos seus clientes finais e o Vendra atua como operador, tratando os dados conforme as instruções recebidas.",
          ],
        },
        {
          title: "Direitos do titular",
          paragraphs: [
            "Titulares podem solicitar acesso, correção e exclusão dos seus dados. Pedidos recebidos pelo Vendra são encaminhados à empresa responsável pelo atendimento.",
          ],
        },
        {
          title: "Consentimento e opt-out",
          paragraphs: [
            "Mensagens ativas, como follow-up, exigem base legal adequada e respeito ao pedido de não receber mais mensagens. O produto não oferece disparo em massa.",
          ],
        },
        {
          title: "Minimização e auditoria",
          paragraphs: [
            "Coletamos apenas o necessário para o atendimento e registramos eventos sensíveis de acesso e alteração para auditoria.",
          ],
        },
        {
          title: "Aviso",
          paragraphs: [
            "Este material descreve práticas do produto e não substitui a avaliação jurídica da sua empresa.",
          ],
        },
      ]}
    />
  ),
});
