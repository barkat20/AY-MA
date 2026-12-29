import {
  buildKnowledgeSummary,
  getDefaultProduct,
  interpolateTemplate,
} from "./config.js";
import {
  findWilayaInText,
  getWilayaByCode,
  isDeliveryPriceInquiry,
} from "./deliveryTariffs.js";
import {
  fixDarijaNumberPhrases,
  stripLeadingGreeting,
} from "./voiceGenerator.js";
import {
  extractTrackingNumber,
  isOrderTrackingInquiry,
} from "./courierTracker.js";

const PRICE_PATTERNS = [
  /\b(price|prices|pricing|cost|costs|how much|rate|rates|fee|fees|quote|quotation|charges|tariffs?|package|packages|budget|discount|offer|deals?|how many dollars|hm)\b/i,
  /(السعر|سعر|اسعر|الأسعار|اسعار|السومة|سومة|سومه|بكم|بكام|بقداش|قداه|قديش|بشحال|شحال|شحال داير|شحال يدير|شحال دير|يدير|كم السعر|كم سعر|كم اسعر|كم ثمن|الثمن|ثمن|التمن|تمن|تكلفة|التكلفة|بفلوس|كام|الباقة|العرض|عرض السعر)/i,
  /\b(bchhal|chhal|bkm|bkam|b9dach|9deh|ch7al|bch7al|se3r|si3r|taman|thaman)\b/i,
  /\b(prix|combien|co[uû]t|co[uû]te|tarif|tarifs|devis|montant|cher|c'est combien)\b/i,
  /\b(precio|precios|cu[aá]nto cuesta|cu[aá]nto vale|costo|tarifa|pre[çc]o|quanto custa)\b/i,
  /\b(preis|preise|wie viel kostet|fiyat|fiyat[ıi]|ne kadar|prezzo|quanto costa)\b/i,
  /(\$|€|£|د\.م|درهم|ريال|دولار|دينار|جنيه)\s*\?/i,
  /(التوصيل|توصيل|يتم التوصيل|يوصل|منزلي|الولايات|ولاية|شحن|الشحن|ديليفري|توصيلكم)/i,
  /\b(delivery|deliver|shipping|ship|livraison|livrer|env[ií]o|env[ií]an)\b/i,
];

export function findExplicitProductInText(text, config = null) {
  const products = Array.isArray(config?.products) ? config.products : [];
  const active = products.filter((p) => p.active !== false);
  if (!active.length || !text || typeof text !== "string") return null;

  const lower = text.toLowerCase();
  for (const prod of active) {
    const tokens = [
      prod.name,
      ...(Array.isArray(prod.keywords) ? prod.keywords : []),
    ]
      .map((k) => String(k || "").trim().toLowerCase())
      .filter((k) => k.length >= 2);
    if (tokens.some((tok) => lower.includes(tok))) {
      return prod;
    }
  }
  return null;
}

export function matchProductInText(text, config = null) {
  return findExplicitProductInText(text, config) || getDefaultProduct(config);
}

export function matchProductFromConversation(text, history = [], config = null) {
  const direct = findExplicitProductInText(text, config);
  if (direct) return direct;
  if (Array.isArray(history) && history.length > 0) {
    for (let i = history.length - 1; i >= 0; i -= 1) {
      const prev = findExplicitProductInText(history[i]?.text, config);
      if (prev) return prev;
    }
  }
  return getDefaultProduct(config);
}

export function matchCustomRuleByKeywords(text, config = null) {
  const rules = Array.isArray(config?.messaging?.customRules)
    ? config.messaging.customRules
    : [];
  const active = rules.filter((r) => r && r.enabled !== false);
  if (!active.length || !text || typeof text !== "string") return null;

  const lower = text.toLowerCase();
  let best = null;
  let bestScore = 0;

  for (const rule of active) {
    const keywords = Array.isArray(rule.keywords) ? rule.keywords : [];
    let score = 0;
    const matchedKws = [];
    for (const rawKw of keywords) {
      const kw = String(rawKw || "").trim().toLowerCase();
      if (kw && lower.includes(kw)) {
        score += 10 + Math.min(kw.length, 20);
        matchedKws.push(rawKw);
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = { rule, matchedKeywords: matchedKws };
    }
  }
  return best;
}

export function fallbackDetectPriceInquiry(text, config = null) {
  if (!text || typeof text !== "string") {
    return {
      isPriceInquiry: false,
      confidence: 0,
      reason: "Empty or non-text message",
      provider: "keyword-fallback",
      generalReply: null,
    };
  }

  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();

  const customKeywords = Array.isArray(config?.messaging?.customPriceKeywords)
    ? config.messaging.customPriceKeywords
    : [];
  for (const kw of customKeywords) {
    const k = String(kw || "").trim().toLowerCase();
    if (k && lower.includes(k)) {
      return {
        isPriceInquiry: true,
        confidence: 0.9,
        reason: `Matched custom price keyword: "${kw}"`,
        provider: "keyword-fallback",
        generalReply: null,
      };
    }
  }

  for (const pattern of PRICE_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) {
      return {
        isPriceInquiry: true,
        confidence: 0.85,
        reason: `Matched inquiry keyword: "${match[0]}"`,
        provider: "keyword-fallback",
        generalReply: null,
      };
    }
  }

  return {
    isPriceInquiry: false,
    confidence: 0.7,
    reason: "No price or delivery inquiry keywords matched",
    provider: "keyword-fallback",
    generalReply: null,
  };
}

function buildClassifierPrompt(text, config) {
  const agentName = config?.brand?.agentName || "AY-MA";
  const storeName = config?.brand?.storeName || "the store";
  const replyGeneral = config?.messaging?.replyToGeneralMessages === true;
  const generalInstruction = replyGeneral
    ? `Also provide a short, polite "generalReply" in the same language as the customer if isPriceInquiry is false (otherwise null).`
    : `Set "generalReply" to null.`;

  const systemLine =
    config?.messaging?.aiSystemPrompt?.trim() ||
    `You are ${agentName}, an assistant classifying incoming customer messages for ${storeName}.`;

  return [
    systemLine,
    "",
    "Analyze the customer message below and return ONLY valid JSON with this exact shape:",
    '{ "isPriceInquiry": boolean, "confidence": number (0 to 1), "reason": string, "generalReply": string | null }',
    "",
    "Rules:",
    '- Set "isPriceInquiry" to true whenever the customer asks about the product price, cost, how much an item is, rates, discounts, OR when delivery arrives in ANY language or dialect.',
    '- Set "isPriceInquiry" to false if the customer is only naming a city/wilaya or asking about the delivery fee, or for greetings alone ("hi", "hello", "salam").',
    `- ${generalInstruction}`,
    "",
    `Customer message: ${JSON.stringify(text)}`,
  ].join("\n");
}

function parseAiJson(rawText) {
  if (!rawText || typeof rawText !== "string") return null;
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (typeof parsed.isPriceInquiry === "boolean") {
      return {
        isPriceInquiry: parsed.isPriceInquiry,
        confidence:
          typeof parsed.confidence === "number" ? parsed.confidence : 0.9,
        reason:
          typeof parsed.reason === "string" ? parsed.reason : "Classified by AI",
        generalReply:
          typeof parsed.generalReply === "string" ? parsed.generalReply : null,
      };
    }
  } catch {
    return null;
  }
  return null;
}

const GEMINI_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
];

function shouldUseGemini(envSettings) {
  const pref = envSettings?.aiProvider || "auto";
  if (pref === "keyword" || pref === "openai") return false;
  return Boolean(envSettings?.geminiApiKey);
}

function shouldUseOpenAI(envSettings) {
  const pref = envSettings?.aiProvider || "auto";
  if (pref === "keyword" || pref === "gemini") return false;
  return Boolean(envSettings?.openaiApiKey);
}

function isRetryableGeminiModelError(status, errText = "") {
  if (
    status === 404 ||
    status === 410 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  ) {
    return true;
  }
  if (
    (status === 400 || status === 403) &&
    /(no longer available|not found|not supported|deprecated|retired|shut down)/i.test(
      errText
    )
  ) {
    return true;
  }
  return false;
}

const GEMINI_NO_THINKING_MODELS = new Set();

async function callGeminiJson(prompt, envSettings, fetchFn) {
  const candidates = [
    envSettings.geminiModel || "gemini-3.5-flash-lite",
    ...GEMINI_FALLBACK_MODELS,
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let lastError;
  for (const model of candidates) {
    for (let tryThinking = 0; tryThinking < 2; tryThinking += 1) {
      const useNoThinking =
        tryThinking === 0 &&
        !GEMINI_NO_THINKING_MODELS.has(model) &&
        !/lite|pro|tts/i.test(model);
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(envSettings.geminiApiKey)}`;
        const generationConfig = {
          temperature: 0.1,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
          ...(useNoThinking ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        };
        const fetchOpts = {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig,
          }),
        };
        if (fetchFn === globalThis.fetch && typeof AbortSignal?.timeout === "function") {
          fetchOpts.signal = AbortSignal.timeout(25000);
        }
        const response = await fetchFn(endpoint, fetchOpts);
        if (!response.ok) {
          const errText = await response.text().catch(() => "");
          if (useNoThinking && response.status === 400) {
            GEMINI_NO_THINKING_MODELS.add(model);
            continue;
          }
          const err = new Error(`Gemini HTTP ${response.status}: ${errText}`);
          err.status = response.status;
          err.retryableModel = isRetryableGeminiModelError(response.status, errText);
          throw err;
        }
        const data = await response.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        return { raw, provider: `gemini:${model}` };
      } catch (err) {
        lastError = err;
        if (err?.name === "TimeoutError" || err?.name === "AbortError") {
          err.retryableModel = true;
        }
        if (!err.retryableModel) throw err;
        break;
      }
    }
  }
  throw lastError || new Error("Gemini request failed");
}

async function callOpenAIJson(systemPrompt, userPrompt, envSettings, fetchFn) {
  const model = envSettings.openaiModel || "gpt-4o-mini";
  const response = await fetchFn("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${envSettings.openaiApiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`OpenAI HTTP ${response.status}: ${errText}`);
  }
  const data = await response.json();
  const raw = data?.choices?.[0]?.message?.content || "";
  return { raw, provider: `openai:${model}` };
}

export async function analyzeMessage(
  text,
  config,
  envSettings,
  { fetchFn = globalThis.fetch } = {}
) {
  if (!text || typeof text !== "string" || !text.trim()) {
    return fallbackDetectPriceInquiry(text, config);
  }

  const prompt = buildClassifierPrompt(text, config);

  if (shouldUseGemini(envSettings)) {
    try {
      const { raw, provider } = await callGeminiJson(prompt, envSettings, fetchFn);
      const parsed = parseAiJson(raw);
      if (!parsed) throw new Error("Gemini returned unparseable JSON");
      return { ...parsed, provider };
    } catch (err) {
      if (shouldUseOpenAI(envSettings) && envSettings.aiProvider === "auto") {
        // Fall through to OpenAI below
      } else {
        const fallback = fallbackDetectPriceInquiry(text, config);
        return {
          ...fallback,
          reason: `${fallback.reason} (Gemini fallback: ${err.message})`,
        };
      }
    }
  }

  if (shouldUseOpenAI(envSettings)) {
    try {
      const { raw, provider } = await callOpenAIJson(
        "You output strict JSON only for classifying customer price inquiries.",
        prompt,
        envSettings,
        fetchFn
      );
      const parsed = parseAiJson(raw);
      if (!parsed) throw new Error("OpenAI returned unparseable JSON");
      return { ...parsed, provider };
    } catch (err) {
      const fallback = fallbackDetectPriceInquiry(text, config);
      return {
        ...fallback,
        reason: `${fallback.reason} (OpenAI fallback: ${err.message})`,
      };
    }
  }

  return fallbackDetectPriceInquiry(text, config);
}

const PURE_NOISE_PATTERNS = [
  /^(شكرا|شكراً|يعطيك الصحة|يعطيك الصحه|بارك الله فيك|صحيت|صحه|تمام|اوكي|أوكي|حسنا|نعم|ايه|إيه|لا|مرسي|سلام|السلام عليكم|سلام عليكم|مرحبا|صباح الخير|مساء الخير|اهلا|أهلا|bonjour|bonsoir|hello|hi|hey|merci|thanks|thank you|ok|okay|oui|non|d'accord|bnj|slm|salam|ahla)[\s!?.❤️👍🙏]*$/i,
  /(?:^|\s)(قتلك|قلتلك|راني قلتلك)(?=\s|$|[؟?!,.])/i,
];

export function isNonActionableFollowUp(text) {
  if (!text || typeof text !== "string") return true;
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/^[\p{Emoji}\p{P}\s]+$/u.test(trimmed)) return true;
  return PURE_NOISE_PATTERNS.some((p) => p.test(trimmed));
}

function matchesIgnoreKeywords(text, config) {
  const list = Array.isArray(config?.messaging?.ignoreKeywords)
    ? config.messaging.ignoreKeywords
    : [];
  if (!list.length || !text) return false;
  const lower = text.toLowerCase();
  return list.some((kw) => kw && lower.includes(String(kw).toLowerCase()));
}

function isTotalPriceOrMathCheck(text) {
  if (!text || typeof text !== "string") return false;
  const trimmed = text.trim();
  return (
    /(شحال كلش|كم الكل|مع التوصيل|مع الليفريزون|بالشحن|المجموع|الاجمالي|الإجمالي|total)/i.test(
      trimmed
    ) ||
    (/(?:^|\s)(تسما|يعني)(?=\s|$|[؟?!,.])/i.test(trimmed) &&
      /(\d{3,6}|شحال|كلش|توصيل|السعر)/i.test(trimmed)) ||
    /^\s*\d{3,6}\s*[؟?]\s*$/.test(trimmed)
  );
}

function buildTotalReply({ text, knownWilaya, config, product }) {
  if (!knownWilaya) return null;
  const hasRealProduct =
    (Array.isArray(config?.products) && config.products.some((p) => p.active !== false)) ||
    Number(config?.pricing?.defaultPrice) > 0;
  if (!hasRealProduct) return null;
  const activeProd = product || getDefaultProduct(config);
  const productPrice = Number(activeProd?.price ?? config?.pricing?.defaultPrice ?? 0);
  const productName = activeProd?.name || "المنتج";
  const currency =
    config?.pricing?.currencyArabic || config?.pricing?.currencyLabel || "DA";
  const showAlf = config?.pricing?.enableAlfDisplay !== false;

  const homeTotal = productPrice + knownWilaya.homePrice;
  const homeAlfStr = showAlf ? ` (${Math.round(homeTotal / 10)} ألف)` : "";
  const deskTotal =
    knownWilaya.deskPrice !== null ? productPrice + knownWilaya.deskPrice : null;

  if (/(مكتب|المكتب|desk|stop)/i.test(text) && deskTotal !== null) {
    const deskAlfStr = showAlf ? ` (${Math.round(deskTotal / 10)} ألف)` : "";
    return `السعر الإجمالي مع التوصيل للمكتب لولاية ${knownWilaya.nameAr} هو ${deskTotal} ${currency}${deskAlfStr}: ${productPrice} ${currency} (${productName}) + ${knownWilaya.deskPrice} ${currency} للتوصيل.`;
  }

  if (/(منزل|المنزل|البيت|دار|domicile|home)/i.test(text) || deskTotal === null) {
    return `السعر الإجمالي مع التوصيل للمنزل لولاية ${knownWilaya.nameAr} هو ${homeTotal} ${currency}${homeAlfStr}: ${productPrice} ${currency} (${productName}) + ${knownWilaya.homePrice} ${currency} للتوصيل.`;
  }

  const deskAlfStr = showAlf ? ` (${Math.round(deskTotal / 10)} ألف)` : "";
  return `السعر الإجمالي لولاية ${knownWilaya.nameAr} (${productName}):\n🏠 مع التوصيل للمنزل: ${homeTotal} ${currency}${homeAlfStr}\n🏢 مع التوصيل للمكتب: ${deskTotal} ${currency}${deskAlfStr}`;
}

function buildCustomRuleTurn({
  rule,
  matchedProduct,
  config,
  provider,
  reason,
  adaptedReply = null,
  adaptedVoiceScript = null,
  contextSummary = null,
}) {
  const baseReply = interpolateTemplate(rule.replyText || "", config, matchedProduct).trim();
  const baseVoice = interpolateTemplate(
    rule.voiceScript || rule.replyText || "",
    config,
    matchedProduct
  ).trim();
  const canAdapt =
    rule.aiAnalyzeContext !== false && config?.messaging?.analyzeBeforeReply !== false;

  const finalReply =
    canAdapt && typeof adaptedReply === "string" && adaptedReply.trim()
      ? adaptedReply.trim()
      : baseReply;

  const finalVoiceScript =
    canAdapt && typeof adaptedVoiceScript === "string" && adaptedVoiceScript.trim()
      ? adaptedVoiceScript.trim()
      : canAdapt &&
        !String(rule.voiceScript || "").trim() &&
        typeof adaptedReply === "string" &&
        adaptedReply.trim()
      ? adaptedReply.trim()
      : baseVoice || finalReply;

  return {
    intent: "custom_rule",
    matchedRuleId: rule.id,
    matchedRuleName: rule.name,
    wilayaCode: null,
    matchedProductId: matchedProduct?.id || null,
    reason: reason || `Matched rule: ${rule.name}`,
    provider,
    smartReply: finalReply,
    adaptedReply: finalReply,
    adaptedVoiceScript: finalVoiceScript,
    generalReply: null,
    contextSummary: contextSummary || null,
  };
}

function inferWilayaFromHistory(history = [], config = null) {
  if (!Array.isArray(history) || !history.length) return null;
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const h = history[i];
    const role = String(h?.role || "").toLowerCase();
    if (role && role !== "customer" && role !== "user") continue;
    const msg = String(h?.text || h?.content || "").trim();
    if (!msg) continue;
    const w = findWilayaInText(msg, { allowBareCode: false, config });
    if (w) return w;
  }
  return null;
}

const PRODUCT_INFO_PATTERNS = [
  /\b(info|infos|information|informations|details|detail|d[eé]tails|description|features|explain|about)\b/i,
  /(c\s*['’]?\s*est\s+quoi|qu\s*['’]?\s*est\s*-?\s*ce\s+que|comment\s+[çc]a\s+marche|parle\s*-?\s*moi)/i,
  /(what\s+is|tell\s+me\s+more|how\s+does\s+it\s+work|more\s+info)/i,
  /(معلومات|معلومة|تفاصيل|التفاصيل|مميزات|خصائص|مواصفات|وصف|الشرح|شرح|اشرحلي|فهمني|كيفاش\s+يخدم|كيف\s+يعمل|واش\s+يدير|واش\s+هو|وش\s+هو|ما\s+هو|فاش\s+يصلح|علاش\s+يصلح|عليه\s+معلومات)/i,
];

function isProductInfoInquiry(text) {
  const s = String(text || "").trim();
  if (!s) return false;
  return PRODUCT_INFO_PATTERNS.some((re) => re.test(s));
}

function buildProductInfoReply(config = {}, matchedProduct = null) {
  const activeProducts = (config?.products || []).filter((p) => p.active !== false);
  const prod = matchedProduct || activeProducts.find((p) => p.isDefault) || activeProducts[0] || null;
  const knowledge = String(config?.messaging?.storeKnowledge || "").trim();
  const currency = config?.pricing?.currencyLabel || "DA";

  if (knowledge) {
    const rendered = interpolateTemplate(knowledge, config, prod);
    if (rendered) return rendered;
  }

  const tagline = String(config?.brand?.storeTagline || "").trim();
  if (!tagline && activeProducts.length === 0) {
    return "";
  }

  const lines = [];
  const storeName = config?.brand?.storeName || config?.brand?.agentName || "AY-MA";
  lines.push(`✨ ${storeName}`);
  if (tagline) lines.push(tagline);
  if (activeProducts.length > 0) {
    lines.push("");
    for (const p of activeProducts) {
      lines.push(`• ${p.name}: ${p.price} ${currency}${p.variants ? ` (${p.variants})` : ""}`);
      if (p.description) lines.push(`  ${p.description}`);
    }
  }
  return lines.join("\n").trim();
}

function fallbackConversationTurn({
  text,
  alreadySentVoice,
  awaitingWilaya,
  knownWilaya,
  config,
  matchedProduct,
}) {
  if (awaitingWilaya && config?.delivery?.enabled !== false) {
    const w = findWilayaInText(text, { allowBareCode: true, config });
    if (w) {
      return {
        intent: "send_delivery_tariff",
        wilayaCode: w.code,
        matchedProductId: matchedProduct?.id || null,
        reason: `Matched zone reply: ${w.nameAr}`,
        provider: "rule-engine",
        smartReply: null,
        generalReply: null,
      };
    }
  }

  const kwRule = matchCustomRuleByKeywords(text, config);
  if (kwRule) {
    return buildCustomRuleTurn({
      rule: kwRule.rule,
      matchedProduct,
      config,
      provider: "custom-rule-engine",
      reason: `Matched rule "${kwRule.rule.name}" via keywords: ${kwRule.matchedKeywords.join(", ")}`,
    });
  }

  if (isOrderTrackingInquiry(text)) {
    const trackingNumber = extractTrackingNumber(text);
    return {
      intent: "track_order",
      trackingNumber,
      wilayaCode: null,
      matchedProductId: matchedProduct?.id || null,
      reason: trackingNumber
        ? `Customer requested live tracking for ${trackingNumber}`
        : "Customer asked for order tracking status",
      provider: "rule-engine",
      smartReply: null,
      generalReply: null,
    };
  }

  if (isNonActionableFollowUp(text)) {
    const replyGeneral = config?.messaging?.replyToGeneralMessages === true;
    if (replyGeneral) {
      return {
        intent: "general_reply",
        wilayaCode: null,
        matchedProductId: matchedProduct?.id || null,
        reason: "General greeting/message reply enabled",
        provider: "rule-engine",
        smartReply: null,
        generalReply: interpolateTemplate(
          config?.messaging?.generalReplyText || "",
          config,
          matchedProduct
        ),
      };
    }
    return {
      intent: "ignore",
      wilayaCode: null,
      matchedProductId: matchedProduct?.id || null,
      reason: "Greeting, thank-you, or reminder — stay silent",
      provider: "rule-engine",
      smartReply: null,
      generalReply: null,
    };
  }

  if (isTotalPriceOrMathCheck(text)) {
    if (knownWilaya && config?.messaging?.smartFaqReplies === true) {
      const smartReply = buildTotalReply({
        text,
        knownWilaya,
        config,
        product: matchedProduct,
      });
      if (smartReply) {
        return {
          intent: "answer_smart",
          wilayaCode: knownWilaya.code,
          matchedProductId: matchedProduct?.id || null,
          reason: `Calculated total for ${knownWilaya.nameAr}`,
          provider: "rule-engine",
          smartReply,
          generalReply: null,
        };
      }
    }
    return {
      intent: "ignore",
      wilayaCode: null,
      matchedProductId: matchedProduct?.id || null,
      reason: "Not a standalone price or delivery-tariff inquiry — stay silent",
      provider: "rule-engine",
      smartReply: null,
      generalReply: null,
    };
  }

  if (isDeliveryPriceInquiry(text, config)) {
    const directWilaya = findWilayaInText(text, { allowBareCode: false, config });
    const w = directWilaya || knownWilaya;
    if (w) {
      return {
        intent: "send_delivery_tariff",
        wilayaCode: w.code,
        detectedWilayaCode: w.code,
        matchedProductId: matchedProduct?.id || null,
        reason: directWilaya
          ? `Delivery inquiry for ${w.nameAr}`
          : `Delivery inquiry using remembered zone (${w.nameAr})`,
        provider: "rule-engine",
        smartReply: null,
        generalReply: null,
      };
    }
    return {
      intent: "ask_wilaya",
      wilayaCode: null,
      detectedWilayaCode: knownWilaya?.code || null,
      matchedProductId: matchedProduct?.id || null,
      reason: "Delivery price asked without zone/wilaya",
      provider: "rule-engine",
      smartReply: null,
      generalReply: null,
    };
  }

  if (isProductInfoInquiry(text) && config?.messaging?.smartFaqReplies !== false) {
    const infoReply = buildProductInfoReply(config, matchedProduct);
    if (infoReply) {
      return {
        intent: "answer_smart",
        wilayaCode: null,
        matchedProductId: matchedProduct?.id || null,
        reason: "Customer asked for full AY-MA / product information",
        provider: "rule-engine",
        smartReply: infoReply,
        generalReply: null,
      };
    }
  }

  const priceDetect = fallbackDetectPriceInquiry(text, config);
  if (!alreadySentVoice && priceDetect.isPriceInquiry) {
    return {
      intent: "send_voice_and_price",
      wilayaCode: null,
      matchedProductId: matchedProduct?.id || null,
      reason: priceDetect.reason,
      provider: "rule-engine",
      smartReply: null,
      generalReply: null,
    };
  }
  if (
    alreadySentVoice &&
    priceDetect.isPriceInquiry &&
    config?.messaging?.fullAiManager?.enabled === true &&
    matchedProduct
  ) {
    const currency = config?.pricing?.currencyArabic || config?.pricing?.currencyLabel || "دج";
    const price = Number(matchedProduct.price || config?.pricing?.defaultPrice || 0);
    return {
      intent: "answer_smart",
      wilayaCode: null,
      matchedProductId: matchedProduct.id || null,
      reason: "Customer re-asked for price while Full AI is enabled",
      provider: "rule-engine",
      smartReply: `سعر ${matchedProduct.name}: ${price} ${currency}${matchedProduct.variants ? ` (الألوان: ${matchedProduct.variants})` : ""}`,
      generalReply: null,
    };
  }

  if (config?.messaging?.replyToGeneralMessages === true) {
    return {
      intent: "general_reply",
      wilayaCode: null,
      matchedProductId: matchedProduct?.id || null,
      reason: "General reply fallback",
      provider: "rule-engine",
      smartReply: null,
      generalReply: interpolateTemplate(
        config?.messaging?.generalReplyText || "",
        config,
        matchedProduct
      ),
    };
  }

  return {
    intent: "ignore",
    wilayaCode: null,
    matchedProductId: matchedProduct?.id || null,
    reason: "Not a price or delivery inquiry — stay silent",
    provider: "rule-engine",
    smartReply: null,
    generalReply: null,
  };
}

export async function analyzeConversationTurn({
  text,
  history = [],
  isFirstMessage = false,
  alreadyGreeted = null,
  alreadySentVoice = false,
  awaitingWilaya = false,
  knownWilaya = null,
  preAnalyzedTurn = null,
  config = {},
  envSettings = {},
  fetchFn = globalThis.fetch,
}) {
  const matchedProduct = matchProductFromConversation(text, history, config);
  const hasAssistantHistory =
    Array.isArray(history) &&
    history.some(
      (h) => !["customer", "user"].includes(String(h?.role || "").toLowerCase())
    );
  const effectiveAlreadyGreeted =
    typeof alreadyGreeted === "boolean" ? alreadyGreeted : hasAssistantHistory;
  const directWilaya = findWilayaInText(text, {
    allowBareCode: awaitingWilaya,
    config,
  });
  const effectiveKnownWilaya =
    directWilaya || knownWilaya || inferWilayaFromHistory(history, config);
  const fullAiManager = config?.messaging?.fullAiManager?.enabled === true;
  const activeRules = Array.isArray(config?.messaging?.customRules)
    ? config.messaging.customRules.filter((r) => r && r.enabled !== false)
    : [];
  const keywordRuleMatch = matchCustomRuleByKeywords(text, config);

  if (!text || typeof text !== "string" || !text.trim()) {
    return {
      intent: "ignore",
      wilayaCode: null,
      matchedProductId: matchedProduct?.id || null,
      reason: "Empty message",
      provider: "rule-engine",
      smartReply: null,
      generalReply: null,
    };
  }

  if (matchesIgnoreKeywords(text, config)) {
    return {
      intent: "ignore",
      wilayaCode: null,
      matchedProductId: matchedProduct?.id || null,
      reason: "Matched configured ignore keyword",
      provider: "rule-engine",
      smartReply: null,
      generalReply: null,
    };
  }

  if (!awaitingWilaya && !keywordRuleMatch && isOrderTrackingInquiry(text)) {
    const trackingNumber = extractTrackingNumber(text);
    return {
      intent: "track_order",
      trackingNumber,
      wilayaCode: null,
      detectedWilayaCode: effectiveKnownWilaya?.code || null,
      matchedProductId: matchedProduct?.id || null,
      reason: trackingNumber
        ? `Customer requested live tracking for ${trackingNumber}`
        : "Customer asked for order tracking status",
      provider: "rule-engine",
      smartReply: null,
      generalReply: null,
    };
  }

  const useGemini = shouldUseGemini(envSettings);
  const useOpenAI = shouldUseOpenAI(envSettings);

  if (
    !awaitingWilaya &&
    !keywordRuleMatch &&
    isNonActionableFollowUp(text) &&
    !activeRules.some((r) => r.condition) &&
    !(fullAiManager && (useGemini || useOpenAI))
  ) {
    if (config?.messaging?.replyToGeneralMessages === true || fullAiManager) {
      return {
        intent: "general_reply",
        wilayaCode: null,
        matchedProductId: matchedProduct?.id || null,
        reason: "General reply enabled for greetings/follow-ups",
        provider: "rule-engine",
        smartReply: null,
        generalReply: interpolateTemplate(
          config?.messaging?.generalReplyText || "",
          config,
          matchedProduct
        ),
      };
    }
    return {
      intent: "ignore",
      wilayaCode: null,
      matchedProductId: matchedProduct?.id || null,
      reason: "Greeting, thank-you, confirmation, or reminder — stay silent",
      provider: "rule-engine",
      smartReply: null,
      generalReply: null,
    };
  }

  if (awaitingWilaya && config?.delivery?.enabled !== false) {
    const directWilaya = findWilayaInText(text, { allowBareCode: true, config });
    if (directWilaya) {
      return {
        intent: "send_delivery_tariff",
        wilayaCode: directWilaya.code,
        matchedProductId: matchedProduct?.id || null,
        reason: `Customer provided zone: ${directWilaya.nameAr}`,
        provider: "rule-engine",
        smartReply: null,
        generalReply: null,
      };
    }
  }

  if (
    keywordRuleMatch &&
    (keywordRuleMatch.rule.aiAnalyzeContext === false ||
      config?.messaging?.analyzeBeforeReply === false)
  ) {
    return buildCustomRuleTurn({
      rule: keywordRuleMatch.rule,
      matchedProduct,
      config,
      provider: "custom-rule-engine",
      reason: `Matched rule "${keywordRuleMatch.rule.name}" via keywords: ${keywordRuleMatch.matchedKeywords.join(", ")}`,
    });
  }

  if (!keywordRuleMatch && isTotalPriceOrMathCheck(text)) {
    if (effectiveKnownWilaya && (config?.messaging?.smartFaqReplies === true || fullAiManager)) {
      const totalReply = buildTotalReply({
        text,
        knownWilaya: effectiveKnownWilaya,
        config,
        product: matchedProduct,
      });
      if (totalReply) {
        return {
          intent: "answer_smart",
          wilayaCode: effectiveKnownWilaya.code,
          detectedWilayaCode: effectiveKnownWilaya.code,
          matchedProductId: matchedProduct?.id || null,
          reason: `Calculated exact total for ${effectiveKnownWilaya.nameAr}`,
          provider: "rule-engine",
          smartReply: totalReply,
          generalReply: null,
        };
      }
    }
    if (config?.messaging?.smartFaqReplies !== true && !fullAiManager) {
      return {
        intent: "ignore",
        wilayaCode: null,
        detectedWilayaCode: effectiveKnownWilaya?.code || null,
        matchedProductId: matchedProduct?.id || null,
        reason: "Not a standalone price or delivery-tariff inquiry — stay silent",
        provider: "rule-engine",
        smartReply: null,
        generalReply: null,
      };
    }
  }

  if (
    !fullAiManager &&
    !keywordRuleMatch &&
    !activeRules.some((r) => r.condition) &&
    !isTotalPriceOrMathCheck(text) &&
    isDeliveryPriceInquiry(text, config)
  ) {
    if (effectiveKnownWilaya) {
      return {
        intent: "send_delivery_tariff",
        wilayaCode: effectiveKnownWilaya.code,
        detectedWilayaCode: effectiveKnownWilaya.code,
        matchedProductId: matchedProduct?.id || null,
        reason: directWilaya
          ? `Delivery inquiry for ${effectiveKnownWilaya.nameAr}`
          : `Delivery inquiry using remembered zone (${effectiveKnownWilaya.nameAr})`,
        provider: "rule-engine",
        smartReply: null,
        generalReply: null,
      };
    }
    return {
      intent: "ask_wilaya",
      wilayaCode: null,
      detectedWilayaCode: null,
      matchedProductId: matchedProduct?.id || null,
      reason: "Delivery price asked without zone/wilaya",
      provider: "rule-engine",
      smartReply: null,
      generalReply: null,
    };
  }

  if (
    preAnalyzedTurn &&
    typeof preAnalyzedTurn === "object" &&
    preAnalyzedTurn.intent &&
    !activeRules.some((r) => r.condition)
  ) {
    const deliveryEnabled = config?.delivery?.enabled !== false;
    const smartFaqAllowed = config?.messaging?.smartFaqReplies === true || fullAiManager;
    const generalAllowed = config?.messaging?.replyToGeneralMessages === true || fullAiManager;
    const cleanPreOut = (val) => {
      if (typeof val !== "string" || !val.trim()) return null;
      let out = fixDarijaNumberPhrases(val.trim());
      if (effectiveAlreadyGreeted) {
        out = stripLeadingGreeting(out, { keepIfOnlyGreeting: true });
      }
      return out || null;
    };
    let intent = preAnalyzedTurn.intent;
    let wilayaCode = preAnalyzedTurn.wilayaCode ?? null;
    const resolvedWilaya =
      getWilayaByCode(wilayaCode, config) || directWilaya || effectiveKnownWilaya;

    if (alreadySentVoice && intent === "send_voice_and_price") intent = "ignore";
    if (!deliveryEnabled && (intent === "ask_wilaya" || intent === "send_delivery_tariff")) {
      intent = "ignore";
    }
    if (deliveryEnabled && intent === "ask_wilaya" && resolvedWilaya) {
      intent = "send_delivery_tariff";
      wilayaCode = resolvedWilaya.code;
    }
    if (effectiveKnownWilaya && intent === "ask_wilaya") intent = "ignore";
    if (
      intent === "send_delivery_tariff" &&
      (!Number.isInteger(wilayaCode) || wilayaCode < 1)
    ) {
      intent = "ignore";
    }
    const smartReply = cleanPreOut(preAnalyzedTurn.smartReply);
    const generalReply = cleanPreOut(preAnalyzedTurn.generalReply);
    const adaptedVoiceScript = cleanPreOut(preAnalyzedTurn.adaptedVoiceScript);
    if (intent !== "answer_smart" || (smartFaqAllowed && smartReply)) {
      if (intent === "general_reply" && !generalAllowed) intent = "ignore";
      const aiProduct = preAnalyzedTurn.matchedProductId
        ? (config?.products || []).find(
            (p) => p.active !== false && p.id === preAnalyzedTurn.matchedProductId
          )
        : null;
      return {
        intent,
        wilayaCode,
        detectedWilayaCode: resolvedWilaya?.code || null,
        matchedProductId: aiProduct?.id || matchedProduct?.id || null,
        smartReply,
        adaptedVoiceScript,
        generalReply:
          intent === "general_reply"
            ? generalReply ||
              interpolateTemplate(
                config?.messaging?.generalReplyText || "",
                config,
                aiProduct || matchedProduct
              )
            : null,
        reason: preAnalyzedTurn.reason || "Single-pass voice analysis",
        provider: "voice-single-pass",
      };
    }
  }

  if (useGemini || useOpenAI) {
    const agentName = config?.brand?.agentName || "AY-MA";
    const storeName = config?.brand?.storeName || "My Store";
    const currency =
      config?.pricing?.currencyArabic || config?.pricing?.currencyLabel || "DA";
    const productPrice = Number(
      matchedProduct?.price ?? config?.pricing?.defaultPrice ?? 0
    );
    const historyLines = history
      .slice(-16)
      .map((h) => `- ${h.role}: ${h.text}`)
      .join("\n");

    const deliveryEnabled = config?.delivery?.enabled !== false;
    const wilayaSummary = effectiveKnownWilaya
      ? `${effectiveKnownWilaya.nameAr} (${effectiveKnownWilaya.code}) | Home delivery: ${effectiveKnownWilaya.homePrice} ${currency} (Total with ${matchedProduct?.name || "product"}: ${productPrice + effectiveKnownWilaya.homePrice} ${currency}) | Stop Desk: ${effectiveKnownWilaya.deskPrice !== null ? `${effectiveKnownWilaya.deskPrice} ${currency} (Total: ${productPrice + effectiveKnownWilaya.deskPrice} ${currency})` : "غير متوفر"}`
      : "none";

    const smartFaqAllowed = config?.messaging?.smartFaqReplies === true || fullAiManager;
    const generalAllowed = config?.messaging?.replyToGeneralMessages === true || fullAiManager;
    const analyzeBeforeReply = config?.messaging?.analyzeBeforeReply !== false || fullAiManager;
    const systemHeader =
      config?.messaging?.aiSystemPrompt?.trim() ||
      `You are ${agentName}, an assistant for ${storeName} on Facebook Messenger and Instagram DM.`;

    const activeProducts = Array.isArray(config?.products)
      ? config.products.filter((p) => p.active !== false)
      : [];
    const productsListSummary = activeProducts
      .map(
        (p) =>
          `  * id="${p.id}" | name="${p.name}" | price=${p.price} ${currency}${
            p.variants ? ` | variants="${p.variants}"` : ""
          }${p.description ? ` | description="${p.description}"` : ""}`
      )
      .join("\n");

    const customRulesSummary = activeRules.length
      ? activeRules
          .map((r) => {
            const kwStr = Array.isArray(r.keywords) && r.keywords.length ? r.keywords.join(", ") : "(none)";
            return [
              `  * ruleId="${r.id}" | name="${r.name}" | mode=${r.responseMode} | aiAdapt=${r.aiAnalyzeContext !== false}`,
              `    when: ${r.condition || "(match keywords)"} | keywords: ${kwStr}`,
              r.replyText ? `    baseTextTemplate: ${JSON.stringify(interpolateTemplate(r.replyText, config, matchedProduct))}` : null,
              r.voiceScript ? `    baseVoiceTemplate: ${JSON.stringify(interpolateTemplate(r.voiceScript, config, matchedProduct))}` : null,
            ]
              .filter(Boolean)
              .join("\n");
          })
          .join("\n")
      : "";

    const prompt = [
      systemHeader,
      analyzeBeforeReply
        ? "STEP 1: Carefully analyze the ENTIRE recent conversation history to understand which product the customer means, what they already know, their language/dialect (Algerian Darija, Arabic, French, or English), and their exact intent.\nSTEP 2: Decide the exact action and prepare the tailored reply. Return ONLY valid JSON with this shape:"
        : "Classify the customer message and decide the exact action. Return ONLY valid JSON with this shape:",
      '{"intent": "custom_rule" | "send_voice_and_price" | "ask_wilaya" | "send_delivery_tariff" | "answer_smart" | "general_reply" | "ignore", "matchedRuleId": string | null, "matchedProductId": string | null, "wilayaCode": number | null, "adaptedReply": string | null, "adaptedVoiceScript": string | null, "smartReply": string | null, "generalReply": string | null, "contextSummary": string | null, "reason": string}',
      "",
      smartFaqAllowed || activeRules.length > 0
        ? `Store & Product Knowledge Base (STRICT FACTS ONLY):\n${buildKnowledgeSummary(config)}\n`
        : "",
      activeProducts.length > 0 ? `Active Products Catalog:\n${productsListSummary}\n` : "",
      customRulesSummary
        ? `Merchant Custom Reply Rules (highest priority when matching):\n${customRulesSummary}\n`
        : "",
      keywordRuleMatch
        ? `Keyword Match Hint: latest message matched keywords (${keywordRuleMatch.matchedKeywords.join(", ")}) for ruleId="${keywordRuleMatch.rule.id}" ("${keywordRuleMatch.rule.name}").`
        : "",
      fullAiManager
        ? `FULL AI CONVERSATION MANAGER ACTIVE (responseMode=${config?.messaging?.fullAiManager?.responseMode || "both"}):\n- You are managing the entire customer conversation.\n- Analyze the whole conversation before answering, use the exact Product Catalog & Store Knowledge facts above (never invent fake prices or products), and always provide a clear, helpful reply in the customer's language/dialect in "smartReply" (or "generalReply" for pure greetings) plus natural Algerian Darija spoken phrasing in "adaptedVoiceScript" and a short "contextSummary".\n- Only choose "ignore" if the customer merely sent an empty/closing emoji or final "ok/thanks" after everything is already answered.`
        : "",
      "Conversation State:",
      `- fullAiManager: ${fullAiManager}`,
      `- isFirstMessage: ${isFirstMessage}`,
      `- alreadyGreeted: ${effectiveAlreadyGreeted}`,
      `- alreadySentVoiceAndPrice: ${alreadySentVoice}`,
      `- deliveryEnabled: ${deliveryEnabled}`,
      `- awaitingWilaya: ${awaitingWilaya}`,
      `- knownWilaya: ${wilayaSummary}`,
      `- contextMatchedProduct: id="${matchedProduct?.id || ""}" name="${matchedProduct?.name || "default"}" (${productPrice} ${currency})`,
      `- smartFaqRepliesAllowed: ${smartFaqAllowed}`,
      `- generalRepliesAllowed: ${generalAllowed}`,
      `- analyzeBeforeReply: ${analyzeBeforeReply}`,
      historyLines ? `- Full recent conversation:\n${historyLines}` : "- Full recent conversation: (none)",
      `- Latest customer message: ${JSON.stringify(text)}`,
      "",
      "Strict Rules:",
      effectiveAlreadyGreeted
        ? '- GREETING RULE (CRITICAL): You ALREADY greeted this customer earlier in the chat (alreadyGreeted=true). NEVER start "smartReply", "adaptedReply", "adaptedVoiceScript", or "generalReply" with "سلام", "وعليكم السلام", "السلام عليكم", or "مرحبا بك". Answer their question directly.'
        : '- GREETING RULE: First reply in conversation — a short polite greeting ("سلام" or "وعليكم السلام") at the start is allowed.',
      '- ALGERIAN DARIJA NUMBERS & TTS SCRIPT: In "adaptedVoiceScript", write ready-to-speak Arabic Algerian Darija with ALL numbers spelled in words (NO digits, NO "DA"), ALWAYS say "ألفين" for 2000 (NEVER "زوج آلاف") and "ميتين" for 200 (NEVER "زوج مية").',
      activeRules.length > 0
        ? '0. "custom_rule": If the customer message matches a Custom Reply Rule (by its condition OR keywords), choose "custom_rule" and set "matchedRuleId". Use that rule\'s baseTextTemplate/baseVoiceTemplate facts to write "adaptedReply" (natural, tailored to what the customer specifically asked in the conversation, in the customer\'s language) and "adaptedVoiceScript" (natural Algerian Darija Arabic spoken phrasing with prices written clearly). Put a short summary of your conversation analysis in "contextSummary".'
        : "",
      '1. "send_voice_and_price": ONLY if no Custom Reply Rule overrides it AND alreadySentVoiceAndPrice is false AND the customer asks for product price, cost, rates, or delivery timing in any language/dialect. Set "matchedProductId" from conversation context. NEVER on greetings alone.',
      deliveryEnabled
        ? '2. "ask_wilaya": ONLY if customer asks for delivery/livraison fee WITHOUT naming a wilaya/zone AND knownWilaya is "none" AND no wilaya appeared earlier in conversationHistory.'
        : '2. "ask_wilaya" is DISABLED because delivery is disabled.',
      deliveryEnabled
        ? '3. "send_delivery_tariff": ALWAYS choose this (NEVER "answer_smart" and NEVER "ask_wilaya") whenever customer asks about delivery/tawsil/livraison to a specific wilaya/zone OR when customer asks for delivery cost and a wilaya is already known (knownWilaya != "none" or mentioned earlier in conversationHistory). Set wilayaCode.'
        : '3. "send_delivery_tariff" is DISABLED because delivery is disabled.',
      smartFaqAllowed
        ? '4. "answer_smart": Use whenever customer asks about product features/colors/variants/stock, total price, delivery/payment/ordering questions, follow-ups, or when Full AI Manager handles a customer question using the Product Catalog & Knowledge Base. Write a tailored "smartReply" and natural Darija "adaptedVoiceScript" plus "contextSummary".'
        : '4. "answer_smart" is DISABLED — NEVER use it.',
      generalAllowed
        ? '5. "general_reply": Use for polite non-price/non-delivery greetings or opening messages, with a concise generalReply in the customer language and "adaptedVoiceScript" in natural Algerian Darija.'
        : '5. "general_reply" is DISABLED — NEVER use it.',
      '6. "ignore": Use for everything else (greetings when general_reply & fullAiManager are off and no custom rule matches, closing thanks/ok, reminders, order details).',
    ]
      .filter(Boolean)
      .join("\n");

    const validateAndReturn = (raw, provider) => {
      const parsed = JSON.parse(raw.replace(/```json|```/gi, "").trim());
      let intent = parsed?.intent;
      const wilayaCode = parsed?.wilayaCode != null ? Number(parsed.wilayaCode) : null;
      const aiProduct =
        typeof parsed?.matchedProductId === "string" && parsed.matchedProductId.trim()
          ? activeProducts.find((p) => p.id === parsed.matchedProductId.trim())
          : null;
      const resolvedProduct = aiProduct || matchedProduct;
      const cleanAiOut = (val) => {
        if (typeof val !== "string" || !val.trim()) return null;
        let out = fixDarijaNumberPhrases(val.trim());
        if (effectiveAlreadyGreeted) {
          out = stripLeadingGreeting(out, { keepIfOnlyGreeting: true });
        }
        return out || null;
      };
      const smartReply = cleanAiOut(parsed?.smartReply);
      const generalReply = cleanAiOut(parsed?.generalReply);
      const adaptedReply = cleanAiOut(parsed?.adaptedReply);
      const adaptedVoiceScript = cleanAiOut(parsed?.adaptedVoiceScript);
      const contextSummary =
        typeof parsed?.contextSummary === "string" && parsed.contextSummary.trim()
          ? parsed.contextSummary.trim()
          : null;
      let reason =
        typeof parsed?.reason === "string" ? parsed.reason : `Classified by ${provider}`;

      const validIntents = [
        "custom_rule",
        "send_voice_and_price",
        "ask_wilaya",
        "send_delivery_tariff",
        "answer_smart",
        "general_reply",
        "ignore",
      ];
      if (!validIntents.includes(intent)) intent = "ignore";

      if (intent === "custom_rule") {
        const matchedRule = activeRules.find((r) => r.id === parsed?.matchedRuleId);
        if (matchedRule) {
          return buildCustomRuleTurn({
            rule: matchedRule,
            matchedProduct: resolvedProduct,
            config,
            provider,
            reason,
            adaptedReply: adaptedReply || smartReply,
            adaptedVoiceScript,
            contextSummary,
          });
        }
        intent = "ignore";
      }

      if (intent === "ignore" && keywordRuleMatch) {
        return buildCustomRuleTurn({
          rule: keywordRuleMatch.rule,
          matchedProduct: resolvedProduct,
          config,
          provider,
          reason: `Matched rule "${keywordRuleMatch.rule.name}" via keywords: ${keywordRuleMatch.matchedKeywords.join(", ")}`,
          adaptedReply: adaptedReply || smartReply,
          adaptedVoiceScript,
          contextSummary,
        });
      }

      if (
        intent === "ignore" &&
        !alreadySentVoice &&
        !isDeliveryPriceInquiry(text, config) &&
        !isTotalPriceOrMathCheck(text) &&
        /^(?:كم\s*)?(?:ال)?[اأ]?سعر[\s؟?!.]*$|^(?:ب?شحال|بكم|بقداش|قداه|قديش|prix|combien|how much)(?:\s+[\p{L}\d]+){0,3}[\s؟?!.]*$/iu.test(
          text.trim()
        )
      ) {
        intent = "send_voice_and_price";
        reason = `Matched explicit short price keyword ("${text.trim()}")`;
      }
      const resolvedWilaya =
        getWilayaByCode(wilayaCode, config) || directWilaya || effectiveKnownWilaya;

      if (alreadySentVoice && intent === "send_voice_and_price") intent = "ignore";
      if (!deliveryEnabled && (intent === "ask_wilaya" || intent === "send_delivery_tariff")) {
        intent = "ignore";
      }
      if (deliveryEnabled && intent === "ask_wilaya" && resolvedWilaya) {
        intent = "send_delivery_tariff";
        wilayaCode = resolvedWilaya.code;
      }
      if (
        deliveryEnabled &&
        intent === "answer_smart" &&
        !isTotalPriceOrMathCheck(text) &&
        isDeliveryPriceInquiry(text, config)
      ) {
        if (resolvedWilaya) {
          intent = "send_delivery_tariff";
          wilayaCode = resolvedWilaya.code;
        } else {
          intent = "ask_wilaya";
        }
      }
      if (effectiveKnownWilaya && intent === "ask_wilaya") intent = "ignore";
      if (
        intent === "send_delivery_tariff" &&
        (!Number.isInteger(wilayaCode) || wilayaCode < 1)
      ) {
        intent = "ignore";
      }
      if (intent === "answer_smart" && (!smartFaqAllowed || !smartReply)) {
        intent = "ignore";
      }
      if (intent === "general_reply" && !generalAllowed) {
        intent = "ignore";
      }

      return {
        intent,
        wilayaCode,
        detectedWilayaCode: resolvedWilaya?.code || null,
        matchedProductId: resolvedProduct?.id || null,
        smartReply,
        adaptedVoiceScript,
        contextSummary,
        generalReply:
          intent === "general_reply"
            ? generalReply ||
              interpolateTemplate(
                config?.messaging?.generalReplyText || "",
                config,
                resolvedProduct
              )
            : null,
        reason,
        provider,
      };
    };

    let lastErr;
    if (useGemini) {
      try {
        const { raw, provider } = await callGeminiJson(prompt, envSettings, fetchFn);
        return validateAndReturn(raw, provider);
      } catch (err) {
        lastErr = err;
      }
    }
    if (useOpenAI && (envSettings.aiProvider !== "gemini" || !useGemini)) {
      try {
        const { raw, provider } = await callOpenAIJson(
          "You output strict JSON only for analyzing conversations and routing customer sales messages.",
          prompt,
          envSettings,
          fetchFn
        );
        return validateAndReturn(raw, provider);
      } catch (err) {
        lastErr = err;
      }
    }

    const fb = fallbackConversationTurn({
      text,
      isFirstMessage,
      alreadySentVoice,
      awaitingWilaya,
      knownWilaya: effectiveKnownWilaya,
      config,
      matchedProduct,
    });
    return {
      ...fb,
      detectedWilayaCode:
        fb.detectedWilayaCode || effectiveKnownWilaya?.code || null,
      reason: `${fb.reason} (AI fallback: ${lastErr?.message || "error"})`,
    };
  }

  const fb = fallbackConversationTurn({
    text,
    isFirstMessage,
    alreadySentVoice,
    awaitingWilaya,
    knownWilaya: effectiveKnownWilaya,
    config,
    matchedProduct,
  });
  return {
    ...fb,
    detectedWilayaCode:
      fb.detectedWilayaCode || effectiveKnownWilaya?.code || null,
  };
}
