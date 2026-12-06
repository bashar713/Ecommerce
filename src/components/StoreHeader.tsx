import { Link } from "@tanstack/react-router";
import { Search, ShoppingBag, User, X } from "lucide-react";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/lib/auth";
import { formatCount } from "@/lib/format";

interface StoreHeaderProps {
  storeName?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  showSearch?: boolean;
}

export function StoreHeader({
  storeName = "Rasha",
  searchValue = "",
  onSearchChange,
  showSearch = false,
}: StoreHeaderProps) {
  const { itemCount, setDrawerOpen } = useCart();
  const { user, profile } = useAuth();

  const firstName = profile?.full_name?.trim().split(/\s+/)[0];

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          to="/"
          aria-label={storeName}
          className="inline-flex shrink-0 items-center transition-opacity hover:opacity-75"
        >
          <img src="/images/logo.svg" alt="" className="h-14 w-auto sm:h-16" />
        </Link>

        {showSearch && onSearchChange && (
          <div className="relative hidden max-w-sm flex-1 md:block">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search perfume, brand, or scent notes..."
              aria-label="Search fragrances"
              className="h-9 w-full rounded-full border border-border bg-card pr-8 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-gold focus:outline-none"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            to="/account"
            aria-label={user ? "Your orders and profile" : "Sign in or view orders"}
            className="inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm text-foreground transition-colors hover:bg-surface"
          >
            <User className="h-[18px] w-[18px] stroke-[1.6]" />
            <span className="hidden text-xs tracking-wide sm:inline">
              {user ? firstName || "Orders" : "Orders"}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={`Open shopping bag (${itemCount} items)`}
            className="relative inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-foreground transition-colors hover:bg-surface"
          >
            <ShoppingBag className="h-[18px] w-[18px] stroke-[1.6]" />
            {itemCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-medium text-primary-foreground">
                {formatCount(itemCount)}
              </span>
            )}
          </button>
        </div>
      </div>

      {showSearch && onSearchChange && (
        <div className="border-t border-border/60 px-4 py-2.5 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search perfume, brand, or notes..."
              aria-label="Search fragrances"
              className="h-9 w-full rounded-full border border-border bg-card pr-8 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-gold focus:outline-none"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}