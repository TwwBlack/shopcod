import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export type AccessSummary = {
  state: string;
  allowed: boolean;
  title: string;
  message: string;
  trialDaysLeft: number | null;
  trialEndsAt: string | null;
};

/** Shown when the organization cannot use the product: nothing is deleted, only restricted. */
export function AccessBlocked({ access }: { access: AccessSummary }) {
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-border bg-card p-6 text-center sm:p-8">
      <h1 className="text-xl font-semibold text-foreground sm:text-2xl">{access.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{access.message}</p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button asChild>
          <Link to="/app/assinatura">Ver planos</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/app/configuracoes">Minha conta</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/app/suporte" search={{ categoria: access.state === "expired" ? (access.trialEndsAt ? "trial_ended" : "plan_expired") : access.state === "canceled" ? "subscription_canceled" : "billing" }}>Falar com o suporte</Link>
        </Button>
      </div>
      <p className="mt-5 text-xs text-muted-foreground">
        Seus produtos, conversas e configurações continuam salvos na sua conta.
      </p>
    </div>
  );
}

/** Non-blocking banner for trial countdown and payment states. */
export function AccessBanner({ access }: { access: AccessSummary }) {
  if (access.state === "trialing") {
    const days = access.trialDaysLeft ?? 0;
    return (
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-accent/40 p-4">
        <p className="text-sm text-foreground">
          Seu teste grátis termina em <strong>{days === 1 ? "1 dia" : `${days} dias`}</strong>.
        </p>
        <Button asChild variant="outline" size="sm">
          <Link to="/app/assinatura">Escolher um plano</Link>
        </Button>
      </div>
    );
  }
  if (access.state === "payment_pending" || access.state === "canceled") {
    return (
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted p-4">
        <p className="text-sm text-foreground">{access.title}</p>
        <Button asChild variant="outline" size="sm">
          <Link to="/app/assinatura">Ver assinatura</Link>
        </Button>
      </div>
    );
  }
  return null;
}
