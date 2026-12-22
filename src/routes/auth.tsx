import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import { useAuthUser } from "@/hooks/use-auth-user";
import tulip from "@/assets/tulip-line-warm.png.asset.json";
import { GoogleButton } from "@/components/account/GoogleButton";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { rememberAfterAuth, safeRedirect } from "@/lib/auth-redirect";
import { MAX_NAME_LENGTH } from "@/lib/chats";

const searchSchema = z.object({
  redirect: z.string().optional(),
  mode: z.enum(["signin", "signup"]).optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Sign in — Sotto Voce" },
      { name: "description", content: "Sign in to Sotto Voce to keep each person's chats saved across all your devices." },
      { property: "og:title", content: "Sign in — Sotto Voce" },
      { property: "og:description", content: "Sign in to Sotto Voce to keep each person's chats saved across all your devices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot" | "check-email" | "reset-sent";

const fieldClass =
  "h-11 w-full rounded-xl border border-input bg-card px-4 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/60 focus:ring-2 focus:ring-ring/20";

function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("database error") || m.includes("failed to fetch")) return "The account service is not ready right now. Please try again shortly.";
  if (m.includes("invalid login")) return "That email and password don't match. Try again.";
  if (m.includes("email not confirmed")) return "Please confirm your email first — check your inbox for the link.";
  if (m.includes("already registered")) return "There's already an account with this email. Sign in instead.";
  if (m.includes("password") && (m.includes("weak") || m.includes("pwned") || m.includes("leaked")))
    return "That password is too easy to guess. Try a longer, more unique one.";
  if (m.includes("rate limit")) return "Too many tries. Wait a minute and try again.";
  return message;
}

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const user = useAuthUser();
  const target = safeRedirect(search.redirect);
  const [mode, setMode] = useState<Mode>(search.mode ?? "signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) void navigate({ href: target, replace: true });
  }, [user, navigate, target]);

  const switchMode = (next: Mode) => {
    setError(null);
    setMode(next);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) return setError(friendlyError(error.message));
        navigate({ href: target, replace: true });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: name.trim().slice(0, MAX_NAME_LENGTH) || undefined },
          },
        });
        if (error) return setError(friendlyError(error.message));
        if (data.session) navigate({ href: target, replace: true });
        else {
          rememberAfterAuth(target);
          setMode("check-email");
        }
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) return setError(friendlyError(error.message));
        setMode("reset-sent");
      }
    } catch {
      setError("Couldn't reach the account service. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setError(null);
    setBusy(true);
    rememberAfterAuth(target);
    try {
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
      if (result.error) {
        setError("Google sign-in didn't finish. Try again.");
        return;
      }
      if (result.redirected) return;
      navigate({ href: target, replace: true });
    } catch {
      setError("Google sign-in didn't finish. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const title =
    mode === "signup"
      ? "Create your account"
      : mode === "forgot"
        ? "Reset your password"
        : mode === "check-email" || mode === "reset-sent"
          ? "Check your email"
          : "Welcome back";

  return (
    <div className="paper-grain grid min-h-dvh md:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden border-r border-border bg-secondary/40 md:block">
        <img
          src={tulip.url}
          alt="A single tulip drawn in one thin espresso-brown line"
          width={720}
          height={1280}
          className="absolute inset-0 h-full w-full object-cover opacity-90"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-background via-background/80 to-transparent px-10 pb-12 pt-32">
          <p className="max-w-sm font-display text-4xl leading-tight text-foreground">
            Every person gets their own <em className="text-primary">quiet</em> notebook.
          </p>
          <p className="mt-3 max-w-sm text-sm text-ink-soft">Your chats are saved to your account, so they follow you to any device.</p>
        </div>
      </aside>

      <main className="flex flex-col px-6 py-8 md:px-14">
        <div className="flex items-center justify-between">
          <Link to="/" className="font-display text-3xl tracking-tight text-foreground">
            sotto voce<span className="text-primary">.</span>
          </Link>
          <Link to="/" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Home
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="animate-rise text-5xl leading-tight text-foreground">{title}</h1>

          {mode === "check-email" && (
            <div className="mt-6 space-y-4 text-ink-soft">
              <p>
                We sent a link to <span className="font-medium text-foreground">{email}</span>. Open it to confirm your
                account, and you'll be signed in.
              </p>
              <Button variant="ghost" type="button" onClick={() => switchMode("signin")} className="text-sm text-primary hover:underline">
                Back to sign in
              </Button>
            </div>
          )}

          {mode === "reset-sent" && (
            <div className="mt-6 space-y-4 text-ink-soft">
              <p>
                If there's an account for <span className="font-medium text-foreground">{email}</span>, a link to set a
                new password is on its way.
              </p>
              <Button variant="ghost" type="button" onClick={() => switchMode("signin")} className="text-sm text-primary hover:underline">
                Back to sign in
              </Button>
            </div>
          )}

          {(mode === "signin" || mode === "signup" || mode === "forgot") && (
            <>
              <p className="mt-3 text-ink-soft">
                {mode === "signup"
                  ? "Save every chat to your account and pick up on any device."
                  : mode === "forgot"
                    ? "Enter your email and we'll send you a link to set a new one."
                    : "Sign in to see the people you've been thinking about."}
              </p>

              {mode !== "forgot" && (
                <>
                  <GoogleButton onClick={() => void google()} disabled={busy} className="mt-8" />
                  <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    <span className="h-px flex-1 bg-border" /> or with email <span className="h-px flex-1 bg-border" />
                  </div>
                </>
              )}

              <form onSubmit={(e) => void submit(e)} className={mode === "forgot" ? "mt-8 space-y-3" : "space-y-3"}>
                {mode === "signup" && (
                  <div className="space-y-1.5">
                    <label htmlFor="display-name" className="text-sm font-medium text-foreground">
                      Your name
                    </label>
                    <input
                      id="display-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={MAX_NAME_LENGTH}
                      autoComplete="name"
                      placeholder="What should we call you?"
                      className={fieldClass}
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <label htmlFor="email" className="text-sm font-medium text-foreground">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="you@example.com"
                    className={fieldClass}
                  />
                </div>
                {mode !== "forgot" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="password" className="text-sm font-medium text-foreground">
                        Password
                      </label>
                      {mode === "signin" && (
                        <Button variant="ghost"
                          type="button"
                          onClick={() => switchMode("forgot")}
                          className="text-xs text-muted-foreground hover:text-primary"
                        >
                          Forgot password?
                        </Button>
                      )}
                    </div>
                    <input
                      id="password"
                      type="password"
                      required
                      minLength={mode === "signup" ? 8 : undefined}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                      className={fieldClass}
                    />
                  </div>
                )}

                {error && (
                  <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
                    {error}
                  </p>
                )}

                <Button type="submit" variant="hero" size="xl" disabled={busy} className="mt-2 w-full">
                  {busy
                    ? "One moment…"
                    : mode === "signup"
                      ? "Create account"
                      : mode === "forgot"
                        ? "Send reset link"
                        : "Sign in"}
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-ink-soft">
                {mode === "signup" ? (
                  <>
                    Already have an account?{" "}
                    <Button variant="ghost" type="button" onClick={() => switchMode("signin")} className="font-medium text-primary hover:underline">
                      Sign in
                    </Button>
                  </>
                ) : mode === "forgot" ? (
                  <Button variant="ghost" type="button" onClick={() => switchMode("signin")} className="font-medium text-primary hover:underline">
                    Back to sign in
                  </Button>
                ) : (
                  <>
                    New here?{" "}
                    <Button variant="ghost" type="button" onClick={() => switchMode("signup")} className="font-medium text-primary hover:underline">
                      Create an account
                    </Button>
                  </>
                )}
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
