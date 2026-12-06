import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { normalizeCategories, type StoreCategory } from "@/lib/catalog";

export type StoreSettingsRow = Database["public"]["Tables"]["store_settings"]["Row"];
export type ProductRow = Database["public"]["Tables"]["products"]["Row"];
export type ProductVariantRow = Database["public"]["Tables"]["product_variants"]["Row"];

export interface ProductWithVariants extends ProductRow {
  product_variants: ProductVariantRow[];
}

function createPublicServerClient() {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers) {
          new Headers(init.headers).forEach((v, k) => headers.set(k, v));
        }
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export const getStoreSettings = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createPublicServerClient();
  const { data, error } = await supabase.from("store_settings").select("*").eq("id", 1).single();
  if (error || !data) {
    throw new Error(error?.message ?? "Failed to load store settings");
  }
  return data;
});

export const getStorefrontData = createServerFn({ method: "GET" }).handler(async () => {
  const supabase = createPublicServerClient();
  const [settingsRes, productsRes, categoriesRes] = await Promise.all([
    supabase.from("store_settings").select("*").eq("id", 1).single(),
    supabase
      .from("products")
      .select("*, product_variants(*)")
      .eq("is_active", true)
      .eq("is_archived", false)
      .order("created_at", { ascending: true }),
    supabase.from("categories").select("*, category_attributes(*)").order("sort_order", { ascending: true }),
  ]);

  if (settingsRes.error || !settingsRes.data) {
    throw new Error(settingsRes.error?.message ?? "Failed to load store settings");
  }
  if (productsRes.error) {
    throw new Error(productsRes.error.message);
  }

  const products: ProductWithVariants[] = (productsRes.data ?? []).map((p) => ({
    ...p,
    product_variants: [...(p.product_variants ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order || a.price - b.price,
    ),
  }));

  return {
    settings: settingsRes.data,
    products,
    categories: categoriesRes.error ? [] : (categoriesRes.data ?? []),
  };
});

export const getProductById = createServerFn({ method: "GET" })
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data }) => {
    const supabase = createPublicServerClient();
    const [settingsRes, productRes] = await Promise.all([
      supabase.from("store_settings").select("*").eq("id", 1).single(),
      supabase
        .from("products")
        .select("*, product_variants(*)")
        .eq("id", data.id)
        .eq("is_active", true)
        .eq("is_archived", false)
        .maybeSingle(),
    ]);

    if (settingsRes.error || !settingsRes.data) {
      throw new Error(settingsRes.error?.message ?? "Failed to load store settings");
    }
    if (productRes.error) {
      throw new Error(productRes.error.message);
    }
    if (!productRes.data) {
      return {
        settings: settingsRes.data,
        product: null as ProductWithVariants | null,
        category: null as StoreCategory | null,
      };
    }

    const product: ProductWithVariants = {
      ...productRes.data,
      product_variants: [...(productRes.data.product_variants ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order || a.price - b.price,
      ),
    };

    let category: StoreCategory | null = null;
    if (product.category_id) {
      const categoryRes = await supabase
        .from("categories")
        .select("*, category_attributes(*)")
        .eq("id", product.category_id)
        .maybeSingle();
      if (!categoryRes.error && categoryRes.data) {
        category = normalizeCategories([categoryRes.data])[0] ?? null;
      }
    }

    return { settings: settingsRes.data, product, category };
  });

export const getLiveVariantsByIds = createServerFn({ method: "POST" })
  .inputValidator((input: { variantIds: string[] }) => input)
  .handler(async ({ data }) => {
    if (!data.variantIds.length) return [];
    const supabase = createPublicServerClient();
    const { data: variants, error } = await supabase
      .from("product_variants")
      .select("id, product_id, size_label, price, stock_quantity, products(name, brand, image_url, is_active, is_archived)")
      .in("id", data.variantIds);

    if (error) throw new Error(error.message);
    return variants ?? [];
  });