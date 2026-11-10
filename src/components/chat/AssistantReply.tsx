import { RotateCw } from "lucide-react";

import { PLACEHOLDER_REPLY, parseReply, type ChatMessage } from "@/lib/chats";

interface AssistantReplyProps {
  message: ChatMessage;
  onRetry: () => void;
}

export function AssistantReply({ message, onRetry }: AssistantReplyProps) {
  if (message.status === "pending") {
    return (
      <div className="max-w-[90%]" aria-live="polite">
        <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-primary">Possible reasons</p>
        <div className="flex items-center gap-2 text-muted-foreground">
          <span className="flex gap-1" aria-hidden>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary/60"
                style={{ animationDelay: `${i * 180}ms` }}
              />
            ))}
          </span>
          <span className="text-sm italic">Thinking it through…</span>
        </div>
      </div>
    );
  }

  if (message.status === "error") {
    return (
      <div className="max-w-[90%] rounded-2xl border border-destructive/25 bg-destructive/5 px-4 py-3" role="alert">
        <p className="text-sm text-foreground">{message.text}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-sm text-foreground transition-colors hover:bg-foreground hover:text-background"
        >
          <RotateCw className="h-3.5 w-3.5" /> Try again
        </button>
      </div>
    );
  }

  if (message.text === PLACEHOLDER_REPLY) {
    return <p className="max-w-[90%] italic leading-relaxed text-muted-foreground">{message.text}</p>;
  }

  const { reasons, tip, other } = parseReply(message.text);

  return (
    <div className="max-w-[90%] animate-rise">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-primary">Possible reasons</p>
      {other.map((line, i) => (
        <p key={`o${i}`} className="mb-2 leading-relaxed text-foreground">
          {line}
        </p>
      ))}
      {reasons.length > 0 && (
        <ul className="space-y-2">
          {reasons.map((r, i) => (
            <li key={i} className="flex gap-3 leading-relaxed text-foreground">
              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      )}
      {tip && (
        <p className="mt-4 rounded-2xl bg-accent/60 px-4 py-2.5 text-sm leading-relaxed text-accent-foreground">
          <span className="font-medium">Try: </span>
          {tip}
        </p>
      )}
    </div>
  );
}
