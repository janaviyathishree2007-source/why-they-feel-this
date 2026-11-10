import { describe, expect, it } from "vitest";

import { defaultChatName, renameChat, type Chat } from "./chats";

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
