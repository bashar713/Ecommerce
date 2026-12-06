export type PaymentMethodId = "COD" | "CARD";

export interface PaymentMethodConfig {
  id: PaymentMethodId;
  label: string;
  description: string;
  enabled: boolean;
  badge?: string;
}

export const PAYMENT_METHODS: readonly PaymentMethodConfig[] = [
  {
    id: "COD",
    label: "Cash on Delivery",
    description: "Pay in cash upon delivery or boutique pickup.",
    enabled: true,
  },
  {
    id: "CARD",
    label: "Credit / Debit Card",
    description: "Online card checkout via Stripe or local gateway.",
    enabled: false,
    badge: "Coming Soon",
  },
];

export interface PaymentValidationResult {
  ok: boolean;
  error?: string;
}

// Modular payment pre-check hook ready for Phase 2 gateway integration
export function validatePaymentSelection(method: PaymentMethodId): PaymentValidationResult {
  const config = PAYMENT_METHODS.find((m) => m.id === method);
  if (!config || !config.enabled) {
    return { ok: false, error: "This payment method is coming soon. Please use Cash on Delivery." };
  }
  return { ok: true };
}