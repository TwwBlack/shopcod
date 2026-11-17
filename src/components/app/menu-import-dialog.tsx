import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Camera, ImagePlus, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { extractMenuProducts, saveExtractedProducts, type ExtractedProduct } from "@/lib/products.functions";

type Row = ExtractedProduct & { key: string; selected: boolean; price: string };

const MAX_IMAGES = 6;

async function compress(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp|heic|heif)$/.test(file.type) && !file.type.startsWith("image/"))
    throw new Error(`"${file.name}" não é uma imagem.`);
  if (file.size > 20 * 1024 * 1024) throw new Error(`"${file.name}" tem mais de 20 MB.`);
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`Não conseguimos abrir "${file.name}". Use JPG, PNG ou WEBP.`);
  });
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

function centsToInput(c: number | null) {
  return c === null ? "" : (c / 100).toFixed(2).replace(".", ",");
}
function inputToCents(v: string) {
  const n = Number(v.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, ""));
  return v.trim() && Number.isFinite(n) ? Math.round(n * 100) : null;
}

export function MenuImportDialog({ organizationId }: { organizationId: string | undefined }) {
  const queryClient = useQueryClient();
  const extract = useServerFn(extractMenuProducts);
  const saveAll = useServerFn(saveExtractedProducts);
  const [open, setOpen] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [step, setStep] = useState<"idle" | "reading" | "saving">("idle");
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setImages([]); setRows(null); setStep("idle"); setError(null);
  }

  async function addFiles(files: FileList | null) {
    if (!files) return;
    setError(null);
    try {
      const room = MAX_IMAGES - images.length;
      if (files.length > room) toast.message(`Use no máximo ${MAX_IMAGES} fotos por leitura.`);
      const list = await Promise.all(Array.from(files).slice(0, room).map(compress));
      setImages((prev) => [...prev, ...list]);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function read() {
    if (!organizationId) return;
    setStep("reading"); setError(null);
    try {
      const res = await extract({ data: { organizationId, images } });
      if (!res.legible) {
        setError("Não conseguimos ler produtos com segurança nessas fotos. Tente uma foto mais nítida, reta e bem iluminada.");
        setRows(null);
      } else {
        setRows(res.items.map((it, i) => ({
          ...it, key: String(i), price: centsToInput(it.price_cents),
          selected: it.price_cents !== null && !it.duplicate_of,
        })));
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStep("idle");
    }
  }

  function update(key: string, patch: Partial<Row>) {
    setRows((prev) => prev?.map((r) => (r.key === key ? { ...r, ...patch } : r)) ?? null);
  }

  const chosen = rows?.filter((r) => r.selected) ?? [];
  const invalid = chosen.filter((r) => r.name.trim().length < 2 || inputToCents(r.price) === null);

  async function save(only?: Row) {
    if (!organizationId) return;
    const list = only ? [only] : chosen;
    if (list.some((r) => r.name.trim().length < 2 || inputToCents(r.price) === null)) {
      setError("Preencha nome e preço dos produtos marcados antes de salvar.");
      return;
    }
    setStep("saving"); setError(null);
    try {
      const res = await saveAll({ data: { organizationId, items: list.map((r) => ({
        name: r.name.trim(), description: r.description?.trim() || null, price_cents: inputToCents(r.price)!,
        category: r.category?.trim() || null, variations: r.variations?.trim() || null,
        addons: r.addons?.trim() || null, available: r.available,
      })) } });
      toast.success(res.saved === 1 ? "Produto salvo." : `${res.saved} produtos salvos.`);
      void queryClient.invalidateQueries({ queryKey: ["products"] });
      const savedKeys = new Set(list.map((r) => r.key));
      const remaining = rows?.filter((r) => !savedKeys.has(r.key)) ?? [];
      if (remaining.length === 0) { setOpen(false); reset(); } else setRows(remaining);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStep("idle");
    }
  }

  const doubt = (r: Row, f: string) => (r.doubtful_fields.includes(f) ? "border-warning ring-1 ring-warning/50" : "");

  return (
    <>
      <Button variant="outline" onClick={() => { reset(); setOpen(true); }} disabled={!organizationId}>
        <Sparkles className="mr-1 size-4" /> Cadastrar produtos com IA
      </Button>
      <Dialog open={open} onOpenChange={(v) => { if (step === "idle") { setOpen(v); if (!v) reset(); } }}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Cadastrar produtos com IA</DialogTitle>
            <DialogDescription>
              {rows ? "Revise antes de salvar. Nada é publicado sem a sua confirmação." : "Envie fotos do seu cardápio, catálogo ou lista de preços. Pode mandar várias páginas."}
            </DialogDescription>
          </DialogHeader>

          {!rows ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm" disabled={images.length >= MAX_IMAGES}>
                  <label className="cursor-pointer"><Camera className="mr-1 size-4" /> Tirar foto
                    <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; }} />
                  </label>
                </Button>
                <Button asChild variant="outline" size="sm" disabled={images.length >= MAX_IMAGES}>
                  <label className="cursor-pointer"><ImagePlus className="mr-1 size-4" /> Escolher da galeria
                    <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="sr-only" aria-label="Escolher fotos do cardápio" onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; }} />
                  </label>
                </Button>
              </div>
              {images.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Nenhuma foto escolhida ainda. Até {MAX_IMAGES} fotos, JPG, PNG ou WEBP.</p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {images.map((src, i) => (
                    <div key={i} className="relative">
                      <img src={src} alt={`Página ${i + 1}`} className="aspect-square w-full rounded-md border border-border object-cover" />
                      <button type="button" aria-label={`Remover página ${i + 1}`} onClick={() => setImages(images.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-background/90 p-0.5 text-foreground"><X className="size-3" /></button>
                    </div>
                  ))}
                </div>
              )}
              {step === "reading" ? <p className="text-sm text-muted-foreground" role="status">Lendo {images.length} foto(s)… isso pode levar até um minuto.</p> : null}
            </div>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todos os produtos dessa leitura já foram salvos ou removidos.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <label className="flex items-center gap-2">
                  <Checkbox checked={chosen.length === rows.length} onCheckedChange={(v) => setRows(rows.map((r) => ({ ...r, selected: Boolean(v) })))} />
                  Selecionar todos ({rows.length} encontrados)
                </label>
                <span className="text-muted-foreground">Campos com borda amarela: a IA ficou em dúvida.</span>
              </div>
              {rows.map((r) => (
                <div key={r.key} className={`rounded-lg border p-3 ${r.selected ? "border-primary/50 bg-card" : "border-border bg-muted/30"}`}>
                  <div className="flex items-start gap-2">
                    <Checkbox className="mt-2" aria-label={`Selecionar ${r.name}`} checked={r.selected} onCheckedChange={(v) => update(r.key, { selected: Boolean(v) })} />
                    <div className="grid flex-1 gap-2 sm:grid-cols-[1fr_120px_140px]">
                      <Input aria-label="Nome" value={r.name} onChange={(e) => update(r.key, { name: e.target.value })} className={doubt(r, "name")} />
                      <Input aria-label="Preço (R$)" placeholder="Preço R$" inputMode="decimal" value={r.price} onChange={(e) => update(r.key, { price: e.target.value })} className={doubt(r, "price")} />
                      <Input aria-label="Categoria" placeholder="Categoria" value={r.category ?? ""} onChange={(e) => update(r.key, { category: e.target.value })} />
                      <Textarea aria-label="Descrição" placeholder="Descrição" rows={2} value={r.description ?? ""} onChange={(e) => update(r.key, { description: e.target.value })} className={`sm:col-span-3 ${doubt(r, "description")}`} />
                      {r.variations !== null || r.addons !== null ? (
                        <>
                          <Input aria-label="Variações" placeholder="Variações (tamanhos, sabores…)" value={r.variations ?? ""} onChange={(e) => update(r.key, { variations: e.target.value })} className="sm:col-span-2" />
                          <Input aria-label="Adicionais" placeholder="Adicionais" value={r.addons ?? ""} onChange={(e) => update(r.key, { addons: e.target.value })} />
                        </>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 pl-6 text-xs">
                    {inputToCents(r.price) === null ? <span className="inline-flex items-center gap-1 rounded bg-warning/15 px-2 py-0.5 text-warning-foreground dark:text-warning"><AlertTriangle className="size-3" />Preço ilegível — preencha para salvar</span> : null}
                    {r.duplicate_of ? <span className="rounded bg-muted px-2 py-0.5 text-muted-foreground">Possível duplicado: {r.duplicate_of}</span> : null}
                    {!r.available ? <span className="rounded bg-muted px-2 py-0.5 text-muted-foreground">Marcado como indisponível no material</span> : null}
                    <div className="ml-auto flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>Descartar</Button>
                      <Button size="sm" variant="outline" disabled={step !== "idle"} onClick={() => void save(r)}>Salvar este</Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {error ? <p role="alert" className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{error}</p> : null}

          <DialogFooter className="gap-2">
            <Button variant="ghost" disabled={step !== "idle"} onClick={() => { setOpen(false); reset(); }}>Cancelar</Button>
            {!rows ? (
              <Button disabled={images.length === 0 || step !== "idle"} onClick={() => void read()}>
                {step === "reading" ? "Lendo…" : "Ler produtos"}
              </Button>
            ) : rows.length ? (
              <Button disabled={chosen.length === 0 || invalid.length > 0 || step !== "idle"} onClick={() => void save()}>
                {step === "saving" ? "Salvando…" : `Salvar ${chosen.length} selecionado(s)`}
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
