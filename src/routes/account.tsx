import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2, LogOut, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { StoreHeader } from "@/components/StoreHeader";
import { PhoneAuthCard } from "@/components/PhoneAuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import {
  ORDER_STATUS_META,
  formatCount,
  formatMoney,
  formatOrderDate,
  type OrderStatus,
} from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { getLiveVariantsByIds, getStoreSettings } from "@/functions/store.functions";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "Your Orders & Profile — Rasha" },
      { name: "description", content: "Track your perfume orders and reorder in one click." },
      { property: "og:title", content: "Your Orders & Profile — Rasha" },
      {
        property: "og:description",
        content: "Track your perfume orders and reorder in one click.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { user, profile, isAdmin, loading: authLoading, refreshProfile, signOut } = useAuth();
  const { addItemsBatch, setDrawerOpen } = useCart();

  const [activeTab, setActiveTab] = useState<"orders" | "details">("orders");
  const [fullName, setFullName] = useState("");
  const [defaultAddress, setDefaultAddress] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setDefaultAddress(profile.default_address ?? "");
  }, [profile]);

  const { data: settings } = useQuery({
    queryKey: ["store-settings"],
    queryFn: () => getStoreSettings(),
    staleTime: 60_000,
  });

  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ["customer-orders", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const symbol = settings?.currency_symbol ?? "₪";

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          default_address: defaultAddress.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);
      if (error) throw error;
      await refreshProfile();
      toast.success("Saved details updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleReorder(
    orderId: string,
    orderItems: Array<{ variant_id: string | null; product_name: string; quantity: number }>,
  ) {
    const variantIds = orderItems
      .map((i) => i.variant_id)
      .filter((v): v is string => Boolean(v));

    if (!variantIds.length) {
      toast.error("Items from this order are no longer available.");
      return;
    }

    setReorderingId(orderId);
    try {
      const liveVariants = await getLiveVariantsByIds({ data: { variantIds } });
      const byId = new Map(liveVariants.map((v) => [v.id, v]));

      const toAdd: Array<{
        productId: string;
        variantId: string;
        name: string;
        brand: string;
        sizeLabel: string;
        unitPrice: number;
        maxStock: number;
        imageUrl: string;
        quantity: number;
      }> = [];
      const unavailable: string[] = [];

      for (const item of orderItems) {
        const v = item.variant_id ? byId.get(item.variant_id) : undefined;
        const prod = v?.products;
        if (!v || !prod || !prod.is_active || prod.is_archived || v.stock_quantity <= 0) {
          unavailable.push(item.product_name);
          continue;
        }
        toAdd.push({
          productId: v.product_id,
          variantId: v.id,
          name: prod.name,
          brand: prod.brand,
          sizeLabel: v.size_label,
          unitPrice: Number(v.price),
          maxStock: v.stock_quantity,
          imageUrl: prod.image_url,
          quantity: Math.min(item.quantity, v.stock_quantity),
        });
      }

      if (toAdd.length === 0) {
        toast.error("All items from this order are currently out of stock.");
        return;
      }

      addItemsBatch(toAdd);
      setDrawerOpen(true);
      if (unavailable.length > 0) {
        toast.info(`Added available scents. Unavailable: ${unavailable.join(", ")}`);
      } else {
        toast.success("Previous order added to your bag.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reorder items.");
    } finally {
      setReorderingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <StoreHeader storeName={settings?.store_name ?? "Rasha"} />

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        {authLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !user ? (
          <div className="space-y-6">
            <PhoneAuthCard
              defaultCountryCode={settings?.default_country_code ?? "+972"}
              title="Order History & 1-Click Reorder"
              subtitle="Sign in with your mobile number to view past orders and reorder instantly."
            />
            <p className="text-center text-xs text-muted-foreground">
              Store owner?{" "}
              <Link to="/admin/login" className="underline underline-offset-4 hover:text-foreground">
                Sign in to Admin Dashboard
              </Link>
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
              <div>
                <p className="text-xs tracking-[0.18em] text-muted-foreground uppercase">
                  {profile?.phone || user.email}
                </p>
                <h1 className="mt-1 font-display text-4xl font-normal text-foreground">
                  {profile?.full_name || "Your Account"}
                </h1>
              </div>
              <div className="flex items-center gap-3">
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="rounded-full border border-gold/60 bg-gold/10 px-4 py-2 text-xs font-medium tracking-[0.12em] text-foreground uppercase hover:bg-gold/20"
                  >
                    Admin Dashboard
                  </Link>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void signOut("/")}
                  className="rounded-full"
                >
                  <LogOut className="mr-1.5 h-3.5 w-3.5" />
                  Sign Out
                </Button>
              </div>
            </div>

            <div className="flex gap-6 border-b border-border">
              <button
                type="button"
                onClick={() => setActiveTab("orders")}
                className={`border-b-2 pb-3 text-xs font-medium tracking-[0.16em] uppercase transition-colors ${
                  activeTab === "orders"
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Order History ({formatCount(orders.length)})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("details")}
                className={`border-b-2 pb-3 text-xs font-medium tracking-[0.16em] uppercase transition-colors ${
                  activeTab === "details"
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                Saved Details
              </button>
            </div>

            {activeTab === "orders" ? (
              ordersLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : orders.length === 0 ? (
                <div className="rounded-md border border-border bg-card py-14 text-center">
                  <p className="font-display text-2xl text-foreground">No orders yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Your past orders will appear here for effortless 1-click reordering.
                  </p>
                  <Link
                    to="/"
                    className="mt-5 inline-flex rounded-full bg-primary px-6 py-2.5 text-xs tracking-[0.16em] text-primary-foreground uppercase"
                  >
                    Explore Collection
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => {
                    const meta = ORDER_STATUS_META[order.order_status as OrderStatus];
                    return (
                      <article
                        key={order.id}
                        className="rounded-md border border-border bg-card p-5 sm:p-6"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
                          <div>
                            <Link
                              to="/orders/$id"
                              params={{ id: order.id }}
                              className="font-display text-2xl text-foreground hover:text-gold"
                            >
                              Order #{order.order_number}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {formatOrderDate(order.created_at)} ·{" "}
                              {order.delivery_method === "pickup" ? "Store Pickup" : "Local Delivery"}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span
                              className={`rounded-full border px-3 py-1 text-xs font-medium ${meta?.badgeClass ?? ""}`}
                            >
                              {meta?.label ?? order.order_status}
                            </span>
                            <span className="text-sm font-medium text-foreground">
                              {formatMoney(Number(order.total_amount), symbol)}
                            </span>
                          </div>
                        </div>

                        <ul className="mt-4 space-y-1.5 text-sm">
                          {(order.order_items ?? []).map((item) => (
                            <li
                              key={item.id}
                              className="flex items-center justify-between text-foreground/85"
                            >
                              <span>
                                {item.product_name}{" "}
                                <span className="text-muted-foreground">
                                  ({item.size_label}) × {formatCount(item.quantity)}
                                </span>
                              </span>
                              <span>
                                {formatMoney(Number(item.unit_price) * item.quantity, symbol)}
                              </span>
                            </li>
                          ))}
                        </ul>

                        <div className="mt-5 flex justify-end">
                          <Button
                            type="button"
                            size="sm"
                            disabled={reorderingId === order.id}
                            onClick={() => void handleReorder(order.id, order.order_items ?? [])}
                            className="rounded-full px-5 text-xs tracking-[0.14em] uppercase"
                          >
                            {reorderingId === order.id ? (
                              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                            )}
                            Reorder
                          </Button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )
            ) : (
              <form
                onSubmit={handleSaveProfile}
                className="max-w-lg space-y-5 rounded-md border border-border bg-card p-6"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="acct-name">Default Full Name</Label>
                  <Input
                    id="acct-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="h-11"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="acct-addr">Default Delivery Address</Label>
                  <Input
                    id="acct-addr"
                    placeholder="Neighborhood, street & building"
                    value={defaultAddress}
                    onChange={(e) => setDefaultAddress(e.target.value)}
                    className="h-11"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-full px-6 text-xs tracking-[0.14em] uppercase"
                >
                  {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Details"}
                </Button>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
}