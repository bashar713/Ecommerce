import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { StoreSettingsRow } from "@/functions/store.functions";
import { adminUpdateStoreSettings } from "@/functions/admin.functions";

interface AdminSettingsProps {
  settings: StoreSettingsRow;
  onRefresh: () => Promise<void>;
}

export function AdminSettings({ settings, onRefresh }: AdminSettingsProps) {
  const [storeName, setStoreName] = useState(settings.store_name);
  const [deliveryFee, setDeliveryFee] = useState(String(settings.delivery_fee));
  const [freeThreshold, setFreeThreshold] = useState(String(settings.free_delivery_threshold));
  const [contactPhone, setContactPhone] = useState(settings.contact_phone);
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsapp_number);
  const [storeAddress, setStoreAddress] = useState(settings.store_address);
  const [heroTagline, setHeroTagline] = useState(settings.hero_tagline);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStoreName(settings.store_name);
    setDeliveryFee(String(settings.delivery_fee));
    setFreeThreshold(String(settings.free_delivery_threshold));
    setContactPhone(settings.contact_phone);
    setWhatsappNumber(settings.whatsapp_number);
    setStoreAddress(settings.store_address);
    setHeroTagline(settings.hero_tagline);
  }, [settings]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const fee = Number(deliveryFee);
    const threshold = Number(freeThreshold);
    if (!Number.isFinite(fee) || fee < 0 || !Number.isFinite(threshold) || threshold < 0) {
      toast.error("Delivery fee and threshold must be valid numbers (0 or higher).");
      return;
    }
    setSaving(true);
    try {
      await adminUpdateStoreSettings({
        data: {
          store_name: storeName,
          delivery_fee: fee,
          free_delivery_threshold: threshold,
          contact_phone: contactPhone,
          whatsapp_number: whatsappNumber,
          store_address: storeAddress,
          hero_tagline: heroTagline,
        },
      });
      await onRefresh();
      toast.success("Store settings updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-2xl space-y-5 rounded-md border border-border bg-card p-6"
    >
      <h2 className="font-display text-2xl font-normal text-foreground">Store Settings</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="set-name">Store Name</Label>
          <Input
            id="set-name"
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="set-tagline">Hero Banner Notice</Label>
          <Input
            id="set-tagline"
            value={heroTagline}
            onChange={(e) => setHeroTagline(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="set-fee">Flat Local Delivery Fee ({settings.currency_symbol})</Label>
          <Input
            id="set-fee"
            type="number"
            min="0"
            step="0.01"
            value={deliveryFee}
            onChange={(e) => setDeliveryFee(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="set-free">
            Free Delivery Threshold ({settings.currency_symbol})
          </Label>
          <Input
            id="set-free"
            type="number"
            min="0"
            step="0.01"
            value={freeThreshold}
            onChange={(e) => setFreeThreshold(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="set-phone">Store Contact Phone</Label>
          <Input
            id="set-phone"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="set-wa">WhatsApp Support Number (digits with country code)</Label>
          <Input
            id="set-wa"
            placeholder="972501234567"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="set-address">Boutique Pickup Address</Label>
        <Input
          id="set-address"
          value={storeAddress}
          onChange={(e) => setStoreAddress(e.target.value)}
        />
      </div>

      <Button
        type="submit"
        disabled={saving}
        className="rounded-full px-6 text-xs tracking-[0.14em] uppercase"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Settings"}
      </Button>
    </form>
  );
}