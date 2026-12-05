import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BarChart3,
  BookOpen,
  Boxes,
  Bot,
  Inbox,
  MessageSquareWarning,
  Repeat2,
  UserRoundCog,
  Users,
} from "lucide-react";

import { MarketingShell, PageHero } from "@/components/marketing/marketing-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/recursos")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Recursos do Vendra — atendimento e vendas no WhatsApp" },
      {
        name: "description",
        content:
          "Vendedor de IA, catálogo de produtos, caixa de conversas, leads organizados, follow-up e métricas de venda em um só lugar.",
      },
      { property: "og:title", content: "Recursos do Vendra" },
      {
        property: "og:description",
        content: "Tudo o que o Vendra faz pelo atendimento e pelas vendas do seu negócio.",
      },
    ],
  }),
  component: Recursos,
});

const features = [
  {
    Icon: Bot,
    title: "Vendedor de IA configurável",
    text: "Nome, tom de voz, objetivo e regras de venda definidos por você.",
    status: "Disponível",
  },
  {
    Icon: Boxes,
    title: "Catálogo de produtos",
    text: "Preço, promoção, link de pagamento, disponibilidade e categoria.",
    status: "Disponível",
  },
  {
    Icon: BookOpen,
    title: "Base de conhecimento",
    text: "Horários, entrega, pagamento, garantia e perguntas frequentes.",
    status: "Disponível",
  },
  {
    Icon: Inbox,
    title: "Caixa de conversas",
    text: "Histórico, status do lead, notas e pausa da IA a qualquer momento.",
    status: "Disponível",
  },
  {
    Icon: Users,
    title: "Leads organizados",
    text: "Status, etiquetas e um funil simples para acompanhar oportunidades.",
    status: "Disponível",
  },
  {
    Icon: UserRoundCog,
    title: "Transferência para humano",
    text: "A IA para de responder assim que você assume a conversa.",
    status: "Disponível",
  },
  {
    Icon: BarChart3,
    title: "Métricas de atendimento",
    text: "Conversas, leads quentes, taxa de conversão e atendimento automatizado.",
    status: "Disponível",
  },
  {
    Icon: Repeat2,
    title: "Follow-up automático",
    text: "Regras de retorno com prazo configurável e respeito ao consentimento.",
    status: "Em construção",
  },
  {
    Icon: MessageSquareWarning,
    title: "WhatsApp oficial",
    text: "Conexão por QR Code com instância própria para cada empresa.",
    status: "Aguardando credenciais",
  },
];

function Recursos() {
  return (
    <MarketingShell>
      <PageHero
        eyebrow="Recursos"
        title="Tudo que seu atendimento precisa, sem complicar"
        description="Somos transparentes sobre o que já funciona e o que ainda está sendo construído."
      />
      <section className="container-page py-14 md:py-20">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {features.map(({ Icon, title, text, status }) => (
            <article key={title} className="surface-panel flex flex-col p-6">
              <Icon className="size-5 text-primary" aria-hidden="true" />
              <h2 className="mt-3 font-display text-lg font-semibold">{title}</h2>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{text}</p>
              <Badge
                className="mt-4 w-fit"
                variant={status === "Disponível" ? "secondary" : "outline"}
              >
                {status}
              </Badge>
            </article>
          ))}
        </div>
        <div className="mt-10">
          <Button asChild size="lg">
            <Link to="/cadastro">Começar grátis</Link>
          </Button>
        </div>
      </section>
    </MarketingShell>
  );
}
