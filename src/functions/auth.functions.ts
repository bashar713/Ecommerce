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

function assertPassword(password: string): string {
  const trimmed = password.trim();
  if (trimmed.length < 6) {
    throw new Error("Please use a password of at least 6 characters.");
  }
  return trimmed;
}

function phoneCredentials(normalizedPhone: string, password: string) {
  const digits = normalizedPhone.replace(/\D/g, "");
  return {
    email: `phone_${digits}@phone.rasha.local`,
    password,
  };
}

function publicSupabaseEnv() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    const missing = [
      ...(!url ? ["SUPABASE_URL"] : []),
      ...(!key ? ["SUPABASE_PUBLISHABLE_KEY"] : []),
    ];
    throw new Error(`Missing Supabase environment variable(s): ${missing.join(", ")}.`);
  }
  return { url, key };
}

function createServerAuthClient() {
  const { url, key } = publicSupabaseEnv();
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

async function assertPhoneSignupCanSignIn() {
  const { url, key } = publicSupabaseEnv();
  const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
  if (!res.ok) return;
  const settings = (await res.json()) as { mailer_autoconfirm?: boolean };
  if (settings.mailer_autoconfirm === false) {
    throw new Error(
      "Phone sign-up is blocked because Supabase still requires email confirmation. In the dashboard open Authentication, then Providers, then Email, and turn off Confirm email. Then create the account again.",
    );
  }
}

export const registerPhoneCustomer = createServerFn({ method: "POST" })
  .inputValidator(
    (input: { phone: string; password: string; fullName: string; defaultAddress?: string }) => input,
  )
  .handler(async ({ data }) => {
    const phone = sanitizePhone(data.phone);
    const password = assertPassword(data.password);
    const fullName = data.fullName.trim();
    const defaultAddress = (data.defaultAddress ?? "").trim();

    if (fullName.length < 2) {
      throw new Error("Please enter your name.");
    }

    await assertPhoneSignupCanSignIn();

    const { email } = phoneCredentials(phone, password);
    const authClient = createServerAuthClient();
    const { data: created, error: createErr } = await authClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          phone,
          full_name: fullName,
          default_address: defaultAddress,
        },
      },
    });

    if (createErr || !created.user) {
      const message = createErr?.message ?? "Could not create your customer account.";
      if (/already registered|already exists/i.test(message)) {
        throw new Error("This phone number is already registered. Please sign in with your password.");
      }
      throw new Error(message);
    }

    if (created.session) {
      return {
        access_token: created.session.access_token,
        refresh_token: created.session.refresh_token,
      };
    }

    const { data: signInData, error: signInErr } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (signInErr || !signInData.session) {
      throw new Error(signInErr?.message ?? "Account created, please sign in with your password.");
    }

    return {
      access_token: signInData.session.access_token,
      refresh_token: signInData.session.refresh_token,
    };
  });

export const loginPhoneCustomer = createServerFn({ method: "POST" })
  .inputValidator((input: { phone: string; password: string }) => input)
  .handler(async ({ data }) => {
    const phone = sanitizePhone(data.phone);
    const password = assertPassword(data.password);
    const { email, password: authPassword } = phoneCredentials(phone, password);

    const authClient = createServerAuthClient();
    const { data: signInData, error } = await authClient.auth.signInWithPassword({
      email,
      password: authPassword,
    });

    if (error || !signInData.session) {
      throw new Error("Incorrect password, or this number is not registered yet.");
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