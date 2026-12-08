import { useState } from "react";
import { Download, Loader2, Plus, Square, Volume2 } from "lucide-react";
import { STYLE_PRESETS, VOICE_OPTIONS, VoicePersona, VoiceSettings } from "../types";
import { speakText, stopAllSpeech, synthesizeAndCacheAudio } from "../lib/ttsEngine";

interface QuickSpeakStudioProps {
  settings: VoiceSettings;
  onCreateButtonFromText: (label: string, text: string, voiceName: VoicePersona, style: string) => void;
  onFallbackNotice: (msg: string) => void;
}

export function QuickSpeakStudio({
  settings,
  onCreateButtonFromText,
  onFallbackNotice,
}: QuickSpeakStudioProps) {
  const [text, setText] = useState(
    "Hey there! This is a quick example of natural conversational English. Type anything you'd like to hear, or save this phrase straight to your voice board."
  );
  const [label, setLabel] = useState("");
  const [voiceName, setVoiceName] = useState<VoicePersona>(settings.defaultVoice);
  const [style, setStyle] = useState(settings.defaultStyle);
  const [isLoading, setIsLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [savedNotice, setSavedNotice] = useState("");

  const handleSpeak = async () => {
    if (!text.trim()) {
      setErrorMsg("Vui lòng nhập văn bản cần đọc.");
      return;
    }
    setErrorMsg("");
    if (isSpeaking) {
      stopAllSpeech();
      setIsSpeaking(false);
      return;
    }
    await speakText({
      text: text.trim(),
      voiceName,
      style,
      settings,
      onLoading: setIsLoading,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onFallbackNotice,
      onError: (msg) => {
        setIsSpeaking(false);
        setErrorMsg(msg);
      },
    });
  };

  const handleDownloadWav = async () => {
    if (!text.trim()) {
      setErrorMsg("Vui lòng nhập văn bản trước khi tải âm thanh.");
      return;
    }
    setErrorMsg("");
    setDownloading(true);
    try {
      const { blob } = await synthesizeAndCacheAudio(
        text.trim(),
        voiceName,
        style,
        settings.voiceLanguage
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `giong-noi-${Date.now()}.wav`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể tải tệp âm thanh.");
    } finally {
      setDownloading(false);
    }
  };

  const handleSaveAsButton = () => {
    const cleanText = text.trim();
    if (!cleanText) {
      setErrorMsg("Vui lòng nhập văn bản trước khi lưu thành nút.");
      return;
    }
    const derivedLabel =
      label.trim() ||
      (cleanText.length > 28 ? `${cleanText.slice(0, 28)}...` : cleanText);

    onCreateButtonFromText(derivedLabel, cleanText, voiceName, style);
    setLabel("");
    setSavedNotice(`Đã thêm nút "${derivedLabel}" vào bảng.`);
    setTimeout(() => setSavedNotice(""), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Chuyển văn bản thành giọng nói
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Nhập nội dung bất kỳ để đọc tự động, tải về tệp âm thanh hoặc lưu thành nút bấm cố định.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
            {text.length} / 2000 ký tự
          </span>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}
        {savedNotice && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700">
            {savedNotice}
          </div>
        )}

        <textarea
          rows={7}
          maxLength={2000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Nhập hoặc dán đoạn văn bản bạn muốn chuyển thành giọng nói..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50/40 px-4 py-3 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSpeak}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isSpeaking ? (
                <Square className="h-4 w-4 fill-current" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
              <span>{isLoading ? "Đang tạo giọng..." : isSpeaking ? "Dừng đọc" : "Đọc ngay"}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadWav}
              disabled={downloading || settings.engine === "browser"}
              title={
                settings.engine === "browser"
                  ? "Chuyển sang Giọng AI trong Cài đặt để tải tệp WAV"
                  : "Tải về tệp âm thanh WAV"
              }
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>Tải tệp WAV</span>
            </button>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Tùy chọn giọng đọc</h3>

          <div>
            <label htmlFor="studio-voice" className="block text-sm font-medium text-slate-700 mb-1.5">
              Giọng người đọc
            </label>
            <select
              id="studio-voice"
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value as VoicePersona)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} — {v.character}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="studio-style" className="block text-sm font-medium text-slate-700 mb-1.5">
              Ngữ điệu & Phong cách
            </label>
            <input
              id="studio-style"
              type="text"
              list="studio-style-presets"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              placeholder="Tự nhiên, rõ ràng"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
            <datalist id="studio-style-presets">
              {STYLE_PRESETS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <label htmlFor="studio-save-label" className="block text-sm font-medium text-slate-700">
              Lưu đoạn này thành nút bấm
            </label>
            <input
              id="studio-save-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Tên nút (để trống sẽ tự lấy đầu câu)"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
            <button
              type="button"
              onClick={handleSaveAsButton}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm vào bảng nút</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
