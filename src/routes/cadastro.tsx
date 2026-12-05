import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { AuthShell } from "@/components/auth/auth-shell";
import {
  PasswordRequirements,
  isPasswordValid,
} from "@/components/auth/password-requirements";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { trackEvent } from "@/lib/analytics";

const searchSchema = z.object({ plano: z.string().optional() });

export const Route = createFileRoute("/cadastro")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Criar conta grátis — Vendra" },
      {
        name: "description",
        content: "Crie sua conta Vendra e configure seu vendedor de IA em poucos minutos.",
      },
      { property: "og:title", content: "Criar conta grátis — Vendra" },
      { property: "og:description", content: "Teste o Vendra por 7 dias." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Cadastro,
});

function Cadastro() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const next: Record<string, string> = {};
    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      next["form"] = "Preencha todos os campos obrigatórios.";
    }
    if (name.trim() && name.trim().length < 3) next["name"] = "Digite seu nome completo.";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))
      next["email"] = "Digite um e-mail válido.";
    if (password && !isPasswordValid(password))
      next["password"] = "Sua senha ainda não atende aos requisitos abaixo.";
    if (password && confirmPassword && password !== confirmPassword)
      next["confirmPassword"] = "As senhas não coincidem.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!validate()) {
      toast.error("Confira os campos destacados.");
      return;
    }
    setLoading(true);
    void trackEvent({ data: { name: "signup_started" } });
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { full_name: name },
      },
    });
    setLoading(false);
    if (error) {
      const raw = error.message.toLowerCase();
      const message = raw.includes("registered") || raw.includes("already")
        ? "Este e-mail já está cadastrado."
        : raw.includes("weak") || raw.includes("pwned") || raw.includes("leak") || raw.includes("compromis")
          ? "Essa senha é muito comum e já apareceu em vazamentos. Escolha outra senha."
          : raw.includes("characters") || raw.includes("should be at least")
            ? "Use uma senha com pelo menos 8 caracteres."
            : raw.includes("password")
              ? "Não conseguimos aceitar essa senha. Tente outra combinação de letras, números e símbolos."
              : raw.includes("email")
                ? "Digite um e-mail válido."
                : "Não conseguimos criar sua conta agora. Tente novamente.";
      setErrors({ form: message });
      toast.error(message);
      return;
    }
    setErrors({});
    void trackEvent({ data: { name: "signup_completed" } });
    if (data.session) {
      navigate({ to: "/app", replace: true });
      return;
    }
    setSent(true);
  }

  async function handleGoogle() {
    void trackEvent({ data: { name: "signup_started" } });
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/auth/callback`,
    });
    if (result.error) {
      toast.error("Não conseguimos criar sua conta com o Google agora. Tente novamente.");
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/app", replace: true });
  }

  if (sent) {
    return (
      <AuthShell
        title="Confirme seu e-mail"
        description={`Enviamos um link de confirmação para ${email}. Abra o e-mail para ativar sua conta e começar o teste grátis.`}
      >
        <p className="text-sm text-muted-foreground">
          Não recebeu? Verifique a caixa de spam ou tente criar a conta novamente em alguns minutos.
        </p>
        <Button asChild variant="outline" className="mt-5 w-full">
          <Link to="/entrar">Ir para o login</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Criar conta grátis"
      description="7 dias de teste. Sem cartão para começar."
      footer={
        <p>
          Já tem conta?{" "}
          <Link to="/entrar" className="font-medium text-primary underline-offset-4 hover:underline">
            Entrar
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {errors["form"] ? (
          <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground">
            {errors["form"]}
          </p>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="nome">Nome completo</Label>
          <Input
            id="nome"
            autoComplete="name"
            aria-invalid={Boolean(errors["name"])}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          {errors["name"] ? <p className="text-xs text-destructive">{errors["name"]}</p> : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors["email"])}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {errors["email"] ? <p className="text-xs text-destructive">{errors["email"]}</p> : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="senha">Senha</Label>
          <PasswordInput
            id="senha"
            autoComplete="new-password"
            aria-invalid={Boolean(errors["password"])}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {errors["password"] ? (
            <p className="text-xs text-destructive">{errors["password"]}</p>
          ) : null}
          <PasswordRequirements password={password} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmar-senha">Confirmar senha</Label>
          <PasswordInput
            id="confirmar-senha"
            autoComplete="new-password"
            aria-invalid={Boolean(errors["confirmPassword"])}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
          {errors["confirmPassword"] ? (
            <p className="text-xs text-destructive">{errors["confirmPassword"]}</p>
          ) : null}
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Criando conta..." : "Criar minha conta"}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> ou <span className="h-px flex-1 bg-border" />
      </div>

      <Button type="button" variant="outline" className="w-full" onClick={handleGoogle}>
        Continuar com Google
      </Button>

      <p className="mt-5 text-xs text-muted-foreground">
        Ao criar a conta você concorda com os{" "}
        <Link to="/termos" className="underline underline-offset-4">
          Termos de uso
        </Link>{" "}
        e a{" "}
        <Link to="/privacidade" className="underline underline-offset-4">
          Política de privacidade
        </Link>
        .
      </p>
    </AuthShell>
  );
}
