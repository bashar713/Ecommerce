import { useEffect, useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { StoreHeader } from "@/components/StoreHeader";
import { WhatsAppFab } from "@/components/WhatsAppFab";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { formatMoney, getStockStatus } from "@/lib/format";
import { filledAttributes, readAttributes } from "@/lib/catalog";
import { getProductById } from "@/functions/store.functions";

const productQueryOptions = (id: string) =>
  queryOptions({
    queryKey: ["product", id],
    queryFn: () => getProductById({ data: { id } }),
    staleTime: 20_000,
  });

export const Route = createFileRoute("/perfumes/$id")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(productQueryOptions(params.id));
    if (!data.product) throw notFound();
    return data;
  },
  head: ({ loaderData }) => {
    const p = loaderData?.product;
    const title = p ? `${p.name} by ${p.brand} — Rasha` : "Fragrance — Rasha";
    const desc = p?.description || "Minimalist luxury fragrance at Rasha Perfumery.";
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: ProductDetailPage,
});

function ProductDetailPage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(productQueryOptions(id));
  const { settings, product, category } = data;
  const { addItem, setDrawerOpen } = useCart();

  const variants = product?.product_variants ?? [];
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    () => variants.find((v) => v.stock_quantity > 0)?.id ?? variants[0]?.id ?? "",
  );

  const gallery = product
    ? Array.from(new Set([product.image_url, ...(product.gallery_urls ?? [])].filter(Boolean)))
    : [];
  const [activeImage, setActiveImage] = useState<string>(gallery[0] ?? "");

  useEffect(() => {
    const nextVariant = variants.find((v) => v.stock_quantity > 0)?.id ?? variants[0]?.id ?? "";
    setSelectedVariantId(nextVariant);
    setActiveImage(gallery[0] ?? "");
  }, [id]);

  if (!product) return null;

  const selectedVariant = variants.find((v) => v.id === selectedVariantId) ?? variants[0];
  const stockInfo = getStockStatus(selectedVariant?.stock_quantity ?? 0);
  const symbol = settings.currency_symbol;
  const specs = filledAttributes(category?.category_attributes ?? [], readAttributes(product.attributes));
  const visibleSpecs = specs.length
    ? specs
    : [
        product.top_notes ? { label: "Top Notes", value: product.top_notes } : null,
        product.heart_notes ? { label: "Heart Notes", value: product.heart_notes } : null,
        product.base_notes ? { label: "Base Notes", value: product.base_notes } : null,
      ].filter((item): item is { label: string; value: string } => Boolean(item));
  const variantLabel = category?.variant_label ?? "Option";

  function handleAddToCart() {
    if (!product || !selectedVariant || selectedVariant.stock_quantity <= 0) return;
    const added = addItem({
      productId: product.id,
      variantId: selectedVariant.id,
      name: product.name,
      brand: product.brand,
      sizeLabel: selectedVariant.size_label,
      unitPrice: Number(selectedVariant.price),
      maxStock: selectedVariant.stock_quantity,
      imageUrl: product.image_url,
    });
    if (added) {
      toast.success(`Added ${product.name} (${selectedVariant.size_label}) to your bag`);
      setDrawerOpen(true);
    } else {
      toast.info("Maximum available stock is already in your bag.");
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <StoreHeader storeName={settings.store_name} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs tracking-[0.14em] text-muted-foreground uppercase transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Collection</span>
        </Link>

        <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Gallery */}
          <div className="space-y-3 lg:col-span-6">
            <div className="aspect-[3/4] overflow-hidden rounded-sm bg-surface">
              {(activeImage || product.image_url) && (
                <img
                  src={activeImage || product.image_url}
                  alt={`${product.brand} ${product.name}`}
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            {gallery.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {gallery.map((url) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setActiveImage(url)}
                    className={`h-20 w-16 shrink-0 overflow-hidden rounded-sm border transition-colors ${
                      activeImage === url ? "border-foreground" : "border-border opacity-70"
                    }`}
                  >
                    <img src={url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className="flex flex-col justify-center space-y-6 lg:col-span-6">
            <div className="space-y-2 border-b border-border pb-6">
              <div className="flex flex-wrap items-center gap-2 text-xs tracking-[0.18em] text-muted-foreground uppercase">
                <span>{product.brand}</span>
                <span>·</span>
                <span>{category?.name ?? product.category}</span>
              </div>
              <h1 className="font-display text-4xl font-normal text-foreground sm:text-5xl">
                {product.name}
              </h1>
              {selectedVariant && (
                <p className="pt-2 text-2xl font-medium text-foreground">
                  {formatMoney(Number(selectedVariant.price), symbol)}
                </p>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                {variants.length > 1 ? (
                  <span className="text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">
                    Select {variantLabel}
                  </span>
                ) : (
                  <span />
                )}
                <span
                  className={`text-xs font-medium ${
                    stockInfo.state === "out_of_stock"
                      ? "text-destructive"
                      : stockInfo.state === "low_stock"
                        ? "text-gold"
                        : "text-success"
                  }`}
                >
                  {stockInfo.label}
                </span>
              </div>
              {variants.length > 1 && (
                <div className="flex flex-wrap gap-2.5">
                  {variants.map((variant) => {
                    const active = variant.id === selectedVariant?.id;
                    const unavailable = variant.stock_quantity <= 0;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        className={`min-w-24 rounded-md border px-4 py-2.5 text-left transition-colors ${
                          active
                            ? "border-foreground bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:border-foreground/50"
                        } ${unavailable ? "opacity-55" : ""}`}
                      >
                        <span className="block text-sm font-medium">{variant.size_label}</span>
                        <span
                          className={`block text-xs ${
                            active ? "text-primary-foreground/80" : "text-muted-foreground"
                          }`}
                        >
                          {formatMoney(Number(variant.price), symbol)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <Button
              type="button"
              onClick={handleAddToCart}
              disabled={!selectedVariant || selectedVariant.stock_quantity <= 0}
              className="h-12 w-full rounded-full text-xs tracking-[0.18em] uppercase"
            >
              <ShoppingBag className="mr-2 h-4 w-4" />
              {stockInfo.state === "out_of_stock" ? "Out of Stock" : "Add to Bag"}
            </Button>

            {product.description && (
              <p className="text-sm leading-relaxed text-foreground/85">{product.description}</p>
            )}

            {visibleSpecs.length > 0 && (
              <div className="space-y-3 border-t border-border pt-6">
                <h2 className="font-display text-2xl font-normal text-foreground">Details</h2>
                <dl className="divide-y divide-border/70 text-sm">
                  {visibleSpecs.map((spec) => (
                    <div key={spec.label} className="grid grid-cols-3 py-2.5">
                      <dt className="text-xs tracking-[0.14em] text-muted-foreground uppercase">{spec.label}</dt>
                      <dd className="col-span-2 text-foreground">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
      </main>

      <WhatsAppFab whatsappNumber={settings.whatsapp_number} storeName={settings.store_name} />
    </div>
  );
}