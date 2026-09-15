import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSession } from "@/hooks/use-session";
import { useWorkspace } from "@/hooks/use-workspace";
import { supabase } from "@/integrations/supabase/client";
import { uploadMedia } from "@/lib/media.functions";

export const Route = createFileRoute("/_authenticated/app/perfil")({
  head: () => ({
    meta: [
      { title: "Meu perfil — Vendra" },
      { name: "description", content: "Gerencie seu nome, foto e senha da conta." },
      { property: "og:title", content: "Meu perfil — Vendra" },
      { property: "og:description", content: "Gerencie seu nome, foto e senha da conta." },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = useSession();
  const { data: workspace } = useWorkspace();
  const organizationId = workspace?.organization?.id;
  const queryClient = useQueryClient();
  const upload = useServerFn(uploadMedia);

  const profile = useQuery({
    queryKey: ["profile", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, email, avatar_url")
        .eq("id", user!.id)
        .maybeSingle();
      return data;
    },
  });

  const [name, setName] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile.data) setName(profile.data.full_name ?? "");
  }, [profile.data]);

  async function saveProfile() {
    if (!user || !organizationId) return;
    setSaving(true);
    setNotice(null);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: name, updated_at: new Date().toISOString() })
        .eq("id", user.id);
      if (error) throw new Error("Não conseguimos salvar seu nome.");
      if (avatarPreview?.startsWith("data:")) {
        await upload({ data: { organizationId, entity: "profile", entityId: user.id, dataUrl: avatarPreview } });
      }
      setNotice("Perfil atualizado.");
      setAvatarPreview(null);
      void queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não conseguimos salvar. Tente novamente.");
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
      setNotice("Não conseguimos trocar a senha. Use pelo menos 6 caracteres.");
      return;
    }
    setPassword("");
    setNotice("Senha alterada com sucesso.");
  }

  const avatarUrl = avatarPreview ?? profile.data?.avatar_url ?? null;
  const initials = (name || profile.data?.email || "?").slice(0, 1).toUpperCase();

  return (
    <div>
      <PageHeader title="Meu perfil" description="Seus dados de acesso e como você aparece na conta." />

      <section className="mb-6 rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Dados pessoais</h2>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {avatarUrl ? (
            <img src={avatarUrl} alt="Sua foto de perfil" className="size-16 rounded-full object-cover" />
          ) : (
            <span className="grid size-16 place-items-center rounded-full bg-muted text-xl font-semibold">
              {initials}
            </span>
          )}
          <div className="space-y-2">
            <Label htmlFor="avatar">Foto de perfil</Label>
            <Input
              id="avatar"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setAvatarPreview(String(reader.result));
                reader.readAsDataURL(file);
              }}
            />
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="fullName">Seu nome</Label>
            <Input id="fullName" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">E-mail de acesso</Label>
            <Input id="email" value={profile.data?.email ?? user?.email ?? ""} disabled />
          </div>
        </div>

        <Button className="mt-4" onClick={() => void saveProfile()} disabled={saving || !organizationId}>
          {saving ? "Salvando…" : "Salvar perfil"}
        </Button>
      </section>

      <section className="mb-6 rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Senha</h2>
        <p className="mt-1 text-sm text-muted-foreground">Escolha uma nova senha para entrar na sua conta.</p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="w-full max-w-sm space-y-2">
            <Label htmlFor="newPassword">Nova senha</Label>
            <Input
              id="newPassword"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
            />
          </div>
          <Button variant="outline" onClick={() => void changePassword()} disabled={saving || password.length < 6}>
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
