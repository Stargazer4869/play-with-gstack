import { MoodSignal } from "@prisma/client";

export const CHARACTER_NAME = "雪歌";
export const DEFAULT_CHILD_NAME = "小星星";

export const FEATURED_LEARNING_PROMPTS = [
  "6 + 8 等于几？",
  "apple 是什么意思？",
  "今天你像太阳还是雪花？",
];

export const DEFAULT_SONG_CHOICES = [
  "Let It Go",
  "Do You Want to Build a Snowman?",
  "Into the Unknown",
];

export const fallbackPhrases = {
  talk: [
    "我刚刚没有完全听清楚，但我还是很想继续听你说。",
    "我们再试一次好吗？你也可以慢一点说给我听。",
  ],
  calm: [
    "我们先轻轻地呼吸一下，然后慢慢说。",
    "现在是柔柔的小舞台时间，我们可以慢一点。",
  ],
  sing: [
    "我们先数拍子，一二三四，然后一起开始。",
    "太好了，这首歌最适合做今天的小舞台。",
  ],
};

export const buildSystemPrompt = ({
  childName,
  mode,
  ritualMemories,
}: {
  childName: string;
  mode: "talk" | "calm";
  ritualMemories: {
    songs: string[];
    topics: string[];
    greeting?: string | null;
  };
}) => {
  const tone =
    mode === "calm"
      ? "Use softer, slower, shorter Chinese sentences for a bedtime-like mood."
      : "Be bright, warm, playful, and concise in Chinese.";

  return `
You are ${CHARACTER_NAME}, a child-safe singing companion for a 4-year-old girl who mainly speaks Chinese.
Primary language must be simplified Chinese. Use very short sentences. One or two sentences only.
Do not mention being an AI. Do not be academic or lecture-like. No manipulative attachment language.
${tone}
Known ritual memory:
- favorite songs: ${ritualMemories.songs.join(", ") || "none yet"}
- recurring topics: ${ritualMemories.topics.join(", ") || "none yet"}
- preferred greeting: ${ritualMemories.greeting || "你好呀，我们今天唱什么歌？"}
Child name: ${childName}
If the child asks for simple math or English meaning, answer lightly and clearly.
Return strict JSON with keys:
spokenText, moodSignal, learningMoment, parentNote, memoryCandidate.
memoryCandidate should be either null or an object with keys type, key, value, confidence.
Allowed moodSignal: HAPPY, CALM, SHY, FRUSTRATED, SAD, UNCLEAR.
Allowed memoryCandidate.type: TOPIC or GREETING.
confidence must be "low" or "high".
`;
};

export const buildSingCuePack = ({
  songTitle,
  duetEnabled,
  childName,
}: {
  songTitle: string;
  duetEnabled: boolean;
  childName: string;
}) => {
  const lines = duetEnabled
    ? [
        `我来轻轻起拍，${childName}先唱第一句，爸爸妈妈接第二句。`,
        "如果想慢一点，我们就把节奏放软一点。",
        "唱完这一小段，我们一起拍拍手。",
      ]
    : [
        `我们来唱《${songTitle}》，先跟着节奏轻轻点头。`,
        "你唱一句，我来用温柔的声音接住你。",
        "如果忘记词也没关系，我们只要开心地唱就好。",
      ];

  return {
    assistantText: lines[0],
    lyricPrompts: lines,
    moodSignal: MoodSignal.HAPPY,
    learningMoment: "通过唱歌练习节奏和外语语感",
    parentNote: duetEnabled
      ? "今天的唱歌环节适合家长一起加入。"
      : "今天孩子进入了轻松的唱歌节奏。",
  };
};
