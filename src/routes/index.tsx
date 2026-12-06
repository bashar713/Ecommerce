import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { StoreHeader } from "@/components/StoreHeader";
import { WhatsAppFab } from "@/components/WhatsAppFab";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { formatMoney } from "@/lib/format";
import {
  normalizeCategories,
  productMatchesAttributeFilter,
  readAttributes,
  sortAttributes,
} from "@/lib/catalog";
import { getStorefrontData, type ProductWithVariants } from "@/functions/store.functions";

const storefrontQueryOptions = queryOptions({
  queryKey: ["storefront"],
  queryFn: () => getStorefrontData(),
  staleTime: 30_000,
});

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(storefrontQueryOptions),
  head: () => ({
    meta: [
      { title: "Rasha — Minimalist Local Perfumery" },
      {
        name: "description",
        content: "Discover curated niche, oud, and signature fragrances with fast local delivery.",
      },
      { property: "og:title", content: "Rasha — Minimalist Local Perfumery" },
      {
        property: "og:description",
        content: "Discover curated niche, oud, and signature fragrances with fast local delivery.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StorefrontPage,
});

function StorefrontPage() {
  const { data } = useSuspenseQuery(storefrontQueryOptions);
  const { settings, products } = data;
  const categories = useMemo(() => normalizeCategories(data.categories), [data.categories]);
  const { addItem, setDrawerOpen } = useCart();

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [attributeFilters, setAttributeFilters] = useState<Record<string, string>>({});

  const symbol = settings.currency_symbol;
  const activeDepartment = categories.find((category) => category.id === selectedCategory);
  const filterFields = sortAttributes(activeDepartment?.category_attributes ?? []).filter(
    (field) => field.is_filterable,
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== "All" && p.category_id !== selectedCategory && p.category !== activeDepartment?.name) {
        return false;
      }
      const values = readAttributes(p.attributes);
      const variantLabels = p.product_variants.map((variant) => variant.size_label);
      for (const [key, selected] of Object.entries(attributeFilters)) {
        if (!selected) continue;
        if (!productMatchesAttributeFilter(values, variantLabels, key, selected)) return false;
      }
      if (q) {
        const haystack = `${p.name} ${p.brand} ${p.category} ${Object.values(values).join(" ")}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, selectedCategory, activeDepartment?.name, attributeFilters]);

  function handleQuickAdd(product: ProductWithVariants) {
    const variant =
      product.product_variants.find((v) => v.stock_quantity > 0) ?? product.product_variants[0];
    if (!variant || variant.stock_quantity <= 0) {
      toast.error(`${product.name} is currently out of stock.`);
      return;
    }
    const added = addItem({
      productId: product.id,
      variantId: variant.id,
      name: product.name,
      brand: product.brand,
      sizeLabel: variant.size_label,
      unitPrice: Number(variant.price),
      maxStock: variant.stock_quantity,
      imageUrl: product.image_url,
    });
    if (added) {
      toast.success(`Added ${product.name} (${variant.size_label}) to your bag`);
      setDrawerOpen(true);
    } else {
      toast.info(`Maximum available stock already in bag.`);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <StoreHeader
        storeName={settings.store_name}
        searchValue={search}
        onSearchChange={setSearch}
        showSearch
      />

      {/* Minimalist Full-Bleed Editorial Hero */}
      <section className="relative overflow-hidden border-b border-border/70">
        <div className="relative h-[440px] w-full sm:h-[520px] lg:h-[580px]">
          <img
            src="/images/hero-perfume.png"
            alt="Rasha minimalist perfume bottles on warm travertine stone"
            className="h-full w-full object-cover object-right sm:object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/75 to-background/20 sm:from-background/90 sm:via-background/40 sm:to-transparent" />
          <div className="absolute inset-0 mx-auto flex max-w-6xl items-center px-4 sm:px-6">
            <div className="max-w-lg space-y-5">
              <p className="text-[11px] font-medium tracking-[0.26em] text-muted-foreground uppercase">
                {settings.store_name} Perfumery
              </p>
              <h1 className="font-display text-5xl leading-[1.02] font-normal tracking-tight text-foreground sm:text-6xl lg:text-7xl">
                Quiet Luxury, Bottled.
              </h1>
              <p className="max-w-sm text-sm leading-relaxed text-foreground/80 sm:text-base">
                {settings.hero_tagline}
              </p>
              <div className="pt-1">
                <a
                  href="#collection"
                  className="inline-flex h-11 items-center rounded-full bg-primary px-7 text-xs font-medium tracking-[0.18em] text-primary-foreground uppercase transition-opacity hover:opacity-90"
                >
                  Explore Scents
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Collection Filters & Product Grid */}
      <main id="collection" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="space-y-4 border-b border-border pb-6">
          <div className="flex flex-wrap items-center gap-2">
            {["All", ...categories.map((category) => category.id)].map((categoryId) => {
              const label = categoryId === "All" ? "All" : categories.find((category) => category.id === categoryId)?.name;
              const active = selectedCategory === categoryId;
              return (
                <button
                  key={categoryId}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(categoryId);
                    setAttributeFilters({});
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs tracking-[0.12em] uppercase transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-card text-foreground/80 hover:border-foreground/40"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {filterFields.map((field) => {
            const choices = field.options?.length
              ? field.options
              : Array.from(
                  new Set(
                    products.flatMap((product) => {
                      if (product.category_id !== activeDepartment?.id && product.category !== activeDepartment?.name) {
                        return [];
                      }
                      const value = readAttributes(product.attributes)[field.key];
                      return value ? [value] : [];
                    }),
                  ),
                );
            if (!choices.length) return null;
            return (
              <div key={field.id} className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                  {field.label}:
                </span>
                {choices.map((choice) => {
                  const active = attributeFilters[field.key] === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() =>
                        setAttributeFilters((current) => ({
                          ...current,
                          [field.key]: active ? "" : choice,
                        }))
                      }
                      className={`rounded-full px-3 py-1 text-xs transition-colors ${
                        active
                          ? "border border-gold bg-gold/15 text-foreground"
                          : "border border-transparent bg-surface text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {choice}
                    </button>
                  );
                })}
              </div>
            );
          })}
          {(selectedCategory !== "All" || Object.values(attributeFilters).some(Boolean) || search) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("All");
                setAttributeFilters({});
                setSearch("");
              }}
              className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Reset
            </button>
          )}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="py-20 text-center">
            <p className="font-display text-2xl text-foreground">No products matched your filter.</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Try another department or view the full collection.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3 lg:gap-x-8">
            {filteredProducts.map((product) => {
              const inStockVariants = product.product_variants.filter((v) => v.stock_quantity > 0);
              const minPrice = product.product_variants.reduce(
                (min, v) => Math.min(min, Number(v.price)),
                Number.POSITIVE_INFINITY,
              );
              const soldOut = inStockVariants.length === 0;

              return (
                <article key={product.id} className="group flex flex-col">
                  <Link
                    to="/perfumes/$id"
                    params={{ id: product.id }}
                    className="relative aspect-[3/4] overflow-hidden rounded-sm bg-surface"
                  >
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={`${product.brand} ${product.name}`}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : null}
                    {soldOut && (
                      <span className="absolute top-3 left-3 rounded-full bg-background/90 px-2.5 py-1 text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                        Sold Out
                      </span>
                    )}
                  </Link>

                  <div className="mt-3.5 flex flex-1 flex-col justify-between gap-3">
                    <div>
                      <p className="text-[11px] tracking-[0.16em] text-muted-foreground uppercase">
                        {product.brand}
                      </p>
                      <Link
                        to="/perfumes/$id"
                        params={{ id: product.id }}
                        className="mt-0.5 block font-display text-xl leading-snug text-foreground transition-colors hover:text-gold sm:text-2xl"
                      >
                        {product.name}
                      </Link>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {product.product_variants.map((v) => v.size_label).join(" · ")}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-sm font-medium text-foreground">
                        {Number.isFinite(minPrice)
                          ? `${product.product_variants.length > 1 ? "From " : ""}${formatMoney(minPrice, symbol)}`
                          : "—"}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={soldOut}
                        onClick={() => handleQuickAdd(product)}
                        className="h-8 rounded-full border-foreground/20 px-3.5 text-[11px] tracking-[0.12em] uppercase hover:bg-primary hover:text-primary-foreground"
                      >
                        <Plus className="mr-1 h-3.5 w-3.5" />
                        Add
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="space-y-1">
            <img src="/images/logo.svg" alt={settings.store_name} className="h-14 w-auto" />
            <p>{settings.store_address}</p>
            <p>{settings.contact_phone}</p>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/account" className="hover:text-foreground">
              Order History
            </Link>
            <Link to="/admin" className="hover:text-foreground">
              Owner Dashboard
            </Link>
          </div>
        </div>
      </footer>

      <WhatsAppFab whatsappNumber={settings.whatsapp_number} storeName={settings.store_name} />
    </div>
  );
}
