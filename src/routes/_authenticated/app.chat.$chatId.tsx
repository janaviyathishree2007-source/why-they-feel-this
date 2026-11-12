import { Link, createFileRoute, useHydrated, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { AssistantReply } from "@/components/chat/AssistantReply";
import { Composer } from "@/components/chat/Composer";
import { DeleteChatButton } from "@/components/chat/DeleteChatButton";
import { EditableName } from "@/components/chat/EditableName";
import { useRequestReply } from "@/hooks/use-request-reply";
import { addMessage, renameChat, useChat, useChatStore } from "@/lib/chat-store";

export const Route = createFileRoute("/_authenticated/app/chat/$chatId")({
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
  const navigate = useNavigate();
  const chat = useChat(chatId);
  const { status } = useChatStore();
  const requestReply = useRequestReply();
  const endRef = useRef<HTMLDivElement>(null);

  const lastText = chat?.messages[chat.messages.length - 1]?.text;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [chat?.messages.length, lastText]);

  if (!hydrated || (!chat && (status === "idle" || status === "loading"))) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground" role="status">
        Opening your chat…
      </div>
    );
  }

  if (!chat) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-4xl text-foreground">This chat isn't here</h1>
        <p className="text-ink-soft">It may have been deleted, or it belongs to a different account.</p>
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

  const waiting = chat.messages.some((m) => m.status === "pending");

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-border px-5 py-3 md:px-8">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary font-display text-lg text-primary-foreground">
          {chat.name[0]?.toUpperCase()}
        </span>
        <EditableName
          name={chat.name}
          onRename={(n) => void renameChat(chat.id, n)}
          className="flex-1"
          inputClassName="font-display text-2xl"
        />
        <DeleteChatButton
          chatId={chat.id}
          name={chat.name}
          onDeleted={() => navigate({ to: "/app/library" })}
        >
          <span className="hidden sm:inline">Delete</span>
        </DeleteChatButton>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-8">
          {chat.messages.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="ml-auto max-w-[85%] rounded-3xl rounded-br-md bg-foreground px-5 py-3 text-background">
                <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
              </div>
            ) : (
              <AssistantReply
                key={m.id}
                message={m}
                onRetry={() => void requestReply(chat.id, m.id, { retry: true })}
              />
            ),
          )}
          <div ref={endRef} />
        </div>
      </div>

      <div className="px-5 pb-5 pt-2">
        <Composer
          key={chat.id}
          className="mx-auto max-w-2xl"
          disabled={waiting}
          placeholder={waiting ? "Waiting for the reply…" : `Tell us more about ${chat.name}…`}
          onSend={(text) => {
            const { replyId, saved } = addMessage(chat.id, text);
            void requestReply(chat.id, replyId, { after: saved });
          }}
        />
      </div>
    </div>
  );
}
