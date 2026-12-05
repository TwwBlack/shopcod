import { createFileRoute, Link } from "@tanstack/react-router";

import { MarketingShell, PageHero } from "@/components/marketing/marketing-shell";
import { PricingSection } from "@/components/marketing/pricing-section";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/precos")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Preços do Vendra — planos a partir de R$ 49,90 por mês" },
      {
        name: "description",
        content:
          "Planos Start, Pro e Scale com teste grátis, cobrança mensal ou anual e cancelamento quando quiser.",
      },
      { property: "og:title", content: "Preços do Vendra" },
      {
        property: "og:description",
        content: "Start, Pro e Scale. Teste grátis, sem fidelidade.",
      },
    ],
  }),
  component: Precos,
});

function Precos() {
  return (
    <MarketingShell>
      <PageHero
        eyebrow="Preços"
        title="Escolha o plano do tamanho do seu atendimento"
        description="Você começa com o teste grátis e assina quando fizer sentido. Sem contrato de fidelidade e sem taxa de cancelamento."
      />
      <PricingSection />
      <section className="border-t bg-surface">
        <div className="container-page py-14 md:py-20">
          <h2 className="text-2xl font-semibold">Como funciona a cobrança</h2>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li>• O período de teste começa quando você cria a conta.</li>
            <li>• Ao assinar, a cobrança é recorrente pelo período escolhido.</li>
            <li>• Você pode mudar de plano ou cancelar direto no painel, a qualquer momento.</li>
            <li>
              • O processamento de pagamentos é feito pela Cakto. A cobrança só é liberada quando a
              integração estiver ativa na sua conta — enquanto isso, o painel informa o status real.
            </li>
          </ul>
          <Button asChild className="mt-6">
            <Link to="/faq">Ver dúvidas frequentes</Link>
          </Button>
        </div>
      </section>
    </MarketingShell>
  );
}
