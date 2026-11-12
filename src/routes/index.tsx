import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { ArrowRight, BookmarkCheck, MessageCircleHeart, Pencil, Sparkles } from "lucide-react";

import heroFaces from "@/assets/tulip-line-warm.png.asset.json";
import { Button } from "@/components/ui/button";
import { useAuthUser } from "@/hooks/use-auth-user";
import { takeAfterAuth } from "@/lib/auth-redirect";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sotto Voce — Understand why they feel what they feel" },
      {
        name: "description",
        content:
          "Describe how someone is acting in simple words. Sotto Voce explains the likely reasons behind their emotion — short and clear.",
      },
      { property: "og:title", content: "Sotto Voce — Understand why they feel what they feel" },
      {
        property: "og:description",
        content:
          "Describe how someone is acting in simple words. Sotto Voce explains the likely reasons behind their emotion — short and clear.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const steps = [
  {
    icon: MessageCircleHeart,
    title: "Describe it",
    body: "Tell us what you noticed, in your own words. No psychology terms needed.",
  },
  {
    icon: Sparkles,
    title: "Get the why",
    body: "A few short, kind reasons that might explain the feeling behind it.",
  },
  {
    icon: BookmarkCheck,
    title: "Save by name",
    body: "Keep each person's chat under a name you choose, and pick up where you left off.",
  },
];

const people = [
  { name: "Mom", note: "Quiet after the call", count: 4 },
  { name: "Arjun (work)", note: "Snapped in the meeting", count: 2 },
  { name: "Riya", note: "Cancelled plans again", count: 6 },
];

function Index() {
  const user = useAuthUser();
  const navigate = useNavigate();

  // Coming back from Google or an email link: continue where they were headed.
  useEffect(() => {
    if (!user) return;
    const next = takeAfterAuth();
    if (next) navigate({ href: next, replace: true });
  }, [user, navigate]);

  return (
    <div className="paper-grain min-h-screen overflow-hidden">
      {/* Nav */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <a href="/" className="font-display text-3xl tracking-tight text-foreground">
          sotto voce<span className="text-primary">.</span>
        </a>
        <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
          <a href="#how" className="transition-colors hover:text-foreground">
            How it works
          </a>
          <a href="#people" className="transition-colors hover:text-foreground">
            Saved people
          </a>
        </nav>
        <Button variant="soft" size="sm" className="px-4" asChild>
          {user ? <Link to="/app">Open your chats</Link> : <Link to="/auth">Sign in</Link>}
        </Button>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-10 md:grid-cols-[1.1fr_1fr] md:pt-16">
        <div className="animate-rise">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-medium uppercase tracking-[0.18em] text-ink-soft">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            Read between the lines
          </p>
          <h1 className="text-6xl leading-[0.95] text-foreground md:text-8xl">
            Understand <em className="text-primary">why</em> they feel what they feel.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-soft">
            Describe how someone is acting in plain English. Get a short, simple explanation of
            what might be going on inside.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <Button variant="hero" size="xl" asChild>
              <Link to="/app">
                Start decoding <ArrowRight />
              </Link>
            </Button>
            <Button variant="soft" size="xl" asChild>
              <a href="#how">See how it works</a>
            </Button>
          </div>
        </div>

        <div className="relative animate-rise [animation-delay:150ms]">
          <img
            src={heroFaces.url}
            alt="A single tulip drawn in one thin espresso-brown line on parchment"
            width={720}
            height={1280}
            className="aspect-[4/5] w-full rounded-[2rem] object-cover shadow-card"
          />
          {/* Floating example card */}
          <div className="animate-drift absolute -bottom-10 -left-4 w-[85%] rounded-2xl border border-border bg-card p-5 shadow-card md:-left-12">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
              You wrote
            </p>
            <p className="mt-1 text-sm text-foreground">
              "My friend went silent after I shared my good news."
            </p>
            <div className="my-4 h-px bg-border" />
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">
              Possible reasons
            </p>
            <ul className="mt-2 space-y-1.5 text-sm text-ink-soft">
              <li>• They may be facing a hard time of their own.</li>
              <li>• A quiet pang of comparison, not dislike.</li>
              <li>• Unsure how to respond, so they paused.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl px-6 py-24">
        <h2 className="max-w-xl text-5xl leading-tight text-foreground md:text-6xl">
          Three small steps to a little more <em className="text-primary">empathy</em>.
        </h2>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {steps.map((step, i) => (
            <div
              key={step.title}
              className="group rounded-3xl border border-border bg-card/70 p-8 transition-all duration-300 hover:-translate-y-1 hover:shadow-card"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <step.icon className="h-5 w-5" />
                </span>
                <span className="font-display text-4xl text-muted-foreground/50">0{i + 1}</span>
              </div>
              <h3 className="mt-8 text-3xl text-foreground">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Saved people */}
      <section id="people" className="mx-auto max-w-6xl px-6 py-24">
        <div className="grid items-center gap-12 rounded-[2.5rem] bg-foreground p-10 text-background md:grid-cols-2 md:p-16">
          <div>
            <h2 className="text-5xl leading-tight md:text-6xl">
              One chat for <em className="text-blush">each person</em> in your life.
            </h2>
            <p className="mt-5 max-w-md leading-relaxed text-background/70">
              Save a conversation under any name — and rename it anytime. Next time they act
              differently, the context is already there.
            </p>
          </div>
          <ul className="space-y-3">
            {people.map((p) => (
              <li
                key={p.name}
                className="flex items-center justify-between rounded-2xl border border-background/10 bg-background/5 px-5 py-4"
              >
                <div className="flex items-center gap-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary font-display text-xl text-primary-foreground">
                    {p.name[0]}
                  </span>
                  <div>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-sm text-background/60">{p.note}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-background/50">
                  <span className="text-xs">{p.count} chats</span>
                  <Pencil className="h-4 w-4" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-3xl px-6 py-24 text-center">
        <h2 className="text-5xl leading-tight text-foreground md:text-7xl">
          Feelings are easier to meet when you <em className="text-primary">understand</em> them.
        </h2>
        <Button variant="hero" size="xl" className="mt-10" asChild>
          <Link to="/app">
            Start decoding <ArrowRight />
          </Link>
        </Button>
        <p className="mt-6 text-xs text-muted-foreground">
          Sotto Voce offers gentle guesses, not diagnoses.
        </p>
      </section>

      <footer className="mx-auto flex max-w-6xl items-center justify-between border-t border-border px-6 py-8 text-sm text-muted-foreground">
        <span className="font-display text-xl text-foreground">
          sotto voce<span className="text-primary">.</span>
        </span>
        <span>© 2026</span>
      </footer>
    </div>
  );
}
