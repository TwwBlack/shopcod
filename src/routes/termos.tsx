import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/marketing/legal-page";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Termos de uso — Vendra" },
      {
        name: "description",
        content: "Condições de uso do Vendra: conta, assinatura, cancelamento e responsabilidades.",
      },
      { property: "og:title", content: "Termos de uso — Vendra" },
      { property: "og:description", content: "Condições de uso da plataforma Vendra." },
    ],
  }),
  component: () => (
    <LegalPage
      title="Termos de uso"
      description="Condições para uso da plataforma Vendra."
      sections={[
        {
          title: "1. Sobre o serviço",
          paragraphs: [
            "O Vendra é uma plataforma que permite configurar um assistente de vendas com inteligência artificial para atender clientes por canais de mensagem.",
            "O funcionamento de canais externos, como o WhatsApp, depende de integrações e credenciais fornecidas pelo cliente ou por terceiros.",
          ],
        },
        {
          title: "2. Conta e responsabilidade",
          paragraphs: [
            "O cliente é responsável pelas informações cadastradas, incluindo preços, prazos e políticas divulgadas pelo assistente.",
            "O cliente deve manter suas credenciais de acesso em segurança e comunicar qualquer uso indevido.",
          ],
        },
        {
          title: "3. Assinatura e cancelamento",
          paragraphs: [
            "A assinatura é recorrente e pode ser cancelada a qualquer momento pelo painel, com acesso mantido até o fim do período já pago.",
            "Reembolsos seguem a legislação aplicável e a política de reembolso vigente.",
          ],
        },
        {
          title: "4. Uso aceitável",
          paragraphs: [
            "É proibido usar a plataforma para envio de mensagens não solicitadas, conteúdo ilegal ou práticas que violem as regras dos canais de mensagem.",
          ],
        },
        {
          title: "5. Limitação de responsabilidade",
          paragraphs: [
            "A plataforma auxilia no atendimento e não garante resultados comerciais específicos.",
            "Indisponibilidades de serviços de terceiros podem afetar o funcionamento de integrações.",
          ],
        },
      ]}
    />
  ),
});
