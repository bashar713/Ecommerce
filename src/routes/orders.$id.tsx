import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2 } from "lucide-react";
import { StoreHeader } from "@/components/StoreHeader";
import { useAuth } from "@/lib/auth";
import {
  ORDER_STATUS_META,
  formatCount,
  formatMoney,
  formatOrderDate,
  type OrderStatus,
} from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { getStoreSettings } from "@/functions/store.functions";

export const Route = createFileRoute("/orders/$id")({
  head: () => ({
    meta: [
      { title: "Order Confirmed — Rasha" },
      { name: "description", content: "Your Rasha fragrance order confirmation and receipt." },
      { property: "og:title", content: "Order Confirmed — Rasha" },
      {
        property: "og:description",
        content: "Your Rasha fragrance order confirmation and receipt.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrderConfirmationPage,
});

function OrderConfirmationPage() {
  const { id } = Route.useParams();
  const { user, loading: authLoading } = useAuth();

  const { data: settings } = useQuery({
    queryKey: ["store-settings"],
    queryFn: () => getStoreSettings(),
    staleTime: 60_000,
  });

  const { data: order, isLoading } = useQuery({
    queryKey: ["order-detail", id, user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const symbol = settings?.currency_symbol ?? "₪";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <StoreHeader storeName={settings?.store_name ?? "Rasha"} />

      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        {authLoading || isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !order ? (
          <div className="rounded-md border border-border bg-card p-10 text-center">
            <h1 className="font-display text-3xl font-normal text-foreground">Order not found</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Sign in with the phone number used for this order to view its details.
            </p>
            <Link
              to="/account"
              className="mt-6 inline-flex rounded-full bg-primary px-6 py-2.5 text-xs tracking-[0.16em] text-primary-foreground uppercase"
            >
              Go to Orders
            </Link>
          </div>
        ) : (
          <div className="rounded-md border border-border bg-card p-6 sm:p-10">
            <div className="flex flex-col items-center text-center">
              <CheckCircle2 className="h-11 w-11 stroke-[1.3] text-gold" />
              <p className="mt-4 text-xs tracking-[0.2em] text-muted-foreground uppercase">
                Order #{order.order_number}
              </p>
              <h1 className="mt-1 font-display text-4xl font-normal text-foreground">
                Thank you, {order.customer_name}
              </h1>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                We've received your order on {formatOrderDate(order.created_at)}. Payment will be
                collected in cash upon{" "}
                {order.delivery_method === "pickup" ? "boutique pickup" : "local delivery"}.
              </p>
              <span
                className={`mt-4 inline-flex rounded-full border px-3 py-1 text-xs font-medium ${
                  ORDER_STATUS_META[order.order_status as OrderStatus]?.badgeClass ?? ""
                }`}
              >
                {ORDER_STATUS_META[order.order_status as OrderStatus]?.label ?? order.order_status}
              </span>
            </div>

            <div className="mt-8 border-t border-border pt-6">
              <h2 className="text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
                Items Ordered
              </h2>
              <ul className="mt-3 divide-y divide-border text-sm">
                {(order.order_items ?? []).map((item) => (
                  <li key={item.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-medium text-foreground">{item.product_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.size_label} × {formatCount(item.quantity)}
                      </p>
                    </div>
                    <span className="font-medium text-foreground">
                      {formatMoney(Number(item.unit_price) * item.quantity, symbol)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span>{formatMoney(Number(order.subtotal), symbol)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>{order.delivery_method === "pickup" ? "Store Pickup" : "Local Delivery"}</span>
                  <span>
                    {Number(order.delivery_fee) === 0
                      ? "Complimentary"
                      : formatMoney(Number(order.delivery_fee), symbol)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 text-base font-medium text-foreground">
                  <span>Total (Cash on Delivery)</span>
                  <span>{formatMoney(Number(order.total_amount), symbol)}</span>
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-sm bg-surface/60 px-4 py-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">
                {order.delivery_method === "pickup" ? "Boutique Pickup" : "Delivery Address"}
              </p>
              <p className="mt-1">
                {order.delivery_method === "pickup"
                  ? settings?.store_address
                  : order.delivery_address}
              </p>
              {order.delivery_notes && <p className="mt-1">Note: {order.delivery_notes}</p>}
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/account"
                className="flex h-11 flex-1 items-center justify-center rounded-full border border-border text-xs tracking-[0.16em] text-foreground uppercase hover:bg-surface"
              >
                View Order History
              </Link>
              <Link
                to="/"
                className="flex h-11 flex-1 items-center justify-center rounded-full bg-primary text-xs tracking-[0.16em] text-primary-foreground uppercase hover:opacity-90"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}