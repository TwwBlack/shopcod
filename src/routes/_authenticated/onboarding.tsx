import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useRefreshWorkspace, useWorkspace } from "@/hooks/use-workspace";
import { bootstrapOrganization } from "@/lib/workspace.functions";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [
    { title: "Configure sua empresa — Vendra" },
    { name: "description", content: "Cadastre sua empresa e prepare seu vendedor de IA na Vendra." },
    { property: "og:title", content: "Configure sua empresa — Vendra" },
    { property: "og:description", content: "Cadastre sua empresa e prepare seu vendedor de IA na Vendra." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: OnboardingPage,
});

const categories = [
  "Loja de roupas",
  "Alimentação",
  "Beleza e estética",
  "Serviços",
  "Saúde e bem-estar",
  "Educação",
  "Casa e decoração",
  "Tecnologia",
  "Outro",
];

const tones = [
  { value: "profissional", label: "Profissional", hint: "Objetivo e direto." },
  { value: "amigavel", label: "Amigável", hint: "Próximo e acolhedor." },
  { value: "consultiva", label: "Consultivo", hint: "Pergunta antes de indicar." },
  { value: "persuasiva", label: "Persuasivo", hint: "Conduz para a decisão." },
];

function OnboardingPage() {
  const navigate = useNavigate();
  const workspace = useWorkspace();
  const refresh = useRefreshWorkspace();
  const bootstrap = useServerFn(bootstrapOrganization);

  const [step, setStep] = useState(1);
  const [businessName, setBusinessName] = useState("");
  const [category, setCategory] = useState("");
  const [whatWeSell, setWhatWeSell] = useState("");
  const [tone, setTone] = useState("amigavel");
  const [error, setError] = useState<string | null>(null);

  const alreadyHasOrg = Boolean(workspace.data?.organization);

  const mutation = useMutation({
    mutationFn: () =>
      bootstrap({ data: { businessName, category, whatWeSell, tone } }),
    onSuccess: async () => {
      await refresh();
      navigate({ to: "/app" });
    },
    onError: (mutationError: Error) =>
      setError(mutationError.message || "Não conseguimos concluir agora. Tente novamente."),
  });

  const canContinue =
    step === 1 ? businessName.trim().length > 1 && category : whatWeSell.trim().length > 2;

  return (
    <div className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto w-full max-w-xl">
        <BrandMark />
        <div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <Progress value={step === 1 ? 33 : step === 2 ? 66 : 100} className="h-1.5" />
          <p className="mt-4 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Passo {step} de 3
          </p>

          {alreadyHasOrg ? (
            <div className="mt-4">
              <h1 className="text-xl font-semibold">Sua empresa já está criada.</h1>
              <Button className="mt-4" onClick={() => navigate({ to: "/app" })}>
                Ir para o painel
              </Button>
            </div>
          ) : (
            <>
              {step === 1 ? (
                <div className="mt-4 space-y-5">
                  <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Vamos configurar seu vendedor.</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Leva menos de dois minutos. Você pode ajustar tudo depois.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="businessName">Nome do negócio</Label>
                    <Input
                      id="businessName"
                      value={businessName}
                      onChange={(event) => setBusinessName(event.target.value)}
                      placeholder="Ex.: Ateliê Bela Casa"
                      autoComplete="organization"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="category">Categoria</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger id="category">
                        <SelectValue placeholder="Escolha uma categoria" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((item) => (
                          <SelectItem key={item} value={item}>
                            {item}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ) : step === 2 ? (
                <div className="mt-4 space-y-5">
                  <div>
                    <h1 className="text-2xl font-semibold tracking-tight">O que seu negócio vende?</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Escreva com suas palavras. É isso que seu vendedor vai usar para atender.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="whatWeSell">Produtos e serviços</Label>
                    <Textarea
                      id="whatWeSell"
                      rows={5}
                      value={whatWeSell}
                      onChange={(event) => setWhatWeSell(event.target.value)}
                      placeholder="Ex.: vendo bolos caseiros por encomenda, com entrega em Campinas."
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-5">
                  <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Como seu vendedor deve falar?</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Dá para mudar quando quiser na área do vendedor.
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {tones.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setTone(item.value)}
                        aria-pressed={tone === item.value}
                        className={`rounded-xl border p-4 text-left transition-colors ${
                          tone === item.value
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/40"
                        }`}
                      >
                        <span className="block text-sm font-medium">{item.label}</span>
                        <span className="mt-1 block text-xs text-muted-foreground">{item.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {error ? (
                <p role="alert" className="mt-4 text-sm text-destructive">
                  {error}
                </p>
              ) : null}

              <div className="mt-8 flex items-center justify-between gap-3">
                <Button
                  variant="ghost"
                  onClick={() => setStep((value) => Math.max(1, value - 1))}
                  disabled={step === 1 || mutation.isPending}
                >
                  Voltar
                </Button>
                {step < 3 ? (
                  <Button onClick={() => setStep((value) => value + 1)} disabled={!canContinue}>
                    Continuar
                  </Button>
                ) : (
                  <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
                    {mutation.isPending ? "Criando…" : "Criar meu vendedor"}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
