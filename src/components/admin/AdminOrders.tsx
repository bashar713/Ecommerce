import { useState } from "react";
import { Loader2, MessageCircle, Phone, Printer } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  ORDER_STATUS_META,
  buildWhatsAppUrl,
  formatCount,
  formatMoney,
  formatOrderDate,
  type OrderStatus,
} from "@/lib/format";
import {
  adminUpdateOrderStatus,
  type AdminOrderWithItems,
} from "@/functions/admin.functions";

const STATUS_FILTERS: Array<"all" | OrderStatus> = [
  "all",
  "pending",
  "confirmed",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

interface AdminOrdersProps {
  orders: AdminOrderWithItems[];
  currencySymbol: string;
  storeName: string;
  selectedOrder: AdminOrderWithItems | null;
  onSelectOrder: (order: AdminOrderWithItems | null) => void;
  onRefresh: () => Promise<void>;
}

export function AdminOrders({
  orders,
  currencySymbol,
  storeName,
  selectedOrder,
  onSelectOrder,
  onRefresh,
}: AdminOrdersProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filtered =
    statusFilter === "all"
      ? orders
      : orders.filter((o) => o.order_status === statusFilter);

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    setUpdatingId(orderId);
    try {
      await adminUpdateOrderStatus({ data: { orderId, status: nextStatus } });
      await onRefresh();
      if (selectedOrder?.id === orderId) {
        onSelectOrder({
          ...selectedOrder,
          order_status: nextStatus,
          payment_status: nextStatus === "delivered" ? "paid" : selectedOrder.payment_status,
        });
      }
      toast.success(
        nextStatus === "cancelled"
          ? "Order cancelled and stock restored."
          : `Order updated to ${ORDER_STATUS_META[nextStatus].label}.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update order status.");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((st) => {
          const active = statusFilter === st;
          const label = st === "all" ? `All (${formatCount(orders.length)})` : ORDER_STATUS_META[st].label;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs transition-colors ${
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

      <div className="overflow-hidden rounded-md border border-border bg-card">
        {filtered.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            No orders match this status.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((order) => {
              const meta = ORDER_STATUS_META[order.order_status as OrderStatus];
              return (
                <div
                  key={order.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectOrder(order)}
                    className="flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-xl text-foreground">
                        #{order.order_number}
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        {order.customer_name}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] ${meta?.badgeClass ?? ""}`}
                      >
                        {meta?.label ?? order.order_status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatOrderDate(order.created_at)} · {order.customer_phone} ·{" "}
                      {order.delivery_method === "pickup" ? "Store Pickup" : order.delivery_address}
                    </p>
                  </button>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-foreground">
                      {formatMoney(Number(order.total_amount), currencySymbol)}
                    </span>
                    <select
                      aria-label={`Status for order #${order.order_number}`}
                      disabled={updatingId === order.id}
                      value={order.order_status}
                      onChange={(e) =>
                        void handleStatusChange(order.id, e.target.value as OrderStatus)
                      }
                      className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus:border-gold focus:outline-none"
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {ORDER_STATUS_META[s].label}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onSelectOrder(order)}
                    >
                      Details
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Order Detail Modal + Printable Packing Slip */}
      <Dialog open={Boolean(selectedOrder)} onOpenChange={(open) => !open && onSelectOrder(null)}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto bg-card">
          {selectedOrder && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-3xl font-normal">
                  Order #{selectedOrder.order_number}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Placed {formatOrderDate(selectedOrder.created_at)} · {selectedOrder.payment_method}{" "}
                  ({selectedOrder.payment_status})
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-5 pt-2 text-sm">
                {/* Customer & WhatsApp Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface/50 p-4">
                  <div>
                    <p className="font-medium text-foreground">{selectedOrder.customer_name}</p>
                    <a
                      href={`tel:${selectedOrder.customer_phone}`}
                      className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>{selectedOrder.customer_phone}</span>
                    </a>
                  </div>
                  <a
                    href={buildWhatsAppUrl(
                      selectedOrder.customer_phone,
                      `Hi ${selectedOrder.customer_name}, regarding your ${storeName} order #${selectedOrder.order_number}...`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-whatsapp px-3.5 text-xs font-medium text-whatsapp-foreground hover:opacity-90"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Message on WhatsApp</span>
                  </a>
                </div>

                {/* Fulfillment */}
                <div className="space-y-1 text-xs">
                  <p className="font-medium tracking-[0.14em] text-muted-foreground uppercase">
                    {selectedOrder.delivery_method === "pickup"
                      ? "Store Pickup"
                      : "Local Delivery Address"}
                  </p>
                  <p className="text-sm text-foreground">
                    {selectedOrder.delivery_method === "pickup"
                      ? "Customer will pick up at boutique"
                      : selectedOrder.delivery_address}
                  </p>
                  {selectedOrder.delivery_notes && (
                    <p className="text-muted-foreground">Notes: {selectedOrder.delivery_notes}</p>
                  )}
                </div>

                {/* Items */}
                <div className="border-t border-border pt-4">
                  <ul className="divide-y divide-border">
                    {selectedOrder.order_items.map((item) => (
                      <li key={item.id} className="flex justify-between py-2.5">
                        <span>
                          {item.product_name}{" "}
                          <span className="text-muted-foreground">
                            ({item.size_label}) × {formatCount(item.quantity)}
                          </span>
                        </span>
                        <span className="font-medium">
                          {formatMoney(Number(item.unit_price) * item.quantity, currencySymbol)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Subtotal</span>
                      <span>{formatMoney(Number(selectedOrder.subtotal), currencySymbol)}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Delivery Fee</span>
                      <span>
                        {formatMoney(Number(selectedOrder.delivery_fee), currencySymbol)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1.5 text-base font-medium text-foreground">
                      <span>Total (COD)</span>
                      <span>
                        {formatMoney(Number(selectedOrder.total_amount), currencySymbol)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status Quick Actions */}
                <div className="space-y-2 border-t border-border pt-4">
                  <p className="text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">
                    Update Status
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {ORDER_STATUSES.map((st) => {
                      const active = selectedOrder.order_status === st;
                      return (
                        <Button
                          key={st}
                          type="button"
                          size="sm"
                          variant={active ? "default" : "outline"}
                          disabled={updatingId === selectedOrder.id}
                          onClick={() => void handleStatusChange(selectedOrder.id, st)}
                          className="rounded-full text-xs"
                        >
                          {updatingId === selectedOrder.id && active && (
                            <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                          )}
                          {ORDER_STATUS_META[st].label}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end border-t border-border pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => window.print()}
                    className="rounded-full"
                  >
                    <Printer className="mr-2 h-4 w-4" />
                    Print Packing Slip
                  </Button>
                </div>
              </div>

              {/* Hidden-on-screen / visible-on-print Packing Slip */}
              <div id="rasha-packing-slip" className="hidden print:block">
                <div className="border-b border-border pb-4">
                  <h1 className="font-display text-3xl tracking-[0.2em] uppercase">{storeName}</h1>
                  <p className="mt-1 text-sm">
                    Packing Slip · Order #{selectedOrder.order_number} ·{" "}
                    {formatOrderDate(selectedOrder.created_at)}
                  </p>
                </div>
                <div className="mt-4 space-y-1 text-sm">
                  <p>
                    <strong>Customer:</strong> {selectedOrder.customer_name} (
                    {selectedOrder.customer_phone})
                  </p>
                  <p>
                    <strong>Fulfillment:</strong>{" "}
                    {selectedOrder.delivery_method === "pickup"
                      ? "Store Pickup"
                      : selectedOrder.delivery_address}
                  </p>
                  {selectedOrder.delivery_notes && (
                    <p>
                      <strong>Notes:</strong> {selectedOrder.delivery_notes}
                    </p>
                  )}
                </div>
                <table className="mt-6 w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border text-left">
                      <th className="py-2">Fragrance</th>
                      <th className="py-2">Size</th>
                      <th className="py-2">Qty</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.order_items.map((item) => (
                      <tr key={item.id} className="border-b border-border/60">
                        <td className="py-2">{item.product_name}</td>
                        <td className="py-2">{item.size_label}</td>
                        <td className="py-2">{formatCount(item.quantity)}</td>
                        <td className="py-2 text-right">
                          {formatMoney(Number(item.unit_price) * item.quantity, currencySymbol)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-4 text-right text-sm">
                  <p>Subtotal: {formatMoney(Number(selectedOrder.subtotal), currencySymbol)}</p>
                  <p>
                    Delivery: {formatMoney(Number(selectedOrder.delivery_fee), currencySymbol)}
                  </p>
                  <p className="mt-1 text-base font-semibold">
                    Total ({selectedOrder.payment_method}):{" "}
                    {formatMoney(Number(selectedOrder.total_amount), currencySymbol)}
                  </p>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}