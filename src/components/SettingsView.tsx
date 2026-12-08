import { useEffect, useRef, useState } from "react";
import { Download, Loader2, RotateCcw, Trash2, Upload, Volume2 } from "lucide-react";
import {
  STYLE_PRESETS,
  VOICE_LANGUAGE_OPTIONS,
  VOICE_OPTIONS,
  VoiceButton,
  VoiceLanguage,
  VoicePersona,
  VoiceSettings,
} from "../types";
import { getAvailableBrowserVoices, speakText } from "../lib/ttsEngine";

interface SettingsViewProps {
  settings: VoiceSettings;
  buttons: VoiceButton[];
  cachedCount: number;
  isBatchPreloading: boolean;
  preloadProgress: { done: number; total: number };
  onUpdateSettings: (patch: Partial<VoiceSettings>) => void;
  onPreloadAll: () => void;
  onClearCache: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onResetDefaults: () => void;
}

export function SettingsView({
  settings,
  buttons,
  cachedCount,
  isBatchPreloading,
  preloadProgress,
  onUpdateSettings,
  onPreloadAll,
  onClearCache,
  onExportJson,
  onImportJson,
  onResetDefaults,
}: SettingsViewProps) {
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [testingVoice, setTestingVoice] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const load = () => {
      setBrowserVoices(getAvailableBrowserVoices());
    };
    load();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener("voiceschanged", load);
      return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
    }
  }, []);

  const handleTestVoice = async () => {
    setTestingVoice(true);
    const sample =
      settings.voiceLanguage === "vi-VN"
        ? "Xin chào! Đây là giọng đọc mặc định của bảng nút bấm."
        : "Hi there! This is your natural English voice setting, ready whenever you click.";
    await speakText({
      text: sample,
      settings,
      onEnd: () => setTestingVoice(false),
      onError: () => setTestingVoice(false),
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Cấu hình chuyển văn bản thành giọng nói
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Chọn ngôn ngữ, giọng đọc tự nhiên và điều chỉnh tốc độ cho toàn bộ bảng nút.
          </p>
        </div>

        <div>
          <label htmlFor="voice-language" className="block text-sm font-medium text-slate-700 mb-1.5">
            Ngôn ngữ & Giọng điệu mặc định
          </label>
          <select
            id="voice-language"
            value={settings.voiceLanguage}
            onChange={(e) => onUpdateSettings({ voiceLanguage: e.target.value as VoiceLanguage })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          >
            {VOICE_LANGUAGE_OPTIONS.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="block text-sm font-medium text-slate-700 mb-2">
            Bộ máy giọng nói (TTS Engine)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onUpdateSettings({ engine: "ai" })}
              className={`rounded-xl border p-4 text-left transition-colors ${
                settings.engine === "ai"
                  ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="text-sm font-semibold text-slate-900">
                Giọng AI Tự nhiên
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Phát âm tiếng Anh & tiếng Việt mượt mà như người thật, tự động lưu đệm để bấm lại tức thì.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onUpdateSettings({ engine: "browser" })}
              className={`rounded-xl border p-4 text-left transition-colors ${
                settings.engine === "browser"
                  ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="text-sm font-semibold text-slate-900">
                Giọng Trình duyệt (Ngoại tuyến)
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Dùng bộ đọc có sẵn trên thiết bị, không cần mạng và không giới hạn lượt đọc.
              </p>
            </button>
          </div>
        </div>

        {settings.engine === "ai" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="default-voice" className="block text-sm font-medium text-slate-700 mb-1.5">
                Giọng AI mặc định
              </label>
              <select
                id="default-voice"
                value={settings.defaultVoice}
                onChange={(e) => onUpdateSettings({ defaultVoice: e.target.value as VoicePersona })}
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
              <label htmlFor="default-style" className="block text-sm font-medium text-slate-700 mb-1.5">
                Phong cách mặc định
              </label>
              <input
                id="default-style"
                type="text"
                list="default-style-list"
                value={settings.defaultStyle}
                onChange={(e) => onUpdateSettings({ defaultStyle: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              <datalist id="default-style-list">
                {STYLE_PRESETS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>
        ) : (
          <div>
            <label htmlFor="browser-voice" className="block text-sm font-medium text-slate-700 mb-1.5">
              Giọng trên thiết bị
            </label>
            <select
              id="browser-voice"
              value={settings.browserVoiceURI}
              onChange={(e) => onUpdateSettings({ browserVoiceURI: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            >
              <option value="">Tự động ưu tiên giọng tiếng Anh tự nhiên</option>
              {browserVoices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
          <div>
            <div className="flex items-center justify-between text-sm mb-1.5">
              <label htmlFor="rate-range" className="font-medium text-slate-700">
                Tốc độ đọc
              </label>
              <span className="font-mono text-xs text-slate-600 tabular-nums">
                {settings.rate.toFixed(2)}x
              </span>
            </div>
            <input
              id="rate-range"
              type="range"
              min="0.7"
              max="1.5"
              step="0.05"
              value={settings.rate}
              onChange={(e) => onUpdateSettings({ rate: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-sm mb-1.5">
              <label htmlFor="volume-range" className="font-medium text-slate-700">
                Âm lượng
              </label>
              <span className="font-mono text-xs text-slate-600 tabular-nums">
                {Math.round(settings.volume * 100)}%
              </span>
            </div>
            <input
              id="volume-range"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.volume}
              onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.autoPreload}
              onChange={(e) => onUpdateSettings({ autoPreload: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <span>Tự động tạo sẵn giọng nói ngay khi lưu nút mới</span>
          </label>

          <button
            type="button"
            onClick={handleTestVoice}
            disabled={testingVoice}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {testingVoice ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
            <span>Nghe thử cấu hình</span>
          </button>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">
              Bộ nhớ đệm giọng nói
            </h3>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {cachedCount} / {buttons.length} nút đã lưu
            </span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Chuyển đổi trước toàn bộ nút hiện có sang âm thanh để khi bấm sẽ phát ngay lập tức không có độ trễ mạng.
          </p>

          {isBatchPreloading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-600 tabular-nums">
                <span>Đang tạo giọng tự động...</span>
                <span>
                  {preloadProgress.done} / {preloadProgress.total}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-blue-600 transition-all duration-200"
                  style={{
                    width: `${
                      preloadProgress.total > 0
                        ? Math.round((preloadProgress.done / preloadProgress.total) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onPreloadAll}
              disabled={isBatchPreloading || settings.engine === "browser"}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isBatchPreloading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Tạo sẵn toàn bộ giọng</span>
            </button>

            <button
              type="button"
              onClick={onClearCache}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa bộ nhớ đệm</span>
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">
            Sao lưu & Khôi phục bảng nút
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Xuất danh sách các nút đã cài đặt ra tệp JSON để dùng trên máy khác hoặc nhập lại bất kỳ lúc nào.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportJson(file);
                e.target.value = "";
              }
            }}
          />

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Xuất tệp JSON</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Nhập từ JSON</span>
            </button>

            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Khôi phục mặc định</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
