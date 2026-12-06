import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { calculateDeliveryFee, formatCount, formatMoney } from "@/lib/format";
import { getStoreSettings } from "@/functions/store.functions";

export function CartDrawer() {
  const { items, subtotal, drawerOpen, setDrawerOpen, updateQuantity, removeItem } = useCart();
  const navigate = useNavigate();

  const { data: settings } = useQuery({
    queryKey: ["store-settings"],
    queryFn: () => getStoreSettings(),
    staleTime: 60_000,
  });

  const symbol = settings?.currency_symbol ?? "₪";
  const flatFee = Number(settings?.delivery_fee ?? 25);
  const freeThreshold = Number(settings?.free_delivery_threshold ?? 350);
  const deliveryFee = calculateDeliveryFee(subtotal, "delivery", flatFee, freeThreshold);
  const remainingForFree = Math.max(0, freeThreshold - subtotal);

  return (
    <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
      <SheetContent
        side="right"
        className="flex w-full flex-col border-l border-border bg-background p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border px-6 py-5 text-left">
          <SheetTitle className="font-display text-2xl font-normal tracking-wide text-foreground">
            Your Bag
          </SheetTitle>
          <SheetDescription className="text-xs text-muted-foreground">
            {items.length === 0
              ? "No fragrances selected yet."
              : remainingForFree > 0
                ? `Add ${formatMoney(remainingForFree, symbol)} more for complimentary local delivery.`
                : "You qualify for complimentary local delivery."}
          </SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <ShoppingBag className="h-10 w-10 stroke-[1.2] text-muted-foreground/60" />
            <p className="text-sm text-muted-foreground">
              Explore the collection and add your favorite scent.
            </p>
            <Button
              variant="outline"
              onClick={() => setDrawerOpen(false)}
              className="rounded-full px-6"
            >
              Continue browsing
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 divide-y divide-border overflow-y-auto px-6">
              {items.map((item) => (
                <div key={item.variantId} className="flex gap-4 py-4">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="h-20 w-16 shrink-0 rounded-sm bg-surface object-cover"
                  />
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                          {item.brand}
                        </p>
                        <p className="font-display text-lg leading-snug text-foreground">
                          {item.name}
                        </p>
                        <p className="text-xs text-muted-foreground">{item.sizeLabel}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.variantId)}
                        aria-label={`Remove ${item.name}`}
                        className="p-1 text-muted-foreground transition-colors hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4 stroke-[1.5]" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-full border border-border bg-card">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="flex h-7 w-7 items-center justify-center text-foreground hover:bg-surface"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-7 text-center text-xs font-medium">
                          {formatCount(item.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          disabled={item.quantity >= item.maxStock}
                          aria-label="Increase quantity"
                          className="flex h-7 w-7 items-center justify-center text-foreground hover:bg-surface disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-sm font-medium text-foreground">
                        {formatMoney(item.unitPrice * item.quantity, symbol)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-border bg-card px-6 py-5">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span>{formatMoney(subtotal, symbol)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Local Delivery</span>
                  <span>{deliveryFee === 0 ? "Complimentary" : formatMoney(deliveryFee, symbol)}</span>
                </div>
                <div className="flex justify-between pt-2 text-base font-medium text-foreground">
                  <span>Estimated Total</span>
                  <span>{formatMoney(subtotal + deliveryFee, symbol)}</span>
                </div>
              </div>
              <Button
                onClick={() => {
                  setDrawerOpen(false);
                  void navigate({ to: "/checkout" });
                }}
                className="mt-4 h-12 w-full rounded-full text-xs tracking-[0.16em] uppercase"
              >
                Proceed to Checkout
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}