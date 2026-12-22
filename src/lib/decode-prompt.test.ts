import { describe, expect, it } from "vitest";

import { buildMessages } from "./decode-prompt";

describe("reply guidance", () => {
  it("centers the user's hurt feelings and gives grounded next steps", () => {
    const [systemMessage] = buildMessages("Riya", [{ role: "user", text: "I feel hurt by her reply." }]);

    expect(systemMessage?.content).toContain("focus on the user's feelings");
    expect(systemMessage?.content).toContain("separate the impact on the user from what the other person meant");
    expect(systemMessage?.content).toContain("one or two small, practical actions to steady themselves");
  });
});