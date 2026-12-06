import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export interface CartItem {
  productId: string;
  variantId: string;
  name: string;
  brand: string;
  sizeLabel: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
  imageUrl: string;
}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addItem: (item: Omit<CartItem, "quantity">, qty?: number) => boolean;
  addItemsBatch: (items: Array<Omit<CartItem, "quantity"> & { quantity: number }>) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "rasha_cart_v1";
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // ignore corrupted cart storage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage quota failures
    }
  }, [items, hydrated]);

  const addItem = (incoming: Omit<CartItem, "quantity">, qty = 1): boolean => {
    if (incoming.maxStock <= 0 || qty <= 0) return false;
    let added = false;
    setItems((prev) => {
      const existing = prev.find((i) => i.variantId === incoming.variantId);
      if (existing) {
        const nextQty = Math.min(incoming.maxStock, existing.quantity + qty);
        added = nextQty > existing.quantity;
        return prev.map((i) =>
          i.variantId === incoming.variantId
            ? { ...i, unitPrice: incoming.unitPrice, maxStock: incoming.maxStock, quantity: nextQty }
            : i,
        );
      }
      added = true;
      return [...prev, { ...incoming, quantity: Math.min(incoming.maxStock, qty) }];
    });
    return added;
  };

  const addItemsBatch = (batch: Array<Omit<CartItem, "quantity"> & { quantity: number }>) => {
    setItems((prev) => {
      const next = [...prev];
      for (const incoming of batch) {
        if (incoming.maxStock <= 0 || incoming.quantity <= 0) continue;
        const idx = next.findIndex((i) => i.variantId === incoming.variantId);
        if (idx >= 0) {
          const current = next[idx]!;
          next[idx] = {
            ...current,
            unitPrice: incoming.unitPrice,
            maxStock: incoming.maxStock,
            quantity: Math.min(incoming.maxStock, current.quantity + incoming.quantity),
          };
        } else {
          next.push({
            ...incoming,
            quantity: Math.min(incoming.maxStock, incoming.quantity),
          });
        }
      }
      return next;
    });
  };

  const updateQuantity = (variantId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i.variantId !== variantId));
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.variantId === variantId ? { ...i, quantity: Math.min(i.maxStock, quantity) } : i,
      ),
    );
  };

  const removeItem = (variantId: string) => {
    setItems((prev) => prev.filter((i) => i.variantId !== variantId));
  };

  const clearCart = () => setItems([]);

  const value = useMemo<CartContextValue>(() => {
    const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    return {
      items,
      itemCount,
      subtotal,
      drawerOpen,
      setDrawerOpen,
      addItem,
      addItemsBatch,
      updateQuantity,
      removeItem,
      clearCart,
    };
  }, [items, drawerOpen]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}