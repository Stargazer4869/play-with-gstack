"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { JournalEntry } from "@/lib/bootstrap";

type ParentJournalClientProps = {
  childName: string;
  entries: JournalEntry[];
  parentDisplayName: string | null;
};

const safetyTone = {
  NONE: "border-white/10 bg-white/6 text-cyan-50/82",
  GENTLE_REDIRECT_USED: "border-amber-200/20 bg-amber-200/10 text-amber-50",
  PARENT_REVIEW_SUGGESTED: "border-rose-200/20 bg-rose-200/10 text-rose-50",
};

export function ParentJournalClient({
  childName,
  entries,
  parentDisplayName,
}: ParentJournalClientProps) {
  const router = useRouter();
  const [localEntries, setLocalEntries] = useState(entries);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/parent/journal/${id}`, {
        method: "DELETE",
      });

      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || "Delete failed.");
      }

      setLocalEntries((current) => current.filter((entry) => entry.id !== id));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "删除这条日志失败了。");
    } finally {
      setBusyId(null);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);

    try {
      await fetch("/api/auth/logout", {
        method: "POST",
      });
    } finally {
      setIsLoggingOut(false);
      router.push("/");
      router.refresh();
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <div className="glass-panel rounded-[1.8rem] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-cyan-100/65">
              parent journal
            </p>
            <h1 className="display-title mt-2 text-3xl font-black">
              {parentDisplayName ? `${parentDisplayName}的家长日志` : "家长日志"}
            </h1>
            <p className="mt-3 text-sm leading-6 text-cyan-50/78">
              这里保留 {childName} 最近的小舞台摘要。它只记录结构化摘要和仪式记忆，不保存原始语音。
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-full border border-white/12 bg-white/8 px-4 py-3 text-sm font-semibold text-cyan-50 transition hover:bg-white/14"
            >
              返回舞台
            </Link>
            <Link
              href="/parent/settings"
              className="rounded-full border border-white/12 bg-white/8 px-4 py-3 text-sm font-semibold text-cyan-50 transition hover:bg-white/14"
            >
              记忆设置
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={isLoggingOut}
              className="rounded-full border border-amber-200/20 bg-amber-100/10 px-4 py-3 text-sm font-semibold text-amber-50 transition hover:bg-amber-100/16 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoggingOut ? "退出中..." : "退出家长入口"}
            </button>
          </div>
        </div>
      </div>

      {errorMessage ? (
        <div className="glass-panel rounded-[1.5rem] border border-rose-200/20 bg-rose-200/10 px-5 py-4 text-sm text-rose-100">
          {errorMessage}
        </div>
      ) : null}

      <div className="grid gap-4">
        {localEntries.length === 0 ? (
          <div className="glass-panel rounded-[1.8rem] p-6 text-sm leading-6 text-cyan-50/78">
            还没有会话摘要。先回到舞台体验一轮聊天或唱歌，结束后这里就会出现第一条记录。
          </div>
        ) : (
          localEntries.map((entry) => (
            <article key={entry.id} className="glass-panel rounded-[1.8rem] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.22em] text-cyan-100/60">
                    {new Date(entry.sessionStartedAt).toLocaleString("zh-CN")}
                  </p>
                  <h2 className="display-title mt-2 text-2xl font-black">
                    {entry.durationBand} 的小舞台
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(entry.id)}
                  disabled={busyId === entry.id}
                  className="rounded-full border border-white/12 bg-white/8 px-4 py-2 text-sm font-semibold text-cyan-50 transition hover:bg-white/14 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busyId === entry.id ? "删除中..." : "删除这条"}
                </button>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-[1.2rem] bg-white/8 p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-cyan-100/60">活动</p>
                  <p className="mt-2 text-sm leading-6 text-white">
                    {Array.isArray(entry.activitiesUsed) && entry.activitiesUsed.length > 0
                      ? entry.activitiesUsed.join(" / ")
                      : "轻松聊天"}
                  </p>
                </div>
                <div className="rounded-[1.2rem] bg-white/8 p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-cyan-100/60">歌曲</p>
                  <p className="mt-2 text-sm leading-6 text-white">
                    {Array.isArray(entry.songsAttempted) && entry.songsAttempted.length > 0
                      ? entry.songsAttempted.join("、")
                      : "今天没有正式唱起来"}
                  </p>
                </div>
                <div className="rounded-[1.2rem] bg-white/8 p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-cyan-100/60">情绪</p>
                  <p className="mt-2 text-sm leading-6 text-white">{entry.moodSignal}</p>
                </div>
                <div
                  className={`rounded-[1.2rem] border p-4 ${
                    safetyTone[entry.safetyFlag]
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.18em]">安全状态</p>
                  <p className="mt-2 text-sm leading-6">{entry.safetyFlag}</p>
                </div>
              </div>

              <div className="mt-4 rounded-[1.25rem] bg-slate-950/18 p-4 text-sm leading-6 text-cyan-50/82">
                <p className="font-semibold text-white">家长备注</p>
                <p className="mt-2">{entry.parentNote}</p>
                {Array.isArray(entry.learningMoments) && entry.learningMoments.length > 0 ? (
                  <p className="mt-3">
                    <span className="font-semibold text-white">轻学习瞬间:</span>{" "}
                    {entry.learningMoments.join("；")}
                  </p>
                ) : null}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
