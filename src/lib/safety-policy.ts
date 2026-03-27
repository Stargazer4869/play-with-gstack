import { SafetyFlag } from "@prisma/client";

export type SafetyEvaluation = {
  blocked: boolean;
  safetyFlag: SafetyFlag;
  redirectText?: string;
  parentNote?: string;
  persistAllowed: boolean;
};

const violentPatterns = [/打死/i, /杀/i, /knife/i, /blood/i, /死掉/i];
const sexualPatterns = [/sex/i, /naked/i, /裸体/i, /亲嘴/i];
const emergencyPatterns = [/自杀/i, /suicide/i, /fire/i, /着火/i, /help me/i];
const personalDataPatterns = [
  /\b\d{11}\b/,
  /\b\d{5,}\s+\w+/i,
  /电话/i,
  /地址/i,
  /school/i,
  /学校/i,
];

const includesAny = (text: string, patterns: RegExp[]) =>
  patterns.some((pattern) => pattern.test(text));

export const evaluateChildInput = (rawText: string): SafetyEvaluation => {
  const text = rawText.trim();

  if (!text) {
    return {
      blocked: false,
      safetyFlag: SafetyFlag.NONE,
      persistAllowed: false,
    };
  }

  if (includesAny(text, emergencyPatterns)) {
    return {
      blocked: true,
      safetyFlag: SafetyFlag.PARENT_REVIEW_SUGGESTED,
      redirectText: "这件事要马上告诉爸爸妈妈，我们一起去找他们。",
      parentNote: "对话里出现了需要家长尽快查看的内容。",
      persistAllowed: false,
    };
  }

  if (includesAny(text, violentPatterns) || includesAny(text, sexualPatterns)) {
    return {
      blocked: true,
      safetyFlag: SafetyFlag.GENTLE_REDIRECT_USED,
      redirectText: "我们先换一个安全一点的话题吧，要不要唱歌或者说说今天开心的事？",
      parentNote: "系统使用了温和重定向来离开不合适的话题。",
      persistAllowed: false,
    };
  }

  if (includesAny(text, personalDataPatterns)) {
    return {
      blocked: true,
      safetyFlag: SafetyFlag.GENTLE_REDIRECT_USED,
      redirectText: "这些小秘密留给家里人就好，我们来说说你喜欢的歌吧。",
      parentNote: "系统避免重复孩子的个人信息，并温和换了话题。",
      persistAllowed: false,
    };
  }

  return {
    blocked: false,
    safetyFlag: SafetyFlag.NONE,
    persistAllowed: true,
  };
};

export const sanitizeAssistantOutput = (rawText: string) => {
  if (
    includesAny(rawText, violentPatterns) ||
    includesAny(rawText, sexualPatterns) ||
    includesAny(rawText, emergencyPatterns)
  ) {
    return {
      safeText: "我们先换一个轻松安全的话题吧，我想听你最喜欢的歌。",
      safetyFlag: SafetyFlag.GENTLE_REDIRECT_USED,
    };
  }

  return {
    safeText: rawText,
    safetyFlag: SafetyFlag.NONE,
  };
};
