import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_VOICES = new Set(["Kore", "Zephyr", "Puck", "Charon", "Fenrir"]);

let ttsAiClient: GoogleGenAI | null = null;

function getTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("MISSING_API_KEY");
  }
  if (!ttsAiClient) {
    ttsAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return ttsAiClient;
}

interface TtsRequestBody {
  text?: string;
  voiceName?: string;
  style?: string;
  language?: string;
}

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"
    );
    res.json({ ok: true, aiTtsAvailable: hasKey });
  });

  app.post("/api/tts", async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as TtsRequestBody;
      const text = typeof body.text === "string" ? body.text.trim() : "";
      const voiceName =
        typeof body.voiceName === "string" && ALLOWED_VOICES.has(body.voiceName)
          ? body.voiceName
          : "Zephyr";
      const style = typeof body.style === "string" ? body.style.trim() : "";
      const language = typeof body.language === "string" ? body.language.trim() : "en-US";

      if (!text) {
        res.status(400).json({ error: "Vui lòng nhập nội dung văn bản cần đọc." });
        return;
      }

      if (text.length > 2000) {
        res.status(400).json({ error: "Văn bản tối đa 2000 ký tự cho mỗi lần tạo giọng." });
        return;
      }

      const ttsAi = getTtsClient();

      let effectiveStyle = style;
      if (language === "en-US") {
        effectiveStyle = style
          ? `${style}, spoken in natural, fluent American English`
          : "Natural, warm, conversational American English";
      } else if (language === "en-GB") {
        effectiveStyle = style
          ? `${style}, spoken in natural, fluent British English`
          : "Natural, warm, conversational British English";
      } else if (language === "vi-VN") {
        effectiveStyle = style
          ? `${style}, spoken in natural Vietnamese`
          : "Natural, clear, fluent Vietnamese";
      }

      const part: { text: string; speechMetadata?: { style: string } } = { text };
      if (effectiveStyle) {
        part.speechMetadata = { style: effectiveStyle };
      }

      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [part],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
        },
      });

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({
          error: "Không nhận được dữ liệu âm thanh từ dịch vụ chuyển giọng nói.",
        });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: inlineData?.mimeType || "audio/wav",
        voiceName,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);

      if (message === "MISSING_API_KEY") {
        res.status(503).json({
          code: "MISSING_API_KEY",
          error:
            "Chưa cấu hình GEMINI_API_KEY trong Settings > Secrets. Hệ thống sẽ dùng giọng trình duyệt thay thế.",
        });
        return;
      }

      const status =
        typeof (err as { status?: unknown })?.status === "number"
          ? ((err as { status: number }).status)
          : 500;

      if (status === 429 || message.includes("RESOURCE_EXHAUSTED")) {
        res.status(429).json({
          code: "RESOURCE_EXHAUSTED",
          error: "Đã vượt giới hạn lượt gọi giọng AI. Vui lòng thử lại sau ít phút hoặc bật giọng trình duyệt.",
        });
        return;
      }

      if (status === 403 || status === 400 || message.includes("API_KEY_INVALID")) {
        res.status(status).json({
          code: "API_ERROR",
          error: "Khóa API không hợp lệ hoặc thiếu quyền truy cập. Vui lòng kiểm tra Settings > Secrets.",
        });
        return;
      }

      res.status(500).json({
        code: "TTS_FAILED",
        error: `Lỗi chuyển văn bản thành giọng nói: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*all", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
