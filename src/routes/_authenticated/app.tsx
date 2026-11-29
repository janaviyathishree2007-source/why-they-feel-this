import { Button } from "@/components/ui/button";
import { Link, Outlet, createFileRoute, useLocation, useNavigate } from "@tanstack/react-router";
import { Library, LogOut, PenLine } from "lucide-react";
import { useEffect } from "react";

import { AccountPanel, useSignOut } from "@/components/account/AccountPanel";

import { DeleteChatButton } from "@/components/chat/DeleteChatButton";
import { loadChats, useChats } from "@/lib/chat-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app")({
  head: () => ({ meta: [
    { title: "Your conversations — Sotto Voce" },
    { name: "description", content: "Your private Sotto Voce conversations and saved people." },
    { property: "og:title", content: "Your conversations — Sotto Voce" },
    { property: "og:description", content: "Your private Sotto Voce conversations and saved people." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: AppLayout,
});

const navItemClass =
  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
const navActiveClass = "bg-sidebar-accent text-sidebar-accent-foreground";

function AppLayout() {
  const { user } = Route.useRouteContext();
  const chats = useChats();
  const signOut = useSignOut();

  useEffect(() => {
    void loadChats(user.id);
  }, [user.id]);

  const recent = chats.slice(0, 6);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return (
    <div className="flex h-dvh flex-col bg-background md:flex-row">
      {/* Left navigation */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
        <div className="px-5 pb-6 pt-6">
          <Link to="/" className="font-display text-3xl tracking-tight text-sidebar-foreground">
            sotto voce<span className="text-primary">.</span>
          </Link>
        </div>

        <nav className="flex flex-col gap-1 px-3" aria-label="Main">
          <Link
            to="/app"
            activeOptions={{ exact: true }}
            className={navItemClass}
            activeProps={{ className: navActiveClass }}
          >
            <PenLine className="h-4 w-4" /> New chat
          </Link>
          <Link to="/app/library" className={navItemClass} activeProps={{ className: navActiveClass }}>
            <Library className="h-4 w-4" /> Library
            {chats.length > 0 && (
              <span className="ml-auto rounded-full bg-background/70 px-2 py-0.5 text-xs text-muted-foreground">
                {chats.length}
              </span>
            )}
          </Link>
        </nav>

        {recent.length > 0 && (
          <div className="mt-8 flex min-h-0 flex-1 flex-col px-3">
            <p className="px-3 pb-2 text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Recent
            </p>
            <ul className="flex flex-col gap-0.5 overflow-y-auto">
              {recent.map((c) => (
                <li key={c.id} className="group relative">
                  <Link
                    to="/app/chat/$chatId"
                    params={{ chatId: c.id }}
                    className="block truncate rounded-lg py-2 pl-3 pr-9 text-sm text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground" }}
                  >
                    {c.name}
                  </Link>
                  <DeleteChatButton
                    chatId={c.id}
                    name={c.name}
                    onDeleted={() => {
                      if (pathname === `/app/chat/${c.id}`) navigate({ to: "/app" });
                    }}
                    className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2 opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
                  />
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-auto border-t border-sidebar-border px-4 py-4">
          <AccountPanel user={user} />
          <p className="mt-3 px-1 text-xs leading-relaxed text-muted-foreground">Gentle guesses, not diagnoses.</p>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="flex items-center justify-between border-b border-border bg-sidebar px-4 py-3 md:hidden">
        <Link to="/" className="font-display text-2xl text-sidebar-foreground">
          sotto voce<span className="text-primary">.</span>
        </Link>
        <nav className="flex gap-1" aria-label="Main">
          <Link
            to="/app"
            activeOptions={{ exact: true }}
            className={cn(navItemClass, "px-3 py-1.5")}
            activeProps={{ className: navActiveClass }}
          >
            <PenLine className="h-4 w-4" /> New
          </Link>
          <Link
            to="/app/library"
            className={cn(navItemClass, "px-3 py-1.5")}
            activeProps={{ className: navActiveClass }}
          >
            <Library className="h-4 w-4" /> Library
          </Link>
          <Button variant="ghost"
            type="button"
            onClick={() => void signOut()}
            aria-label="Sign out"
            className={cn(navItemClass, "px-2.5 py-1.5")}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </nav>
      </header>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Outlet />
      </main>
    </div>
  );
}
