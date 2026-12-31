import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Copy, Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { availabilityOf, taxonomiesQuery, type Product } from "@/lib/catalog";
import {
  buildInstagramCaption,
  renderInstagramPost,
  type InstagramPostData,
} from "@/lib/instagramPost";

export function InstagramPostDialog({
  product,
  onClose,
}: {
  product: Product | null;
  onClose: () => void;
}) {
  const { data: taxonomies = [] } = useQuery(taxonomiesQuery());
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const postData = useMemo<InstagramPostData | null>(() => {
    if (!product) return null;
    const club = taxonomies.find((t) => t.id === product.club_id)?.name ?? null;
    const sizes = [...(product.product_sizes ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((s) => ({ size: s.size, available: s.stock > 0 }));
    return {
      name: product.name,
      price: Number(product.price),
      salePrice: product.sale_price != null ? Number(product.sale_price) : null,
      sizes,
      preOrder: availabilityOf(product) === "encomenda",
      backdropWord: club,
    };
  }, [product, taxonomies]);

  useEffect(() => {
    if (!product || !postData) return;
    let cancelled = false;
    let url: string | null = null;
    setBlob(null);
    setPreviewUrl(null);
    setError(null);
    renderInstagramPost(postData, product.images?.[0] ?? null)
      .then((b) => {
        if (cancelled) return;
        url = URL.createObjectURL(b);
        setBlob(b);
        setPreviewUrl(url);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Erro ao gerar a arte");
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [product, postData]);

  const fileName = product ? `${product.slug}-story.png` : "story-instagram.png";
  const canShareFile = useMemo(() => {
    if (!blob || typeof navigator === "undefined" || !navigator.canShare) return false;
    return navigator.canShare({ files: [new File([blob], fileName, { type: "image/png" })] });
  }, [blob, fileName]);

  function download() {
    if (!previewUrl) return;
    const a = document.createElement("a");
    a.href = previewUrl;
    a.download = fileName;
    a.click();
  }

  async function share() {
    if (!blob) return;
    try {
      await navigator.share({ files: [new File([blob], fileName, { type: "image/png" })] });
    } catch (e) {
      if (e instanceof Error && e.name !== "AbortError") toast.error("Não foi possível compartilhar");
    }
  }

  async function copyCaption() {
    if (!product || !postData) return;
    const caption = buildInstagramCaption({
      name: product.name,
      price: postData.price,
      salePrice: postData.salePrice,
      sizes: postData.sizes.filter((s) => s.available).map((s) => s.size),
      preOrder: postData.preOrder,
      url: `${window.location.origin}/produto/${product.slug}`,
    });
    try {
      await navigator.clipboard.writeText(caption);
      toast.success("Legenda copiada — é só colar no Instagram");
    } catch {
      toast.error("Não foi possível copiar a legenda");
    }
  }

  return (
    <Dialog open={product != null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Story para o Instagram</DialogTitle>
        </DialogHeader>
        <div className="mx-auto aspect-[9/16] h-[58vh] max-w-full overflow-hidden rounded-lg bg-secondary">
          {previewUrl ? (
            <img src={previewUrl} alt="Prévia do story" className="h-full w-full object-contain" />
          ) : (
            <div className="flex h-full items-center justify-center p-4 text-center text-sm text-muted-foreground">
              {error ?? "Gerando a arte..."}
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {canShareFile && (
            <Button onClick={share} className="gap-2">
              <Share2 className="h-4 w-4" />
              Compartilhar
            </Button>
          )}
          <Button variant={canShareFile ? "outline" : "default"} onClick={download} disabled={!blob} className="gap-2">
            <Download className="h-4 w-4" />
            Baixar imagem
          </Button>
          <Button variant="outline" onClick={copyCaption} className="gap-2">
            <Copy className="h-4 w-4" />
            Copiar legenda
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
