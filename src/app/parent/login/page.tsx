import Link from "next/link";
import { redirect } from "next/navigation";

import { ParentAuthForm } from "@/components/parent-auth-form";
import { getAuthenticatedParent } from "@/lib/auth";
import { hasParentAccount } from "@/lib/bootstrap";

export const dynamic = "force-dynamic";

export default async function ParentLoginPage() {
  const [parent, parentExists] = await Promise.all([
    getAuthenticatedParent(),
    hasParentAccount(),
  ]);

  if (parent) {
    redirect("/parent/journal");
  }

  return (
    <main className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto mb-5 flex w-full max-w-md justify-between gap-3 text-sm text-cyan-50/78">
        <Link href="/" className="font-semibold text-cyan-100 transition hover:text-white">
          返回舞台
        </Link>
        <p>{parentExists ? "已有家庭账号，请登录" : "第一次进入，请先创建家庭账号"}</p>
      </div>

      <ParentAuthForm mode={parentExists ? "login" : "setup"} />
    </main>
  );
}
