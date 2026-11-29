import { describe, expect, it } from "vitest";
import { importedId } from "./legacy-import";

describe("moving browser chats into accounts", () => {
  it("uses the same IDs when a transfer is retried so chats are not duplicated", async () => {
    expect(await importedId("owner-a", "chat:riya:123:0")).toBe(await importedId("owner-a", "chat:riya:123:0"));
  });
  it("keeps transfers separate for different accounts", async () => {
    expect(await importedId("owner-a", "chat:riya:123:0")).not.toBe(await importedId("owner-b", "chat:riya:123:0"));
  });
  it("makes a valid database UUID for imported chats", async () => {
    expect(await importedId("owner-a", "chat:riya:123:0")).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-5[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  });
});
