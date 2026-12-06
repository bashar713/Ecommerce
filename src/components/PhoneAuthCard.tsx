import { useState, type FormEvent } from "react";
import { ArrowLeft, Loader2, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { COUNTRY_CODES, normalizePhone } from "@/lib/format";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { loginPhoneCustomer, registerPhoneCustomer } from "@/functions/auth.functions";

interface PhoneAuthCardProps {
  defaultCountryCode?: string;
  title?: string;
  subtitle?: string;
  onAuthenticated?: () => void;
}

export function PhoneAuthCard({
  defaultCountryCode = "+972",
  title = "Quick Mobile Sign In",
  subtitle = "Use your mobile number and a password. No text message required.",
  onAuthenticated,
}: PhoneAuthCardProps) {
  const { refreshProfile } = useAuth();
  const [step, setStep] = useState<"phone" | "login" | "register">("phone");
  const [countryCode, setCountryCode] = useState(defaultCountryCode);
  const [localPhone, setLocalPhone] = useState("");
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [password, setPassword] = useState("");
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
    setNormalizedPhone(formatted);
    setPassword("");
    setStep("login");
  }

  async function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.trim().length < 6) {
      setError("Please use a password of at least 6 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const tokens =
        step === "login"
          ? await loginPhoneCustomer({ data: { phone: normalizedPhone, password } })
          : await registerPhoneCustomer({
              data: {
                phone: normalizedPhone,
                password,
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
        <form onSubmit={handlePasswordSubmit} className="space-y-4">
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
                Welcome to Rasha. Choose a password of at least 6 characters for your next order.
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
            <Label htmlFor="rasha-password">
              {step === "login" ? "Password" : "Create a password"}
            </Label>
            <Input
              id="rasha-password"
              type="password"
              autoComplete={step === "login" ? "current-password" : "new-password"}
              minLength={6}
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="h-11"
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
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep(step === "login" ? "register" : "login");
            }}
            className="w-full text-center text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {step === "login" ? "New here? Create an account" : "Already have a password? Sign in"}
          </button>
        </form>
      )}
    </div>
  );
}