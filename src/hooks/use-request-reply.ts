import { useServerFn } from "@tanstack/react-start";
import { useCallback } from "react";

import { failReply, getChat, markReplyPending, resolveReply } from "@/lib/chat-store";
import { historyBefore } from "@/lib/chats";
import { decodeEmotion } from "@/lib/decode.functions";

/** Asks the AI to fill in a waiting reply, using the earlier messages in that chat. */
export function useRequestReply() {
  const decode = useServerFn(decodeEmotion);

  return useCallback(
    async (chatId: string, replyId: string, opts?: { retry?: boolean }) => {
      if (opts?.retry) markReplyPending(chatId, replyId);
      const chat = getChat(chatId);
      if (!chat) return;
      try {
        const result = await decode({ data: { personName: chat.name, history: historyBefore(chat, replyId) } });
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
