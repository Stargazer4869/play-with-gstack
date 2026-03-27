"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type ParentAuthFormProps = {
  mode: "setup" | "login";
};

export function ParentAuthForm({ mode }: ParentAuthFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const title = mode === "setup" ? "创建家长入口" : "进入家长入口";
  const helperText =
    mode === "setup"
      ? "Milestone 1 只支持一个家庭账号，用来查看日志和清理仪式记忆。"
      : "登录后可以查看今天的小舞台摘要、日志和记忆设置。";

  const handleSubmit = async (event: { preventDefault: () => void }) => {
    event.preventDefault();
    setIsPending(true);
    setErrorMessage(null);

    try {
      const response = await fetch(
        mode === "setup" ? "/api/auth/setup" : "/api/auth/login",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            email,
            password,
            displayName: displayName || undefined,
          }),
        },
      );

      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || "Parent auth failed.");
      }

      router.push("/parent/journal");
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "家长入口暂时不可用，请稍后再试。",
      );
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="glass-panel mx-auto w-full max-w-md rounded-[2rem] p-6 sm:p-8">
      <p className="text-xs uppercase tracking-[0.24em] text-cyan-100/65">
        parent access
      </p>
      <h1 className="display-title mt-2 text-3xl font-black">{title}</h1>
      <p className="mt-3 text-sm leading-6 text-cyan-50/78">{helperText}</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {mode === "setup" ? (
          <label className="block">
            <span className="mb-2 block text-sm text-cyan-50/82">称呼</span>
            <input
              required
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className="w-full rounded-[1.25rem] border border-white/12 bg-slate-950/18 px-4 py-3 text-white outline-none transition focus:border-cyan-200/40"
              placeholder="例如 妈妈"
            />
          </label>
        ) : null}

        <label className="block">
          <span className="mb-2 block text-sm text-cyan-50/82">邮箱</span>
          <input
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="w-full rounded-[1.25rem] border border-white/12 bg-slate-950/18 px-4 py-3 text-white outline-none transition focus:border-cyan-200/40"
            placeholder="family@example.com"
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-sm text-cyan-50/82">密码</span>
          <input
            required
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="w-full rounded-[1.25rem] border border-white/12 bg-slate-950/18 px-4 py-3 text-white outline-none transition focus:border-cyan-200/40"
            placeholder="至少 8 位"
          />
        </label>

        {errorMessage ? (
          <div className="rounded-[1.2rem] border border-rose-200/20 bg-rose-200/10 px-4 py-3 text-sm text-rose-100">
            {errorMessage}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-full bg-cyan-300/90 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "处理中..." : title}
        </button>
      </form>

      <div className="mt-6 flex items-center justify-between gap-3 text-sm text-cyan-50/72">
        <span>原始语音不会默认保存到服务端。</span>
        <Link href="/" className="font-semibold text-cyan-100 transition hover:text-white">
          返回舞台
        </Link>
      </div>
    </div>
  );
}
