import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { Composer } from "@/components/chat/Composer";
import { useRequestReply } from "@/hooks/use-request-reply";
import { createChat, useChatStore } from "@/lib/chat-store";
import { MAX_NAME_LENGTH } from "@/lib/chats";

export const Route = createFileRoute("/_authenticated/app/")({
  head: () => ({
    meta: [
      { title: "New chat — Sotto Voce" },
      { name: "description", content: "Describe how someone is acting and find out what might be behind it." },
      { property: "og:title", content: "New chat — Sotto Voce" },
      { property: "og:description", content: "Describe how someone is acting and find out what might be behind it." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NewChat,
});

const examples = [
  "My sister rolled her eyes when I mentioned my new job.",
  "My friend keeps saying 'I'm fine' but won't look at me.",
  "My dad got really quiet after dinner with the neighbours.",
];

function NewChat() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const requestReply = useRequestReply();
  const { status } = useChatStore();
  const ready = status === "ready";

  const start = (text: string) => {
    if (!ready) return;
    const { chat, replyId, saved } = createChat({ name, firstMessage: text });
    void requestReply(chat.id, replyId, { after: saved });
    navigate({ to: "/app/chat/$chatId", params: { chatId: chat.id } });
  };

  return (
    <div className="paper-grain flex flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-12">
        <h1 className="animate-rise text-center text-5xl leading-tight text-foreground md:text-6xl">
          Who's on your <em className="text-primary">mind</em>?
        </h1>
        <p className="mx-auto mt-3 max-w-md text-center text-ink-soft">
          Tell us what you noticed. We'll explain what might be going on — short and simple.
        </p>

        <div className="mt-10 space-y-3">
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-card/60 px-4 py-2.5">
            <label htmlFor="person-name" className="shrink-0 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
              Save as
            </label>
            <input
              id="person-name"
              value={name}
              maxLength={MAX_NAME_LENGTH}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Mom, Riya, Arjun (work) — optional"
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Composer onSend={start} disabled={!ready} {...(ready ? {} : { placeholder: "Loading your chats…" })} />
        </div>

        <div className="mt-8">
          <p className="mb-3 text-center text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Try something like
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {examples.map((ex) => (
              <button
                key={ex}
                type="button"
                disabled={!ready}
                onClick={() => start(ex)}
                className="rounded-full border border-border bg-card/60 px-4 py-2 text-left text-sm text-ink-soft transition-colors hover:border-primary/40 hover:bg-card hover:text-foreground"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
