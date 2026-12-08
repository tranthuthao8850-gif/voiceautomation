export type TtsEngineMode = "ai" | "browser";

export type VoiceLanguage = "en-US" | "en-GB" | "vi-VN" | "auto";

export type VoicePersona = "Kore" | "Zephyr" | "Puck" | "Charon" | "Fenrir";

export type ButtonTone = "slate" | "blue" | "emerald" | "amber" | "rose" | "indigo";

export interface VoiceButton {
  id: string;
  label: string;
  text: string;
  category: string;
  shortcut?: string;
  voiceName?: VoicePersona;
  style?: string;
  tone: ButtonTone;
  playCount: number;
  createdAt: number;
}

export interface VoiceSettings {
  engine: TtsEngineMode;
  voiceLanguage: VoiceLanguage;
  defaultVoice: VoicePersona;
  defaultStyle: string;
  rate: number;
  volume: number;
  autoPreload: boolean;
  browserVoiceURI: string;
}

export interface VoiceOptionMeta {
  id: VoicePersona;
  name: string;
  character: string;
}

export const VOICE_LANGUAGE_OPTIONS: { id: VoiceLanguage; label: string; shortLabel: string }[] = [
  { id: "en-US", label: "Tiếng Anh (Mỹ) — Nói tự nhiên", shortLabel: "Tiếng Anh (Mỹ)" },
  { id: "en-GB", label: "Tiếng Anh (Anh) — Nói tự nhiên", shortLabel: "Tiếng Anh (Anh)" },
  { id: "vi-VN", label: "Tiếng Việt — Tự nhiên", shortLabel: "Tiếng Việt" },
  { id: "auto", label: "Tự động nhận diện theo văn bản", shortLabel: "Tự động" },
];

export const VOICE_OPTIONS: VoiceOptionMeta[] = [
  { id: "Zephyr", name: "Zephyr", character: "Nữ · Tự nhiên, ấm áp, trò chuyện mượt" },
  { id: "Kore", name: "Kore", character: "Nữ · Rõ ràng, cân bằng, chuyên nghiệp" },
  { id: "Puck", name: "Puck", character: "Nam · Năng động, tự nhiên, thân thiện" },
  { id: "Charon", name: "Charon", character: "Nam · Trầm ấm, điềm tĩnh, truyền cảm" },
  { id: "Fenrir", name: "Fenrir", character: "Nam · Mạnh mẽ, dứt khoát, nổi bật" },
];

export const STYLE_PRESETS: string[] = [
  "Natural, warm, conversational",
  "Friendly, relaxed everyday tone",
  "Clear, polite customer support",
  "Upbeat, cheerful, energetic",
  "Calm, slow, easy to follow",
];

export const TONE_META: Record<
  ButtonTone,
  { label: string; dot: string; activeBorder: string; activeBg: string }
> = {
  slate: {
    label: "Trung tính",
    dot: "bg-slate-500",
    activeBorder: "border-slate-900 ring-2 ring-slate-900/15",
    activeBg: "bg-slate-50",
  },
  blue: {
    label: "Xanh dương",
    dot: "bg-blue-600",
    activeBorder: "border-blue-600 ring-2 ring-blue-600/20",
    activeBg: "bg-blue-50/70",
  },
  emerald: {
    label: "Xanh ngọc",
    dot: "bg-emerald-600",
    activeBorder: "border-emerald-600 ring-2 ring-emerald-600/20",
    activeBg: "bg-emerald-50/70",
  },
  amber: {
    label: "Vàng hổ phách",
    dot: "bg-amber-600",
    activeBorder: "border-amber-600 ring-2 ring-amber-600/20",
    activeBg: "bg-amber-50/70",
  },
  rose: {
    label: "Đỏ san hô",
    dot: "bg-rose-600",
    activeBorder: "border-rose-600 ring-2 ring-rose-600/20",
    activeBg: "bg-rose-50/70",
  },
  indigo: {
    label: "Chàm",
    dot: "bg-indigo-600",
    activeBorder: "border-indigo-600 ring-2 ring-indigo-600/20",
    activeBg: "bg-indigo-50/70",
  },
};
