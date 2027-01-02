import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Package } from "lucide-react";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { useState } from "react";
import { toast } from "sonner";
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
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/hooks/use-workspace";
import { formatBRL } from "@/lib/format";
import { ProductMediaPanel } from "@/components/app/product-media-panel";
import { MenuImportDialog } from "@/components/app/menu-import-dialog";
import { readImageFile } from "@/lib/image-upload";
import { SafeImage } from "@/components/app/safe-image";
import {
  archiveProduct,
  deleteProducts,
  duplicateProduct,
  restoreProduct,
  listProducts,
  saveProduct,
} from "@/lib/products.functions";

export const Route = createFileRoute("/_authenticated/app/produtos")({
  head: () => ({
    meta: [
      { title: "Produtos — Vendra" },
      {
        name: "description",
        content: "Gerencie o catálogo e os preços reais dos produtos da sua empresa.",
      },
      { property: "og:title", content: "Produtos — Vendra" },
      {
        property: "og:description",
        content: "Gerencie o catálogo e os preços reais dos produtos da sua empresa.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProductsPage,
});

type PriceOption = { label: string; price: string; payment_link: string };

type FormState = {
  id?: string;
  name: string;
  description: string;
  price: string;
  promo: string;
  payment_link: string;
  options: PriceOption[];
  category: string;
  image_url: string;
  status: "active" | "draft" | "archived";
  is_available: boolean;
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
  options: [],
  category: "",
  image_url: "",
  status: "active",
  is_available: true,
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
  const removeProducts = useServerFn(deleteProducts);
  const [selected, setSelected] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<{ ids: string[]; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [tab, setTab] = useState<Tab>("active");
  const [pendingAction, setPendingAction] = useState<{
    kind: "archive" | "restore";
    id: string;
    name: string;
  } | null>(null);
  const duplicate = useServerFn(duplicateProduct);
  const upload = useServerFn(uploadMedia);
  const removeImage = useServerFn(removeMedia);
  const duplicateMutation = useMutation({
    mutationFn: (productId: string) =>
      duplicate({ data: { id: productId, organizationId: organizationId! } }),
    onSuccess: () => {
      toast.success("Produto duplicado.");
      invalidate();
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  });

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
          price_options: form.options.map((option) => ({
            label: option.label,
            price_cents: toCents(option.price),
            payment_link: option.payment_link || null,
          })),
          promo_price_cents: form.promo ? toCents(form.promo) : null,
          payment_link: form.payment_link || null,
          category: form.category || null,
          sku: null,
          image_url: form.image_url.startsWith("data:") ? null : form.image_url || null,
          status: form.status,
          is_available: form.is_available,
          extra_info: null,
        },
      });
      if (form.image_url.startsWith("data:")) {
        await upload({
          data: {
            organizationId: organizationId!,
            entity: "product",
            entityId: result.id,
            dataUrl: form.image_url,
          },
        });
      }
      return result;
    },
    onSuccess: () => {
      setOpen(false);
      setForm(emptyForm);
      setError(null);
      toast.success("Produto salvo.");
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
          <div className="flex flex-wrap gap-2">
            <MenuImportDialog organizationId={organizationId} />
            <Button
              onClick={() => {
                setForm(emptyForm);
                setError(null);
                setOpen(true);
              }}
            >
              Adicionar produto
            </Button>
          </div>
        }
      />

      <div
        role="tablist"
        aria-label="Filtrar produtos"
        className="mb-3 inline-flex rounded-lg border border-border bg-card p-1"
      >
        {tabs.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            onClick={() => setTab(item.value)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === item.value
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground"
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
          action={
            tab === "archived" ? undefined : (
              <Button onClick={() => setOpen(true)}>Adicionar produto</Button>
            )
          }
        />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <label className="flex items-center gap-2 text-muted-foreground">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={selected.length > 0 && selected.length === products.data.length}
                onChange={(event) =>
                  setSelected(event.target.checked ? products.data!.map((p) => p.id) : [])
                }
              />
              Selecionar todos
            </label>
            {selected.length ? (
              <Button
                size="sm"
                variant="destructive"
                onClick={() =>
                  setDeleteTarget({ ids: selected, label: `${selected.length} produto(s)` })
                }
              >
                Excluir selecionados ({selected.length})
              </Button>
            ) : null}
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {products.data.map((product) => (
              <li key={product.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <input
                    type="checkbox"
                    aria-label={`Selecionar ${product.name}`}
                    className="mt-1 size-4 accent-primary"
                    checked={selected.includes(product.id)}
                    onChange={(event) =>
                      setSelected((prev) =>
                        event.target.checked
                          ? [...prev, product.id]
                          : prev.filter((id) => id !== product.id),
                      )
                    }
                  />
                  <SafeImage
                    src={product.image_url}
                    alt={`Foto de ${product.name}`}
                    className="mr-3 size-16 shrink-0 rounded-lg"
                    fallback={<span className="text-xs">Sem foto</span>}
                  />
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
                      {Array.isArray(product.price_options) && product.price_options.length
                        ? (product.price_options as { label: string; price_cents: number }[])
                            .map((option) => `${option.label}: ${formatBRL(option.price_cents)}`)
                            .join(" · ")
                        : product.promo_price_cents
                          ? `${formatBRL(product.promo_price_cents)} (de ${formatBRL(product.price_cents)})`
                          : formatBRL(product.price_cents)}
                    </p>
                  </div>
                </div>
                {product.description ? (
                  <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                    {product.description}
                  </p>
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
                        options: (Array.isArray(product.price_options)
                          ? (product.price_options as {
                              label: string;
                              price_cents: number;
                              payment_link: string | null;
                            }[])
                          : []
                        ).map((option) => ({
                          label: option.label,
                          price: String(option.price_cents / 100).replace(".", ","),
                          payment_link: option.payment_link ?? "",
                        })),
                        category: product.category ?? "",
                        image_url: product.image_url ?? "",
                        status: product.status,
                        is_available: product.is_available,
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
                    loading={
                      duplicateMutation.isPending && duplicateMutation.variables === product.id
                    }
                    loadingText="Duplicando…"
                    onClick={() => duplicateMutation.mutate(product.id)}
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
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setDeleteTarget({ ids: [product.id], label: product.name })}
                  >
                    Excluir
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(value) => !value && setDeleteTarget(null)}
        destructive
        pending={deleting}
        title={
          deleteTarget && deleteTarget.ids.length > 1
            ? `Excluir ${deleteTarget.ids.length} produtos?`
            : "Excluir este produto?"
        }
        description="Esta ação removerá o produto do catálogo. Registros históricos de vendas e conversas poderão ser preservados para manter a integridade do sistema."
        confirmLabel="Excluir produto"
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await removeProducts({
              data: { organizationId: organizationId!, ids: deleteTarget.ids },
            });
            toast.success(
              deleteTarget.ids.length > 1 ? "Produtos excluídos." : "Produto excluído.",
            );
            setSelected((prev) => prev.filter((id) => !deleteTarget.ids.includes(id)));
            setDeleteTarget(null);
            invalidate();
          } catch {
            toast.error("Não conseguimos excluir. Tente novamente.");
          } finally {
            setDeleting(false);
          }
        }}
      />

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
        pending={archiving}
        onConfirm={async () => {
          if (!pendingAction) return;
          setArchiving(true);
          const payload = { data: { id: pendingAction.id, organizationId: organizationId! } };
          try {
            if (pendingAction.kind === "restore") await restore(payload);
            else await archive(payload);
            toast.success(
              pendingAction.kind === "restore" ? "Produto restaurado." : "Produto arquivado.",
            );
            setPendingAction(null);
            invalidate();
          } catch (mutationError) {
            toast.error(
              mutationError instanceof Error
                ? mutationError.message
                : "Não conseguimos concluir a ação.",
            );
          } finally {
            setArchiving(false);
          }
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
                <SafeImage
                  src={form.image_url || null}
                  alt="Prévia do produto"
                  fit="contain"
                  className="size-16 shrink-0 rounded-lg"
                  fallback={<span className="text-xs">Sem foto</span>}
                />
                <Input
                  id="productImage"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    try {
                      setError(null);
                      const image = await readImageFile(file);
                      setForm((current) => ({ ...current, image_url: image }));
                    } catch (imageError) {
                      setError(
                        imageError instanceof Error
                          ? imageError.message
                          : "Não conseguimos preparar a imagem.",
                      );
                    } finally {
                      event.target.value = "";
                    }
                  }}
                />
                {form.id && form.image_url ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      void removeImage({
                        data: {
                          organizationId: organizationId!,
                          entity: "product",
                          entityId: form.id!,
                        },
                      });
                      setForm({ ...form, image_url: "" });
                    }}
                  >
                    Remover
                  </Button>
                ) : null}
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
            {form.options.length === 0 ? (
              <>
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
              </>
            ) : null}
            <div className="space-y-3 rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium">Vários preços (planos, tamanhos, versões)</p>
                <p className="text-xs text-muted-foreground">
                  Ex.: Start 49,90, Pro 99,90, Scale 199,90. Ao adicionar, o preço único deixa de valer.
                </p>
              </div>
              {form.options.map((option, index) => {
                const update = (patch: Partial<PriceOption>) =>
                  setForm((current) => ({
                    ...current,
                    options: current.options.map((item, i) =>
                      i === index ? { ...item, ...patch } : item,
                    ),
                  }));
                return (
                  <div key={index} className="space-y-2 rounded-md border border-border p-2">
                    <Input
                      aria-label="Nome da opção"
                      placeholder="Nome (ex.: Pro)"
                      value={option.label}
                      onChange={(event) => update({ label: event.target.value })}
                    />
                    <Input
                      aria-label="Preço da opção"
                      inputMode="decimal"
                      placeholder="Preço (ex.: 99,90)"
                      value={option.price}
                      onChange={(event) => update({ price: event.target.value })}
                    />
                    <Input
                      aria-label="Link de pagamento da opção"
                      placeholder="Link de pagamento (opcional)"
                      value={option.payment_link}
                      onChange={(event) => update({ payment_link: event.target.value })}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          options: current.options.filter((_, i) => i !== index),
                        }))
                      }
                    >
                      Remover opção
                    </Button>
                  </div>
                );
              })}
              {form.options.length < 10 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      options: [...current.options, { label: "", price: "", payment_link: "" }],
                    }))
                  }
                >
                  Adicionar opção de preço
                </Button>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Categoria (opcional)</Label>
              <Input
                id="category"
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              />
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
              <div>
                <Label htmlFor="productAvailable">Disponível para venda</Label>
                <p className="text-xs text-muted-foreground">
                  Desative para o Vendedor IA não recomendar nem oferecer este produto.
                </p>
              </div>
              <Switch
                id="productAvailable"
                checked={form.is_available}
                onCheckedChange={(checked) =>
                  setForm((current) => ({ ...current, is_available: checked }))
                }
                aria-label="Produto disponível para venda"
              />
            </div>
            {form.id && organizationId ? (
              <ProductMediaPanel organizationId={organizationId} productId={form.id} />
            ) : (
              <p className="text-xs text-muted-foreground">
                Salve o produto para cadastrar várias fotos, vídeos e documentos.
              </p>
            )}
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
              loading={save.isPending}
              loadingText="Salvando produto…"
              disabled={save.isPending || form.name.trim().length < 2}
            >
              Salvar alterações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
