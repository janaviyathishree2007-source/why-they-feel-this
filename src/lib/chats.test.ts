import { describe, expect, it } from "vitest";

import {
  INTERRUPTED_REPLY,
  PLACEHOLDER_REPLY,
  defaultChatName,
  deleteChat,
  historyBefore,
  PENDING_TIMEOUT_MS,
  markInterrupted,
  parseReply,
  prepareLocalImport,
  rowToChat,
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

  it("keeps a reply that was asked for moments ago waiting, but marks an old one interrupted", () => {
    const fresh: Chat = { ...chat("a", "Mom"), messages: [{ ...msg("1", "assistant", "", "pending"), createdAt: 1000 }] };
    expect(markInterrupted([fresh], 1000 + 60_000)[0]?.messages[0]?.status).toBe("pending");
    expect(markInterrupted([fresh], 1000 + PENDING_TIMEOUT_MS + 1)[0]?.messages[0]?.status).toBe("error");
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

describe("saved chats", () => {
  it("orders messages oldest first, using save order when times match", () => {
    const c = rowToChat({
      id: "c1",
      name: "Riya",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      messages: [
        { id: "reply", role: "assistant", text: "", status: "pending", created_at: "2026-01-01T00:00:05Z", seq: 2 },
        { id: "second", role: "user", text: "b", status: null, created_at: "2026-01-01T00:00:05Z", seq: 1 },
        { id: "first", role: "user", text: "a", status: null, created_at: "2026-01-01T00:00:01Z", seq: 9 },
      ],
    });
    expect(c.messages.map((m) => m.id)).toEqual(["first", "second", "reply"]);
    expect(c.messages[0]?.status).toBeUndefined();
  });

  it("moves browser chats into the account, skipping ones with nothing written", () => {
    const imported = prepareLocalImport([
      { id: "x", name: "  Mom  ", createdAt: 5, updatedAt: 9, messages: [
        { id: "1", role: "user", text: "She sighed", createdAt: 5 },
        { id: "2", role: "assistant", text: "", createdAt: 6, status: "pending" },
      ] },
      { id: "y", name: "Empty", createdAt: 1, updatedAt: 1, messages: [] },
      "not a chat",
    ]);
    expect(imported).toHaveLength(1);
    expect(imported[0]?.name).toBe("Mom");
    expect(imported[0]?.messages[1]).toMatchObject({ status: "error", text: INTERRUPTED_REPLY });
  });
});
