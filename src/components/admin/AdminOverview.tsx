import { AlertTriangle, Clock, Package, TrendingUp } from "lucide-react";
import {
  ORDER_STATUS_META,
  formatCount,
  formatMoney,
  formatOrderDate,
  type OrderStatus,
} from "@/lib/format";
import type { AdminOrderWithItems } from "@/functions/admin.functions";

interface AdminOverviewProps {
  metrics: {
    todayRevenue: number;
    monthRevenue: number;
    pendingOrdersCount: number;
    totalProducts: number;
    lowStockCount: number;
  };
  recentOrders: AdminOrderWithItems[];
  currencySymbol: string;
  onSelectOrder: (order: AdminOrderWithItems) => void;
}

export function AdminOverview({
  metrics,
  recentOrders,
  currencySymbol,
  onSelectOrder,
}: AdminOverviewProps) {
  const cards = [
    {
      label: "Sales Today",
      value: formatMoney(metrics.todayRevenue, currencySymbol),
      sub: "Excludes cancelled",
      icon: TrendingUp,
    },
    {
      label: "This Month",
      value: formatMoney(metrics.monthRevenue, currencySymbol),
      sub: "Current calendar month",
      icon: TrendingUp,
    },
    {
      label: "Pending Orders",
      value: formatCount(metrics.pendingOrdersCount),
      sub: metrics.pendingOrdersCount > 0 ? "Action required" : "All caught up",
      icon: Clock,
    },
    {
      label: "Catalog & Stock",
      value: `${formatCount(metrics.totalProducts)} products`,
      sub:
        metrics.lowStockCount > 0
          ? `${formatCount(metrics.lowStockCount)} variant(s) low on stock`
          : "All sizes stocked",
      icon: metrics.lowStockCount > 0 ? AlertTriangle : Package,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-md border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
                  {card.label}
                </span>
                <Icon className="h-4 w-4 text-gold" />
              </div>
              <p className="mt-3 font-display text-3xl font-normal text-foreground">{card.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{card.sub}</p>
            </div>
          );
        })}
      </div>

      <section className="rounded-md border border-border bg-card">
        <div className="border-b border-border px-5 py-4">
          <h2 className="font-display text-2xl font-normal text-foreground">Latest Orders</h2>
        </div>
        {recentOrders.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            No customer orders yet.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {recentOrders.slice(0, 5).map((order) => {
              const meta = ORDER_STATUS_META[order.order_status as OrderStatus];
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onSelectOrder(order)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-surface/60"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      #{order.order_number} · {order.customer_name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatOrderDate(order.created_at)} · {formatCount(order.order_items.length)} item(s) ·{" "}
                      {order.delivery_method === "pickup" ? "Pickup" : "Delivery"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs ${meta?.badgeClass ?? ""}`}
                    >
                      {meta?.label ?? order.order_status}
                    </span>
                    <span className="text-sm font-medium text-foreground">
                      {formatMoney(Number(order.total_amount), currencySymbol)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}