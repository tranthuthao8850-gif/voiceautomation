import { VoiceLanguage, VoicePersona, VoiceSettings } from "../types";
import { getCachedAudio, makeAudioCacheKey, setCachedAudio } from "./audioCache";

let activeAudioElement: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activePlayId = 0;

function cleanupAudioElement(): void {
  if (activeAudioElement) {
    activeAudioElement.pause();
    activeAudioElement.onended = null;
    activeAudioElement.onerror = null;
    activeAudioElement = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
}

export function stopAllSpeech(): void {
  activePlayId += 1;
  cleanupAudioElement();
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function base64ToWavBlob(base64: string, mimeType = "audio/wav"): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function detectLanguageForText(text: string, configured: VoiceLanguage): string {
  if (configured !== "auto") return configured;
  const hasVietnameseDiacritics =
    /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
      text
    );
  return hasVietnameseDiacritics ? "vi-VN" : "en-US";
}

export async function synthesizeAndCacheAudio(
  text: string,
  voiceName: VoicePersona,
  style: string,
  language: VoiceLanguage = "en-US"
): Promise<{ blob: Blob; fromCache: boolean }> {
  const cleanText = text.trim();
  const cleanStyle = style.trim();
  const resolvedLang = detectLanguageForText(cleanText, language);
  const key = makeAudioCacheKey(cleanText, voiceName, cleanStyle, resolvedLang);

  const cached = await getCachedAudio(key);
  if (cached) {
    return { blob: cached, fromCache: true };
  }

  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: cleanText,
      voiceName,
      style: cleanStyle,
      language: resolvedLang,
    }),
  });

  const data = (await res.json()) as {
    audioBase64?: string;
    mimeType?: string;
    error?: string;
    code?: string;
  };

  if (!res.ok || !data.audioBase64) {
    throw new Error(data.error || "Không thể chuyển văn bản thành giọng nói.");
  }

  const blob = base64ToWavBlob(data.audioBase64, data.mimeType || "audio/wav");
  await setCachedAudio(key, blob);
  return { blob, fromCache: false };
}

export function getAvailableBrowserVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [];
  }
  return window.speechSynthesis.getVoices();
}

function pickBestBrowserVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: string
): SpeechSynthesisVoice | undefined {
  const normalizedTarget = targetLang.toLowerCase();
  const langPrefix = normalizedTarget.split("-")[0];

  const matching = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(langPrefix)
  );
  if (matching.length === 0) return voices.find((v) => v.default);

  const exact = matching.filter(
    (v) => v.lang.toLowerCase().replace("_", "-") === normalizedTarget
  );
  const pool = exact.length > 0 ? exact : matching;

  // Prefer natural/neural/Google/Microsoft Online voices when available
  const preferred = pool.find((v) =>
    /natural|neural|google|samantha|daniel|aria|jenny|guy/i.test(v.name)
  );
  return preferred || pool[0];
}

export function speakWithBrowser(
  text: string,
  rate: number,
  volume: number,
  language: VoiceLanguage = "en-US",
  voiceURI?: string,
  onStart?: () => void,
  onEnd?: () => void,
  onError?: (msg: string) => void
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onError?.("Trình duyệt không hỗ trợ đọc văn bản (Web Speech API).");
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = Math.min(2, Math.max(0.5, rate));
  utterance.volume = Math.min(1, Math.max(0, volume));

  const resolvedLang = detectLanguageForText(text, language);
  const voices = window.speechSynthesis.getVoices();

  if (voiceURI) {
    const chosen = voices.find((v) => v.voiceURI === voiceURI);
    if (chosen) utterance.voice = chosen;
  } else {
    const bestVoice = pickBestBrowserVoice(voices, resolvedLang);
    if (bestVoice) {
      utterance.voice = bestVoice;
      utterance.lang = bestVoice.lang;
    } else {
      utterance.lang = resolvedLang;
    }
  }

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = (event) => {
    if (event.error === "canceled" || event.error === "interrupted") {
      onEnd?.();
      return;
    }
    onError?.(`Lỗi đọc trên trình duyệt: ${event.error}`);
  };

  window.speechSynthesis.speak(utterance);
}

export interface SpeakOptions {
  text: string;
  voiceName?: VoicePersona;
  style?: string;
  settings: VoiceSettings;
  onLoading?: (loading: boolean) => void;
  onStart?: () => void;
  onEnd?: () => void;
  onCached?: (cacheKey: string) => void;
  onFallbackNotice?: (message: string) => void;
  onError?: (message: string) => void;
}

export async function speakText(options: SpeakOptions): Promise<void> {
  const {
    text,
    voiceName,
    style,
    settings,
    onLoading,
    onStart,
    onEnd,
    onCached,
    onFallbackNotice,
    onError,
  } = options;

  const cleanText = text.trim();
  if (!cleanText) return;

  stopAllSpeech();
  const currentPlayId = activePlayId;

  const effectiveVoice = voiceName || settings.defaultVoice;
  const effectiveStyle = (style ?? settings.defaultStyle).trim();
  const effectiveLanguage = settings.voiceLanguage || "en-US";
  const resolvedLang = detectLanguageForText(cleanText, effectiveLanguage);

  if (settings.engine === "browser") {
    speakWithBrowser(
      cleanText,
      settings.rate,
      settings.volume,
      effectiveLanguage,
      settings.browserVoiceURI,
      onStart,
      onEnd,
      onError
    );
    return;
  }

  onLoading?.(true);
  try {
    const { blob, fromCache } = await synthesizeAndCacheAudio(
      cleanText,
      effectiveVoice,
      effectiveStyle,
      effectiveLanguage
    );

    if (currentPlayId !== activePlayId) {
      onLoading?.(false);
      return;
    }

    if (!fromCache) {
      onCached?.(
        makeAudioCacheKey(cleanText, effectiveVoice, effectiveStyle, resolvedLang)
      );
    }

    const url = URL.createObjectURL(blob);
    activeObjectUrl = url;
    const audio = new Audio(url);
    audio.playbackRate = Math.min(2, Math.max(0.5, settings.rate));
    audio.volume = Math.min(1, Math.max(0, settings.volume));
    activeAudioElement = audio;

    audio.onended = () => {
      if (currentPlayId === activePlayId) {
        cleanupAudioElement();
        onEnd?.();
      }
    };

    audio.onerror = () => {
      if (currentPlayId === activePlayId) {
        cleanupAudioElement();
        onError?.("Không thể phát tệp âm thanh đã tạo.");
      }
    };

    onLoading?.(false);
    onStart?.();
    await audio.play();
  } catch (err: unknown) {
    onLoading?.(false);
    if (currentPlayId !== activePlayId) return;

    const message = err instanceof Error ? err.message : String(err);
    onFallbackNotice?.(`${message} Đã tự động chuyển sang giọng trình duyệt.`);

    speakWithBrowser(
      cleanText,
      settings.rate,
      settings.volume,
      effectiveLanguage,
      settings.browserVoiceURI,
      onStart,
      onEnd,
      onError
    );
  }
}
