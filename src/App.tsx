import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Loader2,
  Pencil,
  Plus,
  Search,
  Square,
  Volume2,
  X,
} from "lucide-react";
import {
  ButtonTone,
  VOICE_LANGUAGE_OPTIONS,
  VoiceButton,
  VoicePersona,
  VoiceSettings,
} from "./types";
import { DEFAULT_BUTTONS, DEFAULT_SETTINGS } from "./lib/defaultButtons";
import {
  clearAllCachedAudio,
  getAllCachedKeys,
  makeAudioCacheKey,
} from "./lib/audioCache";
import {
  speakText,
  stopAllSpeech,
  synthesizeAndCacheAudio,
} from "./lib/ttsEngine";
import { VoiceButtonCard } from "./components/VoiceButtonCard";
import { ButtonModal } from "./components/ButtonModal";
import { QuickSpeakStudio } from "./components/QuickSpeakStudio";
import { SettingsView } from "./components/SettingsView";

type ActiveTab = "board" | "studio" | "settings";

const STORAGE_BUTTONS_KEY = "bang_noi_buttons_v2";
const STORAGE_SETTINGS_KEY = "bang_noi_settings_v2";
const LEGACY_DEFAULT_IDS = new Set([
  "btn-greeting",
  "btn-thanks",
  "btn-wait",
  "btn-done",
  "btn-meeting",
  "btn-break",
  "btn-help",
  "btn-call-lead",
  "btn-apology",
]);

function loadStoredButtons(): VoiceButton[] {
  try {
    const rawV2 = localStorage.getItem(STORAGE_BUTTONS_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
    // Preserve any user-created custom buttons from v1 while upgrading old Vietnamese defaults to English
    const rawV1 = localStorage.getItem("bang_noi_buttons_v1");
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1);
      if (Array.isArray(parsedV1)) {
        const customButtons = parsedV1.filter(
          (b: VoiceButton) => b && typeof b.id === "string" && !LEGACY_DEFAULT_IDS.has(b.id)
        );
        return [...customButtons, ...DEFAULT_BUTTONS];
      }
    }
    return DEFAULT_BUTTONS;
  } catch {
    return DEFAULT_BUTTONS;
  }
}

function loadStoredSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("board");
  const [buttons, setButtons] = useState<VoiceButton[]>(loadStoredButtons);
  const [settings, setSettings] = useState<VoiceSettings>(loadStoredSettings);

  const [selectedCategory, setSelectedCategory] = useState<string>("Tất cả");
  const [searchQuery, setSearchQuery] = useState("");
  const [editMode, setEditMode] = useState(false);

  const [speakingButtonId, setSpeakingButtonId] = useState<string | null>(null);
  const [loadingButtonId, setLoadingButtonId] = useState<string | null>(null);
  const [speakingTextBanner, setSpeakingTextBanner] = useState<string | null>(null);

  const [quickText, setQuickText] = useState("");
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickSpeaking, setQuickSpeaking] = useState(false);

  const [cachedKeys, setCachedKeys] = useState<Set<string>>(() => new Set());
  const [isBatchPreloading, setIsBatchPreloading] = useState(false);
  const [preloadProgress, setPreloadProgress] = useState({ done: 0, total: 0 });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingButton, setEditingButton] = useState<VoiceButton | null>(null);

  const [confirmDeleteButton, setConfirmDeleteButton] = useState<VoiceButton | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState<{
    type: "info" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BUTTONS_KEY, JSON.stringify(buttons));
    } catch {
      // Ignore storage quota errors
    }
  }, [buttons]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }, [settings]);

  useEffect(() => {
    getAllCachedKeys().then(setCachedKeys);
  }, []);

  const showNotice = useCallback((type: "info" | "error", text: string) => {
    setNoticeMessage({ type, text });
  }, []);

  useEffect(() => {
    if (!noticeMessage) return;
    const timer = setTimeout(() => setNoticeMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [noticeMessage]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const btn of buttons) {
      if (btn.category.trim()) set.add(btn.category.trim());
    }
    return Array.from(set);
  }, [buttons]);

  useEffect(() => {
    if (selectedCategory !== "Tất cả" && !categories.includes(selectedCategory)) {
      setSelectedCategory("Tất cả");
    }
  }, [categories, selectedCategory]);

  const filteredButtons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return buttons.filter((btn) => {
      const matchCat =
        selectedCategory === "Tất cả" || btn.category === selectedCategory;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        btn.label.toLowerCase().includes(q) ||
        btn.text.toLowerCase().includes(q) ||
        btn.category.toLowerCase().includes(q)
      );
    });
  }, [buttons, selectedCategory, searchQuery]);

  const getButtonCacheKey = useCallback(
    (btn: VoiceButton) => {
      const voice = btn.voiceName || settings.defaultVoice;
      const style = (btn.style ?? settings.defaultStyle).trim();
      const lang = settings.voiceLanguage === "auto" ? "en-US" : settings.voiceLanguage;
      return makeAudioCacheKey(btn.text, voice, style, lang);
    },
    [settings.defaultVoice, settings.defaultStyle, settings.voiceLanguage]
  );

  const cachedButtonCount = useMemo(() => {
    let count = 0;
    for (const btn of buttons) {
      if (cachedKeys.has(getButtonCacheKey(btn))) count += 1;
    }
    return count;
  }, [buttons, cachedKeys, getButtonCacheKey]);

  const handleStopAll = useCallback(() => {
    stopAllSpeech();
    setSpeakingButtonId(null);
    setLoadingButtonId(null);
    setQuickSpeaking(false);
    setQuickLoading(false);
    setSpeakingTextBanner(null);
  }, []);

  const handleSpeakButton = useCallback(
    async (button: VoiceButton) => {
      setQuickSpeaking(false);
      setQuickLoading(false);
      setSpeakingButtonId(null);
      setLoadingButtonId(button.id);
      setSpeakingTextBanner(button.text);

      setButtons((prev) =>
        prev.map((item) =>
          item.id === button.id
            ? { ...item, playCount: item.playCount + 1 }
            : item
        )
      );

      await speakText({
        text: button.text,
        voiceName: button.voiceName,
        style: button.style,
        settings,
        onLoading: (loading) => {
          setLoadingButtonId(loading ? button.id : null);
        },
        onStart: () => {
          setLoadingButtonId(null);
          setSpeakingButtonId(button.id);
        },
        onEnd: () => {
          setSpeakingButtonId((curr) => (curr === button.id ? null : curr));
          setSpeakingTextBanner((curr) => (curr === button.text ? null : curr));
        },
        onCached: (cacheKey) => {
          setCachedKeys((prev) => {
            const next = new Set(prev);
            next.add(cacheKey);
            return next;
          });
        },
        onFallbackNotice: (msg) => showNotice("info", msg),
        onError: (msg) => {
          setLoadingButtonId(null);
          setSpeakingButtonId(null);
          setSpeakingTextBanner(null);
          showNotice("error", msg);
        },
      });
    },
    [settings, showNotice]
  );

  // Global keyboard shortcuts 1-9 when on board and not typing in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeTab !== "board" || modalOpen || confirmDeleteButton || confirmResetOpen) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "Escape") {
        handleStopAll();
        return;
      }
      if (/^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const matched = buttons.find((b) => b.shortcut === e.key);
        if (matched) {
          e.preventDefault();
          handleSpeakButton(matched);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeTab,
    modalOpen,
    confirmDeleteButton,
    confirmResetOpen,
    buttons,
    handleSpeakButton,
    handleStopAll,
  ]);

  const preloadSingleButton = useCallback(
    async (btn: VoiceButton) => {
      if (settings.engine !== "ai") return;
      const voice = btn.voiceName || settings.defaultVoice;
      const style = (btn.style ?? settings.defaultStyle).trim();
      const lang = settings.voiceLanguage;
      try {
        await synthesizeAndCacheAudio(btn.text, voice, style, lang);
        const resolvedLang = lang === "auto" ? "en-US" : lang;
        const key = makeAudioCacheKey(btn.text, voice, style, resolvedLang);
        setCachedKeys((prev) => {
          const next = new Set(prev);
          next.add(key);
          return next;
        });
      } catch {
        // Preload is best-effort
      }
    },
    [settings.engine, settings.defaultVoice, settings.defaultStyle, settings.voiceLanguage]
  );

  const handleSaveButtonModal = (data: {
    id?: string;
    label: string;
    text: string;
    category: string;
    shortcut?: string;
    voiceName?: VoicePersona;
    style?: string;
    tone: ButtonTone;
  }) => {
    let savedButton: VoiceButton;
    if (data.id) {
      savedButton = {
        ...(buttons.find((b) => b.id === data.id) || {
          id: data.id,
          playCount: 0,
          createdAt: Date.now(),
        }),
        label: data.label,
        text: data.text,
        category: data.category,
        shortcut: data.shortcut,
        voiceName: data.voiceName,
        style: data.style,
        tone: data.tone,
      };
      setButtons((prev) =>
        prev.map((b) => {
          if (b.id === data.id) return savedButton;
          if (data.shortcut && b.shortcut === data.shortcut) {
            return { ...b, shortcut: undefined };
          }
          return b;
        })
      );
      showNotice("info", `Đã cập nhật nút "${savedButton.label}".`);
    } else {
      savedButton = {
        id: `btn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: data.label,
        text: data.text,
        category: data.category,
        shortcut: data.shortcut,
        voiceName: data.voiceName,
        style: data.style,
        tone: data.tone,
        playCount: 0,
        createdAt: Date.now(),
      };
      setButtons((prev) => [
        savedButton,
        ...prev.map((b) =>
          data.shortcut && b.shortcut === data.shortcut
            ? { ...b, shortcut: undefined }
            : b
        ),
      ]);
      showNotice("info", `Đã thêm nút "${savedButton.label}" vào bảng.`);
    }

    setModalOpen(false);
    setEditingButton(null);

    if (settings.autoPreload && settings.engine === "ai") {
      preloadSingleButton(savedButton);
    }
  };

  const handleQuickSpeak = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = quickText.trim();
    if (!clean) return;
    if (quickSpeaking) {
      handleStopAll();
      return;
    }
    setSpeakingButtonId(null);
    setLoadingButtonId(null);
    setSpeakingTextBanner(clean);

    await speakText({
      text: clean,
      settings,
      onLoading: setQuickLoading,
      onStart: () => setQuickSpeaking(true),
      onEnd: () => {
        setQuickSpeaking(false);
        setSpeakingTextBanner((curr) => (curr === clean ? null : curr));
      },
      onFallbackNotice: (msg) => showNotice("info", msg),
      onError: (msg) => {
        setQuickLoading(false);
        setQuickSpeaking(false);
        setSpeakingTextBanner(null);
        showNotice("error", msg);
      },
    });
  };

  const handleQuickSaveAsButton = () => {
    const clean = quickText.trim();
    if (!clean) {
      showNotice("error", "Hãy nhập câu văn bản trước khi lưu thành nút.");
      return;
    }
    const label = clean.length > 26 ? `${clean.slice(0, 26)}...` : clean;
    const newBtn: VoiceButton = {
      id: `btn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      text: clean,
      category: selectedCategory !== "Tất cả" ? selectedCategory : "Giao tiếp",
      tone: "blue",
      playCount: 0,
      createdAt: Date.now(),
    };
    setButtons((prev) => [newBtn, ...prev]);
    setQuickText("");
    showNotice("info", `Đã lưu nút "${label}" vào bảng.`);
    if (settings.autoPreload && settings.engine === "ai") {
      preloadSingleButton(newBtn);
    }
  };

  const handleCreateFromStudio = (
    label: string,
    text: string,
    voiceName: VoicePersona,
    style: string
  ) => {
    const newBtn: VoiceButton = {
      id: `btn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      text,
      category: "Tùy chỉnh",
      voiceName,
      style,
      tone: "indigo",
      playCount: 0,
      createdAt: Date.now(),
    };
    setButtons((prev) => [newBtn, ...prev]);
    if (settings.autoPreload && settings.engine === "ai") {
      preloadSingleButton(newBtn);
    }
  };

  const handlePreloadAll = async () => {
    if (isBatchPreloading || settings.engine !== "ai") return;
    setIsBatchPreloading(true);
    setPreloadProgress({ done: 0, total: buttons.length });
    let failCount = 0;

    for (let i = 0; i < buttons.length; i += 1) {
      const btn = buttons[i];
      const voice = btn.voiceName || settings.defaultVoice;
      const style = (btn.style ?? settings.defaultStyle).trim();
      const lang = settings.voiceLanguage;
      try {
        await synthesizeAndCacheAudio(btn.text, voice, style, lang);
        const resolvedLang = lang === "auto" ? "en-US" : lang;
        const key = makeAudioCacheKey(btn.text, voice, style, resolvedLang);
        setCachedKeys((prev) => {
          const next = new Set(prev);
          next.add(key);
          return next;
        });
      } catch {
        failCount += 1;
      }
      setPreloadProgress({ done: i + 1, total: buttons.length });
    }

    setIsBatchPreloading(false);
    if (failCount > 0) {
      showNotice(
        "error",
        `Hoàn tất tạo sẵn với ${failCount} nút không tạo được. Hãy kiểm tra khóa API hoặc hạn mức.`
      );
    } else {
      showNotice("info", "Đã tạo sẵn giọng nói cho toàn bộ nút bấm.");
    }
  };

  const handleClearCache = async () => {
    await clearAllCachedAudio();
    setCachedKeys(new Set());
    showNotice("info", "Đã xóa toàn bộ bộ nhớ đệm âm thanh.");
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      buttons,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bang-noi-cau-hinh-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showNotice("info", "Đã xuất cấu hình bảng nút ra tệp JSON.");
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text) as {
        buttons?: VoiceButton[];
        settings?: Partial<VoiceSettings>;
      };
      if (!Array.isArray(data.buttons) || data.buttons.length === 0) {
        showNotice("error", "Tệp JSON không chứa danh sách nút hợp lệ.");
        return;
      }
      const sanitized: VoiceButton[] = data.buttons
        .filter((b) => typeof b.label === "string" && typeof b.text === "string")
        .map((b, idx) => ({
          id: b.id || `imported-${Date.now()}-${idx}`,
          label: b.label.trim(),
          text: b.text.trim(),
          category: typeof b.category === "string" && b.category.trim() ? b.category.trim() : "Tùy chỉnh",
          shortcut: typeof b.shortcut === "string" ? b.shortcut : undefined,
          voiceName: b.voiceName,
          style: b.style,
          tone: b.tone || "blue",
          playCount: typeof b.playCount === "number" ? b.playCount : 0,
          createdAt: typeof b.createdAt === "number" ? b.createdAt : Date.now(),
        }));
      if (sanitized.length === 0) {
        showNotice("error", "Không tìm thấy nút bấm hợp lệ trong tệp JSON.");
        return;
      }
      setButtons(sanitized);
      if (data.settings) {
        setSettings((prev) => ({ ...prev, ...data.settings }));
      }
      showNotice("info", `Đã nhập thành công ${sanitized.length} nút bấm.`);
    } catch {
      showNotice("error", "Không thể đọc tệp JSON. Vui lòng kiểm tra định dạng tệp.");
    }
  };

  const isAnythingSpeaking = Boolean(speakingButtonId || quickSpeaking);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 h-16">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("board");
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Bảng Nói
          </a>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab("board")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === "board"
                  ? "border-blue-600 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              Bảng nút
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("studio")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === "studio"
                  ? "border-blue-600 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              Đọc văn bản
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === "settings"
                  ? "border-blue-600 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              Cài đặt giọng
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingButton(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm nút mới</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {noticeMessage && (
          <div
            role="status"
            className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm ${
              noticeMessage.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <span>{noticeMessage.text}</span>
            <button
              type="button"
              onClick={() => setNoticeMessage(null)}
              aria-label="Đóng thông báo"
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {activeTab === "board" && (
          <div className="space-y-6">
            {/* Hero / Quick Speak Bar */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 text-balance">
                    Bấm nút để phát giọng nói tự động
                  </h1>
                  <p className="text-sm text-slate-500 mt-1">
                    Nhấn trực tiếp vào từng nút bên dưới hoặc bấm phím số 1–9 để phát nhanh câu cài đặt sẵn.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 shrink-0">
                  <span>{buttons.length} nút</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {VOICE_LANGUAGE_OPTIONS.find((l) => l.id === settings.voiceLanguage)?.shortLabel || "Tiếng Anh (Mỹ)"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {settings.engine === "ai" ? `Giọng AI (${settings.defaultVoice})` : "Giọng trình duyệt"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{settings.rate.toFixed(2)}x</span>
                </div>
              </div>

              <form onSubmit={handleQuickSpeak} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={quickText}
                  onChange={(e) => setQuickText(e.target.value)}
                  placeholder="Type any English sentence to speak naturally right away..."
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="submit"
                    disabled={quickLoading || (!quickText.trim() && !quickSpeaking)}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    {quickLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : quickSpeaking ? (
                      <Square className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                    <span>{quickSpeaking ? "Dừng" : "Đọc ngay"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickSaveAsButton}
                    disabled={!quickText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Lưu nút</span>
                  </button>
                </div>
              </form>
            </section>

            {/* Workspace Toolbar */}
            <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Category Segmented Tabs */}
              <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-200/70 p-1">
                {["Tất cả", ...categories].map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:w-60 sm:flex-initial">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm nút hoặc câu đọc..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setEditMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    editMode
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>{editMode ? "Xong chỉnh sửa" : "Chỉnh sửa nút"}</span>
                </button>

                {isAnythingSpeaking && (
                  <button
                    type="button"
                    onClick={handleStopAll}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>Dừng phát</span>
                  </button>
                )}
              </div>
            </section>

            {/* Voice Pad Grid */}
            {filteredButtons.length > 0 ? (
              <section
                aria-label="Danh sách nút phát giọng nói"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
              >
                {filteredButtons.map((btn) => (
                  <VoiceButtonCard
                    key={btn.id}
                    button={btn}
                    isSpeaking={speakingButtonId === btn.id}
                    isLoading={loadingButtonId === btn.id}
                    isCached={cachedKeys.has(getButtonCacheKey(btn))}
                    editMode={editMode}
                    onSpeak={handleSpeakButton}
                    onStop={handleStopAll}
                    onEdit={(target) => {
                      setEditingButton(target);
                      setModalOpen(true);
                    }}
                    onDelete={(target) => setConfirmDeleteButton(target)}
                  />
                ))}
              </section>
            ) : (
              <section className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <h3 className="text-base font-semibold text-slate-900">
                  Không có nút bấm nào phù hợp
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {searchQuery
                    ? "Thử từ khóa tìm kiếm khác hoặc xóa bộ lọc hiện tại."
                    : "Hãy tạo nút bấm đầu tiên để lưu sẵn câu nói tự động."}
                </p>
                <div className="mt-5 flex items-center justify-center gap-3">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setSelectedCategory("Tất cả");
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Xóa bộ lọc
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingButton(null);
                      setModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Thêm nút mới</span>
                  </button>
                </div>
              </section>
            )}
          </div>
        )}

        {activeTab === "studio" && (
          <QuickSpeakStudio
            settings={settings}
            onCreateButtonFromText={handleCreateFromStudio}
            onFallbackNotice={(msg) => showNotice("info", msg)}
          />
        )}

        {activeTab === "settings" && (
          <SettingsView
            settings={settings}
            buttons={buttons}
            cachedCount={cachedButtonCount}
            isBatchPreloading={isBatchPreloading}
            preloadProgress={preloadProgress}
            onUpdateSettings={(patch) =>
              setSettings((prev) => ({ ...prev, ...patch }))
            }
            onPreloadAll={handlePreloadAll}
            onClearCache={handleClearCache}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onResetDefaults={() => setConfirmResetOpen(true)}
          />
        )}
      </main>

      {/* Active Playback Strip (shown when speaking) */}
      {speakingTextBanner && (
        <div className="sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 py-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex items-end gap-0.5 h-4 shrink-0" aria-hidden="true">
                <span className="w-0.5 h-full bg-blue-600 rounded-full voice-bar-1 origin-bottom" />
                <span className="w-0.5 h-full bg-blue-600 rounded-full voice-bar-2 origin-bottom" />
                <span className="w-0.5 h-full bg-blue-600 rounded-full voice-bar-3 origin-bottom" />
              </span>
              <p className="text-sm text-slate-700 truncate">{speakingTextBanner}</p>
            </div>
            <button
              type="button"
              onClick={handleStopAll}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>Dừng</span>
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Button Modal */}
      <ButtonModal
        isOpen={modalOpen}
        initialButton={editingButton}
        existingCategories={categories}
        settings={settings}
        onClose={() => {
          setModalOpen(false);
          setEditingButton(null);
        }}
        onSave={handleSaveButtonModal}
      />

      {/* Confirm Delete Button Dialog */}
      {confirmDeleteButton && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setConfirmDeleteButton(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-slate-900">
              Xóa nút "{confirmDeleteButton.label}"?
            </h3>
            <p className="text-sm text-slate-600">
              Nút bấm và nội dung văn bản cài đặt sẵn của nút này sẽ bị xóa khỏi bảng.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteButton(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = confirmDeleteButton;
                  setButtons((prev) => prev.filter((b) => b.id !== target.id));
                  setConfirmDeleteButton(null);
                  showNotice("info", `Đã xóa nút "${target.label}".`);
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
              >
                Xóa nút
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Reset Defaults Dialog */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setConfirmResetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-slate-900">
              Khôi phục bảng nút mặc định?
            </h3>
            <p className="text-sm text-slate-600">
              Thao tác này sẽ thay thế danh sách nút hiện tại bằng 9 nút mẫu ban đầu.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  setButtons(DEFAULT_BUTTONS);
                  setSettings(DEFAULT_SETTINGS);
                  setConfirmResetOpen(false);
                  showNotice("info", "Đã khôi phục bảng nút mặc định.");
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
              >
                Khôi phục
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
