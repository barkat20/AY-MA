import path from "node:path";

const GEMINI_LISTEN_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
];

const WHISPER_NOISE_HALLUCINATIONS = [
  /^(thank you\.?|thanks\.?|thanks for watching\.?|you|bye\.?|subtitles by.*|\[.*\]|\(.*\)|\.+|…+)$/i,
  /^(اشتركوا في القناة|شكرا على المشاهدة|ترجمة.*)$/i,
];

export function inferAudioMimeType(url = "", contentType = "", filename = "") {
  const ct = String(contentType || "").split(";")[0].trim().toLowerCase();
  if (ct === "video/mp4") return "audio/mp4";
  if (ct.startsWith("audio/")) return ct;

  const target = String(filename || url || "").split("?")[0].toLowerCase();
  const ext = path.extname(target);
  if (ext === ".mp3") return "audio/mpeg";
  if (ext === ".ogg" || ext === ".opus") return "audio/ogg";
  if (ext === ".wav") return "audio/wav";
  if (ext === ".aac") return "audio/aac";
  if (ext === ".webm") return "audio/webm";
  if (ext === ".m4a" || ext === ".mp4") return "audio/mp4";
  return "audio/mp4";
}

function shouldAttachMetaToken(urlString) {
  try {
    const parsed = new URL(urlString);
    const host = parsed.hostname.toLowerCase();
    return (
      host === "graph.facebook.com" ||
      host.endsWith(".graph.facebook.com") ||
      host === "graph.instagram.com" ||
      host.endsWith(".graph.instagram.com")
    );
  } catch {
    return false;
  }
}

export async function downloadVoiceAttachment({
  audioUrl,
  channel = "instagram",
  envSettings = {},
  fetchFn = globalThis.fetch,
}) {
  if (!audioUrl) {
    throw new Error("Audio URL is required");
  }
  const headers = {};
  if (shouldAttachMetaToken(audioUrl)) {
    const token =
      channel === "instagram"
        ? envSettings.igAccessToken || envSettings.pageAccessToken
        : envSettings.pageAccessToken || envSettings.igAccessToken;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetchFn(audioUrl, { method: "GET", headers });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Failed to download customer audio HTTP ${res.status}: ${errText}`);
  }
  const contentType = res.headers?.get?.("content-type") || "";
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 15 * 1024 * 1024) {
    throw new Error("Customer audio attachment exceeds 15MB limit");
  }
  return {
    buffer: buf,
    mimeType: inferAudioMimeType(audioUrl, contentType),
  };
}

function buildVoiceListenerPrompt({ history = [], config = {}, alreadyGreeted = false, knownWilaya = null }) {
  const storeName = config?.brand?.storeName || "My Store";
  const currency = config?.pricing?.currencyLabel || "DA";
  const products = (config?.products || [])
    .filter((p) => p.active !== false)
    .map((p) => `- id="${p.id}" name="${p.name}" price=${p.price} ${currency}${p.variants ? ` variants="${p.variants}"` : ""}`)
    .join("\n");
  const historyLines = history
    .slice(-6)
    .map((h) => `- ${h.role}: ${h.text}`)
    .join("\n");
  const fullAi = config?.messaging?.fullAiManager?.enabled === true;
  const smartFaq = config?.messaging?.smartFaqReplies === true || fullAi;

  return [
    `You are listening to an incoming customer voice message for ${storeName} (Algerian e-commerce store on Messenger/Instagram/WhatsApp).`,
    "The customer may speak Algerian Darija, Modern Standard Arabic, French, English, or a mix of Darija + French.",
    "",
    products ? `Store Products:\n${products}\n` : "",
    knownWilaya ? `Customer Wilaya Already Known: ${knownWilaya.nameAr} (code=${knownWilaya.code})\n` : "",
    `Already Greeted Earlier: ${alreadyGreeted} | Smart FAQ/Full AI Active: ${smartFaq}`,
    historyLines ? `Recent Conversation Context:\n${historyLines}\n` : "",
    "Analyze the audio carefully and return ONLY valid JSON with this exact schema:",
    '{"understood": boolean, "clarity": "clear" | "partial" | "unclear", "transcript": string, "unclearPart": string | null, "gentleClarification": string | null, "detectedLanguage": "ar-dz" | "ar" | "fr" | "en", "detectedGender": "male" | "female" | "unknown", "confidence": number, "intent": "send_voice_and_price" | "ask_wilaya" | "send_delivery_tariff" | "track_order" | "answer_smart" | "general_reply" | "ignore" | null, "matchedProductId": string | null, "wilayaCode": number | null, "smartReply": string | null, "adaptedVoiceScript": string | null}',
    "",
    "Strict Rules:",
    '1. Be helpful and forgiving with Algerian Darija accents, background noise, or short voice notes. If you can understand what the customer wants (or catch the main keyword like price, delivery, wilaya, order tracking, product), set "understood": true, "clarity": "clear", confidence >= 0.65, and write an accurate "transcript" preserving exact product names, prices, wilaya names, tracking numbers, or phone numbers.',
    '2. ONLY set "understood": false when the audio is genuinely unintelligible (complete silence, pure noise/static, or words are completely mumbled/cut off so you cannot tell what they are asking). Describe what happened in "unclearPart" (e.g. "silence / no speech detected" or "mumbled audio") and write a warm, polite "gentleClarification" in the customer\'s language inviting them to clarify.',
    '3. For Algerian Darija/Arabic audio, write "gentleClarification" in warm Algerian Darija. Also classify "intent" in the same pass ("send_voice_and_price" for price questions, "ask_wilaya" for delivery without wilaya, "send_delivery_tariff" with wilayaCode if wilaya mentioned/known, "track_order" if asking where their order/parcel is, "answer_smart" if Smart FAQ/Full AI Active and answering product/store question concisely in "smartReply", else "ignore").',
    alreadyGreeted
      ? '4. Since Already Greeted Earlier = true, NEVER start "smartReply" or "adaptedVoiceScript" with سلام/مرحبا. Write "adaptedVoiceScript" in natural Algerian Darija Arabic words only (NO digits, say ألفين for 2000 and ميتين for 200).'
      : '4. Detect speaker gender ("male" | "female" | "unknown"). Write "adaptedVoiceScript" in natural Algerian Darija Arabic words only (NO digits, say ألفين for 2000 and ميتين for 200).',
  ]
    .filter(Boolean)
    .join("\n");
}

function parseVoiceListenerJson(raw) {
  if (!raw || typeof raw !== "string") return null;
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    const transcript = typeof parsed.transcript === "string" ? parsed.transcript.trim() : "";
    const confidence = Number.isFinite(Number(parsed.confidence))
      ? Number(parsed.confidence)
      : parsed.understood
      ? 0.85
      : 0.2;
    const clarity = ["clear", "partial", "unclear"].includes(parsed.clarity)
      ? parsed.clarity
      : parsed.understood
      ? "clear"
      : "unclear";
    const understood =
      parsed.understood === true &&
      clarity !== "unclear" &&
      confidence >= 0.45 &&
      transcript.length >= 2;

    const validIntents = new Set([
      "send_voice_and_price",
      "ask_wilaya",
      "send_delivery_tariff",
      "track_order",
      "answer_smart",
      "general_reply",
      "ignore",
    ]);
    const suggestedIntent = validIntents.has(parsed.intent) ? parsed.intent : null;
    const wilayaCodeNum = Number(parsed.wilayaCode);
    const preAnalyzedTurn =
      understood && suggestedIntent
        ? {
            intent: suggestedIntent,
            wilayaCode: Number.isInteger(wilayaCodeNum) && wilayaCodeNum > 0 ? wilayaCodeNum : null,
            matchedProductId:
              typeof parsed.matchedProductId === "string" && parsed.matchedProductId.trim()
                ? parsed.matchedProductId.trim()
                : null,
            smartReply:
              typeof parsed.smartReply === "string" && parsed.smartReply.trim()
                ? parsed.smartReply.trim()
                : null,
            adaptedVoiceScript:
              typeof parsed.adaptedVoiceScript === "string" && parsed.adaptedVoiceScript.trim()
                ? parsed.adaptedVoiceScript.trim()
                : null,
            generalReply:
              suggestedIntent === "general_reply" && typeof parsed.smartReply === "string"
                ? parsed.smartReply.trim()
                : null,
            reason: "Single-pass voice listener & conversation analysis",
          }
        : null;

    return {
      understood,
      clarity: understood ? clarity : clarity === "clear" ? "unclear" : clarity,
      transcript,
      unclearPart:
        typeof parsed.unclearPart === "string" && parsed.unclearPart.trim()
          ? parsed.unclearPart.trim()
          : null,
      gentleClarification:
        typeof parsed.gentleClarification === "string" && parsed.gentleClarification.trim()
          ? parsed.gentleClarification.trim()
          : null,
      detectedLanguage:
        typeof parsed.detectedLanguage === "string" ? parsed.detectedLanguage.trim() : "ar-dz",
      detectedGender: ["male", "female", "unknown"].includes(parsed.detectedGender)
        ? parsed.detectedGender
        : "unknown",
      confidence,
      preAnalyzedTurn,
    };
  } catch {
    return null;
  }
}

const GEMINI_LISTEN_NO_THINKING = new Set();

async function listenWithGemini({
  buffer,
  mimeType,
  history,
  alreadyGreeted = false,
  knownWilaya = null,
  config,
  envSettings,
  fetchFn,
}) {
  const prompt = buildVoiceListenerPrompt({
    history,
    config,
    alreadyGreeted,
    knownWilaya,
  });
  const candidates = [
    envSettings.geminiModel || "gemini-3.5-flash-lite",
    ...GEMINI_LISTEN_FALLBACK_MODELS,
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  const audioBase64 = buffer.toString("base64");
  let lastErr;
  for (const model of candidates) {
    for (let tryThinking = 0; tryThinking < 2; tryThinking += 1) {
      const useNoThinking =
        tryThinking === 0 &&
        !GEMINI_LISTEN_NO_THINKING.has(model) &&
        !/lite|pro|tts/i.test(model);
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(envSettings.geminiApiKey)}`;
        const generationConfig = {
          temperature: 0.1,
          maxOutputTokens: 800,
          responseMimeType: "application/json",
          ...(useNoThinking ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        };
        const fetchOpts = {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    inlineData: {
                      mimeType,
                      data: audioBase64,
                    },
                  },
                  { text: prompt },
                ],
              },
            ],
            generationConfig,
          }),
        };
        if (fetchFn === globalThis.fetch && typeof AbortSignal?.timeout === "function") {
          const timeoutMs = /lite/i.test(model) ? 22000 : 12000;
          fetchOpts.signal = AbortSignal.timeout(timeoutMs);
        }
        const res = await fetchFn(url, fetchOpts);
        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          if (useNoThinking && res.status === 400) {
            GEMINI_LISTEN_NO_THINKING.add(model);
            continue;
          }
          const err = new Error(`Gemini Voice Listen HTTP ${res.status}: ${errText}`);
          err.status = res.status;
          const retryable =
            res.status === 404 ||
            res.status === 410 ||
            res.status === 429 ||
            res.status === 500 ||
            res.status === 502 ||
            res.status === 503 ||
            res.status === 504 ||
            ((res.status === 400 || res.status === 403) &&
              /(no longer available|not found|not supported|deprecated|retired|shut down)/i.test(
                errText
              ));
          if (retryable) {
            lastErr = err;
            break;
          }
          throw err;
        }
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const parsed = parseVoiceListenerJson(raw);
        if (!parsed) throw new Error("Gemini returned unparseable voice analysis JSON");
        return { ...parsed, provider: `gemini:${model}` };
      } catch (err) {
        lastErr = err;
        if (err?.name === "TimeoutError" || err?.name === "AbortError") {
          break;
        }
      }
    }
  }
  throw lastErr || new Error("Gemini voice listener failed");
}

function isWhisperNoise(text) {
  const t = String(text || "").trim();
  if (t.length < 2) return true;
  if (!/[\p{L}\d]/u.test(t)) return true;
  return WHISPER_NOISE_HALLUCINATIONS.some((re) => re.test(t));
}

async function listenWithOpenAI({
  buffer,
  mimeType,
  envSettings,
  fetchFn,
}) {
  const ext =
    mimeType === "audio/mpeg"
      ? "mp3"
      : mimeType === "audio/ogg"
      ? "ogg"
      : mimeType === "audio/wav"
      ? "wav"
      : mimeType === "audio/webm"
      ? "webm"
      : "m4a";
  const form = new FormData();
  form.append("file", new Blob([buffer], { type: mimeType }), `voice.${ext}`);
  form.append("model", "whisper-1");

  const res = await fetchFn("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${envSettings.openaiApiKey}`,
    },
    body: form,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenAI Whisper HTTP ${res.status}: ${errText}`);
  }
  const data = await res.json();
  const transcript = typeof data?.text === "string" ? data.text.trim() : "";
  const unclear = isWhisperNoise(transcript);
  return {
    understood: !unclear,
    clarity: unclear ? "unclear" : "clear",
    transcript: unclear ? "" : transcript,
    unclearPart: unclear ? "unclear audio or background noise" : null,
    gentleClarification: null,
    detectedLanguage: "ar-dz",
    detectedGender: "unknown",
    confidence: unclear ? 0.15 : 0.85,
    provider: "openai:whisper-1",
  };
}

export function buildGentleClarification({ listenerResult = {}, config = {} }) {
  if (
    listenerResult?.gentleClarification &&
    String(listenerResult.gentleClarification).trim()
  ) {
    return String(listenerResult.gentleClarification).trim();
  }
  return (
    config?.messaging?.voiceListener?.unclearReplyText?.trim() ||
    "عذراً، ما فهمتش مليح هذا الجزء في الرسالة الصوتية 🙏 ممكن تعاود توضّحلي بالكتابة أو بفوكال أوضح شوية؟"
  );
}

export async function listenAndUnderstandVoice({
  buffer = null,
  mimeType = "",
  audioUrl = "",
  channel = "instagram",
  history = [],
  alreadyGreeted = false,
  knownWilaya = null,
  config = {},
  envSettings = {},
  fetchFn = globalThis.fetch,
}) {
  let audioBuf = buffer;
  let audioMime = mimeType;

  if (!audioBuf && audioUrl) {
    const downloaded = await downloadVoiceAttachment({
      audioUrl,
      channel,
      envSettings,
      fetchFn,
    });
    audioBuf = downloaded.buffer;
    audioMime = audioMime || downloaded.mimeType;
  }

  if (!audioBuf || audioBuf.length < 64) {
    return {
      understood: false,
      clarity: "unclear",
      transcript: "",
      unclearPart: "empty or too short audio",
      gentleClarification: buildGentleClarification({ config }),
      detectedLanguage: "ar-dz",
      detectedGender: "unknown",
      confidence: 0,
      provider: "voice-listener",
    };
  }

  const normalizedMime = inferAudioMimeType(audioUrl, audioMime);
  const pref = envSettings.aiProvider || "auto";
  const canGemini = pref !== "keyword" && pref !== "openai" && Boolean(envSettings.geminiApiKey);
  const canOpenAI = pref !== "keyword" && pref !== "gemini" && Boolean(envSettings.openaiApiKey);

  let lastErr = null;
  if (canGemini) {
    try {
      return await listenWithGemini({
        buffer: audioBuf,
        mimeType: normalizedMime,
        history,
        alreadyGreeted,
        knownWilaya,
        config,
        envSettings,
        fetchFn,
      });
    } catch (err) {
      lastErr = err;
    }
  }

  if (canOpenAI) {
    try {
      return await listenWithOpenAI({
        buffer: audioBuf,
        mimeType: normalizedMime,
        envSettings,
        fetchFn,
      });
    } catch (err) {
      lastErr = err;
    }
  }

  return {
    understood: false,
    isError: true,
    clarity: "unclear",
    transcript: "",
    unclearPart: lastErr ? lastErr.message : "No speech-to-text AI key configured",
    gentleClarification: buildGentleClarification({ config }),
    detectedLanguage: "ar-dz",
    detectedGender: "unknown",
    confidence: 0,
    provider: lastErr ? "voice-listener:error" : "voice-listener:no-stt-key",
    error: lastErr ? lastErr.message : "No speech-to-text AI key configured",
  };
}
