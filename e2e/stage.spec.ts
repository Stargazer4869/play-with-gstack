import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { expect, test } from "@playwright/test";

test.beforeAll(() => {
  const database = new DatabaseSync(path.join(process.cwd(), "dev.db"));

  database.exec(`
    PRAGMA foreign_keys = ON;
    DELETE FROM "RitualMemory";
    DELETE FROM "SessionSummary";
    DELETE FROM "ChildProfile";
    DELETE FROM "ParentUser";
  `);

  database.close();
});

test("child stage can chat and finish with a session summary", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "雪歌小舞台" })).toBeVisible();

  await page.getByRole("button", { name: "聊天 开始一轮暖暖对话" }).click();
  await page
    .getByPlaceholder("把想说的话告诉雪歌，也可以用手机键盘语音输入。")
    .fill("apple 是什么意思？");
  await page.getByRole("button", { name: "发送这一轮" }).click();

  await expect(
    page.getByText("我刚刚没有完全听清楚，但我还是很想继续听你说。").first(),
  ).toBeVisible();

  await page.getByRole("button", { name: "结束本轮" }).click();

  await expect(page.getByRole("heading", { name: "今天的小舞台摘要" })).toBeVisible();
  await expect(page.getByText("通过轻松交流继续建立语言熟悉感")).toBeVisible();
});

test("microphone capture fails soft on mobile browsers without live permission", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => {
          throw new DOMException("NotAllowedError", "NotAllowedError");
        },
      },
      configurable: true,
    });
  });

  await page.goto("/");

  await page.getByRole("button", { name: "聊天 开始一轮暖暖对话" }).click();
  await page.getByRole("button", { name: "网页录音" }).click();

  await expect(
    page.getByText(/麦克风权限没有打开|这个浏览器暂时不支持网页录音/),
  ).toBeVisible();
});

test("parent can create the first family account", async ({ page }) => {
  await page.goto("/parent/login");

  await expect(page.getByRole("heading", { name: "创建家长入口" })).toBeVisible();

  await page.getByLabel("称呼").fill("妈妈");
  await page.getByLabel("邮箱").fill("family@example.com");
  await page.getByLabel("密码").fill("snow-stage-123");
  await page.getByRole("button", { name: "创建家长入口" }).click();

  await expect(page.getByRole("heading", { name: /家长日志/ })).toBeVisible();
});
