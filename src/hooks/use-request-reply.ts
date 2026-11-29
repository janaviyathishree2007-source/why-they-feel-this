import { useServerFn } from "@tanstack/react-start";
import { useCallback } from "react";

import { useAuthUser } from "@/hooks/use-auth-user";
import { failReply, markReplyPending, resolveReply } from "@/lib/chat-store";
import { decodeEmotion } from "@/lib/decode.functions";

/**
 * Asks the AI to fill in a waiting reply. The server reads the earlier messages
 * from the database and saves the answer there too, so it shows on every device.
 */
export function useRequestReply() {
  const decode = useServerFn(decodeEmotion);
  const user = useAuthUser();

  return useCallback(
    async (chatId: string, replyId: string, opts?: { retry?: boolean; after?: Promise<unknown> }) => {
      if (!user) return;
      if (opts?.retry) markReplyPending(chatId, replyId);
      try {
        await opts?.after;
      } catch {
        return; // the message itself didn't save; that was already shown
      }
      try {
        const result = await decode({ data: { chatId, replyId } });
        if (result.ok) resolveReply(chatId, replyId, result.reply);
        else failReply(chatId, replyId, result.error);
      } catch (err) {
        console.error("Reply request failed", err);
        failReply(chatId, replyId, "Something went wrong getting a reply. Try again.");
      }
    },
    [decode],
  );
}
