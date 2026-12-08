import { Loader2, Pencil, Square, Trash2, Volume2 } from "lucide-react";
import { TONE_META, VoiceButton } from "../types";

interface VoiceButtonCardProps {
  button: VoiceButton;
  isSpeaking: boolean;
  isLoading: boolean;
  isCached: boolean;
  editMode: boolean;
  onSpeak: (button: VoiceButton) => void;
  onStop: () => void;
  onEdit: (button: VoiceButton) => void;
  onDelete: (button: VoiceButton) => void;
}

export function VoiceButtonCard({
  button,
  isSpeaking,
  isLoading,
  isCached,
  editMode,
  onSpeak,
  onStop,
  onEdit,
  onDelete,
}: VoiceButtonCardProps) {
  const toneStyle = TONE_META[button.tone] || TONE_META.slate;

  const handleCardClick = () => {
    if (editMode) {
      onEdit(button);
      return;
    }
    if (isSpeaking) {
      onStop();
      return;
    }
    onSpeak(button);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isSpeaking}
      aria-label={`Đọc nút ${button.label}: ${button.text}`}
      onClick={handleCardClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleCardClick();
        }
      }}
      className={`group relative flex flex-col justify-between rounded-xl border p-5 text-left transition-all duration-150 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
        isSpeaking
          ? `${toneStyle.activeBorder} ${toneStyle.activeBg} shadow-none translate-y-[1px]`
          : "border-slate-200 bg-white shadow-[0_2px_0_0_#E2E8F0] hover:border-slate-300 hover:bg-slate-50/40 active:translate-y-[1px] active:shadow-none"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-sm ${toneStyle.dot}`}
              aria-hidden="true"
            />
            <h3 className="text-base font-semibold text-slate-900 truncate">
              {button.label}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {button.shortcut && !editMode && (
              <kbd
                title={`Phím tắt ${button.shortcut}`}
                className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-slate-200 bg-slate-50 px-1.5 font-mono text-xs font-medium text-slate-600 tabular-nums"
              >
                {button.shortcut}
              </kbd>
            )}

            {editMode ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit(button);
                  }}
                  aria-label={`Sửa nút ${button.label}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 transition-colors"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(button);
                  }}
                  aria-label={`Xóa nút ${button.label}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(button);
                }}
                aria-label={`Chỉnh sửa nút ${button.label}`}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-slate-100 hover:text-slate-700 transition-opacity"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 line-clamp-2 min-h-[2.75rem]">
          {button.text}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 min-w-0 truncate">
          <span className="truncate">{button.category}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums shrink-0">
            {button.playCount} lượt
          </span>
          {isCached && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-slate-600 shrink-0">Sẵn sàng</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 text-xs font-medium">
          {isLoading ? (
            <span className="inline-flex items-center gap-1.5 text-blue-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Đang tạo</span>
            </span>
          ) : isSpeaking ? (
            <span className="inline-flex items-center gap-2 text-blue-700">
              <span className="inline-flex items-end gap-0.5 h-3.5" aria-hidden="true">
                <span className="w-0.5 h-full bg-blue-600 rounded-full voice-bar-1 origin-bottom" />
                <span className="w-0.5 h-full bg-blue-600 rounded-full voice-bar-2 origin-bottom" />
                <span className="w-0.5 h-full bg-blue-600 rounded-full voice-bar-3 origin-bottom" />
              </span>
              <Square className="h-3 w-3 fill-current" />
              <span>Dừng</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-slate-600 group-hover:text-blue-600 transition-colors">
              <Volume2 className="h-3.5 w-3.5" />
              <span>Đọc</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
