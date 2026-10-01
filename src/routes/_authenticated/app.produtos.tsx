import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Package } from "lucide-react";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { useState } from "react";
import { uploadMedia, removeMedia } from "@/lib/media.functions";

import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/hooks/use-workspace";
import { formatBRL } from "@/lib/format";
import {
  archiveProduct,
  duplicateProduct,
  restoreProduct,
  listProducts,
  saveProduct,
} from "@/lib/products.functions";

export const Route = createFileRoute("/_authenticated/app/produtos")({
  component: ProductsPage,
});

type FormState = {
  id?: string;
  name: string;
  description: string;
  price: string;
  promo: string;
  payment_link: string;
  category: string;
  image_url: string;
  status: "active" | "draft" | "archived";
};

type Tab = "active" | "archived" | "all";
const tabs: { value: Tab; label: string }[] = [
  { value: "active", label: "Ativos" },
  { value: "archived", label: "Arquivados" },
  { value: "all", label: "Todos" },
];

const emptyForm: FormState = {
  name: "",
  description: "",
  price: "",
  promo: "",
  payment_link: "",
  category: "",
  image_url: "",
  status: "active",
};

function toCents(value: string) {
  const parsed = Number(value.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}

function ProductsPage() {
  const { data: workspace } = useWorkspace();
  const organizationId = workspace?.organization?.id;
  const queryClient = useQueryClient();

  const fetchProducts = useServerFn(listProducts);
  const persist = useServerFn(saveProduct);
  const archive = useServerFn(archiveProduct);
  const restore = useServerFn(restoreProduct);
  const [tab, setTab] = useState<Tab>("active");
  const [pendingAction, setPendingAction] = useState<
    { kind: "archive" | "restore"; id: string; name: string } | null
  >(null);
  const duplicate = useServerFn(duplicateProduct);
  const upload = useServerFn(uploadMedia);
  const removeImage = useServerFn(removeMedia);

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);

  const products = useQuery({
    queryKey: ["products", organizationId, search, tab],
    enabled: Boolean(organizationId),
    queryFn: () =>
      fetchProducts({ data: { organizationId: organizationId!, search, status: tab } }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["products"] });
    void queryClient.invalidateQueries({ queryKey: ["workspace"] });
  };

  const save = useMutation({
    mutationFn: async () => {
      const result = await persist({
        data: {
          ...(form.id ? { id: form.id } : {}),
          organizationId: organizationId!,
          name: form.name,
          description: form.description || null,
          price_cents: toCents(form.price),
          promo_price_cents: form.promo ? toCents(form.promo) : null,
          payment_link: form.payment_link || null,
          category: form.category || null,
          sku: null,
          image_url: form.image_url.startsWith("data:") ? null : form.image_url || null,
          status: form.status,
          is_available: true,
          extra_info: null,
        },
      });
      if (form.image_url.startsWith("data:")) {
        await upload({ data: { organizationId: organizationId!, entity: "product", entityId: result.id, dataUrl: form.image_url } });
      }
      return result;
    },
    onSuccess: () => {
      setOpen(false);
      setForm(emptyForm);
      setError(null);
      invalidate();
    },
    onError: (mutationError: Error) => setError(mutationError.message),
  });

  return (
    <div>
      <PageHeader
        title="Produtos"
        description="Seu vendedor só fala do que estiver cadastrado aqui."
        action={
          <Button
            onClick={() => {
              setForm(emptyForm);
              setError(null);
              setOpen(true);
            }}
          >
            Adicionar produto
          </Button>
        }
      />

      <div role="tablist" aria-label="Filtrar produtos" className="mb-3 inline-flex rounded-lg border border-border bg-card p-1">
        {tabs.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            onClick={() => setTab(item.value)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === item.value ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <Input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Buscar por nome"
        className="mb-4 max-w-sm"
        aria-label="Buscar produtos"
      />

      {products.isLoading ? (
        <LoadingState />
      ) : products.isError ? (
        <ErrorState
          title="Não conseguimos carregar seus produtos."
          onRetry={() => void products.refetch()}
        />
      ) : !products.data?.length ? (
        <EmptyState
          icon={<Package className="size-8" aria-hidden />}
          title={tab === "archived" ? "Nenhum produto arquivado." : "Nenhum produto cadastrado."}
          description={
            tab === "archived"
              ? "Produtos arquivados aparecem aqui e podem ser restaurados quando quiser."
              : "Cadastre o que você vende para que seu vendedor possa recomendar e enviar o link de pagamento."
          }
          action={tab === "archived" ? undefined : <Button onClick={() => setOpen(true)}>Adicionar produto</Button>}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {products.data.map((product) => (
            <li key={product.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                {product.image_url ? (
                  <img src={product.image_url} alt="" className="mr-3 size-16 rounded-lg object-cover" />
                ) : (
                  <div className="mr-3 grid size-16 place-items-center rounded-lg bg-muted text-xs text-muted-foreground">Sem foto</div>
                )}
                <div className="flex-1">
                  <p className="font-medium text-foreground">
                    {product.name}
                    {product.status === "archived" ? (
                      <span className="ml-2 rounded-full border border-border px-1.5 py-0.5 align-middle text-[10px] uppercase tracking-wide text-muted-foreground">
                        Arquivado
                      </span>
                    ) : product.status === "draft" ? (
                      <span className="ml-2 rounded-full border border-border px-1.5 py-0.5 align-middle text-[10px] uppercase tracking-wide text-muted-foreground">
                        Rascunho
                      </span>
                    ) : null}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {product.promo_price_cents
                      ? `${formatBRL(product.promo_price_cents)} (de ${formatBRL(product.price_cents)})`
                      : formatBRL(product.price_cents)}
                  </p>
                </div>
              </div>
              {product.description ? (
                <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{product.description}</p>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setForm({
                      id: product.id,
                      name: product.name,
                      description: product.description ?? "",
                      price: String(product.price_cents / 100).replace(".", ","),
                      promo: product.promo_price_cents
                        ? String(product.promo_price_cents / 100).replace(".", ",")
                        : "",
                      payment_link: product.payment_link ?? "",
                      category: product.category ?? "",
                      image_url: product.image_url ?? "",
                      status: product.status,
                    });
                    setError(null);
                    setOpen(true);
                  }}
                >
                  Editar
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await duplicate({ data: { id: product.id, organizationId: organizationId! } });
                    invalidate();
                  }}
                >
                  Duplicar
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setPendingAction({
                      kind: product.status === "archived" ? "restore" : "archive",
                      id: product.id,
                      name: product.name,
                    })
                  }
                >
                  {product.status === "archived" ? "Restaurar produto" : "Arquivar"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onOpenChange={(value) => !value && setPendingAction(null)}
        title={pendingAction?.kind === "restore" ? "Restaurar produto?" : "Arquivar produto?"}
        description={
          pendingAction?.kind === "restore"
            ? `"${pendingAction.name}" volta para os produtos ativos e fica disponível para o Vendedor IA.`
            : "O produto deixará de aparecer entre os produtos ativos, mas poderá ser restaurado posteriormente."
        }
        confirmLabel={pendingAction?.kind === "restore" ? "Restaurar" : "Arquivar"}
        onConfirm={async () => {
          if (!pendingAction) return;
          const payload = { data: { id: pendingAction.id, organizationId: organizationId! } };
          if (pendingAction.kind === "restore") await restore(payload);
          else await archive(payload);
          setPendingAction(null);
          invalidate();
        }}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? "Editar produto" : "Adicionar produto"}</DialogTitle>
            <DialogDescription>
              Informe apenas dados reais: seu vendedor nunca inventa preço ou disponibilidade.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="productImage">Foto do produto</Label>
                          <div className="flex items-center gap-3">
                            {form.image_url ? <img src={form.image_url} alt="Prévia do produto" className="size-16 rounded-lg object-cover" /> : <div className="grid size-16 place-items-center rounded-lg bg-muted text-xs text-muted-foreground">Sem foto</div>}
                            <Input
                              id="productImage"
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/gif"
                              onChange={(event) => {
                                const file = event.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = () => setForm((current) => ({ ...current, image_url: String(reader.result) }));
                                reader.readAsDataURL(file);
                              }}
                            />
                            {form.id && form.image_url ? <Button type="button" size="sm" variant="ghost" onClick={() => { void removeImage({ data: { organizationId: organizationId!, entity: "product", entityId: form.id! } }); setForm({ ...form, image_url: "" }); }}>Remover</Button> : null}
                          </div>
                        </div>
            <div className="space-y-2">
              <Label htmlFor="name">Nome</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Descrição</Label>
              <Textarea
                id="description"
                rows={3}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="price">Preço (R$)</Label>
                <Input
                  id="price"
                  inputMode="decimal"
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: event.target.value })}
                  placeholder="99,90"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="promo">Preço promocional (opcional)</Label>
                <Input
                  id="promo"
                  inputMode="decimal"
                  value={form.promo}
                  onChange={(event) => setForm({ ...form, promo: event.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment_link">Link de pagamento (opcional)</Label>
              <Input
                id="payment_link"
                value={form.payment_link}
                onChange={(event) => setForm({ ...form, payment_link: event.target.value })}
                placeholder="https://"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Categoria (opcional)</Label>
              <Input
                id="category"
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              />
            </div>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => save.mutate()}
              disabled={save.isPending || form.name.trim().length < 2}
            >
              {save.isPending ? "Salvando…" : "Salvar alterações"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
