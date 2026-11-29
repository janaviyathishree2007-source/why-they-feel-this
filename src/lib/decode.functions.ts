import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { MAX_STORED_TEXT, historyBefore, rowToChat, type HistoryItem } from "./chats";
import { DECODE_MODEL, buildMessages } from "./decode-prompt";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/udc_openrouter";

const inputSchema = z.object({
  chatId: z.string().uuid(),
  replyId: z.string().uuid(),
});

export type DecodeResult = { ok: true; reply: string } | { ok: false; error: string };

/**
 * Fills in a waiting reply for a signed-in person: reads the chat from the
 * database (only their own, enforced by row security), asks the AI, and saves
 * the answer — or the reason it failed — back on the reply.
 */
export const decodeEmotion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data, context }): Promise<DecodeResult> => {
    const { supabase } = context;
    const lovableKey = process.env["LOVABLE_API_KEY"];
    const openRouterKey = process.env["UDC_OPENROUTER_API_KEY"];

    const { data: row, error: loadError } = await supabase
      .from("chats")
      .select("id, name, created_at, updated_at, messages(id, role, text, status, created_at, seq)")
      .eq("id", data.chatId)
      .maybeSingle();
    if (loadError) {
      console.error("Couldn't load chat for reply", loadError);
      return { ok: false, error: "Couldn't load this chat. Try again." };
    }
    if (!row) return { ok: false, error: "This chat couldn't be found." };

    const chat = rowToChat(row);
    const reply = chat.messages.find((m) => m.id === data.replyId && m.role === "assistant");
    if (!reply) return { ok: false, error: "This reply couldn't be found." };

    const history = historyBefore(chat, data.replyId);
    if (history[history.length - 1]?.role !== "user") {
      return { ok: false, error: "Write a message first." };
    }

    await supabase.from("messages").update({ status: "pending", text: "" }).eq("id", data.replyId);

    const result = await askOpenRouter(chat.name, history, lovableKey, openRouterKey);

    const { error: saveError } = await supabase
      .from("messages")
      .update(
        result.ok
          ? { status: null, text: result.reply.slice(0, MAX_STORED_TEXT) }
          : { status: "error", text: result.error },
      )
      .eq("id", data.replyId);
    if (saveError) {
      console.error("Couldn't save the AI reply", saveError);
      return { ok: false, error: "Couldn't save the reply. Please try again." };
    }

    return result;
  });

async function askOpenRouter(
  personName: string,
  history: HistoryItem[],
  lovableKey: string | undefined,
  openRouterKey: string | undefined,
): Promise<DecodeResult> {
  if (!lovableKey || !openRouterKey) {
    console.error("OpenRouter is not connected: missing LOVABLE_API_KEY or UDC_OPENROUTER_API_KEY");
    return { ok: false, error: "The AI isn't connected right now. Please try again later." };
  }

  let response: Response;
  try {
    response = await fetch(`${GATEWAY_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": openRouterKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: DECODE_MODEL,
        // Low thinking effort keeps answers fast; without it the model can spend
        // the whole token budget thinking and return a cut-off reply.
        max_tokens: 1200,
        reasoning: { effort: "low", exclude: true },
        temperature: 0.6,
        messages: buildMessages(personName, history),
      }),
    });
  } catch (err) {
    console.error("OpenRouter request failed to send", err);
    return { ok: false, error: "Couldn't reach the AI. Check your connection and try again." };
  }

  if (!response.ok) {
    const body = await response.text();
    console.error(`OpenRouter request failed [${response.status}]: ${body}`);
    if (response.status === 402) return { ok: false, error: "The AI account is out of credits. Add credits on OpenRouter and try again." };
    if (response.status === 429) return { ok: false, error: "Too many requests right now. Wait a moment and try again." };
    return { ok: false, error: `The AI couldn't answer (error ${response.status}). Try again.` };
  }

  const json = (await response.json()) as {
    choices?: { finish_reason?: string; message?: { content?: string | null } }[];
    error?: { message?: string };
  };
  if (json.error) {
    console.error("OpenRouter returned an error body", json.error);
    return { ok: false, error: "The AI couldn't answer. Try again." };
  }
  const choice = json.choices?.[0];
  const reply = choice?.message?.content?.trim();
  if (choice?.finish_reason === "length") {
    console.error("OpenRouter reply was cut off", reply);
    return { ok: false, error: "The reply got cut off. Try again." };
  }
  if (!reply) return { ok: false, error: "The AI sent an empty reply. Try again." };
  return { ok: true, reply };
}
