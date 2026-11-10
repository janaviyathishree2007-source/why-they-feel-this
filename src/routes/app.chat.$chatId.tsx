import { Link, createFileRoute, useHydrated } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { Composer } from "@/components/chat/Composer";
import { EditableName } from "@/components/chat/EditableName";
import { addMessage, renameChat, useChat } from "@/lib/chat-store";
import { PLACEHOLDER_REPLY } from "@/lib/chats";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/app/chat/$chatId")({
  head: () => ({
    meta: [
      { title: "Chat — Sotto Voce" },
      { name: "description", content: "A saved Sotto Voce conversation about someone in your life." },
      { property: "og:title", content: "Chat — Sotto Voce" },
      { property: "og:description", content: "A saved Sotto Voce conversation about someone in your life." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ChatPage,
});

function ChatPage() {
  const { chatId } = Route.useParams();
  const hydrated = useHydrated();
  const chat = useChat(chatId);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [chat?.messages.length]);

  if (!hydrated) return <div className="flex-1" />;

  if (!chat) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-4xl text-foreground">This chat isn't here</h1>
        <p className="text-ink-soft">It may have been deleted, or saved in a different browser.</p>
        <div className="flex gap-3">
          <Link to="/app" className="rounded-full bg-foreground px-5 py-2.5 text-sm text-background hover:bg-primary hover:text-primary-foreground">
            Start a new chat
          </Link>
          <Link to="/app/library" className="rounded-full border border-border px-5 py-2.5 text-sm text-foreground hover:bg-card">
            Open library
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-border px-5 py-3 md:px-8">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary font-display text-lg text-primary-foreground">
          {chat.name[0]?.toUpperCase()}
        </span>
        <EditableName
          name={chat.name}
          onRename={(n) => renameChat(chat.id, n)}
          className="flex-1"
          inputClassName="font-display text-2xl"
        />
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-8">
          {chat.messages.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="ml-auto max-w-[85%] rounded-3xl rounded-br-md bg-foreground px-5 py-3 text-background">
                <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
              </div>
            ) : (
              <div key={m.id} className="max-w-[90%]">
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
                  Possible reasons
                </p>
                <p
                  className={cn(
                    "whitespace-pre-wrap leading-relaxed text-foreground",
                    m.text === PLACEHOLDER_REPLY && "italic text-muted-foreground",
                  )}
                >
                  {m.text}
                </p>
              </div>
            ),
          )}
          <div ref={endRef} />
        </div>
      </div>

      <div className="px-5 pb-5 pt-2">
        <Composer
          key={chat.id}
          className="mx-auto max-w-2xl"
          placeholder={`Tell us more about ${chat.name}…`}
          onSend={(text) => addMessage(chat.id, text)}
        />
      </div>
    </div>
  );
}
