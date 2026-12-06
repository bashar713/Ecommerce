import { describe, expect, it } from "vitest";
import {
  buildWhatsAppUrl,
  calculateDeliveryFee,
  formatCount,
  formatMoney,
  getStockStatus,
  normalizePhone,
} from "@/lib/format";
import { validatePaymentSelection } from "@/lib/payment";

describe("Rasha store business rules", () => {
  it("formats Israeli Shekel prices cleanly", () => {
    expect(formatMoney(320, "₪")).toBe("₪320");
    expect(formatMoney(25.5, "₪")).toBe("₪25.50");
    expect(formatMoney(1350, "₪")).toBe("₪1,350");
    expect(formatMoney(1234.5, "₪")).toBe("₪1,234.50");
    expect(formatMoney(1000000, "₪")).toBe("₪1,000,000");
    expect(formatCount(999)).toBe("999");
    expect(formatCount(1000)).toBe("1,000");
    expect(formatCount(25000)).toBe("25,000");
  });

  it("applies flat delivery fee below threshold and complimentary delivery at/above ₪350", () => {
    expect(calculateDeliveryFee(240, "delivery", 25, 350)).toBe(25);
    expect(calculateDeliveryFee(350, "delivery", 25, 350)).toBe(0);
    expect(calculateDeliveryFee(490, "delivery", 25, 350)).toBe(0);
    expect(calculateDeliveryFee(240, "pickup", 25, 350)).toBe(0);
  });

  it("classifies stock availability into in stock, low stock, and out of stock", () => {
    expect(getStockStatus(0).state).toBe("out_of_stock");
    expect(getStockStatus(2)).toEqual({ state: "low_stock", label: "Low Stock — Only 2 left" });
    expect(getStockStatus(8)).toEqual({ state: "in_stock", label: "In Stock" });
  });

  it("normalizes Israeli mobile numbers with or without leading zero", () => {
    expect(normalizePhone("+972", "050-123-4567")).toBe("+972501234567");
    expect(normalizePhone("+972", "501234567")).toBe("+972501234567");
  });

  it("builds a clean WhatsApp chat link", () => {
    expect(buildWhatsAppUrl("+972 50-123-4567")).toBe("https://wa.me/972501234567");
    expect(buildWhatsAppUrl("+972501234567", "Hi Rasha")).toBe(
      "https://wa.me/972501234567?text=Hi%20Rasha",
    );
  });

  it("allows Cash on Delivery and blocks Coming Soon Card payment", () => {
    expect(validatePaymentSelection("COD").ok).toBe(true);
    expect(validatePaymentSelection("CARD").ok).toBe(false);
  });
});