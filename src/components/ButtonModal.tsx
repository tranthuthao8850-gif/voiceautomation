import { useEffect, useState } from "react";
import { Loader2, Volume2, X } from "lucide-react";
import {
  ButtonTone,
  STYLE_PRESETS,
  TONE_META,
  VOICE_OPTIONS,
  VoiceButton,
  VoicePersona,
  VoiceSettings,
} from "../types";
import { speakText, stopAllSpeech } from "../lib/ttsEngine";

interface ButtonModalProps {
  isOpen: boolean;
  initialButton: VoiceButton | null;
  existingCategories: string[];
  settings: VoiceSettings;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    label: string;
    text: string;
    category: string;
    shortcut?: string;
    voiceName?: VoicePersona;
    style?: string;
    tone: ButtonTone;
  }) => void;
}

const SHORTCUT_OPTIONS = ["", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const TONE_KEYS: ButtonTone[] = ["blue", "emerald", "amber", "rose", "indigo", "slate"];

export function ButtonModal({
  isOpen,
  initialButton,
  existingCategories,
  settings,
  onClose,
  onSave,
}: ButtonModalProps) {
  const [label, setLabel] = useState("");
  const [text, setText] = useState("");
  const [category, setCategory] = useState("Giao tiếp");
  const [shortcut, setShortcut] = useState("");
  const [voiceName, setVoiceName] = useState<VoicePersona | "">("");
  const [style, setStyle] = useState("");
  const [tone, setTone] = useState<ButtonTone>("blue");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewSpeaking, setPreviewSpeaking] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    if (initialButton) {
      setLabel(initialButton.label);
      setText(initialButton.text);
      setCategory(initialButton.category || "Giao tiếp");
      setShortcut(initialButton.shortcut || "");
      setVoiceName(initialButton.voiceName || "");
      setStyle(initialButton.style || "");
      setTone(initialButton.tone || "blue");
    } else {
      setLabel("");
      setText("");
      setCategory(existingCategories[0] || "Giao tiếp");
      setShortcut("");
      setVoiceName("");
      setStyle("");
      setTone("blue");
    }
    setErrorMsg("");
    setPreviewLoading(false);
    setPreviewSpeaking(false);
  }, [isOpen, initialButton, existingCategories]);

  if (!isOpen) return null;

  const handlePreview = async () => {
    if (!text.trim()) {
      setErrorMsg("Vui lòng nhập nội dung văn bản để nghe thử.");
      return;
    }
    setErrorMsg("");
    if (previewSpeaking) {
      stopAllSpeech();
      setPreviewSpeaking(false);
      return;
    }
    await speakText({
      text: text.trim(),
      voiceName: voiceName || undefined,
      style: style.trim() || undefined,
      settings,
      onLoading: setPreviewLoading,
      onStart: () => setPreviewSpeaking(true),
      onEnd: () => setPreviewSpeaking(false),
      onError: (msg) => {
        setPreviewSpeaking(false);
        setErrorMsg(msg);
      },
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLabel = label.trim();
    const trimmedText = text.trim();
    const trimmedCategory = category.trim() || "Tùy chỉnh";

    if (!trimmedLabel) {
      setErrorMsg("Vui lòng nhập tên nút bấm.");
      return;
    }
    if (!trimmedText) {
      setErrorMsg("Vui lòng nhập câu văn bản cần đọc.");
      return;
    }

    stopAllSpeech();
    onSave({
      id: initialButton?.id,
      label: trimmedLabel,
      text: trimmedText,
      category: trimmedCategory,
      shortcut: shortcut || undefined,
      voiceName: voiceName || undefined,
      style: style.trim() || undefined,
      tone,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      onClick={() => {
        stopAllSpeech();
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="button-modal-title"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 id="button-modal-title" className="text-lg font-semibold text-slate-900">
            {initialButton ? "Chỉnh sửa nút đọc" : "Thêm nút đọc mới"}
          </h2>
          <button
            type="button"
            onClick={() => {
              stopAllSpeech();
              onClose();
            }}
            aria-label="Đóng cửa sổ"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {errorMsg}
            </div>
          )}

          <div>
            <label htmlFor="btn-label" className="block text-sm font-medium text-slate-700 mb-1.5">
              Tên nút bấm
            </label>
            <input
              id="btn-label"
              type="text"
              maxLength={60}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ví dụ: Chào hỏi · Hello, Đợi chút · One moment..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="btn-text" className="block text-sm font-medium text-slate-700">
                Văn bản sẽ tự động đọc khi bấm
              </label>
              <button
                type="button"
                onClick={handlePreview}
                disabled={previewLoading}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50"
              >
                {previewLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                <span>{previewSpeaking ? "Dừng nghe thử" : "Nghe thử giọng"}</span>
              </button>
            </div>
            <textarea
              id="btn-text"
              rows={3}
              maxLength={1500}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ví dụ: Hey there! Welcome in, how can I help you today?"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="btn-category" className="block text-sm font-medium text-slate-700 mb-1.5">
                Danh mục
              </label>
              <input
                id="btn-category"
                type="text"
                list="category-suggestions"
                maxLength={30}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Giao tiếp"
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              <datalist id="category-suggestions">
                {existingCategories.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="btn-shortcut" className="block text-sm font-medium text-slate-700 mb-1.5">
                Phím tắt bàn phím
              </label>
              <select
                id="btn-shortcut"
                value={shortcut}
                onChange={(e) => setShortcut(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              >
                <option value="">Không dùng phím tắt</option>
                {SHORTCUT_OPTIONS.filter(Boolean).map((key) => (
                  <option key={key} value={key}>
                    Phím số {key}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="btn-voice" className="block text-sm font-medium text-slate-700 mb-1.5">
                Giọng đọc riêng
              </label>
              <select
                id="btn-voice"
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value as VoicePersona | "")}
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              >
                <option value="">Mặc định ({settings.defaultVoice})</option>
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} — {v.character}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="btn-style" className="block text-sm font-medium text-slate-700 mb-1.5">
                Phong cách đọc
              </label>
              <input
                id="btn-style"
                type="text"
                list="style-suggestions"
                maxLength={80}
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                placeholder={`Mặc định: ${settings.defaultStyle}`}
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              <datalist id="style-suggestions">
                {STYLE_PRESETS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700 mb-2">
              Màu đánh dấu nút
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {TONE_KEYS.map((t) => {
                const meta = TONE_META[t];
                const selected = tone === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTone(t)}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      selected
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-sm ${meta.dot}`} aria-hidden="true" />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                stopAllSpeech();
                onClose();
              }}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              {initialButton ? "Lưu thay đổi" : "Lưu nút bấm"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
