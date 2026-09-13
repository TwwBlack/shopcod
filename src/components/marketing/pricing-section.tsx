import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { pricingQueryOptions } from "@/lib/plans.functions";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";

const limitLabels: Record<string, string> = {
  conversas_mes: "conversas por mês",
  produtos: "produtos no catálogo",
  agentes: "vendedores de IA",
  conexoes_whatsapp: "conexões de WhatsApp",
  membros: "usuários na conta",
  automacoes: "automações",
};

export function PricingSection({ compact = false }: { compact?: boolean }) {
  const [annual, setAnnual] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery(pricingQueryOptions);

  if (isError) {
    return (
      <div className="container-page py-16 text-center">
        <p className="text-base font-medium">Não conseguimos carregar os planos agora.</p>
        <Button className="mt-4" variant="outline" onClick={() => refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  return (
    <section id="planos" className="container-page py-16 md:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-2xl font-semibold md:text-4xl">Planos simples e transparentes</h2>
        <p className="mt-3 text-muted-foreground">
          {data ? `Teste grátis por ${data.trialDays} dias.` : "Teste grátis antes de assinar."} Sem
          fidelidade — você cancela quando quiser.
        </p>
      </div>

      <div className="mt-8 flex items-center justify-center gap-3">
        <span className={cn("text-sm", !annual && "font-semibold")}>Mensal</span>
        <button
          type="button"
          role="switch"
          aria-checked={annual}
          aria-label="Cobrança anual"
          onClick={() => setAnnual((value) => !value)}
          className={cn(
            "relative h-6 w-11 rounded-full border transition-colors",
            annual ? "bg-primary" : "bg-secondary",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 size-4.5 rounded-full bg-card shadow transition-all",
              annual ? "left-[1.4rem]" : "left-0.5",
            )}
          />
        </button>
        <span className={cn("text-sm", annual && "font-semibold")}>
          Anual{data ? ` (${data.annualDiscountPercent}% de desconto)` : ""}
        </span>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-3">
        {isLoading
          ? [0, 1, 2].map((index) => <Skeleton key={index} className="h-96 rounded-xl" />)
          : data?.plans.map((plan, index) => {
              const monthly = annual
                ? Math.round(plan.price_year_cents / 12)
                : plan.price_month_cents;
              const previous = index > 0 ? data.plans[index - 1] : null;
              const newCapabilities = plan.capabilities.filter(
                (item) => !previous?.capabilities.includes(item),
              );
              const inheritedCount = plan.capabilities.length - newCapabilities.length;
              return (
                <article
                  key={plan.code}
                  className={cn(
                    "surface-panel flex flex-col p-6",
                    plan.is_recommended && "ring-2 ring-primary",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold">{plan.name}</h3>
                    {plan.is_recommended ? <Badge>Mais escolhido</Badge> : null}
                  </div>
                  <p className="mt-2 min-h-10 text-sm text-muted-foreground">{plan.description}</p>
                  <p className="mt-5">
                    <span className="font-display text-3xl font-semibold">{formatBRL(monthly)}</span>
                    <span className="text-sm text-muted-foreground">/mês</span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {annual
                      ? `${formatBRL(plan.price_year_cents)} cobrados uma vez por ano`
                      : `Cobrança mensal de ${formatBRL(plan.price_month_cents)}`}
                  </p>

                  <Button asChild className="mt-5" variant={plan.is_recommended ? "default" : "outline"}>
                    <Link to="/cadastro" search={{ plano: plan.code }}>
                      Começar grátis
                    </Link>
                  </Button>

                  <ul className="mt-6 space-y-2 text-sm">
                    {LIMIT_ORDER.filter((key) => plan.limits[key] !== undefined).map((key) => {
                      const value = Number(plan.limits[key]);
                      const previousValue = previous ? Number(previous.limits[key] ?? 0) : 0;
                      const upgraded = Boolean(previous) && value > previousValue;
                      return (
                        <li key={key} className="flex gap-2">
                          <Check
                            className="mt-0.5 size-4 shrink-0 text-success"
                            aria-hidden="true"
                          />
                          <span>
                            <span className="font-medium text-foreground">
                              {limitLine(key, value)}
                            </span>
                            {upgraded ? (
                              <span className="ml-2 text-xs text-success">
                                {previousValue > 0
                                  ? `+${formatQuantity(value - previousValue)} que no ${previous!.name}`
                                  : `novo no ${plan.name}`}
                              </span>
                            ) : null}
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  <ul className="mt-4 space-y-2 border-t pt-4 text-sm">
                    {previous && inheritedCount > 0 ? (
                      <li className="flex gap-2 text-muted-foreground">
                        <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                        <span>Tudo do {previous.name}</span>
                      </li>
                    ) : null}
                    {newCapabilities.map((capability) => (
                      <li key={capability} className="flex gap-2">
                        <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                        <span>
                          {capabilityLabel(capability)}
                          {previous ? (
                            <span className="ml-2 text-xs text-success">
                              exclusivo a partir do {plan.name}
                            </span>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {!compact ? (
                    <p className="mt-4 text-xs text-muted-foreground">
                      Esses são os limites reais aplicados dentro da sua conta.
                    </p>
                  ) : null}
                </article>
              );
            })}
      </div>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Os limites de cada plano são configurados pela nossa equipe e ficam visíveis dentro da sua
        conta.
      </p>
    </section>
  );
}
