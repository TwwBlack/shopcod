import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth/callback")({
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Entrando — Vendra" },
      { name: "description", content: "Finalizando seu acesso à conta Vendra." },
      { property: "og:title", content: "Entrando — Vendra" },
      { property: "og:description", content: "Finalizando seu acesso." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthCallback,
});

function readTokens() {
  if (typeof window === "undefined") return null;
  const search = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const accessToken = search.get("access_token") ?? hash.get("access_token");
  const refreshToken = search.get("refresh_token") ?? hash.get("refresh_token");
  if (!accessToken || !refreshToken) return null;
  return { access_token: accessToken, refresh_token: refreshToken };
}

function AuthCallback() {
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    async function finish() {
      const tokens = readTokens();
      if (tokens) {
        const { error } = await supabase.auth.setSession(tokens);
        if (!active) return;
        if (error) {
          setFailed(true);
          return;
        }
        window.history.replaceState(null, "", "/auth/callback");
        navigate({ to: "/app", replace: true });
        return;
      }
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (data.session) {
        navigate({ to: "/app", replace: true });
        return;
      }
      setFailed(true);
    }
    void finish();
    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <AuthShell
      title={failed ? "Não conseguimos concluir o acesso" : "Entrando na sua conta..."}
      description={
        failed
          ? "O link de acesso expirou ou foi aberto em outro navegador. Tente entrar novamente."
          : "Só um instante enquanto preparamos seu painel."
      }
    >
      {failed ? (
        <Button className="w-full" onClick={() => navigate({ to: "/entrar", replace: true })}>
          Voltar para o login
        </Button>
      ) : null}
    </AuthShell>
  );
}
