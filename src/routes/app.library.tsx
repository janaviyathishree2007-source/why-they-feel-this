import { Link, createFileRoute, useHydrated } from "@tanstack/react-router";
import { Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import { EditableName } from "@/components/chat/EditableName";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { deleteChat, renameChat, useChats } from "@/lib/chat-store";

export const Route = createFileRoute("/app/library")({
  head: () => ({
    meta: [
      { title: "Library — Sotto Voce" },
      { name: "description", content: "All your saved Sotto Voce chats, one for each person." },
      { property: "og:title", content: "Library — Sotto Voce" },
      { property: "og:description", content: "All your saved Sotto Voce chats, one for each person." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LibraryPage,
});

const dateFormat = new Intl.DateTimeFormat("en", { day: "numeric", month: "short" });

function LibraryPage() {
  const hydrated = useHydrated();
  const chats = useChats();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (c) => c.name.toLowerCase().includes(q) || c.messages.some((m) => m.text.toLowerCase().includes(q)),
    );
  }, [chats, query]);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-3xl px-5 py-10 md:px-8">
        <h1 className="text-5xl text-foreground">Library</h1>
        <p className="mt-2 text-ink-soft">Your past chats, saved by name. Open one to keep talking about the same person.</p>

        {hydrated && chats.length > 0 && (
          <div className="mt-8 flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-2.5">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or what you wrote"
              aria-label="Search chats"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
        )}

        {hydrated && chats.length === 0 && (
          <div className="mt-12 rounded-3xl border border-dashed border-border bg-card/50 px-6 py-14 text-center">
            <p className="font-display text-3xl text-foreground">Nothing saved yet</p>
            <p className="mt-2 text-sm text-ink-soft">Start a chat about someone and it will show up here.</p>
            <Link
              to="/app"
              className="mt-6 inline-flex rounded-full bg-foreground px-5 py-2.5 text-sm text-background hover:bg-primary hover:text-primary-foreground"
            >
              Start a new chat
            </Link>
          </div>
        )}

        {hydrated && chats.length > 0 && filtered.length === 0 && (
          <p className="mt-10 text-center text-sm text-muted-foreground">No chats match "{query}".</p>
        )}

        <ul className="mt-6 space-y-3">
          {filtered.map((c) => {
            const lastUser = [...c.messages].reverse().find((m) => m.role === "user");
            const count = c.messages.filter((m) => m.role === "user").length;
            return (
              <li
                key={c.id}
                className="group flex items-center gap-4 rounded-2xl border border-border bg-card px-4 py-3.5 transition-shadow hover:shadow-soft"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary font-display text-xl text-primary-foreground">
                  {c.name[0]?.toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <EditableName
                    name={c.name}
                    onRename={(n) => renameChat(c.id, n)}
                    inputClassName="font-medium text-foreground"
                  />
                  <Link
                    to="/app/chat/$chatId"
                    params={{ chatId: c.id }}
                    className="block truncate text-sm text-muted-foreground hover:text-foreground"
                  >
                    {lastUser?.text ?? "No messages yet"}
                  </Link>
                </div>
                <div className="hidden shrink-0 text-right text-xs text-muted-foreground sm:block">
                  <p>{dateFormat.format(c.updatedAt)}</p>
                  <p>
                    {count} {count === 1 ? "message" : "messages"}
                  </p>
                </div>
                <Link
                  to="/app/chat/$chatId"
                  params={{ chatId: c.id }}
                  className="shrink-0 rounded-full border border-border px-4 py-1.5 text-sm text-foreground transition-colors hover:bg-foreground hover:text-background"
                >
                  Open
                </Link>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button
                      type="button"
                      aria-label={`Delete ${c.name}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete "{c.name}"?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This removes the whole chat from this browser. It can't be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep it</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => deleteChat(c.id)}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
