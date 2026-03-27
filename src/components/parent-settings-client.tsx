"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { SettingsSnapshot } from "@/lib/bootstrap";

type ParentSettingsClientProps = {
  snapshot: SettingsSnapshot;
};

export function ParentSettingsClient({ snapshot }: ParentSettingsClientProps) {
  const router = useRouter();
  const [memories, setMemories] = useState(snapshot.ritualMemories);
  const [isClearing, setIsClearing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleClearMemories = async () => {
    setIsClearing(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/parent/memory", {
        method: "DELETE",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          childProfileId: snapshot.childProfile.id,
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || "Clear ritual memory failed.");
      }

      setMemories([]);
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "清理仪式记忆失败了，请稍后再试。",
      );
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <div className="glass-panel rounded-[1.8rem] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-cyan-100/65">
              parent settings
            </p>
            <h1 className="display-title mt-2 text-3xl font-black">仪式记忆设置</h1>
            <p className="mt-3 text-sm leading-6 text-cyan-50/78">
              这里只管理少量被提升的偏好记忆，例如喜欢的歌、问过多次的话题和偏爱的开场方式。
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/parent/journal"
              className="rounded-full border border-white/12 bg-white/8 px-4 py-3 text-sm font-semibold text-cyan-50 transition hover:bg-white/14"
            >
              回到日志
            </Link>
            <Link
              href="/"
              className="rounded-full border border-white/12 bg-white/8 px-4 py-3 text-sm font-semibold text-cyan-50 transition hover:bg-white/14"
            >
              返回舞台
            </Link>
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-[1.8rem] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="display-title text-2xl font-black">
              {snapshot.childProfile.displayName} 的当前记忆
            </h2>
            <p className="mt-2 text-sm leading-6 text-cyan-50/78">
              原始语音默认不保存。这里只有结构化的偏好摘要。
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleClearMemories()}
            disabled={isClearing || memories.length === 0}
            className="rounded-full border border-amber-200/20 bg-amber-100/10 px-4 py-3 text-sm font-semibold text-amber-50 transition hover:bg-amber-100/16 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isClearing ? "清理中..." : "清空全部记忆"}
          </button>
        </div>

        {errorMessage ? (
          <div className="mt-4 rounded-[1.2rem] border border-rose-200/20 bg-rose-200/10 px-4 py-3 text-sm text-rose-100">
            {errorMessage}
          </div>
        ) : null}

        <div className="mt-6 grid gap-4">
          {memories.length === 0 ? (
            <div className="rounded-[1.35rem] border border-dashed border-white/16 bg-white/6 p-5 text-sm leading-6 text-cyan-50/78">
              现在还没有被保留下来的仪式记忆。等孩子多唱几次喜欢的歌，或者多次提到同一个话题后，这里就会慢慢变得更熟悉。
            </div>
          ) : (
            memories.map((memory) => (
              <article key={memory.id} className="rounded-[1.35rem] bg-white/8 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.18em] text-cyan-100/60">
                      {memory.type}
                    </p>
                    <h3 className="mt-2 text-lg font-bold text-white">{memory.value}</h3>
                    <p className="mt-1 text-sm text-cyan-50/72">key: {memory.key}</p>
                  </div>
                  <div className="text-right text-sm text-cyan-50/72">
                    <p>信号次数 {memory.signalCount}</p>
                    <p className="mt-1">
                      {memory.promotedAt
                        ? `已提升 ${new Date(memory.promotedAt).toLocaleDateString("zh-CN")}`
                        : "还在观察中"}
                    </p>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
