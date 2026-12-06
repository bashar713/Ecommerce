import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, MapPin, ShoppingBag, Store } from "lucide-react";
import { toast } from "sonner";
import { StoreHeader } from "@/components/StoreHeader";
import { PhoneAuthCard } from "@/components/PhoneAuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import { calculateDeliveryFee, formatCount, formatMoney } from "@/lib/format";
import { PAYMENT_METHODS, validatePaymentSelection, type PaymentMethodId } from "@/lib/payment";
import { supabase } from "@/integrations/supabase/client";
import { getStoreSettings } from "@/functions/store.functions";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — Rasha" },
      { name: "description", content: "Complete your local perfume order at Rasha." },
      { property: "og:title", content: "Checkout — Rasha" },
      { property: "og:description", content: "Complete your local perfume order at Rasha." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CheckoutPage,
});

function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, profile, loading: authLoading, refreshProfile } = useAuth();
  const { items, subtotal, clearCart } = useCart();

  const { data: settings } = useQuery({
    queryKey: ["store-settings"],
    queryFn: () => getStoreSettings(),
    staleTime: 60_000,
  });

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState<"delivery" | "pickup">("delivery");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>("COD");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setCustomerName((prev) => prev || profile.full_name || "");
    setCustomerPhone((prev) => prev || profile.phone || "");
    setDeliveryAddress((prev) => prev || profile.default_address || "");
  }, [profile]);

  const symbol = settings?.currency_symbol ?? "₪";
  const flatFee = Number(settings?.delivery_fee ?? 25);
  const freeThreshold = Number(settings?.free_delivery_threshold ?? 350);
  const deliveryFee = calculateDeliveryFee(subtotal, deliveryMethod, flatFee, freeThreshold);
  const total = subtotal + deliveryFee;

  async function handlePlaceOrder(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const payCheck = validatePaymentSelection(paymentMethod);
    if (!payCheck.ok) {
      setError(payCheck.error ?? "Invalid payment selection.");
      return;
    }
    if (!customerName.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (!customerPhone.trim()) {
      setError("Please enter your mobile phone number.");
      return;
    }
    if (deliveryMethod === "delivery" && !deliveryAddress.trim()) {
      setError("Please enter your delivery address and neighborhood.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: rpcErr } = await supabase.rpc("place_order", {
        _customer_name: customerName.trim(),
        _customer_phone: customerPhone.trim(),
        _delivery_method: deliveryMethod,
        _delivery_address: deliveryMethod === "delivery" ? deliveryAddress.trim() : "",
        _delivery_notes: deliveryNotes.trim(),
        _payment_method: paymentMethod,
        _items: items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
      });

      if (rpcErr) throw new Error(rpcErr.message);
      const created = Array.isArray(data) ? data[0] : data;
      if (!created?.order_id) throw new Error("Order could not be confirmed.");

      clearCart();
      await Promise.all([
        refreshProfile(),
        queryClient.invalidateQueries({ queryKey: ["storefront"] }),
        queryClient.invalidateQueries({ queryKey: ["customer-orders"] }),
      ]);
      toast.success(`Order #${created.order_number} confirmed!`);
      void navigate({ to: "/orders/$id", params: { id: created.order_id }, replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place order.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <StoreHeader storeName={settings?.store_name ?? "Rasha"} />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs tracking-[0.14em] text-muted-foreground uppercase hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Continue Shopping</span>
        </Link>

        <h1 className="mt-4 font-display text-4xl font-normal text-foreground">Checkout</h1>

        {items.length === 0 ? (
          <div className="mt-12 flex flex-col items-center justify-center gap-4 rounded-md border border-border bg-card py-16 text-center">
            <ShoppingBag className="h-10 w-10 stroke-[1.2] text-muted-foreground/60" />
            <p className="font-display text-2xl text-foreground">Your bag is empty</p>
            <Link
              to="/"
              className="rounded-full bg-primary px-6 py-2.5 text-xs tracking-[0.16em] text-primary-foreground uppercase"
            >
              Browse Fragrances
            </Link>
          </div>
        ) : authLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !user ? (
          <div className="mt-8">
            <PhoneAuthCard
              defaultCountryCode={settings?.default_country_code ?? "+972"}
              title="Sign in to complete your order"
              subtitle="Enter your phone number to save your delivery details and track your order."
            />
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="mt-8 grid gap-10 lg:grid-cols-12">
            <div className="space-y-8 lg:col-span-7">
              {error && (
                <div className="rounded-sm border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              {/* Contact Details */}
              <section className="space-y-4">
                <h2 className="font-display text-2xl font-normal text-foreground">
                  1. Contact Details
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="checkout-name">Full Name</Label>
                    <Input
                      id="checkout-name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      required
                      className="h-11 bg-card"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="checkout-phone">Mobile Number</Label>
                    <Input
                      id="checkout-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      required
                      className="h-11 bg-card"
                    />
                  </div>
                </div>
              </section>

              {/* Delivery Method */}
              <section className="space-y-4 border-t border-border pt-6">
                <h2 className="font-display text-2xl font-normal text-foreground">
                  2. Fulfillment
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod("delivery")}
                    className={`flex items-start gap-3 rounded-md border p-4 text-left transition-colors ${
                      deliveryMethod === "delivery"
                        ? "border-foreground bg-card"
                        : "border-border bg-card/50 hover:border-foreground/40"
                    }`}
                  >
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <div>
                      <p className="text-sm font-medium text-foreground">Local Delivery</p>
                      <p className="text-xs text-muted-foreground">
                        {subtotal >= freeThreshold
                          ? "Complimentary"
                          : `${formatMoney(flatFee, symbol)} · Free over ${formatMoney(freeThreshold, symbol)}`}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryMethod("pickup")}
                    className={`flex items-start gap-3 rounded-md border p-4 text-left transition-colors ${
                      deliveryMethod === "pickup"
                        ? "border-foreground bg-card"
                        : "border-border bg-card/50 hover:border-foreground/40"
                    }`}
                  >
                    <Store className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <div>
                      <p className="text-sm font-medium text-foreground">Store Pickup</p>
                      <p className="text-xs text-muted-foreground">Complimentary · Ready same day</p>
                    </div>
                  </button>
                </div>

                {deliveryMethod === "delivery" ? (
                  <div className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="checkout-address">Address / Neighborhood</Label>
                      <Input
                        id="checkout-address"
                        placeholder="Street, building, floor & neighborhood"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        required
                        className="h-11 bg-card"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="checkout-notes">Delivery Notes (optional)</Label>
                      <Textarea
                        id="checkout-notes"
                        placeholder="Preferred time window, gate code, or gift note..."
                        value={deliveryNotes}
                        onChange={(e) => setDeliveryNotes(e.target.value)}
                        rows={2}
                        className="bg-card"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="rounded-md border border-border bg-surface/60 px-4 py-3 text-sm text-muted-foreground">
                    Pickup location: <span className="text-foreground">{settings?.store_address}</span>
                  </div>
                )}
              </section>

              {/* Payment Method */}
              <section className="space-y-4 border-t border-border pt-6">
                <h2 className="font-display text-2xl font-normal text-foreground">3. Payment</h2>
                <div className="space-y-3">
                  {PAYMENT_METHODS.map((pm) => {
                    const active = paymentMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        disabled={!pm.enabled}
                        onClick={() => pm.enabled && setPaymentMethod(pm.id)}
                        className={`flex w-full items-center justify-between rounded-md border p-4 text-left transition-colors ${
                          !pm.enabled
                            ? "cursor-not-allowed border-border/60 bg-surface/50 opacity-60"
                            : active
                              ? "border-foreground bg-card"
                              : "border-border bg-card hover:border-foreground/40"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-foreground">{pm.label}</span>
                            {pm.badge && (
                              <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                                {pm.badge}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">{pm.description}</p>
                        </div>
                        <span
                          className={`h-4 w-4 rounded-full border ${
                            active ? "border-4 border-foreground" : "border-border"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Order Summary */}
            <aside className="lg:col-span-5">
              <div className="sticky top-24 rounded-md border border-border bg-card p-6">
                <h2 className="font-display text-2xl font-normal text-foreground">Order Summary</h2>
                <ul className="mt-4 divide-y divide-border">
                  {items.map((item) => (
                    <li key={item.variantId} className="flex items-center gap-3 py-3 text-sm">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-14 w-12 rounded-sm bg-surface object-cover"
                      />
                      <div className="flex-1">
                        <p className="font-medium text-foreground">{item.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.sizeLabel} × {formatCount(item.quantity)}
                        </p>
                      </div>
                      <span className="font-medium text-foreground">
                        {formatMoney(item.unitPrice * item.quantity, symbol)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span>{formatMoney(subtotal, symbol)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>{deliveryMethod === "pickup" ? "Store Pickup" : "Local Delivery"}</span>
                    <span>{deliveryFee === 0 ? "Complimentary" : formatMoney(deliveryFee, symbol)}</span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-3 text-base font-medium text-foreground">
                    <span>Total ({settings?.currency_code ?? "ILS"})</span>
                    <span>{formatMoney(total, symbol)}</span>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="mt-6 h-12 w-full rounded-full text-xs tracking-[0.18em] uppercase"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Place Order"}
                </Button>
              </div>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}