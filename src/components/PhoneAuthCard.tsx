import { useState, type FormEvent } from "react";
import { ArrowLeft, Loader2, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { COUNTRY_CODES, normalizePhone } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  checkPhoneExists,
  loginPhoneCustomer,
  registerPhoneCustomer,
} from "@/functions/auth.functions";

interface PhoneAuthCardProps {
  defaultCountryCode?: string;
  title?: string;
  subtitle?: string;
  onAuthenticated?: () => void;
}

export function PhoneAuthCard({
  defaultCountryCode = "+972",
  title = "Quick Mobile Sign In",
  subtitle = "Use your mobile number and a 4-digit PIN — no password needed.",
  onAuthenticated,
}: PhoneAuthCardProps) {
  const { refreshProfile } = useAuth();
  const [step, setStep] = useState<"phone" | "login" | "register">("phone");
  const [countryCode, setCountryCode] = useState(defaultCountryCode);
  const [localPhone, setLocalPhone] = useState("");
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [pin, setPin] = useState("");
  const [fullName, setFullName] = useState("");
  const [defaultAddress, setDefaultAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePhoneSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const formatted = normalizePhone(countryCode, localPhone);
    if (!formatted || formatted.replace(/\D/g, "").length < 8) {
      setError("Please enter a valid mobile number.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await checkPhoneExists({ data: { phone: formatted } });
      setNormalizedPhone(res.phone);
      setPin("");
      setStep(res.exists ? "login" : "register");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check phone number.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePinSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{4}$/.test(pin.trim())) {
      setError("Please enter a 4-digit numeric PIN.");
      return;
    }
    setSubmitting(true);
    try {
      const tokens =
        step === "login"
          ? await loginPhoneCustomer({ data: { phone: normalizedPhone, pin } })
          : await registerPhoneCustomer({
              data: {
                phone: normalizedPhone,
                pin,
                fullName,
                defaultAddress,
              },
            });

      const { error: sessErr } = await supabase.auth.setSession({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
      });
      if (sessErr) throw sessErr;

      await refreshProfile();
      onAuthenticated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-md border border-border bg-card p-6 sm:p-8">
      <div className="mb-6 space-y-1.5">
        <div className="flex items-center gap-2 text-xs tracking-[0.16em] text-gold uppercase">
          <Phone className="h-3.5 w-3.5" />
          <span>Rasha Express Access</span>
        </div>
        <h2 className="font-display text-3xl font-normal text-foreground">{title}</h2>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>

      {error && (
        <div className="mb-4 rounded-sm border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          {error}
        </div>
      )}

      {step === "phone" ? (
        <form onSubmit={handlePhoneSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="rasha-phone">Mobile Phone Number</Label>
            <div className="flex gap-2">
              <select
                aria-label="Country code"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="h-11 rounded-md border border-input bg-background px-2.5 text-sm text-foreground focus:border-gold focus:outline-none"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <Input
                id="rasha-phone"
                type="tel"
                inputMode="tel"
                placeholder="50-123-4567"
                value={localPhone}
                onChange={(e) => setLocalPhone(e.target.value)}
                required
                className="h-11 flex-1"
              />
            </div>
          </div>
          <Button
            type="submit"
            disabled={submitting}
            className="h-11 w-full rounded-full text-xs tracking-[0.16em] uppercase"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continue"}
          </Button>
        </form>
      ) : (
        <form onSubmit={handlePinSubmit} className="space-y-4">
          <button
            type="button"
            onClick={() => {
              setStep("phone");
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{normalizedPhone}</span>
          </button>

          {step === "register" && (
            <>
              <p className="text-xs text-muted-foreground">
                Welcome to Rasha. Set a quick 4-digit PIN for fast 1-click reorders next time.
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="rasha-name">Full Name</Label>
                <Input
                  id="rasha-name"
                  placeholder="Your name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="h-11"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rasha-addr">Default Delivery Address (optional)</Label>
                <Input
                  id="rasha-addr"
                  placeholder="Neighborhood, street & building"
                  value={defaultAddress}
                  onChange={(e) => setDefaultAddress(e.target.value)}
                  className="h-11"
                />
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="rasha-pin">
              {step === "login" ? "Enter your 4-digit PIN" : "Create a 4-digit PIN"}
            </Label>
            <Input
              id="rasha-pin"
              type="password"
              inputMode="numeric"
              maxLength={4}
              placeholder="••••"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              required
              className="h-12 text-center text-xl tracking-[0.5em]"
            />
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="h-11 w-full rounded-full text-xs tracking-[0.16em] uppercase"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : step === "login" ? (
              "Sign In"
            ) : (
              "Create & Continue"
            )}
          </Button>
        </form>
      )}
    </div>
  );
}