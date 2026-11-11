import { describe, expect, it } from "vitest";

import {
  INTERRUPTED_REPLY,
  PLACEHOLDER_REPLY,
  defaultChatName,
  deleteChat,
  historyBefore,
  markInterrupted,
  parseReply,
  renameChat,
  type Chat,
} from "./chats";

const chat = (id: string, name: string): Chat => ({ id, name, createdAt: 1, updatedAt: 1, messages: [] });

describe("chat names", () => {
  it("renames only the chosen chat", () => {
    const result = renameChat([chat("a", "Mom"), chat("b", "Riya")], "a", "  Mum  ", 5);
    expect(result.map((c) => c.name)).toEqual(["Mum", "Riya"]);
    expect(result[0]?.updatedAt).toBe(5);
  });

  it("keeps the old name when the new one is empty", () => {
    const result = renameChat([chat("a", "Mom")], "a", "   ", 5);
    expect(result[0]?.name).toBe("Mom");
  });

  it("uses the first words of the message when no name is given", () => {
    expect(defaultChatName("My friend went silent after I shared my news")).toBe("My friend went silent after…");
  });
});

describe("AI replies", () => {
  const msg = (id: string, role: "user" | "assistant", text: string, status?: "pending" | "error") => ({
    id,
    role,
    text,
    createdAt: 1,
    ...(status ? { status } : {}),
  });

  it("sends the AI only finished messages from before the reply", () => {
    const c: Chat = {
      ...chat("a", "Riya"),
      messages: [
        msg("1", "user", "She went quiet"),
        msg("2", "assistant", PLACEHOLDER_REPLY),
        msg("3", "user", "Still quiet today"),
        msg("4", "assistant", "Couldn't reach the AI.", "error"),
        msg("5", "user", "Now she smiled"),
        msg("6", "assistant", "", "pending"),
      ],
    };
    expect(historyBefore(c, "6")).toEqual([
      { role: "user", text: "She went quiet" },
      { role: "user", text: "Still quiet today" },
      { role: "user", text: "Now she smiled" },
    ]);
  });

  it("only sends the last 12 messages", () => {
    const messages = Array.from({ length: 20 }, (_, i) => msg(String(i), "user", `m${i}`));
    const history = historyBefore({ ...chat("a", "Mom"), messages }, "missing");
    expect(history).toHaveLength(12);
    expect(history[0]?.text).toBe("m8");
  });

  it("marks replies left waiting from an earlier visit as interrupted", () => {
    const c: Chat = { ...chat("a", "Mom"), messages: [msg("1", "assistant", "", "pending")] };
    expect(markInterrupted([c])[0]?.messages[0]).toMatchObject({ status: "error", text: INTERRUPTED_REPLY });
  });

  it("splits a reply into reasons and a tip", () => {
    const parsed = parseReply("- **She feels left out.**\n- She is tired.\nTry: Ask her how her week went.");
    expect(parsed.reasons).toEqual(["She feels left out.", "She is tired."]);
    expect(parsed.tip).toBe("Ask her how her week went.");
  });
});

describe("deleting chats", () => {
  it("removes only the chosen chat", () => {
    expect(deleteChat([chat("a", "Mom"), chat("b", "Riya")], "a").map((c) => c.id)).toEqual(["b"]);
  });
});
