import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowUp, Loader2, Paperclip, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatBytes,
  readFileAsDataUrl,
  readVideoDuration,
  validateMediaFile,
  validateVideoDuration,
  type UploadMediaKind,
} from "@/lib/media-validation";
import { MEDIA_ACCEPT, MEDIA_LIMITS } from "@/lib/multimodal";
import {
  listProductMedia,
  removeProductMedia,
  reorderProductMedia,
  saveProductMedia,
} from "@/lib/product-media.functions";

type CatalogKind = "image" | "video" | "menu" | "price_table" | "catalog";

const KIND_LABELS: Record<CatalogKind, string> = {
  image: "Foto",
  video: "Vídeo",
  menu: "Cardápio",
  price_table: "Tabela de preços",
  catalog: "Catálogo",
};

const MB = 1024 * 1024;

function uploadKindOf(kind: CatalogKind): UploadMediaKind {
  if (kind === "image") return "image";
  if (kind === "video") return "video";
  return "document";
}

function acceptFor(kind: CatalogKind) {
  if (kind === "image") return MEDIA_ACCEPT.image;
  if (kind === "video") return MEDIA_ACCEPT.video;
  return MEDIA_ACCEPT.document;
}

function labelFor(kind: string) {
  return KIND_LABELS[kind as CatalogKind] ?? "Arquivo";
}

export function ProductMediaPanel({
  organizationId,
  productId,
}: {
  organizationId: string;
  productId: string;
}) {
  const list = useServerFn(listProductMedia);
  const save = useServerFn(saveProductMedia);
  const remove = useServerFn(removeProductMedia);
  const reorderFn = useServerFn(reorderProductMedia);
  const queryClient = useQueryClient();

  const [kind, setKind] = useState<CatalogKind>("image");
  const [description, setDescription] = useState("");
  const [order, setOrder] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [target, setTarget] = useState<string | null>(null);

  const queryKey = ["product-media", organizationId, productId];
  const rows = useQuery({
    queryKey,
    queryFn: () => list({ data: { organizationId, productId } }),
  });
  const items = rows.data ?? [];

  const refresh = () => queryClient.invalidateQueries({ queryKey });

  function resetFileInput() {
    setFile(null);
    setInputKey((value) => value + 1);
  }

  async function checkFile(candidate: File, selectedKind: CatalogKind): Promise<string | null> {
    const uploadKind = uploadKindOf(selectedKind);
    const problem = validateMediaFile(candidate, uploadKind);
    if (problem) return problem;
    if (uploadKind === "video") return validateVideoDuration(await readVideoDuration(candidate));
    return null;
  }

  async function handleFile(candidate: File | null) {
    if (!candidate) {
      setFile(null);
      return;
    }
    const problem = await checkFile(candidate, kind);
    if (problem) {
      toast.error(problem);
      resetFileInput();
      return;
    }
    setFile(candidate);
  }

  async function handleKind(next: CatalogKind) {
    setKind(next);
    if (!file) return;
    const problem = await checkFile(file, next);
    if (problem) {
      toast.error(problem);
      resetFileInput();
    }
  }

  const upload = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Escolha um arquivo.");
      const problem = await checkFile(file, kind);
      if (problem) throw new Error(problem);
      const dataUrl = await readFileAsDataUrl(file);
      const requested = order.trim() === "" ? items.length : Number(order);
      const sortOrder = Number.isInteger(requested) ? Math.min(Math.max(requested, 0), 999) : items.length;
      return save({ data: { organizationId, productId, kind, description, sortOrder, dataUrl } });
    },
    onSuccess: async () => {
      toast.success("Arquivo adicionado.");
      resetFileInput();
      setDescription("");
      setOrder("");
      await refresh();
    },
  });

  const reorder = useMutation({
    mutationFn: (ids: string[]) => reorderFn({ data: { organizationId, productId, order: ids } }),
    onSuccess: () => toast.success("Ordem atualizada."),
    // Em caso de erro a lista volta ao que está salvo no servidor.
    onSettled: () => refresh(),
  });

  const deletion = useMutation({
    mutationFn: (id: string) => remove({ data: { organizationId, productId, id } }),
    onSuccess: async () => {
      toast.success("Arquivo removido.");
      setTarget(null);
      await refresh();
    },
    onError: () => setTarget(null),
  });

  function move(index: number, direction: -1 | 1) {
    const destination = index + direction;
    if (destination < 0 || destination >= items.length) return;
    const ids = items.map((row) => row.id);
    const moved = ids[index];
    const swapped = ids[destination];
    if (!moved || !swapped) return;
    ids[index] = swapped;
    ids[destination] = moved;
    reorder.mutate(ids);
  }

  const actionError = upload.error ?? reorder.error ?? deletion.error;
  const working = reorder.isPending || deletion.isPending;

  return (
    <section className="space-y-3 rounded-lg border border-border p-3">
      <h3 className="font-medium">Mídias do catálogo</h3>
      <p className="text-xs text-muted-foreground">
        Arquivos reais para o vendedor enviar quando o cliente pedir. Fotos até{" "}
        {Math.floor(MEDIA_LIMITS.imageBytes / MB)} MB, documentos até{" "}
        {Math.floor(MEDIA_LIMITS.documentBytes / MB)} MB e vídeos até{" "}
        {Math.floor(MEDIA_LIMITS.videoBytes / MB)} MB e {MEDIA_LIMITS.videoSeconds} segundos.
      </p>

      <div className="space-y-2">
        <Label htmlFor="catalogKind">Tipo de arquivo</Label>
        <select
          id="catalogKind"
          className="w-full rounded-md border border-input bg-background p-2 text-sm"
          value={kind}
          onChange={(event) => void handleKind(event.target.value as CatalogKind)}
        >
          {(Object.keys(KIND_LABELS) as CatalogKind[]).map((value) => (
            <option key={value} value={value}>
              {KIND_LABELS[value]}
            </option>
          ))}
        </select>

        <Label htmlFor="catalogDescription">Descrição do arquivo</Label>
        <Input
          id="catalogDescription"
          value={description}
          maxLength={300}
          onChange={(event) => setDescription(event.target.value)}
        />

        <Label htmlFor="catalogOrder">Ordem de envio (opcional)</Label>
        <Input
          id="catalogOrder"
          type="number"
          inputMode="numeric"
          min={0}
          max={999}
          value={order}
          placeholder={`Vazio = posição ${items.length + 1}`}
          onChange={(event) => setOrder(event.target.value)}
        />

        <Label htmlFor="catalogFile">Arquivo do catálogo</Label>
        <Input
          key={inputKey}
          id="catalogFile"
          type="file"
          accept={acceptFor(kind)}
          onChange={(event) => void handleFile(event.target.files?.[0] ?? null)}
        />
      </div>

      <Button
        type="button"
        variant="outline"
        disabled={!file || upload.isPending}
        onClick={() => upload.mutate()}
      >
        {upload.isPending ? (
          <>
            <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden />
            Salvando arquivo…
          </>
        ) : (
          "Adicionar arquivo"
        )}
      </Button>

      {actionError ? (
        <p role="alert" className="text-sm text-destructive">
          {actionError.message}
        </p>
      ) : null}

      {rows.isLoading ? (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando arquivos…
        </p>
      ) : rows.isError ? (
        <div role="alert" className="space-y-2 text-sm">
          <p className="text-destructive">Não conseguimos carregar os arquivos.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => void rows.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-md bg-muted/30 p-3 text-sm text-muted-foreground">
          Nenhum arquivo cadastrado. Adicione fotos, vídeos ou cardápios para o vendedor enviar
          quando o cliente pedir.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((row, index) => (
            <li key={row.id} className="min-w-0 space-y-2 rounded-md bg-muted/30 p-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium">
                    {row.description || "Arquivo do produto"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {labelFor(row.kind)} · posição {index + 1} de {items.length} ·{" "}
                    {formatBytes(row.size_bytes)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Mover para cima: ${row.description || labelFor(row.kind)}`}
                    disabled={index === 0 || working}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp className="size-4" aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Mover para baixo: ${row.description || labelFor(row.kind)}`}
                    disabled={index === items.length - 1 || working}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown className="size-4" aria-hidden />
                  </Button>
                </div>
              </div>

              {row.url && row.mime_type.startsWith("image/") ? (
                <img
                  src={row.url}
                  alt={row.description || "Mídia do produto"}
                  width={240}
                  height={160}
                  loading="lazy"
                  className="max-h-40 w-full rounded-md object-contain"
                />
              ) : row.url && row.kind === "video" ? (
                <video
                  src={row.url}
                  controls
                  playsInline
                  preload="metadata"
                  className="max-h-40 w-full rounded-md bg-black"
                />
              ) : row.url ? (
                <a
                  href={row.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm text-primary underline"
                >
                  <Paperclip className="size-4" aria-hidden />
                  Abrir documento
                </a>
              ) : (
                <p className="text-xs text-muted-foreground">Prévia indisponível agora.</p>
              )}

              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                disabled={working}
                onClick={() => setTarget(row.id)}
              >
                <Trash2 className="size-4" aria-hidden />
                Remover arquivo
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(value) => !value && setTarget(null)}
        title="Remover arquivo?"
        description="O vendedor deixará de enviar este arquivo. Você pode cadastrar outro depois."
        confirmLabel="Remover arquivo"
        destructive
        pending={deletion.isPending}
        onConfirm={() => target && deletion.mutate(target)}
      />
    </section>
  );
}
