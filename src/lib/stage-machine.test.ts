import { describe, expect, it } from "vitest";

import { canTransition, transitionStage } from "@/lib/stage-machine";

describe("stage-machine", () => {
  it("allows the reviewed happy-path transitions", () => {
    expect(canTransition("idle", "listening")).toBe(true);
    expect(canTransition("listening", "responding")).toBe(true);
    expect(canTransition("responding", "summary")).toBe(true);
    expect(canTransition("sing", "duet")).toBe(true);
  });

  it("rejects invalid jumps", () => {
    expect(canTransition("idle", "summary")).toBe(false);
    expect(() => transitionStage("idle", "summary")).toThrow(
      "Invalid stage transition: idle -> summary",
    );
  });
});
