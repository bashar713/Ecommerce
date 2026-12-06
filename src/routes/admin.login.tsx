import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/admin/login")({
  head: () => ({
    meta: [
      { title: "Owner Sign In — Rasha" },
      { name: "description", content: "Sign in to the Rasha perfume store owner dashboard." },
      { property: "og:title", content: "Owner Sign In — Rasha" },
      {
        property: "og:description",
        content: "Sign in to the Rasha perfume store owner dashboard.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const navigate = useNavigate();
  const { user, isAdmin, loading, refreshProfile } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user && isAdmin) {
      void navigate({ to: "/admin", replace: true });
    }
  }, [loading, user, isAdmin, navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { data, error: signErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signErr || !data.user) {
        throw new Error(signErr?.message ?? "Invalid email or password.");
      }

      const { data: hasAdmin } = await supabase.rpc("has_role", {
        _user_id: data.user.id,
        _role: "admin",
      });

      if (!hasAdmin) {
        await supabase.auth.signOut();
        throw new Error("This account does not have store owner permissions.");
      }

      await refreshProfile();
      void navigate({ to: "/admin", replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <Link to="/" aria-label="Rasha" className="mb-8 inline-flex transition-opacity hover:opacity-75">
        <img src="/images/logo.svg" alt="" className="h-20 w-auto" />
      </Link>

      <div className="w-full max-w-md rounded-md border border-border bg-card p-7 sm:p-8">
        <div className="mb-6 space-y-1">
          <div className="flex items-center gap-2 text-xs tracking-[0.16em] text-gold uppercase">
            <Lock className="h-3.5 w-3.5" />
            <span>Owner Access</span>
          </div>
          <h1 className="font-display text-3xl font-normal text-foreground">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Sign in with your store owner email and password.
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-sm border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="admin-email">Email</Label>
            <Input
              id="admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@rasha.store"
              required
              className="h-11"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-password">Password</Label>
            <Input
              id="admin-password"
              type="password"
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
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign In"}
          </Button>
        </form>
      </div>

      <Link
        to="/"
        className="mt-6 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Return to storefront
      </Link>
    </div>
  );
}