import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { OrderStatus } from "@/lib/format";

async function assertAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || !data) {
    throw new Error("Forbidden: Owner access required.");
  }
}

export type AdminOrderItemRow = Database["public"]["Tables"]["order_items"]["Row"];
type AdminOrderRow = Database["public"]["Tables"]["orders"]["Row"];
type AdminProductRow = Database["public"]["Tables"]["products"]["Row"];
type AdminVariantRow = Database["public"]["Tables"]["product_variants"]["Row"];

export type AdminOrderWithItems = AdminOrderRow & {
  order_items: AdminOrderItemRow[];
};

export type AdminProductWithVariants = AdminProductRow & {
  product_variants: AdminVariantRow[];
};

export const getAdminDashboardData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);

    const [ordersRes, productsRes, settingsRes] = await Promise.all([
      context.supabase
        .from("orders")
        .select("*, order_items(*)")
        .order("created_at", { ascending: false }),
      context.supabase
        .from("products")
        .select("*, product_variants(*)")
        .eq("is_archived", false)
        .order("created_at", { ascending: false }),
      context.supabase.from("store_settings").select("*").eq("id", 1).single(),
    ]);

    if (ordersRes.error) throw new Error(ordersRes.error.message);
    if (productsRes.error) throw new Error(productsRes.error.message);
    if (settingsRes.error || !settingsRes.data) {
      throw new Error(settingsRes.error?.message ?? "Failed to load settings");
    }

    const orders: AdminOrderWithItems[] = (ordersRes.data ?? []).map((o) => ({
      ...o,
      order_items: o.order_items ?? [],
    }));

    const products: AdminProductWithVariants[] = (productsRes.data ?? []).map((p) => ({
      ...p,
      product_variants: [...(p.product_variants ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order || a.price - b.price,
      ),
    }));

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    let todayRevenue = 0;
    let monthRevenue = 0;
    let pendingOrdersCount = 0;

    for (const order of orders) {
      if (order.order_status === "pending") pendingOrdersCount += 1;
      if (order.order_status === "cancelled") continue;
      const ts = new Date(order.created_at).getTime();
      if (ts >= startOfToday) todayRevenue += Number(order.total_amount);
      if (ts >= startOfMonth) monthRevenue += Number(order.total_amount);
    }

    let lowStockCount = 0;
    for (const p of products) {
      for (const v of p.product_variants) {
        if (v.stock_quantity <= 3) lowStockCount += 1;
      }
    }

    return {
      orders,
      products,
      settings: settingsRes.data,
      metrics: {
        todayRevenue,
        monthRevenue,
        pendingOrdersCount,
        totalProducts: products.length,
        lowStockCount,
      },
    };
  });

export const adminUpdateOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { orderId: string; status: OrderStatus }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.rpc("update_order_status", {
      _order_id: data.orderId,
      _new_status: data.status,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export interface ProductVariantInput {
  id?: string;
  size_label: string;
  price: number;
  stock_quantity: number;
  sort_order: number;
}

export interface SaveProductInput {
  id?: string;
  name: string;
  brand: string;
  category: string;
  scent_family: string;
  concentration: string;
  description: string;
  top_notes: string;
  heart_notes: string;
  base_notes: string;
  image_url: string;
  gallery_urls: string[];
  is_active: boolean;
  variants: ProductVariantInput[];
}

export const adminSaveProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: SaveProductInput) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);

    const name = data.name.trim();
    const brand = data.brand.trim();
    if (!name || !brand) throw new Error("Perfume name and brand are required.");
    if (!data.variants.length) throw new Error("Add at least one size variant.");

    for (const v of data.variants) {
      if (!v.size_label.trim()) throw new Error("Each size variant needs a label (e.g. 50ml).");
      if (!Number.isFinite(v.price) || v.price < 0) throw new Error("Variant price must be 0 or higher.");
      if (!Number.isInteger(v.stock_quantity) || v.stock_quantity < 0) {
        throw new Error("Stock quantity must be a whole number (0 or higher).");
      }
    }

    const combinedNotes = [data.top_notes, data.heart_notes, data.base_notes]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    const primaryImage = data.image_url.trim() || data.gallery_urls[0] || "/images/santal-blanc.png";
    const gallery = Array.from(new Set([primaryImage, ...data.gallery_urls.filter(Boolean)]));

    const payload = {
      name,
      brand,
      category: data.category,
      scent_family: data.scent_family,
      concentration: data.concentration,
      description: data.description.trim(),
      top_notes: data.top_notes.trim(),
      heart_notes: data.heart_notes.trim(),
      base_notes: data.base_notes.trim(),
      scent_notes: combinedNotes,
      image_url: primaryImage,
      gallery_urls: gallery,
      is_active: data.is_active,
      updated_at: new Date().toISOString(),
    };

    let productId = data.id;

    if (productId) {
      const { error } = await context.supabase.from("products").update(payload).eq("id", productId);
      if (error) throw new Error(error.message);

      const { data: existingVariants } = await context.supabase
        .from("product_variants")
        .select("id")
        .eq("product_id", productId);

      const incomingIds = new Set(data.variants.map((v) => v.id).filter(Boolean));
      const toDelete = (existingVariants ?? [])
        .map((v) => v.id)
        .filter((id) => !incomingIds.has(id));

      if (toDelete.length) {
        await context.supabase.from("product_variants").delete().in("id", toDelete);
      }

      for (const [idx, v] of data.variants.entries()) {
        if (v.id) {
          const { error: uErr } = await context.supabase
            .from("product_variants")
            .update({
              size_label: v.size_label.trim(),
              price: v.price,
              stock_quantity: v.stock_quantity,
              sort_order: idx + 1,
            })
            .eq("id", v.id);
          if (uErr) throw new Error(uErr.message);
        } else {
          const { error: iErr } = await context.supabase.from("product_variants").insert({
            product_id: productId,
            size_label: v.size_label.trim(),
            price: v.price,
            stock_quantity: v.stock_quantity,
            sort_order: idx + 1,
          });
          if (iErr) throw new Error(iErr.message);
        }
      }
    } else {
      const { data: created, error } = await context.supabase
        .from("products")
        .insert(payload)
        .select("id")
        .single();
      if (error || !created) throw new Error(error?.message ?? "Failed to create perfume.");
      productId = created.id;

      const { error: vErr } = await context.supabase.from("product_variants").insert(
        data.variants.map((v, idx) => ({
          product_id: productId!,
          size_label: v.size_label.trim(),
          price: v.price,
          stock_quantity: v.stock_quantity,
          sort_order: idx + 1,
        })),
      );
      if (vErr) throw new Error(vErr.message);
    }

    return { id: productId };
  });

export const adminQuickUpdateStock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { variantId: string; stockQuantity: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (!Number.isInteger(data.stockQuantity) || data.stockQuantity < 0) {
      throw new Error("Stock must be 0 or higher.");
    }
    const { error } = await context.supabase
      .from("product_variants")
      .update({ stock_quantity: data.stockQuantity })
      .eq("id", data.variantId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminToggleProductActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { productId: string; isActive: boolean }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("products")
      .update({ is_active: data.isActive, updated_at: new Date().toISOString() })
      .eq("id", data.productId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminArchiveProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { productId: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("products")
      .update({ is_archived: true, is_active: false, updated_at: new Date().toISOString() })
      .eq("id", data.productId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminUploadProductImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { fileName: string; contentType: string; base64Data: string }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (!data.contentType.startsWith("image/")) {
      throw new Error("Only image files can be uploaded.");
    }
    const rawBytes = Uint8Array.from(atob(data.base64Data), (c) => c.charCodeAt(0));
    if (rawBytes.byteLength > 8 * 1024 * 1024) {
      throw new Error("Image must be 8MB or smaller.");
    }
    const ext = (data.fileName.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
    const storagePath = `perfumes/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.storage
      .from("product-images")
      .upload(storagePath, rawBytes, { contentType: data.contentType, upsert: false });

    if (error) throw new Error(error.message);
    return { url: `/api/public/images/${storagePath}` };
  });

export const adminUpdateStoreSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      store_name: string;
      delivery_fee: number;
      free_delivery_threshold: number;
      contact_phone: string;
      whatsapp_number: string;
      store_address: string;
      hero_tagline: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.delivery_fee < 0 || data.free_delivery_threshold < 0) {
      throw new Error("Delivery fee and threshold must be 0 or higher.");
    }
    const { error } = await context.supabase
      .from("store_settings")
      .update({
        store_name: data.store_name.trim() || "Rasha",
        delivery_fee: data.delivery_fee,
        free_delivery_threshold: data.free_delivery_threshold,
        contact_phone: data.contact_phone.trim(),
        whatsapp_number: data.whatsapp_number.replace(/\D/g, ""),
        store_address: data.store_address.trim(),
        hero_tagline: data.hero_tagline.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    if (error) throw new Error(error.message);
    return { ok: true };
  });