import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function sanitizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) {
    throw new Error("Please enter a valid mobile phone number.");
  }
  return `+${digits}`;
}

function assertPin(pin: string): string {
  const trimmed = pin.trim();
  if (!/^\d{4}$/.test(trimmed)) {
    throw new Error("Please enter a 4-digit numeric PIN.");
  }
  return trimmed;
}

function phoneCredentials(normalizedPhone: string, pin: string) {
  const digits = normalizedPhone.replace(/\D/g, "");
  return {
    email: `phone_${digits}@phone.rasha.local`,
    password: `RashaPin#2026:${digits}:${pin}`,
  };
}

function createServerAuthClient() {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers) {
          new Headers(init.headers).forEach((v, k) => headers.set(k, v));
        }
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export const checkPhoneExists = createServerFn({ method: "POST" })
  .inputValidator((input: { phone: string }) => input)
  .handler(async ({ data }) => {
    const phone = sanitizePhone(data.phone);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile, error } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("phone", phone)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return { exists: Boolean(profile), phone };
  });

export const registerPhoneCustomer = createServerFn({ method: "POST" })
  .inputValidator(
    (input: { phone: string; pin: string; fullName: string; defaultAddress?: string }) => input,
  )
  .handler(async ({ data }) => {
    const phone = sanitizePhone(data.phone);
    const pin = assertPin(data.pin);
    const fullName = data.fullName.trim();
    const defaultAddress = (data.defaultAddress ?? "").trim();

    if (fullName.length < 2) {
      throw new Error("Please enter your name.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("phone", phone)
      .maybeSingle();

    if (existing) {
      throw new Error("This phone number is already registered. Please sign in with your PIN.");
    }

    const { email, password } = phoneCredentials(phone, pin);
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        phone,
        full_name: fullName,
        default_address: defaultAddress,
      },
    });

    if (createErr || !created.user) {
      throw new Error(createErr?.message ?? "Could not create your customer account.");
    }

    await supabaseAdmin
      .from("profiles")
      .upsert(
        {
          id: created.user.id,
          phone,
          full_name: fullName,
          default_address: defaultAddress,
        },
        { onConflict: "id" },
      );

    const authClient = createServerAuthClient();
    const { data: signInData, error: signInErr } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (signInErr || !signInData.session) {
      throw new Error(signInErr?.message ?? "Account created, please sign in with your PIN.");
    }

    return {
      access_token: signInData.session.access_token,
      refresh_token: signInData.session.refresh_token,
    };
  });

export const loginPhoneCustomer = createServerFn({ method: "POST" })
  .inputValidator((input: { phone: string; pin: string }) => input)
  .handler(async ({ data }) => {
    const phone = sanitizePhone(data.phone);
    const pin = assertPin(data.pin);
    const { email, password } = phoneCredentials(phone, pin);

    const authClient = createServerAuthClient();
    const { data: signInData, error } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !signInData.session) {
      throw new Error("Incorrect 4-digit PIN for this phone number.");
    }

    return {
      access_token: signInData.session.access_token,
      refresh_token: signInData.session.refresh_token,
    };
  });

export const checkIsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error) return { isAdmin: false };
    return { isAdmin: Boolean(data) };
  });