import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/app/states";
import { PasswordRequirements, isPasswordValid } from "@/components/auth/password-requirements";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { useSession } from "@/hooks/use-session";
import { useWorkspace, useRefreshWorkspace } from "@/hooks/use-workspace";
import { supabase } from "@/integrations/supabase/client";
import { getMyProfilePhoto, uploadMedia } from "@/lib/media.functions";
import { validateProfileImageFile } from "@/lib/profile-image";
import { UserProfileAvatar } from "@/components/app/user-profile-avatar";
import { formatDate, formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/app/perfil")({
  head: () => ({
    meta: [
      { title: "Meu perfil — Vendra" },
      { name: "description", content: "Gerencie seus dados, contato, empresa e senha da conta." },
      { property: "og:title", content: "Meu perfil — Vendra" },
      {
        property: "og:description",
        content: "Gerencie seus dados, contato, empresa e senha da conta.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

const roleLabels: Record<string, string> = {
  owner: "Dono da conta",
  admin: "Administrador",
  member: "Equipe",
};

const whatsappLabels: Record<string, string> = {
  not_configured: "Não configurado",
  awaiting_credentials: "Aguardando dados",
  connecting: "Conectando",
  connected: "Conectado",
  error: "Com erro",
  disconnected: "Desconectado",
};

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-2 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}

function ProfilePage() {
  const { user } = useSession();
  const { data: workspace } = useWorkspace();
  const refreshWorkspace = useRefreshWorkspace();
  const organizationId = workspace?.organization?.id;
  const canEditCompany = workspace?.role === "owner" || workspace?.role === "admin";
  const queryClient = useQueryClient();
  const upload = useServerFn(uploadMedia);
  const fetchPhoto = useServerFn(getMyProfilePhoto);

  const profile = useQuery({
    queryKey: ["profile", user?.id],
    enabled: Boolean(user?.id),
    refetchInterval: 240_000,
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, email, avatar_url, phone, last_login_at, created_at")
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw new Error("Não conseguimos carregar seus dados.");
      return data ? { ...data, avatar_url: await fetchPhoto() } : null;
    },
  });

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile.data) {
      setName(profile.data.full_name ?? "");
      setPhone(profile.data.phone ?? "");
    }
  }, [profile.data]);

  useEffect(() => {
    if (workspace?.organization?.name) setCompany(workspace.organization.name);
  }, [workspace?.organization?.name]);

  async function saveProfile() {
    if (!user || !organizationId) return;
    setSaving(true);
    setNotice(null);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: name, phone: phone || null, updated_at: new Date().toISOString() })
        .eq("id", user.id);
      if (error) throw new Error("Não conseguimos salvar seus dados.");

      if (canEditCompany && company && company !== workspace?.organization?.name) {
        const { error: orgError } = await supabase
          .from("organizations")
          .update({ name: company })
          .eq("id", organizationId);
        if (orgError) throw new Error("Não conseguimos salvar o nome da empresa.");
      }

      if (avatarPreview?.startsWith("data:")) {
        await upload({
          data: { organizationId, entity: "profile", entityId: user.id, dataUrl: avatarPreview },
        });
        setAvatarPreview(null);
      }
      setNotice("Dados atualizados.");
      void queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
      void refreshWorkspace();
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Não conseguimos salvar. Tente novamente.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function changePassword() {
    if (!password) return;
    setSaving(true);
    setNotice(null);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) {
      const raw = error.message.toLowerCase();
      setNotice(
        raw.includes("weak") ||
          raw.includes("pwned") ||
          raw.includes("leak") ||
          raw.includes("compromis")
          ? "Essa senha é muito comum e já apareceu em vazamentos. Escolha outra senha."
          : raw.includes("characters") || raw.includes("should be at least")
            ? "Use uma senha com pelo menos 8 caracteres."
            : "Não conseguimos trocar a senha agora. Tente outra combinação de letras, números e símbolos.",
      );
      return;
    }
    setPassword("");
    setNotice("Senha alterada com sucesso.");
  }

  const avatarUrl = avatarPreview ?? profile.data?.avatar_url ?? null;
  const access = workspace?.access;
  const plan = workspace?.subscription?.plans;

  return (
    <div>
      <PageHeader
        title="Meu perfil"
        description="Seus dados, contato e informações da sua conta."
      />

      <section className="mb-6 rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Dados pessoais</h2>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <UserProfileAvatar
            name={name}
            email={profile.data?.email ?? null}
            url={avatarUrl}
            className="size-16 text-xl"
          />
          <div className="min-w-0 flex-1 space-y-2">
            <Label htmlFor="avatar">Foto de perfil</Label>
            <Input
              id="avatar"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                try {
                  validateProfileImageFile(file);
                } catch (error) {
                  setNotice(error instanceof Error ? error.message : "Escolha outra imagem.");
                  event.target.value = "";
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => setAvatarPreview(String(reader.result));
                reader.onerror = () =>
                  setNotice("Não conseguimos ler a imagem. Escolha outro arquivo.");
                reader.readAsDataURL(file);
              }}
            />
            <p className="text-xs text-muted-foreground">PNG, JPG, WEBP ou GIF de até 5 MB.</p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="fullName">Seu nome</Label>
            <Input id="fullName" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Telefone para contato</Label>
            <Input
              id="phone"
              inputMode="tel"
              placeholder="(11) 99999-9999"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">E-mail de acesso</Label>
            <Input id="email" value={profile.data?.email ?? user?.email ?? ""} disabled />
          </div>
          <div className="space-y-2">
            <Label htmlFor="company">Nome da empresa</Label>
            <Input
              id="company"
              value={company}
              disabled={!canEditCompany}
              onChange={(event) => setCompany(event.target.value)}
            />
            {!canEditCompany ? (
              <p className="text-xs text-muted-foreground">
                Só o dono da conta pode mudar o nome da empresa.
              </p>
            ) : null}
          </div>
        </div>

        <Button
          className="mt-4"
          onClick={() => void saveProfile()}
          loading={saving}
          loadingText="Salvando…"
          disabled={!organizationId}
        >
          Salvar alterações
        </Button>
      </section>

      <section className="mb-6 rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Sua conta</h2>
        <div className="mt-2">
          <InfoRow label="Empresa" value={workspace?.organization?.name ?? "—"} />
          <InfoRow label="Sua função" value={roleLabels[workspace?.role ?? ""] ?? "—"} />
          <InfoRow label="Plano" value={plan?.name ?? "Sem plano"} />
          <InfoRow label="Situação" value={access?.title ?? "—"} />
          {access?.trialEndsAt ? (
            <InfoRow label="Teste grátis até" value={formatDate(access.trialEndsAt)} />
          ) : null}
          {access?.currentPeriodEnd ? (
            <InfoRow label="Próxima cobrança" value={formatDate(access.currentPeriodEnd)} />
          ) : null}
          <InfoRow
            label="WhatsApp"
            value={
              whatsappLabels[workspace?.whatsapp?.status ?? "not_configured"] ?? "Não configurado"
            }
          />
          <InfoRow label="Cliente desde" value={formatDate(profile.data?.created_at)} />
          <InfoRow label="Último acesso" value={formatDateTime(profile.data?.last_login_at)} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/app/assinatura">Ver assinatura</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/app/configuracoes">Configurações da empresa</Link>
          </Button>
        </div>
      </section>

      <section className="mb-6 rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Senha</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Escolha uma nova senha para entrar na sua conta.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="w-full max-w-sm space-y-2">
            <Label htmlFor="newPassword">Nova senha</Label>
            <PasswordInput
              id="newPassword"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
            />
            <PasswordRequirements password={password} />
          </div>
          <Button
            variant="outline"
            onClick={() => void changePassword()}
            loading={saving}
            loadingText="Alterando…"
            disabled={saving || !isPasswordValid(password)}
          >
            Trocar senha
          </Button>
        </div>
      </section>

      {notice ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
