export const CATEGORIES = ["All", "Men", "Women", "Unisex", "Niche/Oud", "Gift Sets"] as const;
export const PRODUCT_CATEGORIES = ["Men", "Women", "Unisex", "Niche/Oud", "Gift Sets"] as const;
export const SCENT_FAMILIES = ["Woody", "Floral", "Fresh", "Oriental", "Sweet"] as const;
export const CONCENTRATIONS = [
  "Eau de Parfum",
  "Eau de Toilette",
  "Extrait de Parfum",
  "Parfum",
] as const;

export const COUNTRY_CODES = [
  { code: "+972", label: "IL (+972)" },
  { code: "+970", label: "PS (+970)" },
  { code: "+962", label: "JO (+962)" },
  { code: "+971", label: "AE (+971)" },
  { code: "+1", label: "US (+1)" },
  { code: "+44", label: "UK (+44)" },
  { code: "+33", label: "FR (+33)" },
] as const;

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; badgeClass: string }> = {
  pending: {
    label: "Pending",
    badgeClass: "border-warning/40 bg-warning/10 text-foreground",
  },
  confirmed: {
    label: "Confirmed",
    badgeClass: "border-gold/50 bg-gold/15 text-foreground",
  },
  out_for_delivery: {
    label: "Out for Delivery",
    badgeClass: "border-primary/30 bg-primary/10 text-foreground",
  },
  delivered: {
    label: "Delivered",
    badgeClass: "border-success/40 bg-success/10 text-success",
  },
  cancelled: {
    label: "Cancelled",
    badgeClass: "border-destructive/30 bg-destructive/10 text-destructive",
  },
};

function withThousandsSeparator(value: string): string {
  const sign = value.startsWith("-") ? "-" : "";
  const unsigned = sign ? value.slice(1) : value;
  const [whole, fraction] = unsigned.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction !== undefined ? `${sign}${grouped}.${fraction}` : `${sign}${grouped}`;
}

export function formatCount(value: number): string {
  const safe = Number.isFinite(value) ? Math.trunc(value) : 0;
  return withThousandsSeparator(String(safe));
}

export function formatMoney(amount: number, symbol = "₪"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe * 100) / 100;
  const formatted = Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(2);
  return `${symbol}${withThousandsSeparator(formatted)}`;
}

export function normalizePhone(countryCode: string, rawLocal: string): string {
  const codeDigits = countryCode.replace(/\D/g, "");
  let localDigits = rawLocal.replace(/\D/g, "");
  if (localDigits.startsWith("0")) {
    localDigits = localDigits.slice(1);
  }
  if (!localDigits) return "";
  if (localDigits.startsWith(codeDigits) && localDigits.length > codeDigits.length + 6) {
    return `+${localDigits}`;
  }
  return `+${codeDigits}${localDigits}`;
}

export function buildWhatsAppUrl(phone: string, message?: string): string {
  const digits = phone.replace(/\D/g, "");
  const base = `https://wa.me/${digits}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function calculateDeliveryFee(
  subtotal: number,
  deliveryMethod: "delivery" | "pickup",
  flatFee: number,
  freeThreshold: number,
): number {
  if (deliveryMethod === "pickup" || subtotal <= 0) return 0;
  return subtotal >= freeThreshold ? 0 : flatFee;
}

export function getStockStatus(stockQuantity: number): {
  state: "in_stock" | "low_stock" | "out_of_stock";
  label: string;
} {
  if (stockQuantity <= 0) {
    return { state: "out_of_stock", label: "Out of Stock" };
  }
  if (stockQuantity <= 3) {
    return {
      state: "low_stock",
      label: `Low Stock — Only ${formatCount(stockQuantity)} left`,
    };
  }
  return { state: "in_stock", label: "In Stock" };
}

export function formatOrderDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}