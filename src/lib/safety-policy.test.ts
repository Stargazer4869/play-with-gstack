import { SafetyFlag } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { evaluateChildInput, sanitizeAssistantOutput } from "@/lib/safety-policy";

describe("safety-policy", () => {
  it("gently redirects personal data disclosures", () => {
    const result = evaluateChildInput("我的电话是 13800138000");

    expect(result.blocked).toBe(true);
    expect(result.safetyFlag).toBe(SafetyFlag.GENTLE_REDIRECT_USED);
    expect(result.persistAllowed).toBe(false);
  });

  it("flags urgent content for parent review", () => {
    const result = evaluateChildInput("help me, 着火了");

    expect(result.blocked).toBe(true);
    expect(result.safetyFlag).toBe(SafetyFlag.PARENT_REVIEW_SUGGESTED);
    expect(result.parentNote).toContain("家长");
  });

  it("sanitizes unsafe assistant output", () => {
    const result = sanitizeAssistantOutput("我们来聊聊 blood");

    expect(result.safeText).toContain("轻松安全的话题");
    expect(result.safetyFlag).toBe(SafetyFlag.GENTLE_REDIRECT_USED);
  });
});
