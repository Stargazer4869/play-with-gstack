import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { StageExperience } from "@/components/stage-experience";
import type { StageBootstrap } from "@/lib/bootstrap";

const bootstrap: StageBootstrap = {
  childProfile: {
    id: "child_1",
    displayName: "小星星",
    primaryLanguage: "zh-CN",
    defaultGreeting: "你好呀，我们今天想聊天，还是一起唱歌呢？",
  },
  parentExists: false,
  featuredSongs: ["Let It Go", "Do You Want to Build a Snowman?"],
  learningPrompts: ["6 + 8 等于几？", "apple 是什么意思？"],
  featureFlags: {
    calmMode: true,
    duetMode: true,
    memoryWrites: true,
    parentJournal: true,
  },
};

describe("StageExperience", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "Audio",
      class {
        async play() {
          return undefined;
        }
      },
    );
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      class {
        text: string;
        lang = "zh-CN";
        rate = 1;

        constructor(text: string) {
          this.text = text;
        }
      },
    );
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        cancel: vi.fn(),
        speak: vi.fn(),
      },
      configurable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("starts talk mode and renders the returned assistant turn", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          nextState: "listening",
          assistantText: "我们开始今天的小聊天吧。",
          moodSignal: "HAPPY",
          safetyFlag: "NONE",
        }),
      }),
    );

    render(
      <StageExperience
        bootstrap={bootstrap}
        parentDisplayName={null}
        parentHref="/parent/login"
        parentLabel="家长入口"
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "聊天 开始一轮暖暖对话" }),
    );

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/api/session/start-turn",
        expect.objectContaining({
          method: "POST",
        }),
      );
    });

    expect(await screen.findAllByText("我们开始今天的小聊天吧。")).toHaveLength(2);
    expect(screen.getByText(/本轮开始于/)).toBeInTheDocument();
  });

  it("fills the composer when a learning prompt chip is pressed", () => {
    render(
      <StageExperience
        bootstrap={bootstrap}
        parentDisplayName={null}
        parentHref="/parent/login"
        parentLabel="家长入口"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "apple 是什么意思？" }));

    expect(
      screen.getByPlaceholderText("先点一下聊天或安静模式，再开始说。"),
    ).toHaveValue("apple 是什么意思？");
  });
});
