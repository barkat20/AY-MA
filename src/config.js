import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { queueMediaDelete, queueStateSave } from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, "..");
export const CONFIG_PATH = path.join(ROOT_DIR, "config", "ayma.json");
export const AUDIO_DIR = path.join(ROOT_DIR, "audio");
export const DATA_DIR = path.join(ROOT_DIR, "data");

export const ALLOWED_AUDIO_EXTENSIONS = new Set([
  ".mp3",
  ".ogg",
  ".m4a",
  ".aac",
  ".wav",
  ".opus",
]);

export const DEFAULT_CONFIG = {
  enabled: true,
  brand: {
    agentName: "AY-MA",
    storeName: "AY-MA",
    storeTagline: "Assistant Commercial IA & Voix Darija pour E-Commerce Algérien",
    contactEmail: "support@ay-ma.dz",
    primaryColor: "#0ea5e9",
    uiLanguage: "en",
    privacyPolicyText: "",
    dataDeletionText: "",
  },
  integrations: {
    publicBaseUrl: "",
    adminSecret: "",
    metaVerifyToken: "ayma_verify_token_change_me",
    metaAppSecret: "",
    metaPageId: "",
    metaPageAccessToken: "",
    metaIgAccountId: "",
    metaIgAccessToken: "",
    metaIgUseInstagramGraph: false,
    metaGraphApiVersion: "v21.0",
    aiProvider: "auto",
    geminiApiKey: "",
    geminiModel: "gemini-3.5-flash-lite",
    geminiTtsModel: "gemini-3.8-flash-tts",
    openaiApiKey: "",
    openaiModel: "gpt-4o-mini",
    azureSpeechKey: "",
    azureSpeechRegion: "francecentral",
    elevenLabsApiKey: "",
    elevenLabsModel: "eleven_multilingual_v2",
    courierApi: {
      enabled: false,
      provider: "dhd_ecotrack",
      courierName: "",
      baseUrl: "https://platform.dhd-dz.com",
      trackingUrlTemplate: "{baseUrl}/api/v1/get/orders?tracking={tracking}",
      apiId: "",
      apiToken: "",
      autoNotifyCustomer: true,
    },
  },
  pricing: {
    currencyLabel: "DA",
    currencyArabic: "دج",
    enableAlfDisplay: true,
    defaultPrice: 3900,
  },
  products: [
    {
      id: "prod_default",
      name: "AY-MA Standard (1 Mois)",
      price: 3900,
      variants: "1 Boutique · Messenger & Instagram + Voix Darija + 58 Wilayas",
      description:
        "المساعد التجاري الذكي AY-MA يرد أوتوماتيكياً 24/7 على تعليقات ورسائل فيسبوك وإنستغرام بالدارجة الجزائرية (نص + رسائل صوتية بصوت رجل أو امرأة)، يسمع ويفهم فوكالات الزبائن، يحسب أسعار التوصيل لـ 58 ولاية و1541 بلدية، ويتتبع الطلبيات مع DHD وYalidine وZR Express.",
      keywords: [
        "ay-ma",
        "ayma",
        "product",
        "item",
        "standard",
        "mensuel",
        "المنتج",
        "البرنامج",
        "التطبيق",
        "اشتراك",
        "produit",
        "abonnement",
        "licence",
      ],
      priceReplyText: "",
      voiceFile: "",
      voiceUrl: "",
      imageUrl: "",
      active: true,
      isDefault: true,
    },
    {
      id: "prod_ayma_pro",
      name: "AY-MA Pro (Pack 3 Mois)",
      price: 9900,
      variants: "3 Mois · Full AI Manager + Suivi DHD / Yalidine + Règles illimitées",
      description:
        "اشتراك 3 أشهر بسعر اقتصادي (3300 دج/شهر فقط) مع كامل مميزات الذكاء الاصطناعي، تحليل المحادثة الكامل، الرد الصوتي بالدارجة الجزائرية، ربط شركات التوصيل، واستخراج الطلبيات CSV.",
      keywords: ["pro", "3 mois", "trimestre", "pack pro", "برو", "3 أشهر"],
      priceReplyText: "",
      voiceFile: "",
      voiceUrl: "",
      imageUrl: "",
      active: true,
      isDefault: false,
    },
    {
      id: "prod_ayma_vip",
      name: "AY-MA VIP (Annuel + Installation)",
      price: 29000,
      variants: "12 Mois · White-Label + Configuration & Support VIP",
      description:
        "باقة سنة كاملة مع تنصيب شامل، تخصيص الهوية والشعار (White-Label)، ربط فيسبوك وإنستغرام والذكاء الاصطناعي وشركة التوصيل مع دعم فني مباشر.",
      keywords: ["vip", "annuel", "year", "سنة", "سنوي", "عام"],
      priceReplyText: "",
      voiceFile: "",
      voiceUrl: "",
      imageUrl: "",
      active: true,
      isDefault: false,
    },
  ],
  messaging: {
    voiceFile: "",
    voiceUrl: "",
    voiceGenerator: {
      enabled: false,
      provider: "auto",
      gender: "female",
      voiceId: "ar-DZ-AminaNeural",
      customVoiceId: "",
      darijaTone: "friendly_store",
      speakingRate: "0%",
      optimizeDarijaPronunciation: true,
      useAiDarijaRewrite: true,
      scriptTemplate:
        "سلام مرحبا بيك في {storeName}! سعر {productName} هو {priceDarija}، والتوصيل متوفر لجميع الولايات، مرحبا بيك!",
      fallbackToStaticVoice: true,
    },
    priceReplyText:
      "مرحباً بك في {storeName} ❤️\nسعر {productName}: {price} {currency} ({priceAlf} ألف)\nالتوصيل متوفر لجميع الولايات 🚚",
    sendOrder: "text_then_voice",
    replyCooldownMinutes: 1440,
    humanTakeoverMinutes: 30,
    replyToComments: true,
    commentReplyText: "تم التواصل معك في الخاص",
    commentPollingEnabled: true,
    commentPollIntervalSeconds: 45,
    smartFaqReplies: true,
    storeKnowledge: [
      "المنتج: AY-MA — نظام ذكاء اصطناعي متكامل لأتمتة المبيعات والرد على الزبائن في الجزائر (Facebook Messenger & Instagram DM).",
      "الأسعار في السوق الجزائري:",
      "• باقة AY-MA Standard (شهر واحد): 3900 دج (390 ألف) — تشمل الرد التلقائي 24/7 + الصوت الجزائري + حساب توصيل 58 ولاية.",
      "• باقة AY-MA Pro (3 أشهر): 9900 دج (990 ألف) — كل المميزات + Full AI Manager + تتبع شركات التوصيل.",
      "• باقة AY-MA VIP (سنة كاملة + تنصيب): 29000 دج — تخصيص كامل باسم وشعار متجرك + دعم مباشر.",
      "أهم المميزات:",
      "1) الرد الذكي على رسائل وتعليقات فيسبوك وإنستغرام بالدارجة الجزائرية، العربية، الفرنسية والإنجليزية.",
      "2) مولد الصوت بالدارجة الجزائرية (صوت أنثوي وذكوري طبيعي 100%) مع نطق صحيح للأسعار.",
      "3) فهم الرسائل الصوتية للزبائن (Voice Listener): يسمع الفوكال ويجاوب مباشرة، وإذا ما فهمش يطلب التوضيح بلطف.",
      "4) معرفة أسعار التوصيل أوتوماتيكياً لـ 58 ولاية و1541 بلدية (للمنزل أو مكتب DHD Stop Desk).",
      "5) ربط وتتبع الطلبيات مباشرة مع DHD Livraison / Ecotrack وYalidine وZR Express وMaystro، وتسجيل الطلبيات مع التصدير CSV.",
      "6) لوحة تحكم سريعة تعمل على الهاتف والحاسوب، وإمكانية إنشاء حسابات للعملاء مع حماية وإخفاء مفاتيح API.",
      "طرق الدفع والطلب: الدفع عند الاستلام (COD) عبر 58 ولاية، أو عبر BaridiMob بالتواصل مباشرة على واتساب 0652333066.",
    ].join("\n"),
    replyToGeneralMessages: false,
    generalReplyText:
      "Hello! Thanks for messaging AY-MA. Ask about our features, Algerian plans (3900 DA), or delivery anytime!",
    aiSystemPrompt: "",
    customPriceKeywords: [],
    customOrderKeywords: [],
    ignoreKeywords: [],
    orderAutoSilence: true,
    analyzeBeforeReply: true,
    intentModes: {
      priceInquiry: "default",
      deliveryTariff: "text_only",
      askWilaya: "text_only",
      smartFaq: "text_only",
      generalReply: "text_only",
    },
    customRules: [],
    voiceListener: {
      enabled: true,
      unclearResponseMode: "text_only",
      unclearReplyText:
        "عذراً، ما فهمتش مليح هذا الجزء في الرسالة الصوتية 🙏 ممكن تعاود توضّحلي بالكتابة أو بفوكال أوضح شوية؟",
    },
    fullAiManager: {
      enabled: false,
      responseMode: "both",
    },
  },
  delivery: {
    enabled: true,
    courierName: "DHD Livraison",
    replyTemplate:
      "التوصيل {toZone} :\nللبيت :{homePrice} {currency}\nللمكتب :{deskPrice}\n{courier}",
    deskUnavailableLabel: "غير متوفر",
    unavailableMessage:
      "عذراً، التوصيل لهذه الولاية غير متوفر حالياً في جدول التوصيل.",
    askPrompts: {
      male: "لأي ولاية أخي؟",
      female: "لأي ولاية أختي؟",
      neutral: "لأي ولاية؟",
    },
    customZones: [],
    overrides: {},
  },
  channels: {
    facebook: true,
    instagram: true,
  },
  auth: {
    publicDemoEnabled: true,
    hideIntegrationsForClients: true,
    adminUsername: "admin",
    adminPasswordHash: "",
    sessionSecret: "",
    adminTokenVersion: 1,
    baridiMobWhatsapp: "0652333066",
    baridiMobNote:
      "Pour payer par BaridiMob, cliquez ci-dessous pour envoyer un message WhatsApp au 0652333066 — rien d'autre à remplir.",
  },
  alerts: {
    telegramBotToken: "",
    telegramChatId: "",
    webhookUrl: "",
    browserSoundEnabled: true,
  },
};

export function cloneDefaultConfig() {
  return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
}

export function ensureDirectories(
  configPath = CONFIG_PATH,
  audioDir = AUDIO_DIR,
  dataDir = DATA_DIR
) {
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.mkdirSync(audioDir, { recursive: true });
  if (dataDir) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

export function listAudioFiles(audioDir = AUDIO_DIR) {
  if (!fs.existsSync(audioDir)) return [];
  return fs
    .readdirSync(audioDir)
    .filter((name) => {
      const ext = path.extname(name).toLowerCase();
      return ALLOWED_AUDIO_EXTENSIONS.has(ext) && !name.startsWith(".");
    })
    .sort();
}

export function deleteAudioFile(filename, audioDir = AUDIO_DIR) {
  const safeName = path.basename(String(filename || ""));
  if (!safeName) return false;
  const fullPath = path.join(audioDir, safeName);
  if (!fs.existsSync(fullPath)) return false;
  fs.unlinkSync(fullPath);
  queueMediaDelete(fullPath);
  return true;
}

function normalizeStringList(val) {
  if (Array.isArray(val)) {
    return val.map((v) => String(v || "").trim()).filter(Boolean);
  }
  if (typeof val === "string") {
    return val
      .split(/[,،\n]+/)
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

function sanitizeCustomRule(raw, idx = 0) {
  const id =
    typeof raw?.id === "string" && raw.id.trim()
      ? raw.id.trim().replace(/[^a-zA-Z0-9_-]/g, "")
      : `rule_${idx + 1}_${crypto.randomBytes(2).toString("hex")}`;
  const responseMode = ["both", "text_only", "voice_only"].includes(raw?.responseMode)
    ? raw.responseMode
    : "both";
  const sendOrder =
    raw?.sendOrder === "voice_then_text" ? "voice_then_text" : "text_then_voice";
  const voiceSource = ["ai_voice", "uploaded_file", "external_url"].includes(raw?.voiceSource)
    ? raw.voiceSource
    : "ai_voice";
  const voiceGender = ["auto", "female", "male"].includes(raw?.voiceGender)
    ? raw.voiceGender
    : "auto";
  return {
    id,
    name: String(raw?.name || `Rule ${idx + 1}`).trim() || `Rule ${idx + 1}`,
    enabled: raw?.enabled !== false,
    condition: String(raw?.condition || "").trim(),
    keywords: normalizeStringList(raw?.keywords),
    responseMode,
    sendOrder,
    replyText: String(raw?.replyText || ""),
    voiceSource,
    voiceGender,
    voiceFile: raw?.voiceFile ? path.basename(String(raw.voiceFile)) : "",
    voiceUrl: String(raw?.voiceUrl || "").trim(),
    voiceScript: String(raw?.voiceScript || ""),
    aiAnalyzeContext: raw?.aiAnalyzeContext !== false,
  };
}

function sanitizeProduct(raw, idx = 0) {
  const id =
    typeof raw?.id === "string" && raw.id.trim()
      ? raw.id.trim().replace(/[^a-zA-Z0-9_-]/g, "")
      : `prod_${idx + 1}_${crypto.randomBytes(2).toString("hex")}`;
  const priceNum = Number(raw?.price);
  return {
    id,
    name: String(raw?.name || "Product").trim() || "Product",
    price: Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : 0,
    variants: String(raw?.variants || "").trim(),
    description: String(raw?.description || "").trim(),
    keywords: normalizeStringList(raw?.keywords),
    priceReplyText: String(raw?.priceReplyText || ""),
    voiceFile: raw?.voiceFile ? path.basename(String(raw.voiceFile)) : "",
    voiceUrl: String(raw?.voiceUrl || "").trim(),
    imageUrl: String(raw?.imageUrl || "").trim(),
    active: raw?.active !== false,
    isDefault: Boolean(raw?.isDefault),
  };
}

function sanitizeCustomZone(raw) {
  const code = Number(raw?.code);
  const homePrice = Number(raw?.homePrice);
  const deskRaw = raw?.deskPrice;
  let deskPrice = null;
  if (deskRaw !== null && deskRaw !== undefined && String(deskRaw).trim() !== "") {
    const parsedDesk = Number(deskRaw);
    if (Number.isFinite(parsedDesk) && parsedDesk >= 0) {
      deskPrice = Math.round(parsedDesk);
    }
  }
  return {
    code: Number.isInteger(code) && code > 0 ? code : null,
    nameFr: String(raw?.nameFr || raw?.nameAr || "").trim(),
    nameAr: String(raw?.nameAr || raw?.nameFr || "").trim(),
    homePrice: Number.isFinite(homePrice) && homePrice >= 0 ? Math.round(homePrice) : 0,
    deskPrice,
    available: raw?.available !== false,
    aliases: normalizeStringList(raw?.aliases),
  };
}

function cleanOverridesMap(rawOverrides) {
  const clean = {};
  if (!rawOverrides || typeof rawOverrides !== "object") return clean;
  for (const [rawCode, entry] of Object.entries(rawOverrides)) {
    const code = Number(rawCode);
    if (!Number.isInteger(code) || code < 1 || !entry || typeof entry !== "object") {
      continue;
    }
    const item = {};
    if (entry.homePrice !== undefined && entry.homePrice !== null && entry.homePrice !== "") {
      const hp = Number(entry.homePrice);
      if (Number.isFinite(hp) && hp >= 0) item.homePrice = Math.round(hp);
    }
    if (entry.deskPrice === null || entry.deskPrice === "") {
      item.deskPrice = null;
    } else if (entry.deskPrice !== undefined) {
      const dp = Number(entry.deskPrice);
      if (Number.isFinite(dp) && dp >= 0) item.deskPrice = Math.round(dp);
    }
    if (typeof entry.available === "boolean") {
      item.available = entry.available;
    }
    if (Object.keys(item).length > 0) {
      clean[String(code)] = item;
    }
  }
  return clean;
}

export function normalizeConfig(raw = {}, audioDir = AUDIO_DIR) {
  const base = cloneDefaultConfig();

  // Support flat legacy keys gracefully if a user imports an older config
  const legacyPatch = {};
  if (typeof raw.agentName === "string") legacyPatch.agentName = raw.agentName;
  if (typeof raw.voiceFile === "string") legacyPatch.voiceFile = raw.voiceFile;
  if (typeof raw.voiceUrl === "string") legacyPatch.voiceUrl = raw.voiceUrl;
  if (typeof raw.priceReplyText === "string") legacyPatch.priceReplyText = raw.priceReplyText;
  if (typeof raw.replyToComments === "boolean") legacyPatch.replyToComments = raw.replyToComments;
  if (typeof raw.commentReplyText === "string") legacyPatch.commentReplyText = raw.commentReplyText;
  if (typeof raw.commentPollingEnabled === "boolean") {
    legacyPatch.commentPollingEnabled = raw.commentPollingEnabled;
  }
  if (typeof raw.sendOrder === "string") legacyPatch.sendOrder = raw.sendOrder;
  if (raw.replyCooldownMinutes !== undefined) {
    legacyPatch.replyCooldownMinutes = raw.replyCooldownMinutes;
  }
  if (raw.humanTakeoverMinutes !== undefined) {
    legacyPatch.humanTakeoverMinutes = raw.humanTakeoverMinutes;
  }
  if (typeof raw.smartFaqReplies === "boolean") {
    legacyPatch.smartFaqReplies = raw.smartFaqReplies;
  }
  if (typeof raw.storeKnowledge === "string") legacyPatch.storeKnowledge = raw.storeKnowledge;
  if (typeof raw.replyToGeneralMessages === "boolean") {
    legacyPatch.replyToGeneralMessages = raw.replyToGeneralMessages;
  }
  if (typeof raw.generalReplyText === "string") legacyPatch.generalReplyText = raw.generalReplyText;
  if (typeof raw.aiSystemPrompt === "string") legacyPatch.aiSystemPrompt = raw.aiSystemPrompt;

  const brand = {
    ...base.brand,
    ...(raw.brand && typeof raw.brand === "object" ? raw.brand : {}),
    ...(legacyPatch.agentName ? { agentName: legacyPatch.agentName } : {}),
  };
  brand.agentName = String(brand.agentName || "AY-MA").trim() || "AY-MA";
  brand.storeName = String(brand.storeName || "My Store").trim() || "My Store";
  brand.storeTagline = String(brand.storeTagline || "").trim();
  brand.contactEmail = String(brand.contactEmail || "").trim();
  brand.primaryColor = /^#[0-9a-fA-F]{3,8}$/.test(String(brand.primaryColor || ""))
    ? brand.primaryColor
    : "#0ea5e9";
  if (!["en", "fr", "ar"].includes(brand.uiLanguage)) {
    brand.uiLanguage = "en";
  }

  const integrations = {
    ...base.integrations,
    ...(raw.integrations && typeof raw.integrations === "object" ? raw.integrations : {}),
  };
  integrations.publicBaseUrl = String(integrations.publicBaseUrl || "")
    .trim()
    .replace(/\/+$/, "");
  integrations.adminSecret = String(integrations.adminSecret || "").trim();
  integrations.metaVerifyToken =
    String(integrations.metaVerifyToken || "").trim() || base.integrations.metaVerifyToken;
  integrations.metaAppSecret = String(integrations.metaAppSecret || "").trim();
  integrations.metaPageId = String(integrations.metaPageId || "").trim();
  integrations.metaPageAccessToken = String(integrations.metaPageAccessToken || "").trim();
  integrations.metaIgAccountId = String(integrations.metaIgAccountId || "").trim();
  integrations.metaIgAccessToken = String(integrations.metaIgAccessToken || "").trim();
  integrations.metaIgUseInstagramGraph = integrations.metaIgUseInstagramGraph === true;
  integrations.metaGraphApiVersion =
    String(integrations.metaGraphApiVersion || "v21.0").trim() || "v21.0";
  if (!["auto", "gemini", "openai", "keyword"].includes(integrations.aiProvider)) {
    integrations.aiProvider = "auto";
  }
  integrations.geminiApiKey = String(integrations.geminiApiKey || "").trim();
  const rawGemModel = String(integrations.geminiModel || "").trim();
  integrations.geminiModel =
    !rawGemModel || /^gemini-(1\.|2\.)/i.test(rawGemModel)
      ? "gemini-3.5-flash-lite"
      : rawGemModel;
  const rawGemTts = String(integrations.geminiTtsModel || "").trim();
  integrations.geminiTtsModel =
    !rawGemTts || /^gemini-(1\.|2\.)/i.test(rawGemTts)
      ? "gemini-3.8-flash-tts"
      : rawGemTts;
  integrations.openaiApiKey = String(integrations.openaiApiKey || "").trim();
  integrations.openaiModel =
    String(integrations.openaiModel || "gpt-4o-mini").trim() || "gpt-4o-mini";
  integrations.azureSpeechKey = String(integrations.azureSpeechKey || "").trim();
  integrations.azureSpeechRegion =
    String(integrations.azureSpeechRegion || "francecentral").trim() || "francecentral";
  integrations.elevenLabsApiKey = String(integrations.elevenLabsApiKey || "").trim();
  integrations.elevenLabsModel =
    String(integrations.elevenLabsModel || "eleven_multilingual_v2").trim() ||
    "eleven_multilingual_v2";

  const rawCourier =
    integrations.courierApi && typeof integrations.courierApi === "object"
      ? integrations.courierApi
      : {};
  const courierProvider = String(rawCourier.provider || "dhd_ecotrack").trim() || "dhd_ecotrack";
  integrations.courierApi = {
    enabled: Boolean(rawCourier.enabled),
    provider: courierProvider,
    courierName: String(rawCourier.courierName || "").trim(),
    baseUrl: String(rawCourier.baseUrl || "https://platform.dhd-dz.com")
      .trim()
      .replace(/^https?:\/\/app\.dhd-dz\.com/i, "https://platform.dhd-dz.com")
      .replace(/\/+$/, ""),
    trackingUrlTemplate: String(
      rawCourier.trackingUrlTemplate ??
        base.integrations.courierApi.trackingUrlTemplate
    ).trim(),
    apiId: String(rawCourier.apiId || "").trim(),
    apiToken: String(rawCourier.apiToken || "").trim(),
    autoNotifyCustomer: rawCourier.autoNotifyCustomer !== false,
  };

  const pricing = {
    ...base.pricing,
    ...(raw.pricing && typeof raw.pricing === "object" ? raw.pricing : {}),
  };
  pricing.currencyLabel = String(pricing.currencyLabel || "DA").trim() || "DA";
  pricing.currencyArabic = String(pricing.currencyArabic || pricing.currencyLabel).trim();
  pricing.enableAlfDisplay = pricing.enableAlfDisplay !== false;
  const legacyPrice = Number(raw.productPriceDa);
  const cfgDefaultPrice = Number(pricing.defaultPrice);
  pricing.defaultPrice =
    Number.isFinite(legacyPrice) && legacyPrice >= 0
      ? legacyPrice
      : Number.isFinite(cfgDefaultPrice) && cfgDefaultPrice >= 0
      ? cfgDefaultPrice
      : base.pricing.defaultPrice;

  const hasExplicitProducts = Array.isArray(raw.products);
  let products = hasExplicitProducts
    ? raw.products.map((p, i) => sanitizeProduct(p, i))
    : base.products.map((p, i) => ({
        ...sanitizeProduct(p, i),
        price: pricing.defaultPrice,
      }));
  if (!hasExplicitProducts && products.length === 0) {
    products = [
      {
        ...base.products[0],
        price: pricing.defaultPrice,
      },
    ];
  }
  if (products.length > 0 && !products.some((p) => p.isDefault)) {
    products[0].isDefault = true;
  }
  const defaultProduct = products.find((p) => p.isDefault) || products[0] || null;
  if (defaultProduct && Number.isFinite(legacyPrice) && legacyPrice >= 0) {
    defaultProduct.price = legacyPrice;
  }
  pricing.defaultPrice = defaultProduct
    ? defaultProduct.price
    : Number.isFinite(cfgDefaultPrice) && cfgDefaultPrice >= 0
    ? cfgDefaultPrice
    : 0;

  const messaging = {
    ...base.messaging,
    ...(raw.messaging && typeof raw.messaging === "object" ? raw.messaging : {}),
  };
  if (legacyPatch.voiceFile !== undefined) messaging.voiceFile = legacyPatch.voiceFile;
  if (legacyPatch.voiceUrl !== undefined) messaging.voiceUrl = legacyPatch.voiceUrl;
  if (legacyPatch.priceReplyText !== undefined) {
    messaging.priceReplyText = legacyPatch.priceReplyText;
  }
  if (legacyPatch.replyToComments !== undefined) {
    messaging.replyToComments = legacyPatch.replyToComments;
  }
  if (legacyPatch.commentReplyText !== undefined) {
    messaging.commentReplyText = legacyPatch.commentReplyText;
  }
  if (legacyPatch.commentPollingEnabled !== undefined) {
    messaging.commentPollingEnabled = legacyPatch.commentPollingEnabled;
  }
  if (legacyPatch.sendOrder !== undefined) messaging.sendOrder = legacyPatch.sendOrder;
  if (legacyPatch.replyCooldownMinutes !== undefined) {
    messaging.replyCooldownMinutes = legacyPatch.replyCooldownMinutes;
  }
  if (legacyPatch.humanTakeoverMinutes !== undefined) {
    messaging.humanTakeoverMinutes = legacyPatch.humanTakeoverMinutes;
  }
  if (legacyPatch.smartFaqReplies !== undefined) {
    messaging.smartFaqReplies = legacyPatch.smartFaqReplies;
  }
  if (legacyPatch.storeKnowledge !== undefined) {
    messaging.storeKnowledge = legacyPatch.storeKnowledge;
  }
  if (legacyPatch.replyToGeneralMessages !== undefined) {
    messaging.replyToGeneralMessages = legacyPatch.replyToGeneralMessages;
  }
  if (legacyPatch.generalReplyText !== undefined) {
    messaging.generalReplyText = legacyPatch.generalReplyText;
  }
  if (legacyPatch.aiSystemPrompt !== undefined) {
    messaging.aiSystemPrompt = legacyPatch.aiSystemPrompt;
  }

  messaging.voiceFile = messaging.voiceFile ? path.basename(String(messaging.voiceFile)) : "";
  messaging.voiceUrl = String(messaging.voiceUrl || "").trim();
  if (
    !["text_then_voice", "voice_then_text", "text_only", "voice_only"].includes(
      messaging.sendOrder
    )
  ) {
    messaging.sendOrder = "text_then_voice";
  }
  const cooldownNum = Number(messaging.replyCooldownMinutes);
  messaging.replyCooldownMinutes =
    Number.isFinite(cooldownNum) && cooldownNum >= 0 ? cooldownNum : 1440;
  const takeoverNum = Number(messaging.humanTakeoverMinutes);
  messaging.humanTakeoverMinutes =
    Number.isFinite(takeoverNum) && takeoverNum >= 0 ? takeoverNum : 30;
  const pollNum = Number(messaging.commentPollIntervalSeconds);
  messaging.commentPollIntervalSeconds =
    Number.isFinite(pollNum) && pollNum >= 10 ? Math.round(pollNum) : 45;
  messaging.replyToComments = messaging.replyToComments !== false;
  messaging.commentPollingEnabled = messaging.commentPollingEnabled !== false;
  messaging.commentReplyText =
    String(messaging.commentReplyText || "").trim() || base.messaging.commentReplyText;
  messaging.smartFaqReplies = messaging.smartFaqReplies !== false;
  messaging.replyToGeneralMessages = messaging.replyToGeneralMessages === true;
  messaging.orderAutoSilence = messaging.orderAutoSilence !== false;
  messaging.customPriceKeywords = normalizeStringList(messaging.customPriceKeywords);
  messaging.customOrderKeywords = normalizeStringList(messaging.customOrderKeywords);
  messaging.ignoreKeywords = normalizeStringList(messaging.ignoreKeywords);

  const rawVg =
    raw.messaging?.voiceGenerator && typeof raw.messaging.voiceGenerator === "object"
      ? raw.messaging.voiceGenerator
      : {};
  const vg = {
    ...base.messaging.voiceGenerator,
    ...rawVg,
  };
  vg.enabled = vg.enabled === true;
  if (!["auto", "azure", "gemini", "elevenlabs", "openai"].includes(vg.provider)) {
    vg.provider = "auto";
  }
  vg.gender = vg.gender === "male" ? "male" : "female";
  vg.voiceId = String(vg.voiceId || "ar-DZ-AminaNeural").trim() || "ar-DZ-AminaNeural";
  vg.customVoiceId = String(vg.customVoiceId || "").trim();
  if (!["friendly_store", "energetic_promo", "calm_luxury"].includes(vg.darijaTone)) {
    vg.darijaTone = "friendly_store";
  }
  vg.speakingRate = /^-?\+?\d+%$/.test(String(vg.speakingRate || "").trim())
    ? String(vg.speakingRate).trim()
    : "0%";
  vg.optimizeDarijaPronunciation = vg.optimizeDarijaPronunciation !== false;
  vg.useAiDarijaRewrite = vg.useAiDarijaRewrite !== false;
  vg.scriptTemplate =
    String(vg.scriptTemplate || "").trim() || base.messaging.voiceGenerator.scriptTemplate;
  vg.fallbackToStaticVoice = vg.fallbackToStaticVoice !== false;
  messaging.voiceGenerator = vg;

  messaging.analyzeBeforeReply = messaging.analyzeBeforeReply !== false;
  const rawIntentModes =
    raw.messaging?.intentModes && typeof raw.messaging.intentModes === "object"
      ? raw.messaging.intentModes
      : {};
  const validSimpleMode = (val, fallback = "text_only") =>
    ["text_only", "voice_only", "both"].includes(val) ? val : fallback;
  messaging.intentModes = {
    priceInquiry: ["default", "text_only", "voice_only", "both"].includes(
      rawIntentModes.priceInquiry
    )
      ? rawIntentModes.priceInquiry
      : "default",
    deliveryTariff: validSimpleMode(rawIntentModes.deliveryTariff, "text_only"),
    askWilaya: validSimpleMode(rawIntentModes.askWilaya, "text_only"),
    smartFaq: validSimpleMode(rawIntentModes.smartFaq, "text_only"),
    generalReply: validSimpleMode(rawIntentModes.generalReply, "text_only"),
  };
  messaging.customRules = Array.isArray(raw.messaging?.customRules)
    ? raw.messaging.customRules.map((r, i) => sanitizeCustomRule(r, i))
    : [];

  const rawVl =
    raw.messaging?.voiceListener && typeof raw.messaging.voiceListener === "object"
      ? raw.messaging.voiceListener
      : {};
  messaging.voiceListener = {
    enabled: rawVl.enabled !== false,
    unclearResponseMode: validSimpleMode(rawVl.unclearResponseMode, "text_only"),
    unclearReplyText:
      String(rawVl.unclearReplyText || "").trim() || base.messaging.voiceListener.unclearReplyText,
  };

  const rawFullAi =
    raw.messaging?.fullAiManager && typeof raw.messaging.fullAiManager === "object"
      ? raw.messaging.fullAiManager
      : {};
  messaging.fullAiManager = {
    enabled: rawFullAi.enabled === true,
    responseMode: validSimpleMode(rawFullAi.responseMode, "both"),
  };

  // Auto-discover audio file in audioDir if voiceFile is empty or missing on disk
  const available = listAudioFiles(audioDir);
  if (messaging.voiceFile) {
    const fullPath = path.join(audioDir, messaging.voiceFile);
    if (!fs.existsSync(fullPath)) {
      messaging.voiceFile = available[0] || "";
    }
  } else if (available.length > 0 && !messaging.voiceUrl) {
    messaging.voiceFile = available[0];
  }

  const rawDelivery = raw.delivery && typeof raw.delivery === "object" ? raw.delivery : {};
  const delivery = {
    ...base.delivery,
    ...rawDelivery,
    askPrompts: {
      ...base.delivery.askPrompts,
      ...(rawDelivery.askPrompts && typeof rawDelivery.askPrompts === "object"
        ? rawDelivery.askPrompts
        : {}),
    },
    customZones: Array.isArray(rawDelivery.customZones)
      ? rawDelivery.customZones.map(sanitizeCustomZone).filter((z) => z.code && (z.nameAr || z.nameFr))
      : [],
    overrides: cleanOverridesMap(rawDelivery.overrides || raw.deliveryOverrides),
  };
  delivery.enabled = delivery.enabled !== false;
  delivery.courierName =
    rawDelivery.courierName !== undefined
      ? String(rawDelivery.courierName).trim()
      : base.delivery.courierName;
  delivery.replyTemplate =
    String(delivery.replyTemplate || "").trim() || base.delivery.replyTemplate;
  delivery.deskUnavailableLabel =
    String(delivery.deskUnavailableLabel || "").trim() || base.delivery.deskUnavailableLabel;
  delivery.unavailableMessage =
    String(delivery.unavailableMessage || "").trim() || base.delivery.unavailableMessage;
  delivery.askPrompts.male =
    String(delivery.askPrompts.male || "").trim() || base.delivery.askPrompts.male;
  delivery.askPrompts.female =
    String(delivery.askPrompts.female || "").trim() || base.delivery.askPrompts.female;
  delivery.askPrompts.neutral =
    String(delivery.askPrompts.neutral || "").trim() || base.delivery.askPrompts.neutral;

  const channels = {
    facebook: raw.channels?.facebook !== false,
    instagram: raw.channels?.instagram !== false,
  };

  const rawAuth = raw.auth && typeof raw.auth === "object" ? raw.auth : {};
  const auth = {
    publicDemoEnabled: rawAuth.publicDemoEnabled !== false,
    hideIntegrationsForClients: rawAuth.hideIntegrationsForClients !== false,
    adminUsername: String(rawAuth.adminUsername || "admin").trim() || "admin",
    adminPasswordHash: String(rawAuth.adminPasswordHash || "").trim(),
    sessionSecret: String(rawAuth.sessionSecret || "").trim(),
    adminTokenVersion:
      Number.isInteger(Number(rawAuth.adminTokenVersion)) &&
      Number(rawAuth.adminTokenVersion) > 0
        ? Number(rawAuth.adminTokenVersion)
        : 1,
    baridiMobWhatsapp:
      String(rawAuth.baridiMobWhatsapp || "0652333066").trim() || "0652333066",
    baridiMobNote:
      String(rawAuth.baridiMobNote || "").trim() || base.auth.baridiMobNote,
  };

  const rawAlerts = raw.alerts && typeof raw.alerts === "object" ? raw.alerts : {};
  const alerts = {
    telegramBotToken: String(rawAlerts.telegramBotToken || "").trim(),
    telegramChatId: String(rawAlerts.telegramChatId || "").trim(),
    webhookUrl: String(rawAlerts.webhookUrl || "").trim(),
    browserSoundEnabled: rawAlerts.browserSoundEnabled !== false,
  };

  return {
    enabled: raw.enabled !== false,
    brand,
    integrations,
    pricing,
    products,
    messaging,
    delivery,
    channels,
    auth,
    alerts,
  };
}

export function loadConfig(configPath = CONFIG_PATH, audioDir = AUDIO_DIR) {
  ensureDirectories(configPath, audioDir, null);
  let fileData = {};
  if (fs.existsSync(configPath)) {
    try {
      const raw = fs.readFileSync(configPath, "utf8");
      fileData = JSON.parse(raw);
    } catch {
      fileData = {};
    }
  }
  return normalizeConfig(fileData, audioDir);
}

export function saveConfig(patch, configPath = CONFIG_PATH, audioDir = AUDIO_DIR) {
  const current = loadConfig(configPath, audioDir);
  const merged = {
    ...current,
    ...patch,
    brand: {
      ...current.brand,
      ...(patch.brand && typeof patch.brand === "object" ? patch.brand : {}),
    },
    integrations: {
      ...current.integrations,
      ...(patch.integrations && typeof patch.integrations === "object"
        ? patch.integrations
        : {}),
      courierApi: {
        ...(current.integrations?.courierApi || {}),
        ...(patch.integrations?.courierApi &&
        typeof patch.integrations.courierApi === "object"
          ? patch.integrations.courierApi
          : {}),
      },
    },
    pricing: {
      ...current.pricing,
      ...(patch.pricing && typeof patch.pricing === "object" ? patch.pricing : {}),
    },
    products: Array.isArray(patch.products) ? patch.products : current.products,
    messaging: {
      ...current.messaging,
      ...(patch.messaging && typeof patch.messaging === "object"
        ? patch.messaging
        : {}),
      voiceGenerator: {
        ...current.messaging.voiceGenerator,
        ...(patch.messaging?.voiceGenerator &&
        typeof patch.messaging.voiceGenerator === "object"
          ? patch.messaging.voiceGenerator
          : {}),
      },
      intentModes: {
        ...current.messaging.intentModes,
        ...(patch.messaging?.intentModes &&
        typeof patch.messaging.intentModes === "object"
          ? patch.messaging.intentModes
          : {}),
      },
      customRules: Array.isArray(patch.messaging?.customRules)
        ? patch.messaging.customRules
        : current.messaging.customRules,
      voiceListener: {
        ...current.messaging.voiceListener,
        ...(patch.messaging?.voiceListener &&
        typeof patch.messaging.voiceListener === "object"
          ? patch.messaging.voiceListener
          : {}),
      },
      fullAiManager: {
        ...current.messaging.fullAiManager,
        ...(patch.messaging?.fullAiManager &&
        typeof patch.messaging.fullAiManager === "object"
          ? patch.messaging.fullAiManager
          : {}),
      },
    },
    delivery: {
      ...current.delivery,
      ...(patch.delivery && typeof patch.delivery === "object" ? patch.delivery : {}),
      askPrompts: {
        ...current.delivery.askPrompts,
        ...(patch.delivery?.askPrompts && typeof patch.delivery.askPrompts === "object"
          ? patch.delivery.askPrompts
          : {}),
      },
      customZones: Array.isArray(patch.delivery?.customZones)
        ? patch.delivery.customZones
        : current.delivery.customZones,
      overrides:
        patch.delivery?.overrides !== undefined
          ? patch.delivery.overrides
          : patch.deliveryOverrides !== undefined
          ? patch.deliveryOverrides
          : current.delivery.overrides,
    },
    channels: {
      ...current.channels,
      ...(patch.channels && typeof patch.channels === "object" ? patch.channels : {}),
    },
    auth: {
      ...(current.auth || {}),
      ...(patch.auth && typeof patch.auth === "object" ? patch.auth : {}),
    },
    alerts: {
      ...(current.alerts || {}),
      ...(patch.alerts && typeof patch.alerts === "object" ? patch.alerts : {}),
    },
  };

  // Apply flat legacy patch keys if provided directly
  const flatKeys = [
    "agentName",
    "voiceFile",
    "voiceUrl",
    "priceReplyText",
    "replyToComments",
    "commentReplyText",
    "commentPollingEnabled",
    "sendOrder",
    "replyCooldownMinutes",
    "humanTakeoverMinutes",
    "smartFaqReplies",
    "productPriceDa",
    "storeKnowledge",
    "replyToGeneralMessages",
    "generalReplyText",
    "aiSystemPrompt",
    "deliveryOverrides",
  ];
  for (const key of flatKeys) {
    if (patch[key] !== undefined) {
      merged[key] = patch[key];
    }
  }

  const next = normalizeConfig(merged, audioDir);
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(next, null, 2) + "\n", "utf8");
  queueStateSave(configPath, next);
  return next;
}

export function getEnvSettings(env = process.env, config = null) {
  const integ = config?.integrations || {};
  const inferredEnvUrl =
    env.PUBLIC_BASE_URL ||
    env.RENDER_EXTERNAL_URL ||
    (env.RAILWAY_PUBLIC_DOMAIN ? `https://${env.RAILWAY_PUBLIC_DOMAIN}` : "");
  const publicBaseUrl = (integ.publicBaseUrl || inferredEnvUrl || "").replace(/\/+$/, "");

  const pageAccessToken = integ.metaPageAccessToken || env.META_PAGE_ACCESS_TOKEN || "";
  const dedicatedIg = integ.metaIgAccessToken || env.META_IG_ACCESS_TOKEN || "";
  const igAccessToken = dedicatedIg || pageAccessToken;

  return {
    port: Number(env.PORT || 3000),
    publicBaseUrl,
    adminSecret: integ.adminSecret || env.ADMIN_SECRET || "",
    verifyToken:
      integ.metaVerifyToken || env.META_VERIFY_TOKEN || "ayma_verify_token_change_me",
    appSecret: integ.metaAppSecret || env.META_APP_SECRET || "",
    pageId: integ.metaPageId || env.META_PAGE_ID || "",
    pageAccessToken,
    igAccessToken,
    hasDedicatedIgToken: Boolean(dedicatedIg),
    igAccountId: integ.metaIgAccountId || env.META_IG_ACCOUNT_ID || "",
    igUseInstagramGraph:
      typeof integ.metaIgUseInstagramGraph === "boolean" && integ.metaIgUseInstagramGraph
        ? true
        : env.META_IG_USE_INSTAGRAM_GRAPH === "true",
    graphApiVersion:
      integ.metaGraphApiVersion || env.META_GRAPH_API_VERSION || "v21.0",
    voiceMessageUrl: env.VOICE_MESSAGE_URL || "",
    aiProvider: integ.aiProvider || "auto",
    geminiApiKey: integ.geminiApiKey || env.GEMINI_API_KEY || "",
    geminiModel: integ.geminiModel || env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    geminiTtsModel:
      integ.geminiTtsModel || env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts",
    openaiApiKey: integ.openaiApiKey || env.OPENAI_API_KEY || "",
    openaiModel: integ.openaiModel || env.OPENAI_MODEL || "gpt-4o-mini",
    azureSpeechKey: integ.azureSpeechKey || env.AZURE_SPEECH_KEY || "",
    azureSpeechRegion:
      integ.azureSpeechRegion || env.AZURE_SPEECH_REGION || "francecentral",
    elevenLabsApiKey: integ.elevenLabsApiKey || env.ELEVENLABS_API_KEY || "",
    elevenLabsModel:
      integ.elevenLabsModel || env.ELEVENLABS_MODEL || "eleven_multilingual_v2",
    courierApi: {
      enabled: Boolean(integ.courierApi?.enabled),
      provider: integ.courierApi?.provider || env.COURIER_PROVIDER || "dhd_ecotrack",
      courierName: integ.courierApi?.courierName || env.COURIER_NAME || "",
      baseUrl: integ.courierApi?.baseUrl || env.COURIER_BASE_URL || "",
      trackingUrlTemplate:
        integ.courierApi?.trackingUrlTemplate || env.COURIER_TRACKING_URL || "",
      apiId: integ.courierApi?.apiId || env.COURIER_API_ID || "",
      apiToken: integ.courierApi?.apiToken || env.COURIER_API_TOKEN || "",
      autoNotifyCustomer: integ.courierApi?.autoNotifyCustomer !== false,
    },
    mediaBasePath: "/media",
  };
}

export function resolveVoiceSource(
  config,
  envSettings,
  audioDir = AUDIO_DIR,
  product = null
) {
  const externalUrl =
    product?.voiceUrl ||
    envSettings.voiceMessageUrl ||
    config?.messaging?.voiceUrl ||
    "";
  if (externalUrl) {
    return {
      ready: true,
      mode: "external_url",
      url: externalUrl,
      localPath: null,
      filename: null,
    };
  }

  const candidateFile = product?.voiceFile || config?.messaging?.voiceFile || "";
  if (candidateFile) {
    const safeName = path.basename(candidateFile);
    const localPath = path.join(audioDir, safeName);
    if (fs.existsSync(localPath)) {
      const mediaBase = String(envSettings?.mediaBasePath || "/media").replace(/\/+$/, "");
      const publicUrl = envSettings.publicBaseUrl
        ? `${envSettings.publicBaseUrl}${mediaBase}/${encodeURIComponent(safeName)}`
        : null;
      return {
        ready: true,
        mode: publicUrl ? "hosted_local" : "local_file_only",
        url: publicUrl,
        localPath,
        filename: safeName,
      };
    }
  }

  return {
    ready: false,
    mode: "missing",
    url: null,
    localPath: null,
    filename: null,
  };
}

export function getDefaultProduct(config) {
  const products = Array.isArray(config?.products) ? config.products : [];
  return (
    products.find((p) => p.isDefault && p.active !== false) ||
    products.find((p) => p.active !== false) ||
    products[0] || {
      id: "prod_default",
      name: "Product",
      price: Number(config?.pricing?.defaultPrice ?? 0),
      variants: "",
      description: "",
      keywords: [],
      priceReplyText: "",
      voiceFile: "",
      voiceUrl: "",
      active: true,
      isDefault: true,
    }
  );
}

export function interpolateTemplate(template, config, product = null) {
  if (!template || typeof template !== "string") return "";
  const activeProduct = product || getDefaultProduct(config);
  const price = Number(activeProduct?.price ?? config?.pricing?.defaultPrice ?? 0);
  const priceAlf = Math.round(price / 10);
  const currency =
    config?.pricing?.currencyArabic || config?.pricing?.currencyLabel || "DA";
  const vars = {
    agentName: config?.brand?.agentName || "AY-MA",
    storeName: config?.brand?.storeName || "My Store",
    storeTagline: config?.brand?.storeTagline || "",
    contactEmail: config?.brand?.contactEmail || "",
    productName: activeProduct?.name || "Product",
    price: String(price),
    priceAlf: String(priceAlf),
    currency,
    currencyLabel: config?.pricing?.currencyLabel || "DA",
    variants: activeProduct?.variants || "",
    description: activeProduct?.description || "",
    courier: config?.delivery?.courierName || "",
  };

  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => {
    return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : match;
  });
}

export function buildKnowledgeSummary(config) {
  const storeName = config?.brand?.storeName || "My Store";
  const currency = config?.pricing?.currencyArabic || config?.pricing?.currencyLabel || "DA";
  const products = (config?.products || []).filter((p) => p.active !== false);
  const productLines = products.map((p) => {
    const alf = config?.pricing?.enableAlfDisplay ? ` (${Math.round(p.price / 10)} ألف)` : "";
    const parts = [`- ${p.name}: ${p.price} ${currency}${alf}`];
    if (p.variants) parts.push(`الأنواع/الألوان: ${p.variants}`);
    if (p.description) parts.push(p.description);
    return parts.join(" | ");
  });

  const customKnowledge = interpolateTemplate(
    config?.messaging?.storeKnowledge || "",
    config
  ).trim();

  return [
    `المتجر: ${storeName}`,
    productLines.length ? `المنتجات والأسعار:\n${productLines.join("\n")}` : "",
    customKnowledge ? `معلومات إضافية:\n${customKnowledge}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}
