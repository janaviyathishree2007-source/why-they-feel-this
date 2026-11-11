import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { HISTORY_LIMIT, MAX_MESSAGE_LENGTH, MAX_NAME_LENGTH } from "./chats";
import { DECODE_MODEL, buildMessages } from "./decode-prompt";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/udc_openrouter";

const inputSchema = z.object({
  personName: z.string().trim().min(1).max(MAX_NAME_LENGTH),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
      }),
    )
    .min(1)
    .max(HISTORY_LIMIT),
});

export type DecodeResult = { ok: true; reply: string } | { ok: false; error: string };

export const decodeEmotion = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => inputSchema.parse(data))
  .handler(async ({ data }): Promise<DecodeResult> => {
    const lovableKey = process.env["LOVABLE_API_KEY"];
    const openRouterKey = process.env["UDC_OPENROUTER_API_KEY"];
    if (!lovableKey || !openRouterKey) {
      console.error("OpenRouter is not connected: missing LOVABLE_API_KEY or UDC_OPENROUTER_API_KEY");
      return { ok: false, error: "The AI isn't connected right now. Please try again later." };
    }
    if (data.history[data.history.length - 1]?.role !== "user") {
      return { ok: false, error: "Write a message first." };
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
          messages: buildMessages(data.personName, data.history),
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
  });
