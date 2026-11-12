import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — Sotto Voce" },
      { name: "description", content: "Choose a new password for your Sotto Voce account." },
      { property: "og:title", content: "Set a new password — Sotto Voce" },
      { property: "og:description", content: "Choose a new password for your Sotto Voce account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

const fieldClass =
  "h-11 w-full rounded-xl border border-input bg-card px-4 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/60 focus:ring-2 focus:ring-ring/20";

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The email link signs the person in for a password reset; wait for that.
  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    void supabase.auth.getSession().then(({ data: s }) => {
      setReady((prev) => prev ?? (s.session ? true : fromLink ? null : false));
    });
    const timer = window.setTimeout(() => setReady((prev) => prev ?? false), 4000);
    return () => {
      data.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(error.message);
    navigate({ to: "/app", replace: true });
  };

  return (
    <div className="paper-grain flex min-h-dvh flex-col px-6 py-8">
      <Link to="/" className="font-display text-3xl tracking-tight text-foreground">
        sotto voce<span className="text-primary">.</span>
      </Link>
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
        <h1 className="text-5xl leading-tight text-foreground">Set a new password</h1>

        {ready === null && <p className="mt-6 text-ink-soft">Checking your link…</p>}

        {ready === false && (
          <div className="mt-6 space-y-4 text-ink-soft">
            <p>This reset link has expired or was already used. Ask for a new one from the sign-in page.</p>
            <Link to="/auth" className="text-sm font-medium text-primary hover:underline">
              Go to sign in
            </Link>
          </div>
        )}

        {ready && (
          <form onSubmit={(e) => void submit(e)} className="mt-8 space-y-3">
            <div className="space-y-1.5">
              <label htmlFor="new-password" className="text-sm font-medium text-foreground">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className={fieldClass}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="confirm-password" className="text-sm font-medium text-foreground">
                Type it again
              </label>
              <input
                id="confirm-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className={fieldClass}
              />
            </div>
            {error && (
              <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" variant="hero" size="xl" disabled={busy} className="mt-2 w-full">
              {busy ? "Saving…" : "Save new password"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
