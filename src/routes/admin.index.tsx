import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import {
  getAdminDashboardData,
  type AdminOrderWithItems,
} from "@/functions/admin.functions";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { AdminOrders } from "@/components/admin/AdminOrders";
import { AdminProducts } from "@/components/admin/AdminProducts";
import { AdminCategories } from "@/components/admin/AdminCategories";
import { AdminSettings } from "@/components/admin/AdminSettings";
import { normalizeCategories } from "@/lib/catalog";
import { formatCount } from "@/lib/format";

export const Route = createFileRoute("/admin/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Owner Dashboard — Rasha" },
      { name: "description", content: "Manage Rasha perfumes, inventory, and local orders." },
      { property: "og:title", content: "Owner Dashboard — Rasha" },
      {
        property: "og:description",
        content: "Manage Rasha perfumes, inventory, and local orders.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminDashboardPage,
});

type AdminTab = "overview" | "orders" | "products" | "departments" | "settings";

function AdminDashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAdmin, loading: authLoading, signOut } = useAuth();

  const [tab, setTab] = useState<AdminTab>("overview");
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderWithItems | null>(null);

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      void navigate({ to: "/admin/login", replace: true });
    }
  }, [authLoading, user, isAdmin, navigate]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-dashboard"],
    enabled: Boolean(user && isAdmin),
    queryFn: () => getAdminDashboardData(),
  });

  async function handleRefresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["storefront"] }),
      queryClient.invalidateQueries({ queryKey: ["product"] }),
      queryClient.invalidateQueries({ queryKey: ["store-settings"] }),
    ]);
  }

  if (authLoading || !user || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "orders", label: `Orders (${formatCount(data?.orders.length ?? 0)})` },
    { id: "products", label: `Products (${formatCount(data?.products.length ?? 0)})` },
    { id: "departments", label: "Departments" },
    { id: "settings", label: "Settings" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/images/logo.svg"
              alt={data?.settings.store_name ?? "Rasha"}
              className="h-14 w-auto sm:h-16"
            />
            <span className="hidden text-xs tracking-[0.14em] text-muted-foreground uppercase sm:inline">
              Owner Dashboard
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-xs text-foreground hover:bg-surface"
            >
              <span>Storefront</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void signOut("/admin/login")}
              className="rounded-full"
            >
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              Sign Out
            </Button>
          </div>
        </div>

        <div className="mx-auto flex max-w-6xl gap-6 overflow-x-auto px-4 sm:px-6">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 border-b-2 py-3 text-xs font-medium tracking-[0.16em] uppercase transition-colors ${
                tab === t.id
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : error || !data ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 p-6 text-sm text-destructive">
            {error instanceof Error ? error.message : "Could not load dashboard data."}
          </div>
        ) : tab === "overview" ? (
          <AdminOverview
            metrics={data.metrics}
            recentOrders={data.orders}
            currencySymbol={data.settings.currency_symbol}
            onSelectOrder={(order) => {
              setSelectedOrder(order);
              setTab("orders");
            }}
          />
        ) : tab === "orders" ? (
          <AdminOrders
            orders={data.orders}
            currencySymbol={data.settings.currency_symbol}
            storeName={data.settings.store_name}
            selectedOrder={selectedOrder}
            onSelectOrder={setSelectedOrder}
            onRefresh={handleRefresh}
          />
        ) : tab === "products" ? (
          <AdminProducts
            products={data.products}
            categories={normalizeCategories(data.categories)}
            categoriesReady={data.categoriesReady}
            currencySymbol={data.settings.currency_symbol}
            onRefresh={handleRefresh}
          />
        ) : tab === "departments" ? (
          <AdminCategories
            categories={normalizeCategories(data.categories)}
            categoriesReady={data.categoriesReady}
            onRefresh={handleRefresh}
          />
        ) : (
          <AdminSettings settings={data.settings} onRefresh={handleRefresh} />
        )}
      </main>
    </div>
  );
}